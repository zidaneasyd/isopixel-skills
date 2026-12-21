/**
 * objects/bush.js
 * Semak 3-lobe dengan opsi dekorasi: "flowers" | "cherries" | null.
 */
import { hash2D, toRgb } from "../scripts/noise-and-dither.js";

export function drawBush(ctx, geom, theme, bx, by, bushH, bushW, seed, decorType = null, shadowOpts = {}, drawShadow) {
  const h = Math.min(48, Math.max(14, Math.round(bushH)));
  const w = Math.max(18, Math.round(bushW));
  const rx = Math.round(bx);
  const ry = Math.round(by);

  drawShadow(ctx, geom, theme, rx, ry, w + 4, { backRows: 3, frontRows: 6, mode: "default", ...shadowOpts });

  const lobes = [
    { ox: 0, oy: 0, lw: w, lh: h },
    { ox: -Math.round(w * 0.26), oy: -1, lw: Math.round(w * 0.68), lh: Math.round(h * 0.78) },
    { ox: Math.round(w * 0.26), oy: -1, lw: Math.round(w * 0.68), lh: Math.round(h * 0.76) }
  ];

  lobes.forEach((lobe, lIdx) => {
    const lcx = rx + lobe.ox;
    const lcy = ry + lobe.oy;
    for (let dy = 0; dy < lobe.lh; dy++) {
      const py = lcy - 1 - dy;
      const progress = dy / Math.max(1, lobe.lh - 1);
      const profile = Math.sin(Math.min(1, progress * 1.12) * Math.PI * 0.88 + 0.14);
      const jitter = (hash2D(seed + lIdx * 97 + dy * 11, 211) - 0.5) * 4;
      const rowHalfW = Math.max(2, Math.round((lobe.lw * 0.5) * profile + jitter));

      for (let dx = -rowHalfW; dx <= rowHalfW; dx++) {
        const px = lcx + dx;
        const n = hash2D(seed + lIdx * 131 + px * 17, py * 31);
        const litScore = progress * 0.65 + (-dx / Math.max(1, rowHalfW)) * 0.25 + (n - 0.5) * 0.36;

        const rgb =
          litScore > 0.67 ? theme.bush.highlight :
          litScore > 0.35 ? theme.bush.mid :
          (dy === 0 || litScore > 0.14) ? theme.bush.deep :
          theme.bush.shadow;

        ctx.fillStyle = toRgb(rgb);
        ctx.fillRect(px, py, 1, 1);
      }
    }
  });

  if (decorType === "flowers") {
    const count = 5 + Math.floor(hash2D(seed, 503) * 5);
    for (let f = 0; f < count; f++) {
      const fh = 0.22 + hash2D(seed + f * 19, 521) * 0.72;
      const fy = Math.round(ry - 3 - fh * (h - 6));
      const span = Math.max(3, Math.round(w * 0.42 * Math.sin(fh * Math.PI * 0.85 + 0.15)));
      const fx = Math.round(rx + (hash2D(seed + f * 37, 541) * 2 - 1) * span);
      ctx.fillStyle = toRgb(theme.decor.flowerPetal);
      ctx.fillRect(fx - 1, fy - 1, 3, 3);
      ctx.fillStyle = toRgb(theme.decor.flowerCore);
      ctx.fillRect(fx, fy, 1, 1);
    }
  } else if (decorType === "cherries") {
    const count = 4 + Math.floor(hash2D(seed, 601) * 5);
    for (let c = 0; c < count; c++) {
      const ch = 0.20 + hash2D(seed + c * 23, 619) * 0.70;
      const cy = Math.round(ry - 3 - ch * (h - 6));
      const span = Math.max(3, Math.round(w * 0.40 * Math.sin(ch * Math.PI * 0.85 + 0.15)));
      const cxC = Math.round(rx + (hash2D(seed + c * 41, 643) * 2 - 1) * span);
      ctx.fillStyle = toRgb(theme.decor.berryMid);
      ctx.fillRect(cxC, cy, 2, 2);
      ctx.fillStyle = toRgb(theme.decor.berryLight);
      ctx.fillRect(cxC, cy, 1, 1);
      ctx.fillStyle = toRgb(theme.decor.berryDark);
      ctx.fillRect(cxC + 1, cy + 1, 1, 1);
    }
  }
}
