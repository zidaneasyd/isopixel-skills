/**
 * objects/cactus.js
 * Kaktus gurun prosedural berbasis seed & Bayer 4x4 dithering:
 * - drawSaguaroCactus (batang melengkung organik, 1..4 lengan U-bend, duri & bunga)
 * - drawCandelabraCactus (rumpun multi-batang rendah bercabang)
 * - drawBarrelCactus (barrel berusuk + anakan & mahkota duri keemasan)
 * - drawAgaveRosette (roset sukulen berdaun runcing)
 * Seluruh warna dibaca dari THEME.cactus dan THEME.shadow.
 */
import { toRgb, getBayerThreshold } from "../scripts/noise-and-dither.js";
import { _bumpShadow, _flushShadowMap } from "../scripts/iso-shadow-system.js";

function _rng(seed) {
  let st = (seed >>> 0) || 1;
  return () => {
    st = (st + 0x6D2B79F5) >>> 0;
    let t = Math.imul(st ^ (st >>> 15), 1 | st);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function _shadeCactusPixel(c, x, y, nx, ribVal, isRimLeft, isRimRight, isTop) {
  const bayer = getBayerThreshold(x, y) - 0.5;
  const lit = (1 - nx) * 0.62 + ribVal * 0.28 + (isTop ? 0.16 : 0) + bayer * 0.22;
  if (isRimRight) return lit > 0.36 ? c.groove : c.deep;
  if (isRimLeft) return lit > 0.64 ? c.highlight : c.light;
  if (ribVal < -0.58) return lit > 0.48 ? c.mid : c.groove;
  if (lit > 0.72) return c.highlight;
  if (lit > 0.48) return c.light;
  if (lit > 0.24) return c.mid;
  if (lit > 0.08) return c.groove;
  return c.deep;
}

function _drawOrganicColumn(c, pts, dot, spineStep = 5, hasBloom = false) {
  const n = pts.length;
  if (n < 2) return;
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const ix = Math.round(p.x), iy = Math.round(p.y);
    const hw = Math.max(1, Math.round(p.r));
    const isCap = i >= n - Math.max(2, Math.round(hw * 0.85));
    for (let dx = -hw; dx <= hw; dx++) {
      const nx = (dx + hw) / Math.max(1, hw * 2);
      const ribPhase = (dx / Math.max(1, hw)) * Math.PI * (hw >= 4 ? 2.5 : 1.75) + (p.ribShift || 0);
      const ribVal = Math.cos(ribPhase);
      dot(ix + dx, iy, _shadeCactusPixel(c, ix + dx, iy, nx, ribVal, dx === -hw, dx === hw, isCap));
    }
    if (i > 1 && i < n - 1 && i % spineStep === (p.spinePhase || 1)) {
      dot(ix - hw - 1, iy, c.spine);
      if ((i + ix) % 2 === 0) dot(ix + hw + 1, iy, c.spine);
      if (hw >= 3) dot(ix + Math.round((p.ribShift || 0) * 0.6), iy, c.spine);
    }
  }
  const tip = pts[n - 1];
  const tx = Math.round(tip.x), ty = Math.round(tip.y);
  const tw = Math.max(1, Math.round(tip.r));
  for (let dx = -tw + 1; dx <= tw - 1; dx++) dot(tx + dx, ty - 1, dx <= 0 ? c.highlight : c.light);
  dot(tx - 1, ty - 2, c.spine);
  dot(tx + 1, ty - 2, c.spine);
  if (hasBloom && c.bloom) {
    dot(tx, ty - 2, c.bloom);
    dot(tx - 1, ty - 3, c.crown);
    dot(tx + 1, ty - 3, c.bloom);
    dot(tx, ty - 3, c.crown);
  }
}

function _buildArmPoints(x0, y0, side, outSpan, upH, baseR, leanX, wobbleSeed) {
  const pts = [];
  const elbowSteps = Math.max(10, Math.round(outSpan * 1.4));
  let endX = x0, endY = y0;
  for (let i = 0; i <= elbowSteps; i++) {
    const u = i / elbowSteps;
    const ex = x0 + side * outSpan * Math.sin(u * Math.PI * 0.52);
    const ey = y0 + Math.sin(u * Math.PI) * 3.2 - Math.pow(u, 2.2) * 5.0;
    pts.push({ x: ex, y: ey, r: baseR * (0.86 + 0.16 * Math.sin(u * Math.PI)), ribShift: side * 0.35, spinePhase: 1 });
    endX = ex; endY = ey;
  }
  const upSteps = Math.max(8, Math.round(upH));
  for (let i = 1; i <= upSteps; i++) {
    const u = i / upSteps;
    const ux = endX + Math.sin(u * Math.PI * 1.3 + wobbleSeed) * 1.35 + leanX * u;
    const uy = endY - u * upH;
    const capTaper = u > 0.80 ? Math.sqrt(Math.max(0.18, 1 - Math.pow((u - 0.80) / 0.20, 2))) : 1.0;
    pts.push({ x: ux, y: uy, r: Math.max(1.2, baseR * (0.94 + 0.14 * Math.sin(u * Math.PI)) * capTaper), ribShift: side * 0.25 + u * 0.4, spinePhase: 2 });
  }
  return pts;
}

export function drawSaguaroCactus(ctx, geom, theme, bx, by, options = {}, shadowOpts = {}) {
  const seed = options.seed ?? 3101;
  const scale = options.scale ?? 1.0;
  const r = _rng(seed);
  const c = theme.cactus;
  const rx = Math.round(bx), ry = Math.round(by);
  const h = Math.round((42 + r() * 26) * scale);
  const baseHW = Math.max(3, (4.0 + r() * 1.35) * scale);
  const lean = (r() - 0.5) * 6.5 * scale;
  const bendAmp = (r() - 0.5) * 3.8 * scale;
  const flip = r() < 0.5 ? -1 : 1;
  const dot = (x, y, col) => { ctx.fillStyle = toRgb(col); ctx.fillRect(Math.round(x), Math.round(y), 1, 1); };

  const trunkPts = [];
  for (let i = 0; i <= h; i++) {
    const u = i / Math.max(1, h);
    const belly = 1.0 + 0.12 * Math.sin(u * Math.PI) - (u < 0.12 ? (0.12 - u) * 0.9 : 0);
    const capTaper = u > 0.88 ? Math.sqrt(Math.max(0.14, 1 - Math.pow((u - 0.88) / 0.12, 2))) : 1.0;
    trunkPts.push({ x: rx + lean * Math.pow(u, 1.3) + Math.sin(u * Math.PI * 1.65) * bendAmp, y: ry - i, r: Math.max(1.4, baseHW * belly * capTaper), ribShift: Math.sin(u * 2.2) * 0.25, spinePhase: 1 });
  }

  const armCount = 1 + (r() > 0.20 ? 1 : 0) + (r() > 0.58 ? 1 : 0) + (r() > 0.82 ? 1 : 0);
  const arms = [];
  for (let i = 0; i < armCount; i++) {
    const side = i % 2 === 0 ? flip : -flip;
    const frac = i === 0 ? 0.26 + r() * 0.16 : i === 1 ? 0.38 + r() * 0.18 : i === 2 ? 0.52 + r() * 0.18 : 0.64 + r() * 0.14;
    const anchor = trunkPts[Math.max(3, Math.min(h - 6, Math.round(h * frac)))];
    const pts = _buildArmPoints(anchor.x + side * anchor.r * 0.45, anchor.y, side, (6.8 + r() * 5.2) * scale, (11 + r() * 14) * scale, Math.max(1.8, anchor.r * (0.64 + r() * 0.16)), side * (r() * 2.4 - 0.9), seed * 0.01 + i * 2.1);
    arms.push({ pts, side, hasBloom: r() > 0.72, drawFront: i === armCount - 1 && r() > 0.55 });
  }

  if (shadowOpts.enabled !== false) {
    const acc = new Map();
    const baseW = Math.round(baseHW + 2.5);
    for (let dy = -2; dy <= 2; dy++) for (let dx = -baseW; dx <= baseW; dx++) {
      if ((dx * dx) / (baseW * baseW) + (dy * dy) / 4.2 <= 1.0) _bumpShadow(acc, rx + dx, ry + dy + 1, Math.abs(dx) <= baseHW * 0.7 ? 4 : 2);
    }
    arms.forEach((a) => a.pts.forEach((p, i) => { if (i % 2 === 0) { const sx = rx + (p.x - rx) * 0.92; const sy = ry + 1 + (ry - p.y) * 0.05 + a.side * 0.6; _bumpShadow(acc, sx, sy, i < a.pts.length * 0.6 ? 2 : 1); _bumpShadow(acc, sx, sy + 1, 1); } }));
    _flushShadowMap(ctx, geom, theme, acc, shadowOpts);
  }

  arms.filter((a) => !a.drawFront).forEach((a) => _drawOrganicColumn(c, a.pts, dot, 4, a.hasBloom));
  _drawOrganicColumn(c, trunkPts, dot, 4, r() > 0.68);
  arms.filter((a) => a.drawFront).forEach((a) => _drawOrganicColumn(c, a.pts, dot, 4, a.hasBloom));
}

export function drawCandelabraCactus(ctx, geom, theme, bx, by, options = {}, shadowOpts = {}) {
  const seed = options.seed ?? 4201;
  const scale = options.scale ?? 1.0;
  const r = _rng(seed);
  const c = theme.cactus;
  const rx = Math.round(bx), ry = Math.round(by);
  const stems = 2 + (r() > 0.35 ? 1 : 0);
  const dot = (x, y, col) => { ctx.fillStyle = toRgb(col); ctx.fillRect(Math.round(x), Math.round(y), 1, 1); };
  const stemList = [];
  for (let s = 0; s < stems; s++) {
    const spread = s === 0 ? 0 : (s === 1 ? -1 : 1) * (4.5 + r() * 4.5) * scale;
    const sh = Math.round((s === 0 ? 28 + r() * 14 : 18 + r() * 14) * scale);
    const sr = Math.max(2.2, (s === 0 ? 3.5 + r() * 0.9 : 2.7 + r() * 0.8) * scale);
    const pts = [];
    for (let i = 0; i <= sh; i++) {
      const u = i / Math.max(1, sh);
      const cap = u > 0.84 ? Math.sqrt(Math.max(0.18, 1 - Math.pow((u - 0.84) / 0.16, 2))) : 1.0;
      pts.push({ x: rx + spread * Math.sin(u * Math.PI * 0.62) + Math.sin(u * 4.2 + s) * 0.9, y: ry - i + (s === 0 ? 0 : 1), r: Math.max(1.3, sr * (0.9 + 0.18 * Math.sin(u * Math.PI)) * cap), ribShift: s * 0.6, spinePhase: (s % 2) + 1 });
    }
    stemList.push({ pts, hasBloom: r() > 0.62, depthOrder: s === 0 ? 1 : (s === 1 ? 0 : 2) });
  }
  if (shadowOpts.enabled !== false) {
    const acc = new Map();
    stemList.forEach((st) => st.pts.forEach((p, idx) => { if (idx % 3 === 0) { const sx = rx + (p.x - rx) * 0.95; _bumpShadow(acc, sx, ry + 1, 2); _bumpShadow(acc, sx - 1, ry + 2, 1); _bumpShadow(acc, sx + 1, ry + 2, 1); } }));
    _flushShadowMap(ctx, geom, theme, acc, shadowOpts);
  }
  stemList.sort((a, b) => a.depthOrder - b.depthOrder).forEach((st) => _drawOrganicColumn(c, st.pts, dot, 4, st.hasBloom));
}

export function drawBarrelCactus(ctx, geom, theme, bx, by, options = {}, shadowOpts = {}) {
  const seed = options.seed ?? 3901;
  const scale = options.scale ?? 1.0;
  const r = _rng(seed);
  const c = theme.cactus;
  const rx = Math.round(bx), ry = Math.round(by);
  const dot = (x, y, col) => { ctx.fillStyle = toRgb(col); ctx.fillRect(Math.round(x), Math.round(y), 1, 1); };
  const globes = [{ ox: 0, oy: 0, h: Math.round((14 + r() * 7) * scale), hw: Math.max(5, Math.round((6.2 + r() * 2.2) * scale)) }];
  const pupCount = r() > 0.30 ? (r() > 0.65 ? 2 : 1) : 0;
  for (let i = 0; i < pupCount; i++) {
    const side = i === 0 ? (r() < 0.5 ? -1 : 1) : -Math.sign(globes[1].ox || 1);
    globes.push({ ox: Math.round(side * (globes[0].hw + 2 + r() * 3)), oy: Math.round((r() - 0.3) * 3), h: Math.round(globes[0].h * (0.48 + r() * 0.22)), hw: Math.max(3, Math.round(globes[0].hw * (0.46 + r() * 0.20))) });
  }
  if (shadowOpts.enabled !== false) {
    const acc = new Map();
    globes.forEach((g) => {
      const gx = rx + g.ox, gy = ry + g.oy;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -g.hw - 1; dx <= g.hw + 1; dx++) {
        if ((dx * dx) / Math.pow(g.hw + 1.2, 2) + (dy * dy) / 5.2 <= 1.0) _bumpShadow(acc, gx + dx, gy + dy + 1, Math.abs(dx) < g.hw * 0.65 ? 4 : 2);
      }
    });
    _flushShadowMap(ctx, geom, theme, acc, shadowOpts);
  }
  globes.sort((a, b) => a.oy - b.oy).forEach((g) => {
    const gx = rx + g.ox, gy = ry + g.oy;
    for (let dy = 0; dy < g.h; dy++) {
      const y = gy - dy;
      const t = dy / Math.max(1, g.h - 1);
      const rowHW = Math.max(2, Math.round(g.hw * (0.70 + 0.35 * Math.sin(Math.min(1, t * 0.90 + 0.10) * Math.PI * 0.90))));
      for (let dx = -rowHW; dx <= rowHW; dx++) {
        const nx = (dx + rowHW) / Math.max(1, rowHW * 2);
        const rib = Math.cos((dx / Math.max(1, rowHW)) * Math.PI * (g.hw >= 6 ? 3.5 : 2.5));
        const col = (t > 0.85 && Math.abs(dx) <= rowHW * 0.62) ? ((dx + dy) % 2 === 0 ? c.crown : c.spine) : _shadeCactusPixel(c, gx + dx, y, nx, rib, dx === -rowHW, dx === rowHW, t > 0.72);
        dot(gx + dx, y, col);
      }
      if (dy % 3 === 1 && dy > 1 && dy < g.h - 2) { dot(gx - rowHW - 1, y, c.spine); dot(gx + rowHW + 1, y, c.spine); }
    }
    dot(gx - 1, gy - g.h, c.spine); dot(gx + 1, gy - g.h, c.crown);
  });
}

