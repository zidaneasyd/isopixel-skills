/**
 * scripts/iso-time-cycle.js
 * Siklus waktu 24 jam kontinu (Pagi, Siang, Sore, Malam) tanpa siklus bayangan dinamis.
 * Default: 1d:1m (1 detik real = 1 menit isometrik) dengan preset percepatan.
 */

export const TIME_PRESET_HOURS = { pagi: 6.0, siang: 12.0, sore: 17.5, malam: 22.0 };
export const CLOCK_RATIOS = [1, 2, 5, 10]; // real seconds per 1 isometric hour

export const TIME_KEYFRAMES = [
  { h: 0.0,  bg: [13, 18, 28], gain: [0.46, 0.56, 0.84], sat: 0.68, contrast: 1.12, bright: -18, shTint: [10, 22, 48],  shAmt: 0.42, hiTint: [132, 176, 222], hiAmt: 0.20 },
  { h: 4.5,  bg: [19, 21, 34], gain: [0.58, 0.60, 0.86], sat: 0.74, contrast: 1.09, bright: -12, shTint: [26, 28, 62],  shAmt: 0.34, hiTint: [188, 162, 206], hiAmt: 0.18 },
  { h: 6.0,  bg: [28, 34, 36], gain: [1.04, 1.00, 0.92], sat: 1.06, contrast: 1.03, bright: 4,   shTint: [44, 70, 108], shAmt: 0.16, hiTint: [255, 226, 178], hiAmt: 0.20 },
  { h: 8.5,  bg: [26, 30, 28], gain: [1.03, 1.02, 0.98], sat: 1.02, contrast: 1.01, bright: 3,   shTint: [40, 62, 90],  shAmt: 0.07, hiTint: [255, 244, 214], hiAmt: 0.08 },
  { h: 12.0, bg: null,         gain: [1.00, 1.00, 1.00], sat: 1.00, contrast: 1.00, bright: 0,   shTint: [0, 0, 0],     shAmt: 0.00, hiTint: [0, 0, 0],       hiAmt: 0.00 },
  { h: 15.5, bg: [28, 26, 24], gain: [1.06, 0.98, 0.88], sat: 1.05, contrast: 1.03, bright: -1,  shTint: [52, 42, 66],  shAmt: 0.10, hiTint: [255, 216, 154], hiAmt: 0.12 },
  { h: 17.5, bg: [36, 25, 24], gain: [1.14, 0.88, 0.68], sat: 1.12, contrast: 1.08, bright: -6,  shTint: [64, 38, 72],  shAmt: 0.28, hiTint: [255, 178, 98],  hiAmt: 0.28 },
  { h: 19.0, bg: [20, 20, 34], gain: [0.72, 0.68, 0.88], sat: 0.84, contrast: 1.10, bright: -13, shTint: [28, 30, 68],  shAmt: 0.36, hiTint: [214, 154, 168], hiAmt: 0.18 },
  { h: 21.5, bg: [13, 18, 28], gain: [0.46, 0.56, 0.84], sat: 0.68, contrast: 1.12, bright: -18, shTint: [10, 22, 48],  shAmt: 0.42, hiTint: [132, 176, 222], hiAmt: 0.20 },
  { h: 24.0, bg: [13, 18, 28], gain: [0.46, 0.56, 0.84], sat: 0.68, contrast: 1.12, bright: -18, shTint: [10, 22, 48],  shAmt: 0.42, hiTint: [132, 176, 222], hiAmt: 0.20 }
];

function lerp(a, b, t) { return a + (b - a) * t; }
function lerpRgb(a, b, t) {
  return [
    Math.round(lerp(a[0], b[0], t)),
    Math.round(lerp(a[1], b[1], t)),
    Math.round(lerp(a[2], b[2], t))
  ];
}
function hexToRgbArr(hex) {
  const h = (hex || "#181c18").replace("#", "");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function rgbArrToHex(arr) {
  return "#" + arr.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
}

export function getPhaseFromHour(h) {
  const hr = ((h % 24) + 24) % 24;
  if (hr >= 5.0 && hr < 9.5) return "pagi";
  if (hr >= 9.5 && hr < 16.0) return "siang";
  if (hr >= 16.0 && hr < 19.2) return "sore";
  return "malam";
}

export function formatWorldClock(h) {
  const hr = ((h % 24) + 24) % 24;
  const hh = Math.floor(hr);
  const mm = Math.floor((hr - hh) * 60);
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

export function sampleContinuousTimeFilter(hour, baseBgHex = "#181c18") {
  const h = ((hour % 24) + 24) % 24;
  let a = TIME_KEYFRAMES[0];
  let b = TIME_KEYFRAMES[TIME_KEYFRAMES.length - 1];
  for (let i = 0; i < TIME_KEYFRAMES.length - 1; i++) {
    if (h >= TIME_KEYFRAMES[i].h && h <= TIME_KEYFRAMES[i + 1].h) {
      a = TIME_KEYFRAMES[i];
      b = TIME_KEYFRAMES[i + 1];
      break;
    }
  }
  const span = Math.max(0.001, b.h - a.h);
  const lin = Math.max(0, Math.min(1, (h - a.h) / span));
  const t = (1 - Math.cos(lin * Math.PI)) * 0.5;
  const baseBg = hexToRgbArr(baseBgHex);
  return {
    label: getPhaseFromHour(h),
    bg: rgbArrToHex(lerpRgb(a.bg || baseBg, b.bg || baseBg, t)),
    gain: [lerp(a.gain[0], b.gain[0], t), lerp(a.gain[1], b.gain[1], t), lerp(a.gain[2], b.gain[2], t)],
    sat: lerp(a.sat, b.sat, t),
    contrast: lerp(a.contrast, b.contrast, t),
    bright: lerp(a.bright, b.bright, t),
    shTint: lerpRgb(a.shTint, b.shTint, t),
    shAmt: lerp(a.shAmt, b.shAmt, t),
    hiTint: lerpRgb(a.hiTint, b.hiTint, t),
    hiAmt: lerp(a.hiAmt, b.hiAmt, t)
  };
}
