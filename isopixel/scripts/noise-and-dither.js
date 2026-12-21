/**
 * noise-and-dither.js
 * Utilitas noise deterministik, dithering Bayer 4x4, dan sampling tile isometrik.
 * Dipakai bersama oleh ground builder dan object factory agar hasil konsisten.
 */

export const BAYER_4X4 = [
  [ 0,  8,  2, 10],
  [12,  4, 14,  6],
  [ 3, 11,  1,  9],
  [15,  7, 13,  5]
];

/**
 * Mengembalikan nilai threshold Bayer ter-normalisasi pada rentang (0..1).
 */
export function getBayerThreshold(x, y) {
  return (BAYER_4X4[y & 3][x & 3] + 0.5) / 16;
}

/**
 * Hash integer 2D deterministik (0..1).
 * Gunakan offset bilangan prima besar saat memanggil ulang untuk fitur berbeda.
 */
export function hash2D(x, y) {
  let n = Math.imul(Math.floor(x), 374761393) + Math.imul(Math.floor(y), 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

/**
 * Value noise bilinear dengan interpolasi cubic smoothstep.
 */
export function smoothNoise(x, y, scale) {
  const fx = x / scale;
  const fy = y / scale;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = fx - x0;
  const ty = fy - y0;
  const ux = tx * tx * (3 - 2 * tx);
  const uy = ty * ty * (3 - 2 * ty);

  const a = hash2D(x0, y0);
  const b = hash2D(x0 + 1, y0);
  const c = hash2D(x0, y0 + 1);
  const d = hash2D(x0 + 1, y0 + 1);

  const top = a + (b - a) * ux;
  const bot = c + (d - c) * ux;
  return top + (bot - top) * uy;
}

/**
 * Fractional Brownian Motion (fBm) multi-oktaf untuk pola organik & domain warping.
 */
export function fbmNoise(x, y, baseScale, octaves = 3, seedX = 0, seedY = 0) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let scale = baseScale;

  for (let o = 0; o < octaves; o++) {
    sum += smoothNoise(x + seedX + o * 173, y + seedY + o * 251, scale) * amp;
    norm += amp;
    amp *= 0.5;
    scale = Math.max(2, scale * 0.5);
  }
  return sum / norm;
}

/**
 * Konversi array [r, g, b] menjadi string CSS rgb().
 */
export function toRgb(rgb) {
  return `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
}

/**
 * Sampling titik lokal di dalam satu petak isometrik (tx, ty).
 * margin menjaga agar objek tidak menempel terlalu dekat ke tepi diamond tile.
 */
export function samplePointInTile(geom, tx, ty, r1, r2, margin = 0.24) {
  const u = margin + r1 * (1 - 2 * margin);
  const v = margin + r2 * (1 - 2 * margin);
  const localX = (u - v) * geom.halfTW;
  const localY = (u + v) * geom.halfTH;
  return {
    x: Math.round(geom.cx + (tx - ty) * geom.halfTW + localX),
    y: Math.round(geom.topY + (tx + ty) * geom.halfTH + localY),
    u,
    v
  };
}

/**
 * Menghitung depth isometrik untuk painter's algorithm (urut naik: belakang -> depan).
 */
export function getIsoDepth(tx, ty, u, v) {
  return tx + ty + (u + v) * 0.5;
}
