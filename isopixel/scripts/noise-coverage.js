/**
 * scripts/noise-coverage.js
 * Primary coupled 5-tile noise coverage engine for isometric pixel-art Canvas.
 * Supports: grass, dry, soil, sand, water (always summing to 100%).
 *
 * Surface codes in returned Uint8Array surfaceCache:
 *   0 = outside diamond, 1 = grass, 2 = dry, 3 = soil, 4 = sand, 5 = water
 */

export const TILE_KEYS = ["grass", "dry", "soil", "sand", "water"];
export const TILE_CODE_MAP = { grass: 1, dry: 2, soil: 3, sand: 4, water: 5 };
export const CODE_TILE_MAP = [null, "grass", "dry", "soil", "sand", "water"];

/**
 * Proportionally redistribute remaining percentage across other tiles using
 * largest-remainder rounding so all 5 weights always sum strictly to 100.
 */
export function redistributeCoupledWeights(currentWeights, changedKey, rawVal) {
  const nextVal = Math.max(0, Math.min(100, Math.round(rawVal)));
  const others = TILE_KEYS.filter((k) => k !== changedKey);
  const remaining = 100 - nextVal;
  const otherSum = others.reduce((acc, k) => acc + currentWeights[k], 0);

  const next = { ...currentWeights, [changedKey]: nextVal };
  if (remaining === 0) {
    others.forEach((k) => { next[k] = 0; });
    return next;
  }
  if (otherSum === 0) {
    const base = Math.floor(remaining / others.length);
    let rem = remaining - base * others.length;
    others.forEach((k) => {
      next[k] = base + (rem > 0 ? 1 : 0);
      rem--;
    });
    return next;
  }

  const exact = others.map((k) => ({ k, v: (currentWeights[k] / otherSum) * remaining }));
  let assigned = 0;
  exact.forEach((e) => {
    e.fl = Math.floor(e.v);
    e.frac = e.v - e.fl;
    assigned += e.fl;
  });
  let rem = remaining - assigned;
  exact.slice().sort((a, b) => b.frac - a.frac).forEach((e) => {
    if (rem > 0) {
      e.fl++;
      rem--;
    }
  });
  exact.forEach((e) => { next[e.k] = e.fl; });
  return next;
}

/**
 * Build normalized continuous low-jitter domain-warped fBm fields for all 5 tiles,
 * plus a uniform subsample index list for fast interactive bias calibration.
 */
export function buildMultiTileNoiseFields(geom, seed, jitter, helpers) {
  const { fbmNoise, smoothNoise, hash2D, insideTopDiamond, rng } = helpers;
  const W = geom.worldW;
  const H = geom.worldH;
  const totalPx = W * H;
  const r = rng(seed);

  const fields = {};
  const seeds = {};
  for (const k of TILE_KEYS) {
    fields[k] = new Float32Array(totalPx);
    fields[k].fill(-1);
    seeds[k] = {
      oxA: Math.floor(r() * 4000),
      oyA: Math.floor(r() * 4000),
      oxB: Math.floor(r() * 4000),
      oyB: Math.floor(r() * 4000)
    };
  }

  const insideIndices = [];
  for (let y = geom.topY; y <= geom.botY; y++) {
    if (y < 0 || y >= H) continue;
    const dy = Math.abs(y + 0.5 - geom.midY) / geom.halfH;
    const span = Math.ceil((1.0 - dy) * geom.halfW) + 1;
    const xStart = Math.max(0, geom.cx - span);
    const xEnd = Math.min(W - 1, geom.cx + span);
    for (let x = xStart; x <= xEnd; x++) {
      if (!insideTopDiamond(geom, x, y)) continue;
      const idx = y * W + x;
      insideIndices.push(idx);
      for (const k of TILE_KEYS) {
        const s = seeds[k];
        const wx = x + (fbmNoise(x, y, 74, 2, s.oxB, s.oyB) - 0.5) * (20 + jitter * 24);
        const wy = y + (fbmNoise(x + 91, y + 47, 74, 2, s.oyB, s.oxB) - 0.5) * (12 + jitter * 14);
        const macro = fbmNoise(wx, wy * 1.42, 82, 3, s.oxA, s.oyA);
        const lowJ = (smoothNoise(x + s.oxB, y * 1.3 + s.oyB, 14) - 0.5) * (jitter * 0.36)
                   + (hash2D(x * 3 + s.oxA, y * 5 + s.oyA) - 0.5) * (jitter * 0.10);
        fields[k][idx] = macro + lowJ;
      }
    }
  }

  for (const k of TILE_KEYS) {
    const arr = fields[k];
    let mn = Infinity;
    let mx = -Infinity;
    for (let i = 0; i < insideIndices.length; i++) {
      const v = arr[insideIndices[i]];
      if (v < mn) mn = v;
      if (v > mx) mx = v;
    }
    const inv = 1 / Math.max(1e-5, mx - mn);
    for (let i = 0; i < insideIndices.length; i++) {
      const idx = insideIndices[i];
      arr[idx] = (arr[idx] - mn) * inv;
    }
  }

  const step = Math.max(1, Math.floor(insideIndices.length / 900));
  const sampleIdx = [];
  for (let i = 0; i < insideIndices.length; i += step) sampleIdx.push(insideIndices[i]);
  return { fields, sampleIdx };
}

