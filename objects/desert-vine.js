/**
 * objects/desert-vine.js
 * Koloni tanaman bunga menjalar gurun (runner-based elongated drift mats):
 * - variant "mixed": bunga ungu-lavender & kuning daisy
 * - variant "iceplant": bintang putih berinti emas
 * Seluruh warna dibaca dari THEME.vine dan THEME.shadow.
 */
import { hash2D, toRgb } from "../scripts/noise-and-dither.js";
import { insideTopDiamond } from "../scripts/iso-ground-builder.js";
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

export function drawDesertVine(ctx, geom, theme, bx, by, options = {}, shadowOpts = {}) {
  const seed = options.seed ?? 6101;
  const variant = options.variant ?? "mixed";
  const r = _rng(seed);
  const v = theme.vine;
  const rx = Math.round(bx), ry = Math.round(by);
  const dot = (x, y, col) => { ctx.fillStyle = toRgb(col); ctx.fillRect(Math.round(x), Math.round(y), 1, 1); };

  const axisAng = options.axisAng ?? (r() * Math.PI * 2);
  const driftLen = options.driftLen ?? (120 + r() * 40);
  const spreadW = options.spreadW ?? 32;
  const subNodes = options.nodes ?? (10 + Math.floor(r() * 5));
  const cosA = Math.cos(axisAng), sinA = Math.sin(axisAng);
  const acc = new Map();
  const leafPts = [];

  for (let n = 0; n < subNodes; n++) {
    const t = subNodes === 1 ? 0 : (n / (subNodes - 1) - 0.5) + (r() - 0.5) * 0.16;
    const lat = (r() - 0.5) * spreadW;
    const cx = rx + cosA * driftLen * t - sinA * lat;
    const cy = ry + (sinA * driftLen * t + cosA * lat) * 0.54;
    const runners = 4 + Math.floor(r() * 3);
    for (let i = 0; i < runners; i++) {
      const dir = (i % 2 === 0 ? 0 : Math.PI) + axisAng + (r() - 0.5) * 1.9;
      const len = 10 + r() * 16;
      const steps = Math.round(len);
      for (let s = 0; s <= steps; s++) {
        const u = s / Math.max(1, steps);
        const wig = Math.sin(u * 5.6 + seed + n * 7 + i * 2) * 1.7;
        const px = cx + Math.cos(dir) * len * u + Math.sin(dir) * wig;
        const py = cy + (Math.sin(dir) * len * u - Math.cos(dir) * wig) * 0.52;
        _bumpShadow(acc, px, py + 1, u < 0.65 ? 2 : 1);
        leafPts.push([px, py, u, n * 10 + i]);
      }
    }
  }
  if (shadowOpts.enabled !== false) _flushShadowMap(ctx, geom, theme, acc, shadowOpts);

  leafPts.forEach(([px, py, u, gid], idx) => {
    const ix = Math.round(px), iy = Math.round(py);
    if (!insideTopDiamond(geom, ix, iy)) return;
    dot(ix, iy, v.stem);
    const roll = hash2D(seed + idx * 17, gid * 31);
    if (idx % 2 === 0 || u < 0.52) {
      dot(ix, iy - 1, roll > 0.64 ? v.leafLight : roll > 0.22 ? v.leafMid : v.leafDark);
      if (roll > 0.36) dot(ix + (roll > 0.68 ? 1 : -1), iy, roll > 0.72 ? v.leafLight : v.leafMid);
    }
  });

  const flowerCount = 6 + subNodes * 3 + Math.floor(r() * 5);
  for (let f = 0; f < flowerCount; f++) {
    const pick = leafPts[Math.floor(r() * leafPts.length)];
    if (!pick) continue;
    const fx = Math.round(pick[0]), fy = Math.round(pick[1]) - 1;
    if (!insideTopDiamond(geom, fx, fy)) continue;
    if (variant === "iceplant") {
      dot(fx - 1, fy, v.whiteL); dot(fx + 1, fy, v.whiteL); dot(fx, fy - 1, v.whiteL); dot(fx, fy + 1, v.whiteL); dot(fx, fy, v.whiteCore);
    } else if (f % 3 !== 0) {
      dot(fx - 1, fy, v.purpleM); dot(fx + 1, fy, v.purpleL); dot(fx, fy - 1, v.purpleL); dot(fx, fy, v.purpleM);
    } else {
      dot(fx - 1, fy, v.yellowL); dot(fx + 1, fy, v.yellowL); dot(fx, fy - 1, v.yellowL); dot(fx, fy, v.yellowD);
    }
  }
}
