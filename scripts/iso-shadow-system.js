/**
 * scripts/iso-shadow-system.js
 * Sistem bayangan siang hari (matahari tepat di atas) berbasis akumulator piksel.
 * Mengikuti siluet aktual tiap objek (teak, palm, bush, rock, twig, reed)
 * dengan warna otomatis mengikuti permukaan di bawah setiap piksel.
 */
import { hash2D, smoothNoise, toRgb } from "./noise-and-dither.js";
import { insideTopDiamond } from "./iso-ground-builder.js";

export const SHADOW_KEYS = {
  grass: { core: "groundCore", mid: "groundMid", outer: "groundOuter" },
  dry:   { core: "dryCore",    mid: "dryMid",    outer: "dryOuter" },
  soil:  { core: "patchCore",  mid: "patchMid",  outer: "patchOuter" },
  sand:  { core: "sandCore",   mid: "sandMid",   outer: "sandOuter" },
  water: { core: "waterCore",  mid: "waterMid",  outer: "waterOuter" }
};

function _rng(seed) {
  let st = (seed >>> 0) || 1;
  return () => {
    st = (st + 0x6D2B79F5) >>> 0;
    let t = Math.imul(st ^ (st >>> 15), 1 | st);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function _bumpShadow(acc, x, y, weight = 1) {
  const ix = Math.round(x);
  const iy = Math.round(y);
  const key = ix + "," + iy;
  acc.set(key, (acc.get(key) || 0) + weight);
}

export function _bumpShadowLine(acc, x0, y0, x1, y1, weight = 1) {
  let ix0 = Math.round(x0), iy0 = Math.round(y0);
  const ix1 = Math.round(x1), iy1 = Math.round(y1);
  const dx = Math.abs(ix1 - ix0), sx = ix0 < ix1 ? 1 : -1;
  const dy = -Math.abs(iy1 - iy0), sy = iy0 < iy1 ? 1 : -1;
  let err = dx + dy;
  while (true) {
    _bumpShadow(acc, ix0, iy0, weight);
    if (ix0 === ix1 && iy0 === iy1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; ix0 += sx; }
    if (e2 <= dx) { err += dx; iy0 += sy; }
  }
}

export function _flushShadowMap(ctx, geom, theme, acc, shadowOpts = {}) {
  const clip = shadowOpts.clipToDiamond !== false;
  acc.forEach((hits, key) => {
    const comma = key.indexOf(",");
    const ix = Number(key.slice(0, comma));
    const iy = Number(key.slice(comma + 1));
    if (clip && !insideTopDiamond(geom, ix, iy)) return;
    const kind = shadowOpts.terrainAt
      ? shadowOpts.terrainAt(ix, iy)
      : (shadowOpts.isOnPatch && shadowOpts.isOnPatch(ix, iy) ? "soil" : "grass");
    const k = SHADOW_KEYS[kind] || SHADOW_KEYS.grass;
    const colKey = hits >= 4 ? k.core : hits >= 2 ? k.mid : k.outer;
    const rgb = theme.shadow[colKey];
    if (!rgb) return;
    ctx.fillStyle = toRgb(rgb);
    ctx.fillRect(ix, iy, 1, 1);
  });
}

export function drawTeakMiddayShadow(ctx, geom, theme, rx, ry, H, scale, trunkBaseHW, seed, tiers, pads, shadowOpts = {}) {
  if (shadowOpts.enabled === false) return;
  const acc = new Map();
  const baseY = ry + 1;
  const rT = _rng(seed + 4243);

  const coreRx = Math.max(5, Math.round(trunkBaseHW * 1.55));
  const coreRy = Math.max(3, Math.round(trunkBaseHW * 0.72));
  for (let dy = -coreRy; dy <= coreRy; dy++) {
    for (let dx = -coreRx; dx <= coreRx; dx++) {
      if ((dx * dx) / (coreRx * coreRx) + (dy * dy) / (coreRy * coreRy) <= 1.0) {
        _bumpShadow(acc, rx + dx, baseY + dy, 4);
      }
    }
  }

  const canopySpreadX = 54 * scale;
  const canopySpreadY = 28 * scale;
  const branchCount = 9;
  const baseAng = rT() * Math.PI * 2;
  const clusters = [];

  for (let i = 0; i < branchCount; i++) {
    const ang = baseAng + (i / branchCount) * Math.PI * 2 + (rT() - 0.5) * 0.24;
    const reach = 0.62 + rT() * 0.42;
    const ex = rx + Math.cos(ang) * canopySpreadX * reach;
    const ey = baseY + Math.sin(ang) * canopySpreadY * reach;

    const steps = Math.max(8, Math.round(Math.hypot(ex - rx, ey - baseY)));
    for (let s = 2; s <= steps; s++) {
      const u = s / steps;
      const bxP = rx + (ex - rx) * u;
      const byP = baseY + (ey - baseY) * u;
      _bumpShadow(acc, bxP, byP, u < 0.55 ? 2 : 1);
      if (u < 0.35) _bumpShadow(acc, bxP, byP + 1, 2);
    }

    for (const u of [0.56, 0.94]) {
      clusters.push({
        cx: rx + (ex - rx) * u + (rT() - 0.5) * 6 * scale,
        cy: baseY + (ey - baseY) * u + (rT() - 0.5) * 3.5 * scale,
        rx: (10.8 + rT() * 5.8) * scale * (u > 0.8 ? 1.06 : 0.86),
        ry: (6.3 + rT() * 3.4) * scale * (u > 0.8 ? 1.06 : 0.86),
        localSeed: i * 2.13 + u * 5.7 + seed * 0.1
      });
    }
  }

  pads.forEach((p, idx) => {
    if (idx % 3 !== 0) return;
    clusters.push({
      cx: rx + (p.cx - rx) * 0.95,
      cy: baseY + (p.cy - (ry - H * 0.55)) * 0.28,
      rx: p.rx * 1.12,
      ry: Math.max(3.6, p.ry * 0.68),
      localSeed: idx * 1.37 + seed * 0.1
    });
  });

  clusters.forEach((c) => {
    const xMin = Math.floor(c.cx - c.rx - 3);
    const xMax = Math.ceil(c.cx + c.rx + 3);
    const yMin = Math.floor(c.cy - c.ry - 2);
    const yMax = Math.ceil(c.cy + c.ry + 2);
    for (let y = yMin; y <= yMax; y++) {
      for (let x = xMin; x <= xMax; x++) {
        const dx = (x - c.cx) / Math.max(1.0, c.rx);
        const dy = (y - c.cy) / Math.max(1.0, c.ry);
        const ang = Math.atan2(dy, dx);
        const lobe = 0.22 * Math.sin(ang * 5.0 + c.localSeed) + 0.14 * Math.cos(ang * 8.0 - c.localSeed * 1.2);
        const d = Math.hypot(dx, dy) - lobe;
        const hv = hash2D(x * 1.7 + c.localSeed * 11, y * 1.7 - c.localSeed * 7);
        if (d > 0.94 + (hv - 0.5) * 0.20) continue;
        const holeNoise = smoothNoise(x + seed * 3, y * 1.8 - seed, 6.5);
        if (d > 0.38 && holeNoise > 0.78) continue;
        if (d > 0.72 && hv > 0.80) continue;
        _bumpShadow(acc, x, y, d < 0.45 ? 2 : 1);
      }
    }
  });

  for (const [key, hits] of Array.from(acc.entries())) {
    if (hits >= 4) continue;
    const comma = key.indexOf(",");
    const ix = Number(key.slice(0, comma));
    const iy = Number(key.slice(comma + 1));
    const distFromBase = Math.hypot((ix - rx) / Math.max(1, coreRx * 1.6), (iy - baseY) / Math.max(1, coreRy * 1.6));
    if (distFromBase < 1.0) continue;
    if (smoothNoise(ix + seed * 7, iy * 1.9 + 41, 7.2) > 0.86) acc.delete(key);
  }

  _flushShadowMap(ctx, geom, theme, acc, shadowOpts);
}

export function drawPalmMiddayShadow(ctx, geom, theme, rx, ry, scale, seed, shadowOpts = {}) {
  if (shadowOpts.enabled === false) return;
  const acc = new Map();
  const baseY = ry + 1;
  const rS = _rng(seed + 7717);

  const coreRx = Math.round(10.5 * scale);
  const coreRy = Math.round(5.6 * scale);
  for (let dy = -coreRy; dy <= coreRy; dy++) {
    for (let dx = -coreRx; dx <= coreRx; dx++) {
      const dist = Math.hypot(dx / Math.max(1, coreRx), dy / Math.max(1, coreRy));
      if (dist <= 1.0 + (hash2D(rx + dx * 3, baseY + dy * 5 + seed) - 0.5) * 0.22) {
        _bumpShadow(acc, rx + dx, baseY + dy, dist < 0.62 ? 4 : 2);
      }
    }
  }
  for (let b = 0; b < 4; b++) {
    const ba = b * (Math.PI * 0.5) + 0.40 + (rS() - 0.5) * 0.30;
    const bcx = rx + Math.cos(ba) * 7.2 * scale;
    const bcy = baseY + Math.sin(ba) * 3.8 * scale;
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        if ((dx * dx) / 9 + (dy * dy) / 4 <= 1.0) {
          _bumpShadow(acc, bcx + dx, bcy + dy, 3);
        }
      }
    }
  }

  const frondCount = 13;
  const baseRot = rS() * Math.PI * 2;
  for (let f = 0; f < frondCount; f++) {
    const ang = baseRot + (f / frondCount) * Math.PI * 2 + (rS() - 0.5) * 0.11;
    const fLen = (48 + rS() * 16) * scale;
    const dx0 = Math.cos(ang), dy0 = Math.sin(ang);
    const px0 = -dy0, py0 = dx0;
    const curveDir = (f % 2 === 0 ? 1 : -1) * (0.04 + rS() * 0.08);
    const steps = Math.max(36, Math.round(fLen * 1.4));

    let lastDist = -5, lIdx = 0;
    for (let s = 3; s <= steps; s++) {
      const u = s / steps;
      const dist = u * fLen;
      const bend = u > 0.48 ? Math.pow((u - 0.48) / 0.52, 1.8) * curveDir * fLen : 0;
      const sx = rx + (dx0 * dist + px0 * bend);
      const sy = baseY + (dy0 * dist + py0 * bend) * 0.50;

      _bumpShadow(acc, sx, sy, u < 0.58 ? 3 : 2);
      if (u < 0.42) _bumpShadow(acc, sx + px0 * 0.6, sy + py0 * 0.3, 1);

      if (dist - lastDist >= 2.7 * scale && u > 0.14 && u < 0.98) {
        lastDist = dist;
        lIdx++;
        const env = Math.sin(Math.pow(u, 0.72) * Math.PI);
        const bladeLen = (5.0 + env * 8.6) * scale * (0.88 + 0.24 * hash2D(lIdx * 5, f * 17 + seed));
        const bSteps = Math.max(2, Math.round(bladeLen));
        const sweep = 0.26 + u * 0.26;
        for (const side of [-1, 1]) {
          const sLen = lIdx % 2 === 0 ? bSteps : Math.max(2, bSteps - 1);
          for (let k = 1; k <= sLen; k++) {
            const lx = sx + (px0 * side + dx0 * sweep) * k;
            const ly = sy + (py0 * side + dy0 * sweep) * k * 0.50;
            _bumpShadow(acc, lx, ly, (u < 0.52 && k <= 2) ? 2 : 1);
          }
        }
      }
    }
  }

  _flushShadowMap(ctx, geom, theme, acc, shadowOpts);
}