export function drawAgaveRosette(ctx, geom, theme, bx, by, options = {}, shadowOpts = {}) {
  const seed = options.seed ?? 4801;
  const scale = options.scale ?? 1.24;
  const r = _rng(seed);
  const c = theme.cactus;
  const rx = Math.round(bx), ry = Math.round(by);
  const bladeCount = 11 + Math.floor(r() * 4);
  const dot = (x, y, col) => { ctx.fillStyle = toRgb(col); ctx.fillRect(Math.round(x), Math.round(y), 1, 1); };
  const blades = [];
  for (let i = 0; i < bladeCount; i++) {
    const ang = (i / bladeCount) * Math.PI * 2 + (r() - 0.5) * 0.25;
    blades.push({ ang, len: (13 + r() * 9) * scale, arch: (8 + r() * 8) * scale, depth: Math.sin(ang) });
  }
  if (shadowOpts.enabled !== false) {
    const acc = new Map();
    blades.forEach((b) => { for (let s = 0; s <= 10; s++) { const u = s / 10; _bumpShadow(acc, rx + Math.cos(b.ang) * b.len * u, ry + Math.sin(b.ang) * b.len * 0.52 * u + 1, u < 0.6 ? 3 : 1); } });
    _flushShadowMap(ctx, geom, theme, acc, shadowOpts);
  }
  blades.sort((a, b) => a.depth - b.depth).forEach((b) => {
    const steps = Math.max(8, Math.round(b.len));
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      const px = rx + Math.cos(b.ang) * b.len * u;
      const py = ry + Math.sin(b.ang) * b.len * 0.52 * u - Math.sin(u * Math.PI * 0.85) * b.arch * 0.65 - u * b.arch * 0.35;
      dot(px, py, u > 0.88 ? c.spine : u > 0.62 ? (Math.cos(b.ang) < 0 ? c.highlight : c.light) : u > 0.28 ? c.mid : c.deep);
      if (u < 0.7) dot(px, py + 1, c.groove);
    }
  });
}
