/**
 * objects/pickerelweed.js
 * Tanaman tepi danau pickerelweed (Pontederia cordata): tangkai hijau tegak,
 * daun lebar mengilap di pangkal, dan rangkaian bunga ungu rapat dengan pucuk kuncup gelap.
 * Palet: theme.pickerelweed (leafDark, leafMid, leafLight, stem, purpleDark, purpleMid, purpleLight, tip).
 */
import { hash2D, toRgb } from "../scripts/noise-and-dither.js";

function _rng(seed) {
  let st = (seed >>> 0) || 1;
  return () => {
    st = (st + 0x6D2B79F5) >>> 0;
    let t = Math.imul(st ^ (st >>> 15), 1 | st);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function drawPickerelweed(ctx, theme, bx, by, seed = 8101, scale = 1.0) {
  const r = _rng(seed);
  const p = theme.pickerelweed;
  const rx = Math.round(bx);
  const ry = Math.round(by);
  const h = Math.round((13 + r() * 8) * scale);
  const lean = (r() - 0.5) * 2.4;

  const dot = (x, y, col) => {
    ctx.fillStyle = toRgb(col);
    ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
  };

  if (theme.water) {
    dot(rx - 1, ry, theme.water.deep);
    dot(rx, ry, theme.water.abyss);
    dot(rx + 1, ry, theme.water.deep);
  }

  const leafCount = 2 + (r() > 0.45 ? 1 : 0);
  for (let l = 0; l < leafCount; l++) {
    const dir = l === 0 ? -1 : l === 1 ? 1 : (r() > 0.5 ? 1 : -1);
    const lh = Math.round((6 + r() * 5) * scale);
    for (let k = 0; k < lh; k++) {
      const u = k / Math.max(1, lh - 1);
      const lx = rx + dir * (1 + u * (3.2 + r() * 0.8));
      const ly = ry - k;
      dot(lx, ly, u > 0.65 ? p.leafLight : u > 0.25 ? p.leafMid : p.leafDark);
      if (u > 0.2 && u < 0.72) dot(lx + dir, ly, p.leafMid);
    }
  }

  let topX = rx, topY = ry - h;
  for (let k = 0; k <= h; k++) {
    const u = k / Math.max(1, h);
    const sx = rx + lean * u * u;
    const sy = ry - k;
    dot(sx, sy, u < 0.35 ? p.leafDark : p.stem);
    if (k === h) { topX = sx; topY = sy; }
  }

  const spikeH = Math.max(5, Math.round(h * 0.46));
  for (let k = 0; k < spikeH; k++) {
    const u = k / Math.max(1, spikeH - 1);
    const sy = Math.round(topY + spikeH - 1 - k);
    const sx = Math.round(topX - (spikeH - 1 - k) * (lean / Math.max(1, h)));
    if (u > 0.86) {
      dot(sx, sy, p.tip);
      continue;
    }
    const halfW = u < 0.15 ? 1 : u > 0.68 ? 1 : (r() > 0.28 ? 2 : 1);
    for (let dx = -halfW; dx <= halfW; dx++) {
      const roll = hash2D(seed + dx * 17, sy * 23 + k);
      const col = dx < 0 || roll > 0.68 ? p.purpleLight
                : dx > 0 && roll < 0.38 ? p.purpleDark
                : p.purpleMid;
      if (Math.abs(dx) === halfW && roll < 0.28) continue;
      dot(sx + dx, sy, col);
    }
  }
}
