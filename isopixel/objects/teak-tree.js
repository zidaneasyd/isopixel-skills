/**
 * objects/teak-tree.js
 * Pohon jati tinggi prosedural berbasis seed (batang lurus beralur vertikal,
 * akar banir melebar, percabangan bertingkat, dan daun lebar 5-pass berlapis).
 * Seluruh warna dibaca dari THEME.teak (H, B, M, D, S, T, U + k, b, d, e).
 */
import { toRgb, hash2D } from "../scripts/noise-and-dither.js";

function _rng(seed) {
  let st = (seed >>> 0) || 1;
  return () => {
    st = (st + 0x6D2B79F5) >>> 0;
    let t = Math.imul(st ^ (st >>> 15), 1 | st);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function drawTeakTree(ctx, geom, theme, bx, by, options = {}, shadowOpts = {}, drawShadow = null) {
  const seed = options.seed ?? 2026;
  const scale = options.scale ?? 1.0;
  const pal = theme.teak;
  const rx = Math.round(bx);
  const ry = Math.round(by);

  const r = _rng(seed);
  const H = (186 + Math.floor(r() * 24)) * scale;
  const sway = (r() - 0.5) * 5.0 * scale;
  const flip = r() < 0.5 ? -1 : 1;
  const trunkBaseHW = (5.2 + r() * 0.9) * scale;

  const dot = (x, y, key) => {
    const rgb = pal[key];
    if (!rgb) return;
    ctx.fillStyle = toRgb(rgb);
    ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
  };

  const trunkCX = (t) => rx + sway * Math.pow(t, 1.3) + Math.sin(t * Math.PI * 1.7 + seed) * scale;
  const trunkHW = (t) => {
    const flare = t < 0.16 ? 10.5 * scale * Math.pow(1.0 - Math.min(1.0, t / 0.16), 2.4) : 0.0;
    return Math.max(0.8, trunkBaseHW * (1.0 - t * 0.80) + flare);
  };

  if (drawShadow) {
    drawShadow(ctx, geom, theme, rx, ry + 2, Math.round(68 * scale), {
      backRows: Math.max(2, Math.round(5 * scale)),
      frontRows: Math.max(4, Math.round(9 * scale)),
      soft: true,
      ...shadowOpts
    });
    drawShadow(ctx, geom, theme, rx, ry + 1, Math.round(38 * scale), {
      backRows: 2,
      frontRows: Math.max(2, Math.round(4 * scale)),
      ...shadowOpts
    });
  }

  const tiers = [];
  const numTiers = 8 + (r() < 0.45 ? 1 : 0);
  for (let i = 0; i < numTiers; i++) {
    const frac = i / Math.max(1, numTiers - 1);
    const tBase = Math.max(0.15, Math.min(0.89, 0.17 + frac * 0.69 + (r() - 0.5) * 0.026));
    const env = 0.48 + 0.52 * Math.sin(Math.pow(frac, 0.76) * Math.PI * 0.92);
    const side = (i % 2 === 0 ? 1 : -1) * flip;
    const slope = 0.40 + frac * 0.34 + (r() - 0.5) * 0.12;
    const blen = (17.0 + env * 19.0) * (0.86 + r() * 0.24) * scale;
    tiers.push({ t: tBase, side, len: blen, slope, rad: (6.4 + env * 4.5 + r() * 1.4) * scale, isMain: true });

    if (r() < (frac > 0.15 ? 0.84 : 0.45)) {
      const tOpp = Math.min(0.92, tBase + 0.022 + r() * 0.028);
      const blen2 = blen * (0.60 + r() * 0.32);
      tiers.push({ t: tOpp, side: -side, len: blen2, slope: slope * (0.9 + r() * 0.25), rad: (5.6 + env * 3.8 + r() * 1.2) * scale, isMain: false });
    }
  }

  // Kubah puncak tajuk membulat
  tiers.push({ t: 0.86, side: -1, len: (15 + r() * 4) * scale, slope: 0.85, rad: 9.2 * scale, isMain: true });
  tiers.push({ t: 0.88, side:  1, len: (14 + r() * 4) * scale, slope: 0.90, rad: 8.8 * scale, isMain: true });
  tiers.push({ t: 0.92, side: -1, len: (9 + r() * 3) * scale,  slope: 1.25, rad: 8.5 * scale, isMain: true });
  tiers.push({ t: 0.93, side:  1, len: (8 + r() * 3) * scale,  slope: 1.30, rad: 8.2 * scale, isMain: true });
  tiers.push({ t: 0.96, side:  0, len: (6 + r() * 3) * scale,  slope: 1.65, rad: 10.2 * scale, isMain: true });

  const pads = [];
  for (const br of tiers) {
    const y0 = ry - br.t * H;
    const x0 = trunkCX(br.t);
    br.x0 = x0;
    br.y0 = y0;
    if (br.side === 0) {
      br.ex = x0 + (r() - 0.5) * 3 * scale;
      br.ey = y0 - br.len;
    } else {
      br.ex = x0 + br.side * br.len;
      br.ey = y0 - br.len * br.slope;
    }
    const nSub = br.isMain ? 3 : 2;
    for (let s = 0; s < nSub; s++) {
      const u = nSub > 1 ? (0.36 + (s / (nSub - 1)) * 0.64) : 0.78;
      const pcx = br.x0 + (br.ex - br.x0) * u + (r() - 0.5) * (br.side === 0 ? 6 : 4.2) * scale;
      const pcy = br.y0 + (br.ey - br.y0) * u + (r() - 0.5) * (br.side === 0 ? 4 : 3.2) * scale;
      const rad = br.rad * (0.76 + u * 0.32) * (0.88 + r() * 0.22);
      pads.push({ cx: pcx, cy: pcy, rx: rad, ry: rad * (0.66 + r() * 0.14), side: br.side, frontOv: br.t > 0.62 && s === 0 });
    }
  }

  for (const ft of [0.60, 0.74, 0.85, 0.94]) {
    const fx = trunkCX(ft) + (r() - 0.5) * 10 * scale;
    const fy = ry - ft * H + (r() - 0.5) * 6 * scale;
    const fr = (7.2 + (ft - 0.5) * 5.2 + r() * 1.8) * scale;
    pads.push({ cx: fx, cy: fy, rx: fr, ry: fr * 0.70, side: 0, frontOv: true });
  }

  const drawLeafPad = (cx, cy, radX, radY, mode, localSeed) => {
    const xMin = Math.floor(cx - radX - 3), xMax = Math.ceil(cx + radX + 3);
    const yMin = Math.floor(cy - radY - 3), yMax = Math.ceil(cy + radY + 3);
    for (let y = yMin; y <= yMax; y++) {
      for (let x = xMin; x <= xMax; x++) {
        const dx = (x - cx) / Math.max(1.0, radX);
        const dy = (y - cy) / Math.max(1.0, radY);
        const ang = Math.atan2(dy, dx);
        const lobe = 0.20 * Math.sin(ang * 5.0 + localSeed) + 0.12 * Math.cos(ang * 8.0 - localSeed * 1.3);
        const d = Math.hypot(dx, dy) - lobe;
        const hv = hash2D(x * 1.7 + localSeed * 13, y * 1.7 - localSeed * 7);
        if (mode === "back") {
          if (d <= 0.98 + (hv - 0.5) * 0.24) {
            const shade = dy * 0.55 + dx * 0.25 + (hv - 0.5) * 0.38;
            dot(x, y, shade > 0.35 ? "U" : shade > 0.05 ? "T" : "S");
          }
        } else if (mode === "mid") {
          if (d <= 0.80 + (hv - 0.5) * 0.26 && dy <= 0.52) {
            const leafWave = Math.sin((x + y * 0.6) * 0.55 + localSeed) * 0.18;
            const shade = dy * 0.6 + dx * 0.25 + leafWave + (hv - 0.5) * 0.28;
            dot(x, y, shade > 0.22 ? "S" : shade > -0.10 ? "D" : "M");
          }
        } else if (mode === "top") {
          if (d <= 0.58 + (hv - 0.5) * 0.24 && dy <= 0.10) {
            const shade = dy * 0.75 + dx * 0.42 + (hv - 0.5) * 0.25;
            dot(x, y, shade < -0.34 ? "H" : shade < -0.05 ? "B" : "M");
          }
        }
      }
    }
  };

  pads.forEach((p, idx) => drawLeafPad(p.cx, p.cy + 2.0 * scale, p.rx * 1.04, p.ry * 1.02, "back", idx * 1.37 + seed * 0.1));

  for (let y = Math.floor(ry - H * 0.90); y <= ry; y++) {
    const t = (ry - y) / H;
    const cx = trunkCX(t);
    const hw = trunkHW(t);
    const x0 = Math.round(cx - hw), x1 = Math.round(cx + hw);
    const span = Math.max(1, x1 - x0);
    for (let x = x0; x <= x1; x++) {
      const nx = (x - x0) / span;
      const ridge = Math.sin((x - cx) * 1.45 + Math.sin(y * 0.16) * 0.7) * 0.16;
      const hv = (hash2D(x, y) - 0.5) * 0.14;
      let rootGroove = 0.0;
      if (t < 0.14 && Math.cos((nx - 0.5) * 13.0) < -0.35) rootGroove = 0.30 * (1.0 - t / 0.14);
      const shade = nx + ridge + hv + rootGroove;
      dot(x, y, shade < 0.28 ? "k" : shade < 0.58 ? "b" : shade < 0.84 ? "d" : "e");
    }
  }

  const rootToes = [
    [-16, 1, "k"], [-15, 0, "k"], [-14, 0, "b"], [-13, 1, "d"],
    [-9,  1, "b"], [-8,  2, "d"], [-7,  2, "e"], [-6,  1, "b"],
    [-2,  2, "k"], [-1,  2, "b"], [0,   3, "d"], [1,   2, "b"],
    [4,   2, "d"], [5,   1, "b"], [6,   2, "e"], [9,   1, "d"],
    [11,  1, "e"], [13,  1, "d"], [15,  1, "e"], [16,  0, "d"]
  ];
  for (const [ox, oyMax, rkey] of rootToes) {
    for (let oy = 0; oy <= oyMax; oy++) dot(rx + ox * scale, ry + oy, oy === 0 ? rkey : "e");
  }

  for (const br of tiers) {
    if (br.side === 0) continue;
    const steps = Math.max(1, Math.round(Math.hypot(br.ex - br.x0, br.ey - br.y0)));
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      const bxP = br.x0 + (br.ex - br.x0) * u;
      const byP = br.y0 + (br.ey - br.y0) * u - Math.sin(u * Math.PI) * 1.5 * scale;
      dot(bxP, byP, u > 0.35 ? "d" : "b");
      if (u < 0.45 && br.isMain) dot(bxP, byP + 1, "e");
    }
  }

  pads.forEach((p, idx) => {
    const ox = p.frontOv ? 0 : p.side * 1.8 * scale;
    drawLeafPad(p.cx + ox, p.cy, p.rx * 0.96, p.ry * 0.94, "mid", idx * 1.37 + seed * 0.1);
  });
  pads.forEach((p, idx) => {
    const ox = p.frontOv ? 0 : p.side * 1.4 * scale;
    drawLeafPad(p.cx + ox - 0.8 * scale, p.cy - 1.5 * scale, p.rx * 0.90, p.ry * 0.84, "top", idx * 1.37 + seed * 0.1);
  });

  for (let ox = -18; ox <= 18; ox++) {
    if (hash2D(rx + ox, ry + seed * 2) > 0.62) {
      const oy = Math.abs(ox) < 10 ? 1 : 0;
      dot(rx + ox * scale, ry + oy, Math.abs(ox) > 9 ? "D" : "S");
      if (hash2D(rx + ox * 3, ry + 7) > 0.65) dot(rx + ox * scale, ry + oy - 1, "M");
    }
  }
}