export function drawBushMiddayShadow(ctx, geom, theme, rx, ry, w, h, lobes, seed, shadowOpts = {}) {
  if (shadowOpts.enabled === false) return;
  const acc = new Map();
  const baseY = ry;

  lobes.forEach((lobe, lIdx) => {
    const cx = rx + lobe.ox * 0.92;
    const cy = baseY + lobe.oy * 0.25;
    const radX = Math.max(4, lobe.lw * 0.49);
    const radY = Math.max(2, lobe.lw * 0.23);
    const localSeed = seed + lIdx * 43;

    for (let y = Math.floor(cy - radY - 1); y <= Math.ceil(cy + radY + 1); y++) {
      for (let x = Math.floor(cx - radX - 1); x <= Math.ceil(cx + radX + 1); x++) {
        const dx = (x - cx) / Math.max(1.0, radX);
        const dy = (y - cy) / Math.max(1.0, radY);
        const ang = Math.atan2(dy, dx);
        const scallop = 0.09 * Math.sin(ang * 6.0 + localSeed) + 0.05 * Math.cos(ang * 9.0 - localSeed);
        const d = Math.hypot(dx, dy) - scallop;
        const hv = hash2D(x * 2.1 + localSeed, y * 2.7 - seed);
        if (d > 0.95 + (hv - 0.5) * 0.10) continue;
        if (d > 0.80 && hv > 0.78) continue;
        _bumpShadow(acc, x, y, d < 0.48 ? 3 : d < 0.78 ? 2 : 1);
      }
    }
  });

  const cHalf = Math.max(4, Math.round(w * 0.34));
  for (let dx = -cHalf; dx <= cHalf; dx++) {
    _bumpShadow(acc, rx + dx, baseY, Math.abs(dx) < cHalf * 0.6 ? 2 : 1);
  }

  _flushShadowMap(ctx, geom, theme, acc, shadowOpts);
}

