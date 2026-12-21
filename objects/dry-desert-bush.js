/**
 * objects/dry-desert-bush.js
 * Semak kering gurun besar:
 * - variant "tussock": rumpun jerami keemasan (~22..32px tinggi)
 * - variant "scrub": semak ranting kering bercabang (~22..28px tinggi)
 * Seluruh warna dibaca dari THEME.dryBush dan THEME.shadow.
 */
import { hash2D, toRgb } from "../scripts/noise-and-dither.js";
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

export function drawDryDesertBush(ctx, geom, theme, bx, by, options = {}, shadowOpts = {}) {
  const seed = options.seed ?? 9101;
  const variant = options.variant ?? "tussock";
  const scale = options.scale ?? 1.0;
  const r = _rng(seed);
  const d = theme.dryBush;
  const rx = Math.round(bx), ry = Math.round(by);
  const dot = (x, y, col) => { ctx.fillStyle = toRgb(col); ctx.fillRect(Math.round(x), Math.round(y), 1, 1); };
  const acc = new Map();
  const baseRadX = (variant === "scrub" ? 14 : 16) * scale;
  const baseRadY = (variant === "scrub" ? 6.5 : 7) * scale;
  if (shadowOpts.enabled !== false) {
    for (let dy = -Math.ceil(baseRadY); dy <= Math.ceil(baseRadY); dy++) for (let dx = -Math.ceil(baseRadX); dx <= Math.ceil(baseRadX); dx++) {
      const dist = Math.hypot(dx / baseRadX, dy / baseRadY);
      if (dist > 0.96 || (dist > 0.72 && hash2D(rx + dx * 2 + seed, ry + dy * 3) > 0.74)) continue;
      _bumpShadow(acc, rx + dx, ry + dy + 1, dist < 0.48 ? 3 : dist < 0.78 ? 2 : 1);
    }
    _flushShadowMap(ctx, geom, theme, acc, shadowOpts);
  }
  if (variant === "scrub") {
    const segs = [];
    for (let i = 0; i < 18 + Math.floor(r() * 8); i++) {
      const ang = -Math.PI * (0.06 + r() * 0.88), len = (17 + r() * 14) * scale;
      const x0 = rx + (r() - 0.5) * 10 * scale, y0 = ry + (r() - 0.5) * 2.5;
      segs.push({ x0, y0, x1: x0 + Math.cos(ang) * len * 1.12, y1: y0 + Math.sin(ang) * len * 0.92, bow: (r() - 0.5) * 7.5 * scale, hasWisp: r() > 0.22, w: i < 5 ? 1.4 : 0.8 });
    }
    segs.forEach((sg, idx) => {
      const steps = Math.max(10, Math.round(Math.hypot(sg.x1 - sg.x0, sg.y1 - sg.y0) * 1.3));
      for (let s = 0; s <= steps; s++) {
        const u = s / steps, px = sg.x0 + (sg.x1 - sg.x0) * u + Math.sin(u * Math.PI) * sg.bow, py = sg.y0 + (sg.y1 - sg.y0) * u;
        dot(px, py, u < 0.28 ? d.twigDark : u < 0.60 ? d.twigMid : u < 0.84 ? d.strawDark : d.strawMid);
        if (sg.w > 1.1 && u < 0.45) dot(px + 1, py, d.twigDark);
      }
      if (sg.hasWisp) { dot(sg.x1, sg.y1, d.strawMid); dot(sg.x1 + (idx % 2 === 0 ? 1 : -1), sg.y1 - 1, d.strawLight); dot(sg.x1 + (r() - 0.5) * 3, sg.y1 - 2, d.strawTip); }
    });
  } else {
    const blades = [];
    const nB = 30 + Math.floor(r() * 12);
    for (let i = 0; i < nB; i++) {
      const spread = (i / Math.max(1, nB - 1) - 0.5) * 2 + (r() - 0.5) * 0.28;
      blades.push({ ox: spread * 9.5 * scale, len: (17 + r() * 14) * scale * (1 - Math.abs(spread) * 0.24), lean: spread * (12 + r() * 8) * scale, depth: r() });
    }
    blades.sort((a, b) => a.depth - b.depth).forEach((bl) => {
      const steps = Math.max(10, Math.round(bl.len * 1.25));
      for (let s = 0; s <= steps; s++) {
        const u = s / steps, px = rx + bl.ox + bl.lean * Math.pow(u, 1.48), py = ry - bl.len * Math.sin(u * Math.PI * 0.64);
        dot(px, py, u < 0.18 ? d.twigDark : u < 0.42 ? d.strawDark : u < 0.68 ? d.strawMid : u < 0.86 ? d.strawLight : d.strawTip);
        if (u < 0.36 && Math.abs(bl.ox) < 7 * scale) dot(px, py + 1, d.strawDark);
      }
    });
  }
}
