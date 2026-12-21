/**
 * objects/desert-tree.js
 * Pohon semak gurun (Saharan Cypress / Tarout) prosedural ~86..100px
 * (setinggi separuh pohon jati katalog ~186..210px), batang ganda tebal beralur
 * meruncing ke cabang halus, kanopi keemasan tipis, dan bayangan shadow-agent.
 * Seluruh warna dibaca dari THEME.desertTree (H,B,M,D,S,T,U + k,b,d,e).
 */
import { hash2D, fbmNoise, toRgb } from "../scripts/noise-and-dither.js";
import { drawDesertTreeMiddayShadow } from "../scripts/iso-shadow-system.js";

function _rng(seed) {
  let st = (seed >>> 0) || 1;
  return () => {
    st = (st + 0x6D2B79F5) >>> 0;
    let t = Math.imul(st ^ (st >>> 15), 1 | st);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function drawDesertShrubTree(ctx, geom, theme, bx, by, options = {}, shadowOpts = {}) {
  const seed = options.seed ?? 8101;
  const variant = options.variant ?? "vase"; // "vase" | "windswept" | "compact"
  const scale = options.scale ?? 1.0;
  const r = _rng(seed);
  const pal = theme.desertTree;
  const rx = Math.round(bx), ry = Math.round(by);
  const dot = (x, y, key) => { const rgb = pal[key]; if (!rgb) return; ctx.fillStyle = toRgb(rgb); ctx.fillRect(Math.round(x), Math.round(y), 1, 1); };

  const cfg = variant === "windswept"
    ? { H: 94 * scale,  stemCount: 3, spreadL: 34 * scale, spreadR: 52 * scale, lean: 11 * scale, baseW: 3.8 * scale }
    : variant === "compact"
    ? { H: 86 * scale,  stemCount: 4, spreadL: 40 * scale, spreadR: 38 * scale, lean: -3 * scale, baseW: 3.4 * scale }
    : { H: 100 * scale, stemCount: 3, spreadL: 46 * scale, spreadR: 44 * scale, lean: -4 * scale, baseW: 4.1 * scale };

  const branches = [];
  const pads = [];
  const traceBranch = (x0, y0, x1, y1, w0, w1, bow, layer, castShadow = true) => {
    const dist = Math.max(1, Math.hypot(x1 - x0, y1 - y0));
    const steps = Math.max(10, Math.round(dist * 1.25));
    const pts = [];
    const nx = -(y1 - y0) / dist, ny = (x1 - x0) / dist;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const b = Math.sin(u * Math.PI) * bow;
      pts.push({ x: x0 + (x1 - x0) * u + nx * b, y: y0 + (y1 - y0) * u + ny * b * 0.45, w: Math.max(0.35, w0 + (w1 - w0) * u) });
    }
    branches.push({ pts, layer, castShadow });
  };

  for (let s = 0; s < cfg.stemCount; s++) {
    const uS = cfg.stemCount === 1 ? 0 : (s / (cfg.stemCount - 1) - 0.5) * 2;
    const dir = uS === 0 ? (r() < 0.5 ? -1 : 1) : Math.sign(uS);
    const sx0 = rx + Math.round(uS * 4.5 * scale + (r() - 0.5) * 1.8);
    const sy0 = ry + Math.round((r() - 0.5) * 1.2);
    const targetSpan = uS < 0 ? cfg.spreadL * Math.abs(uS) : cfg.spreadR * Math.abs(uS);
    const forkX = sx0 + dir * (targetSpan * 0.36 + r() * 6 * scale) + cfg.lean * 0.35;
    const forkY = sy0 - cfg.H * (0.38 + r() * 0.14);
    traceBranch(sx0, sy0, forkX, forkY, cfg.baseW, cfg.baseW * 0.56, (r() - 0.5) * 6 * scale, "trunk", true);
    if (s % 2 === 0 || variant === "compact") {
      const lx = sx0 + dir * (10 + r() * 9) * scale, ly = sy0 - (18 + r() * 14) * scale;
      traceBranch(sx0, sy0 - 5 * scale, lx, ly, cfg.baseW * 0.42, 0.55, dir * 3 * scale, "mid", false);
      pads.push({ cx: lx, cy: ly - 2 * scale, rx: (13 + r() * 6) * scale, ry: (8 + r() * 4) * scale, tier: 0, isSkirt: true });
    }
    for (let b = 0; b < 3; b++) {
      const f = b - 1;
      const endX = forkX + f * (15 + r() * 9) * scale + dir * (8 + r() * 10) * scale + cfg.lean * 0.55;
      const endY = sy0 - cfg.H * (0.68 + r() * 0.28);
      traceBranch(forkX, forkY, endX, endY, cfg.baseW * 0.50, 0.95 * scale, (r() - 0.5) * 8 * scale, b === 1 ? "front" : "mid", true);
      for (let tw = 0; tw < 2; tw++) {
        const tx = endX + (f * 0.7 + dir * 0.4 + (tw === 0 ? -0.45 : 0.45)) * (8 + r() * 7) * scale;
        const ty = endY - (5 + r() * 8) * scale;
        traceBranch(endX, endY, tx, ty, 0.95 * scale, 0.35, (r() - 0.5) * 4 * scale, tw === 0 ? "front" : "mid", true);
        pads.push({ cx: (endX + tx) * 0.5, cy: (endY + ty) * 0.5 - 1 * scale, rx: (12 + r() * 6) * scale, ry: (7.5 + r() * 4) * scale, tier: 1 + tw, isSkirt: false });
      }
    }
  }
  pads.push({ cx: rx + cfg.lean * 0.65, cy: ry - cfg.H * 0.78, rx: (cfg.spreadL + cfg.spreadR) * 0.26, ry: 13 * scale, tier: 2, isSkirt: false });
  pads.push({ cx: rx - cfg.spreadL * 0.42 + cfg.lean * 0.5, cy: ry - cfg.H * 0.84, rx: 18 * scale, ry: 11 * scale, tier: 2, isSkirt: false });
  pads.push({ cx: rx + cfg.spreadR * 0.40 + cfg.lean * 0.5, cy: ry - cfg.H * 0.82, rx: 19 * scale, ry: 11 * scale, tier: 2, isSkirt: false });

  drawDesertTreeMiddayShadow(ctx, geom, theme, rx, ry, cfg.H, scale, seed, branches, pads, shadowOpts);

  const drawPadPass = (p, mode, lSeed) => {
    for (let y = Math.floor(p.cy - p.ry - 3); y <= Math.ceil(p.cy + p.ry + 3); y++) {
      for (let x = Math.floor(p.cx - p.rx - 3); x <= Math.ceil(p.cx + p.rx + 3); x++) {
        const dx = (x - p.cx) / Math.max(1.0, p.rx), dy = (y - p.cy) / Math.max(1.0, p.ry);
        const ang = Math.atan2(dy, dx);
        const d = Math.hypot(dx, dy) - (0.22 * Math.sin(ang * 6.0 + lSeed) + 0.14 * Math.cos(ang * 11.0 - lSeed * 1.3));
        const hv = hash2D(x * 1.8 + lSeed * 13, y * 1.8 - lSeed * 7);
        const n = fbmNoise(x + lSeed * 3, y * 1.3 + lSeed * 5, 5.5, 2);
        if (mode === "back" && d <= 0.96 + (hv - 0.5) * 0.26 && n * 0.72 + hv * 0.28 > 0.34) {
          const sh = dy * 0.52 + dx * 0.22 + (hv - 0.5) * 0.35; dot(x, y, sh > 0.30 ? "U" : sh > 0.02 ? "T" : "S");
        } else if (mode === "mid" && d <= 0.84 + (hv - 0.5) * 0.28 && n * 0.74 + hv * 0.26 > 0.40) {
          const sh = dy * 0.56 + dx * 0.24 + (hv - 0.5) * 0.28; dot(x, y, p.isSkirt && sh > 0.15 ? "T" : sh > 0.24 ? "S" : sh > -0.08 ? "D" : "M");
        } else if (mode === "top" && d <= 0.68 + (hv - 0.5) * 0.30 && dy <= 0.22 && n * 0.7 + hv * 0.3 > 0.44) {
          const sh = dy * 0.72 + dx * 0.36 + (hv - 0.5) * 0.24; dot(x, y, sh < -0.28 ? "H" : sh < -0.02 ? "B" : "M");
        }
      }
    }
  };
  const drawLayer = (name) => branches.filter((b) => b.layer === name).forEach((br) => br.pts.forEach((p) => {
    const hw = Math.max(0, Math.round(p.w * 0.5));
    for (let dx = -hw; dx <= hw; dx++) {
      const sh = (hw === 0 ? 0.3 : (dx + hw) / (hw * 2)) + Math.sin(dx * 1.6 + p.y * 0.18 + seed) * 0.16 + (hash2D(Math.round(p.x + dx), Math.round(p.y)) - 0.5) * 0.14;
      dot(p.x + dx, p.y, sh < 0.28 ? "k" : sh < 0.56 ? "b" : sh < 0.82 ? "d" : "e");
    }
  }));

  pads.forEach((p, i) => drawPadPass(p, "back", i * 1.43 + seed * 0.1));
  drawLayer("trunk");
  [[-10,1,"k"],[-8,1,"b"],[-6,2,"d"],[-4,2,"k"],[-1,2,"b"],[1,3,"d"],[3,2,"b"],[6,2,"e"],[8,1,"d"],[10,1,"e"]].forEach(([ox, oyMax, rk]) => {
    for (let oy = 0; oy <= oyMax; oy++) dot(rx + ox * scale, ry + oy, oy === 0 ? rk : "e");
  });
  drawLayer("mid");
  pads.forEach((p, i) => drawPadPass(p, "mid", i * 1.43 + seed * 0.1));
  drawLayer("front");
  pads.forEach((p, i) => { if (!p.isSkirt) drawPadPass({ ...p, cy: p.cy - 1.5 * scale }, "top", i * 1.43 + seed * 0.1); });
}