export function drawRockMiddayShadow(ctx, geom, theme, rx, ry, w, h, ridgeX, seed, shadowOpts = {}) {
  if (shadowOpts.enabled === false) return;
  const acc = new Map();
  const baseY = ry;
  const radX = Math.max(4, w * 0.50);
  const radY = Math.max(2, w * 0.22);
  const skewX = ridgeX * 0.15;

  for (let y = Math.floor(baseY - radY - 1); y <= Math.ceil(baseY + radY + 1); y++) {
    for (let x = Math.floor(rx - radX - 2); x <= Math.ceil(rx + radX + 2); x++) {
      const dx = (x - (rx + skewX * 0.2)) / Math.max(1.0, radX);
      const dy = (y - baseY) / Math.max(1.0, radY);
      const ang = Math.atan2(dy, dx);
      const facet = 0.08 * Math.cos(ang * 3.0 + seed * 0.7) + 0.05 * Math.sin(ang * 5.0 - seed);
      const d = Math.hypot(dx, dy) - facet;
      if (d > 0.94) continue;
      _bumpShadow(acc, x, y, d < 0.58 ? 4 : d < 0.82 ? 2 : 1);
    }
  }

  _flushShadowMap(ctx, geom, theme, acc, shadowOpts);
}

export function drawTwigMiddayShadow(ctx, geom, theme, segments = [], shadowOpts = {}) {
  if (shadowOpts.enabled === false) return;
  const acc = new Map();
  segments.forEach(([x0, y0, x1, y1, weight = 1]) => {
    _bumpShadowLine(acc, x0, y0, x1, y1, weight);
  });
  _flushShadowMap(ctx, geom, theme, acc, shadowOpts);
}