/**
 * Calibrate additive biases over the subsample so weighted argmax closely
 * matches the slider percentages.
 */
export function calibrateTileBiases(fields, sampleIdx, weights) {
  const biases = { grass: 0, dry: 0, soil: 0, sand: 0, water: 0 };
  const active = TILE_KEYS.filter((k) => weights[k] > 0.001);
  if (active.length <= 1) return biases;

  const targets = {};
  for (const k of active) targets[k] = weights[k] / 100;

  const N = sampleIdx.length;
  for (let iter = 0; iter < 16; iter++) {
    const counts = { grass: 0, dry: 0, soil: 0, sand: 0, water: 0 };
    for (let i = 0; i < N; i++) {
      const idx = sampleIdx[i];
      let bestK = active[0];
      let bestV = -Infinity;
      for (let a = 0; a < active.length; a++) {
        const k = active[a];
        const v = fields[k][idx] + biases[k];
        if (v > bestV) {
          bestV = v;
          bestK = k;
        }
      }
      counts[bestK]++;
    }
    const lr = 0.30 * Math.pow(0.89, iter);
    for (let a = 0; a < active.length; a++) {
      const k = active[a];
      biases[k] += (targets[k] - counts[k] / N) * lr;
    }
  }
  return biases;
}

function sampleDynamicSideWallRgb(theme, hash2D, kind, side, x, y, topEdgeY, botEdgeY, bayer) {
  const sidePal =
    kind === "water" ? (side === "left" ? theme.waterSideLeft : theme.waterSideRight) :
    kind === "sand"  ? (side === "left" ? theme.sandSideLeft  : theme.sandSideRight)  :
                       (side === "left" ? theme.sideLeft      : theme.sideRight);
  if (y === botEdgeY - 1) return sidePal.rim;
  const vFactor = (y - topEdgeY) / Math.max(1, botEdgeY - topEdgeY);
  const grain = hash2D(x + (side === "left" ? 300 : 600), y + (side === "left" ? 120 : 240)) + (bayer - 0.5) * 0.18 - vFactor * 0.16;
  if (kind === "water") {
    const wave = Math.sin(x * 0.08 + vFactor * 2.2) * 0.08;
    if (vFactor < 0.22 && hash2D(x * 5, y * 3) > 0.52) return theme.water.shallow;
    return (grain + wave) > 0.50 ? sidePal.light : sidePal.dark;
  }
  return grain > (side === "left" ? 0.50 : 0.52) ? sidePal.light : sidePal.dark;
}

/**
 * Render the 5-tile terrain buffer with official boundary rules and dynamic side walls.
 * Returns { canvas, surfaceCache }.
 */
