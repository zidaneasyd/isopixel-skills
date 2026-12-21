/**
 * objects/dry-twig.js
 * Ranting kering pixel-art (varian: "fallen" | "cluster" | "upright").
 * Palet: theme.twig (highlight, mid, bark, deep).
 */
import { toRgb } from "../scripts/noise-and-dither.js";
import { insideTopDiamond } from "../scripts/iso-ground-builder.js";

export function plotPixelLine(ctx, geom, x0, y0, x1, y1, color, thickness = 1) {
  let ix0 = Math.round(x0), iy0 = Math.round(y0);
  const ix1 = Math.round(x1), iy1 = Math.round(y1);
  const dx = Math.abs(ix1 - ix0), sx = ix0 < ix1 ? 1 : -1;
  const dy = -Math.abs(iy1 - iy0), sy = iy0 < iy1 ? 1 : -1;
  let err = dx + dy;
  ctx.fillStyle = toRgb(color);
  while (true) {
    if (insideTopDiamond(geom, ix0, iy0)) {
      ctx.fillRect(ix0, iy0, thickness, 1);
    }
    if (ix0 === ix1 && iy0 === iy1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; ix0 += sx; }
    if (e2 <= dx) { err += dx; iy0 += sy; }
  }
}

export function drawDryTwig(ctx, geom, theme, bx, by, size = 18, variant = "fallen", seed = 901, shadowOpts = {}, { rng, drawShadow }) {
  const rx = Math.round(bx);
  const ry = Math.round(by);
  const r = rng(seed);
  const flip = r() > 0.5 ? 1 : -1;
  const tPal = theme.twig;

  if (variant === "upright") {
    const h = Math.max(12, Math.round(size));
    drawShadow(ctx, geom, theme, rx, ry, Math.round(h * 0.85), {
      backRows: 2, frontRows: 4, mode: "default", ...shadowOpts
    });
    const topX = rx + flip * Math.round(2 + r() * 3);
    const topY = ry - h;
    const midX = rx + flip * Math.round(1 + r() * 1.5);
    const midY = ry - Math.round(h * 0.52);

    plotPixelLine(ctx, geom, rx, ry - 1, midX, midY, tPal.deep, 2);
    plotPixelLine(ctx, geom, rx, ry - 1, midX, midY, tPal.bark, 1);
    plotPixelLine(ctx, geom, midX, midY, topX, topY, tPal.mid, 1);
    plotPixelLine(ctx, geom, rx - 1, ry - 2, midX - 1, midY, tPal.highlight, 1);

    const forkStartY = ry - Math.round(h * (0.45 + r() * 0.16));
    const forkStartX = rx + flip;
    const forkEndX = forkStartX - flip * Math.round(5 + r() * 4);
    const forkEndY = forkStartY - Math.round(5 + r() * 4);
    plotPixelLine(ctx, geom, forkStartX, forkStartY, forkEndX, forkEndY, tPal.bark, 1);
    plotPixelLine(ctx, geom, forkStartX, forkStartY - 1, forkEndX, forkEndY - 1, tPal.highlight, 1);

    const subX = midX + flip * Math.round(4 + r() * 3);
    const subY = midY - Math.round(4 + r() * 3);
    plotPixelLine(ctx, geom, midX, midY - 1, subX, subY, tPal.mid, 1);

    if (insideTopDiamond(geom, topX, topY)) {
      ctx.fillStyle = toRgb(tPal.highlight);
      ctx.fillRect(topX, topY, 1, 1);
    }
    return;
  }

  const span = Math.max(12, Math.round(size));
  drawShadow(ctx, geom, theme, rx, ry + 1, span + 2, {
    backRows: 1, frontRows: 2, soft: true, ...shadowOpts
  });

  const xA = rx - Math.round(span * 0.5) * flip;
  const yA = ry + Math.round(span * 0.18);
  const xB = rx + Math.round(span * 0.5) * flip;
  const yB = ry - Math.round(span * 0.22);

  plotPixelLine(ctx, geom, xA, yA + 1, xB, yB + 1, tPal.deep, 1);
  plotPixelLine(ctx, geom, xA, yA, xB, yB, tPal.bark, 1);
  plotPixelLine(ctx, geom, xA + flip, yA - 1, xB - flip, yB - 1, tPal.mid, 1);
  plotPixelLine(ctx, geom, xA + flip * 2, yA - 1, rx + flip * 2, ry - 1, tPal.highlight, 1);

  const fx0 = rx + flip * Math.round(span * 0.08);
  const fy0 = ry - Math.round(span * 0.04);
  const fx1 = fx0 + flip * Math.round(4 + r() * 3);
  const fy1 = fy0 - Math.round(4 + r() * 2);
  plotPixelLine(ctx, geom, fx0, fy0, fx1, fy1, tPal.bark, 1);
  plotPixelLine(ctx, geom, fx0, fy0 - 1, fx1 - flip, fy1, tPal.highlight, 1);

  const sx0 = rx - flip * Math.round(span * 0.18);
  const sy0 = ry + Math.round(span * 0.06);
  const sx1 = sx0 - flip * Math.round(2 + r() * 2);
  const sy1 = sy0 - Math.round(3 + r() * 2);
  plotPixelLine(ctx, geom, sx0, sy0, sx1, sy1, tPal.mid, 1);

  if (variant === "cluster") {
    const cx0 = rx - Math.round(span * 0.28) * flip;
    const cy0 = ry - Math.round(span * 0.12);
    const cx1 = rx + Math.round(span * 0.30) * flip;
    const cy1 = ry + Math.round(span * 0.16);
    plotPixelLine(ctx, geom, cx0, cy0 + 1, cx1, cy1 + 1, tPal.deep, 1);
    plotPixelLine(ctx, geom, cx0, cy0, cx1, cy1, tPal.bark, 1);
    plotPixelLine(ctx, geom, cx0, cy0 - 1, Math.round((cx0 + cx1) * 0.5), Math.round((cy0 + cy1) * 0.5) - 1, tPal.highlight, 1);
  }
}
