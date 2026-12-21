/**
 * objects/rock.js
 * Batu berfaset asimetris dengan puncak terang dan garis retakan.
 */
import { hash2D, toRgb } from "../scripts/noise-and-dither.js";

export function drawRock(ctx, geom, theme, bx, by, rockW, rockH, seed, shadowOpts = {}, drawShadow) {
  const w = Math.max(12, Math.min(28, Math.round(rockW)));
  const h = Math.max(9, Math.min(22, Math.round(rockH)));
  const rx = Math.round(bx);
  const ry = Math.round(by);

  drawShadow(ctx, geom, theme, rx, ry, w + 2, { backRows: 3, frontRows: 6, mode: "default", ...shadowOpts });

  const ridgeX = Math.round((hash2D(seed, 701) - 0.5) * (w * 0.24));
  const crackX = Math.round((hash2D(seed, 709) - 0.5) * (w * 0.30));
  const crackStart = Math.max(2, Math.floor(h * 0.24));
  const crackEnd = Math.max(crackStart + 2, Math.floor(h * 0.72));

  for (let dy = 0; dy < h; dy++) {
    const py = ry - 1 - dy;
    const progress = dy / Math.max(1, h - 1);
    const arch = Math.pow(Math.cos(Math.min(1, progress * 0.95) * Math.PI * 0.46), 0.78);
    const facetStep = Math.sin(progress * Math.PI * 2.2 + seed) * 1.1;
    const rowHalfW = Math.max(2, Math.round((w * 0.5) * arch + facetStep));

    for (let dx = -rowHalfW; dx <= rowHalfW; dx++) {
      const px = rx + dx;
      const xNorm = (dx - ridgeX * progress) / Math.max(1, rowHalfW);
      const grain = hash2D(seed + px * 19, py * 37);
      const isCrack =
        dy >= crackStart &&
        dy <= crackEnd &&
        dx === crackX + Math.round((dy - crackStart) * 0.35);

      let rgb;
      if (dy === 0 || (dy === 1 && grain > 0.45)) rgb = theme.rock.base;
      else if (isCrack) rgb = theme.rock.crack;
      else if (progress > 0.76 && xNorm < 0.20) rgb = theme.rock.topLight;
      else if (progress > 0.52 && xNorm < -0.05) rgb = grain > 0.18 ? theme.rock.highlight : theme.rock.mid;
      else if (xNorm > 0.28 || progress < 0.28) rgb = grain > 0.22 ? theme.rock.shade : theme.rock.base;
      else rgb = grain > 0.82 ? theme.rock.highlight : theme.rock.mid;

      ctx.fillStyle = toRgb(rgb);
      ctx.fillRect(px, py, 1, 1);
    }
  }
}