export function renderMultiTileNoiseTerrain(geom, theme, fields, biases, weights, helpers) {
  const {
    hash2D, getBayerThreshold, insideTopDiamond,
    samplePrimaryGroundRgb, sampleDryGrassRgb, samplePatchRgb, sampleSandRgb,
    sampleCalmWaterBoundary, sampleBoundaryAwareRgb
  } = helpers;

  const W = geom.worldW;
  const H = geom.worldH;
  const active = TILE_KEYS.filter((k) => weights[k] > 0);
  const singleTile = active.length === 1 ? active[0] : "grass";

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  const surfaceCache = new Uint8Array(W * H);
  const img = ctx.createImageData(W, H);
  const data = img.data;

  const samplers = {
    sampleSandRgb: (x, y, b) => sampleSandRgb(geom, theme, x, y, b),
    sampleSoilRgb: (x, y, b) => samplePatchRgb(theme, 0.45, x, y, b),
    sampleDryRgb: (x, y, b) => sampleDryGrassRgb(theme, x, y, b),
    sampleGrassRgb: (x, y, b) => samplePrimaryGroundRgb(theme, x, y, b)
  };

  for (let y = geom.topY; y <= geom.botY; y++) {
    if (y < 0 || y >= H) continue;
    const dy = Math.abs(y + 0.5 - geom.midY) / geom.halfH;
    const span = Math.ceil((1.0 - dy) * geom.halfW) + 1;
    const xStart = Math.max(0, geom.cx - span);
    const xEnd = Math.min(W - 1, geom.cx + span);
    for (let x = xStart; x <= xEnd; x++) {
      if (!insideTopDiamond(geom, x, y)) continue;
      const idx = y * W + x;
      const bayer = getBayerThreshold(x, y);
      let rgb;

      if (active.length <= 1) {
        surfaceCache[idx] = TILE_CODE_MAP[singleTile];
        if (singleTile === "sand") rgb = samplers.sampleSandRgb(x, y, bayer);
        else if (singleTile === "soil") rgb = samplers.sampleSoilRgb(x, y, bayer);
        else if (singleTile === "dry") rgb = samplers.sampleDryRgb(x, y, bayer);
        else if (singleTile === "water") {
          rgb = sampleCalmWaterBoundary(theme, x, y, bayer, { waterF: 0.5, sandF: -0.5, soilF: -0.5, dryF: -0.5 });
        } else rgb = samplers.sampleGrassRgb(x, y, bayer);
      } else {
        const s = {
          grass: weights.grass > 0 ? fields.grass[idx] + biases.grass : -99,
          dry:   weights.dry   > 0 ? fields.dry[idx]   + biases.dry   : -99,
          soil:  weights.soil  > 0 ? fields.soil[idx]  + biases.soil  : -99,
          sand:  weights.sand  > 0 ? fields.sand[idx]  + biases.sand  : -99,
          water: weights.water > 0 ? fields.water[idx] + biases.water : -99
        };
        const f = {
          sandF:  weights.sand  > 0 ? s.sand  - Math.max(s.grass, s.dry, s.soil, s.water) : -99,
          waterF: weights.water > 0 ? s.water - Math.max(s.grass, s.dry, s.soil, s.sand)  : -99,
          soilF:  weights.soil  > 0 ? s.soil  - Math.max(s.grass, s.dry, s.sand, s.water) : -99,
          dryF:   weights.dry   > 0 ? s.dry   - Math.max(s.grass, s.soil, s.sand, s.water): -99
        };
        const kind =
          f.sandF > 0 ? "sand" :
          f.waterF > 0 ? "water" :
          f.soilF > 0 ? "soil" :
          f.dryF > 0 ? "dry" : "grass";
        surfaceCache[idx] = TILE_CODE_MAP[kind];
        rgb = sampleBoundaryAwareRgb(theme, x, y, bayer, f, samplers);
      }

      const p = idx * 4;
      data[p] = rgb[0];
      data[p + 1] = rgb[1];
      data[p + 2] = rgb[2];
      data[p + 3] = 255;
    }
  }

  for (let x = geom.leftX; x < geom.cx; x++) {
    if (x < 0 || x >= W) continue;
    const t = (x + 0.5 - geom.leftX) / geom.halfW;
    const topEdgeY = Math.floor(geom.midY + t * geom.halfH);
    const botEdgeY = topEdgeY + geom.sideHeight;
    const sy = Math.max(geom.topY, Math.min(geom.botY - 1, topEdgeY - 2));
    const kind = CODE_TILE_MAP[surfaceCache[sy * W + x]] || "grass";
    for (let y = topEdgeY; y < botEdgeY; y++) {
      if (y < 0 || y >= H) continue;
      const rgb = sampleDynamicSideWallRgb(theme, hash2D, kind, "left", x, y, topEdgeY, botEdgeY, getBayerThreshold(x, y));
      const p = (y * W + x) * 4;
      data[p] = rgb[0];
      data[p + 1] = rgb[1];
      data[p + 2] = rgb[2];
      data[p + 3] = 255;
    }
  }

  for (let x = geom.cx; x < geom.rightX; x++) {
    if (x < 0 || x >= W) continue;
    const t = (x + 0.5 - geom.cx) / geom.halfW;
    const topEdgeY = Math.floor(geom.botY - t * geom.halfH);
    const botEdgeY = topEdgeY + geom.sideHeight;
    const sy = Math.max(geom.topY, Math.min(geom.botY - 1, topEdgeY - 2));
    const kind = CODE_TILE_MAP[surfaceCache[sy * W + x]] || "grass";
    for (let y = topEdgeY; y < botEdgeY; y++) {
      if (y < 0 || y >= H) continue;
      const rgb = sampleDynamicSideWallRgb(theme, hash2D, kind, "right", x, y, topEdgeY, botEdgeY, getBayerThreshold(x, y));
      const p = (y * W + x) * 4;
      data[p] = rgb[0];
      data[p + 1] = rgb[1];
      data[p + 2] = rgb[2];
      data[p + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return { canvas, surfaceCache };
}

export function lookupCachedTile(surfaceCache, geom, px, py) {
  if (!surfaceCache) return null;
  const ix = Math.round(px);
  const iy = Math.round(py);
  if (ix < 0 || ix >= geom.worldW || iy < 0 || iy >= geom.worldH) return null;
  return CODE_TILE_MAP[surfaceCache[iy * geom.worldW + ix]];
}
