/**
 * objects/cattail.js
 * Tanaman tepi danau cattail (Typha): bilah daun hijau ramping melengkung
 * dengan kepala bunga lonjong merah-cokelat beludru dan pucuk tangkai kering di atasnya.
 * Palet: theme.cattail (bladeDark, bladeMid, bladeLight, headDark, headMid, headLight, tip).
 */
import { toRgb } from "../scripts/noise-and-dither.js";

function _rng(seed) {
  let st = (seed >>> 0) || 1;
  return () => {
    st = (st + 0x6D2B79F5) >>> 0;
    let t = Math.imul(st ^ (st >>> 15), 1 | st);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function drawCattail(ctx, theme, bx, by, seed = 8601, scale = 1.0) {
  const r = _rng(seed);
  const c = theme.cattail;
  const rx = Math.round(bx);
  const ry = Math.round(by);
  const h = Math.round((20 + r() * 11) * scale);
  const lean = (r() - 0.5) * 3.0;

  const dot = (x, y, col) => {
    ctx.fillStyle = toRgb(col);
    ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
  };

  if (theme.water) {
    dot(rx - 1, ry, theme.water.deep);
    dot(rx, ry, theme.water.abyss);
    dot(rx + 1, ry, theme.water.deep);
  }

  const bladeCount = 3 + (r() > 0.4 ? 1 : 0);
  for (let b = 0; b < bladeCount; b++) {
    const dir = b % 2 === 0 ? -1 : 1;
    const bh = Math.round(h * (0.62 + r() * 0.42));
    const ox = (b - 1.5) * 1.2;
    const arch = (1.6 + r() * 2.8) * dir;
    for (let k = 0; k < bh; k++) {
      const u = k / Math.max(1, bh - 1);
      const lx = rx + ox + arch * u * u;
      const ly = ry - k;
      dot(lx, ly, u > 0.72 ? c.bladeLight : u > 0.28 ? c.bladeMid : c.bladeDark);
    }
  }

  const headTop = Math.round(ry - h * 0.80);
  const headBot = Math.round(ry - h * 0.50);
  for (let k = 0; k <= h; k++) {
    const u = k / Math.max(1, h);
    const sx = rx + lean * u * u;
    const sy = ry - k;
    dot(sx, sy, sy < headTop ? c.tip : u < 0.35 ? c.bladeDark : c.bladeMid);
  }

  for (let sy = headTop; sy <= headBot; sy++) {
    const isEnd = (sy === headTop || sy === headBot);
    const sx = Math.round(rx + lean * Math.pow((ry - sy) / Math.max(1, h), 2));
    if (isEnd) {
      dot(sx, sy, c.headDark);
    } else {
      dot(sx - 1, sy, c.headLight);
      dot(sx, sy, c.headMid);
      dot(sx + 1, sy, c.headDark);
    }
  }
}
