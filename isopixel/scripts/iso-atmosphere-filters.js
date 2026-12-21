/**
 * scripts/iso-atmosphere-filters.js
 * Sistem warna Waktu (Pagi, Siang, Sore, Malam).
 * Filter warna piksel 1x1 statis (ImageData), tanpa blur CSS.
 */

export const TIME_FILTERS = {
  pagi: {
    label: "Pagi", icon: "sunrise", bg: "#1c2224",
    gain: [1.04, 1.02, 0.96], sat: 1.04, contrast: 1.02, bright: 6,
    shTint: [44, 72, 108], shAmt: 0.14, hiTint: [255, 236, 192], hiAmt: 0.16
  },
  siang: {
    label: "Siang", icon: "sun", bg: null,
    gain: [1.0, 1.0, 1.0], sat: 1.0, contrast: 1.0, bright: 0,
    shTint: [0, 0, 0], shAmt: 0, hiTint: [0, 0, 0], hiAmt: 0
  },
  sore: {
    label: "Sore", icon: "sunset", bg: "#241918",
    gain: [1.14, 0.88, 0.68], sat: 1.12, contrast: 1.08, bright: -6,
    shTint: [64, 38, 72], shAmt: 0.28, hiTint: [255, 178, 98], hiAmt: 0.28
  },
  malam: {
    label: "Malam", icon: "moon", bg: "#0d121c",
    gain: [0.46, 0.56, 0.84], sat: 0.68, contrast: 1.12, bright: -18,
    shTint: [10, 22, 48], shAmt: 0.42, hiTint: [132, 176, 222], hiAmt: 0.20
  }
};

function clampByte(v) {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

export function applyAtmosphereFilter(srcCanvas, dstCanvas, geom, timeKey = "siang") {
  if (timeKey === "siang") return srcCanvas;
  const tf = TIME_FILTERS[timeKey] || TIME_FILTERS.siang;
  const sctx = srcCanvas.getContext("2d");
  const dctx = dstCanvas.getContext("2d");
  const W = geom.worldW, H = geom.worldH;
  const img = sctx.getImageData(0, 0, W, H);
  const d = img.data;

  const gainR = tf.gain[0];
  const gainG = tf.gain[1];
  const gainB = tf.gain[2];
  const sat = tf.sat;
  const contrast = tf.contrast;
  const bright = tf.bright;

  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    let r = d[i], g = d[i + 1], b = d[i + 2];
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    r = luma + (r - luma) * sat;
    g = luma + (g - luma) * sat;
    b = luma + (b - luma) * sat;

    r = (r * gainR + bright - 128) * contrast + 128;
    g = (g * gainG + bright - 128) * contrast + 128;
    b = (b * gainB + bright - 128) * contrast + 128;

    const lumN = Math.max(0, Math.min(1, luma / 255));
    const shW = (1 - lumN) * (1 - lumN);
    const hiW = lumN * lumN;
    if (tf.shAmt > 0) { const w = shW * tf.shAmt; r += (tf.shTint[0] - r) * w; g += (tf.shTint[1] - g) * w; b += (tf.shTint[2] - b) * w; }
    if (tf.hiAmt > 0) { const w = hiW * tf.hiAmt; r += (tf.hiTint[0] - r) * w; g += (tf.hiTint[1] - g) * w; b += (tf.hiTint[2] - b) * w; }

    d[i] = clampByte(r);
    d[i + 1] = clampByte(g);
    d[i + 2] = clampByte(b);
  }

  dctx.clearRect(0, 0, W, H);
  dctx.putImageData(img, 0, 0);
  return dstCanvas;
}