export function drawReedMiddayShadow(ctx, geom, theme, rx, ry, clumpH, seed, shadowOpts = {}) {
  if (shadowOpts.enabled === false) return;
  const acc = new Map();
  const baseY = ry;

  for (let b = 0; b < 7; b++) {
    const ox = (b - 3) * 2;
    const curveDir = b < 3 ? -1 : (b > 3 ? 1 : (hash2D(seed + b, 409) > 0.5 ? 1 : -1));
    const spread = Math.abs(b - 3) === 0 ? 1 : 2;
    _bumpShadow(acc, rx + ox, baseY, 2);
    _bumpShadow(acc, rx + ox + curveDir * spread, baseY + 1, 1);
  }
  for (let dx = -4; dx <= 4; dx++) {
    _bumpShadow(acc, rx + dx, baseY, Math.abs(dx) <= 2 ? 2 : 1);
  }

  _flushShadowMap(ctx, geom, theme, acc, shadowOpts);
}

export function drawDesertTreeMiddayShadow(ctx, geom, theme, rx, ry, H, scale, seed, branches = [], pads = [], shadowOpts = {}) {
  if (shadowOpts.enabled === false) return;
  const acc = new Map();
  const baseY = ry + 1;
  const coreRx = Math.max(7, Math.round(11.5 * scale));
  const coreRy = Math.max(3, Math.round(5.2 * scale));
  for (let dy = -coreRy; dy <= coreRy; dy++) {
    for (let dx = -coreRx; dx <= coreRx; dx++) {
      const d = (dx * dx) / (coreRx * coreRx) + (dy * dy) / (coreRy * coreRy);
      if (d <= 1.0) _bumpShadow(acc, rx + dx, baseY + dy, d < 0.55 ? 4 : 3);
    }
  }
  branches.forEach((br) => {
    if (!br.castShadow) return;
    for (let i = 0; i < br.pts.length; i += 2) {
      const p = br.pts[i];
      const sx = rx + (p.x - rx) * 0.96;
      const sy = baseY + (p.x - rx) * 0.04 + (ry - p.y) * 0.05;
      _bumpShadow(acc, sx, sy, p.w > 1.8 ? 3 : p.w > 0.9 ? 2 : 1);
      if (p.w > 2.2) _bumpShadow(acc, sx, sy + 1, 2);
    }
  });
  pads.forEach((p, idx) => {
    const scx = rx + (p.cx - rx) * 0.98;
    const scy = baseY + (p.cx - rx) * 0.05 + ((ry - p.cy) / Math.max(1, H) - 0.58) * 14 * scale;
    const srx = p.rx * 1.06;
    const sry = Math.max(3.8, p.ry * 0.68);
    const lSeed = idx * 1.91 + seed * 0.13;
    for (let y = Math.floor(scy - sry - 2); y <= Math.ceil(scy + sry + 2); y++) {
      for (let x = Math.floor(scx - srx - 2); x <= Math.ceil(scx + srx + 2); x++) {
        const dx = (x - scx) / Math.max(1.0, srx), dy = (y - scy) / Math.max(1.0, sry);
        const ang = Math.atan2(dy, dx);
        const d = Math.hypot(dx, dy) - (0.20 * Math.sin(ang * 5.0 + lSeed) + 0.12 * Math.cos(ang * 9.0 - lSeed));
        const hv = hash2D(x * 1.9 + lSeed * 7, y * 1.9 - lSeed * 5);
        if (d > 0.95 + (hv - 0.5) * 0.22) continue;
        if (d > 0.34 && smoothNoise(x + seed * 2, y * 1.7 - seed, 6.2) > 0.74) continue;
        if (d > 0.68 && hv > 0.76) continue;
        _bumpShadow(acc, x, y, d < 0.44 ? 2 : 1);
      }
    }
  });
  for (const [key, hits] of Array.from(acc.entries())) {
    if (hits >= 4) continue;
    const comma = key.indexOf(",");
    const ix = Number(key.slice(0, comma)), iy = Number(key.slice(comma + 1));
    if (Math.hypot((ix - rx) / Math.max(1, coreRx * 1.3), (iy - baseY) / Math.max(1, coreRy * 1.3)) < 1.0) continue;
    if (smoothNoise(ix + seed * 5, iy * 1.8 + 29, 6.8) > 0.84) acc.delete(key);
  }
  _flushShadowMap(ctx, geom, theme, acc, shadowOpts);
}
