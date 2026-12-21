/**
 * objects/reed.js
 * Rumpun alang-alang 7 helai dengan bulir bunga menjulang (plumeChance),
 * tunas samping pendek, varian kering, dan PRNG bulir terisolasi.
 * Seluruh warna dibaca dari THEME (theme.reed, theme.dryGrass, theme.reedPlume).
 */
import { toRgb } from "../scripts/noise-and-dither.js";

function _rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const _rInt = (r, n) => Math.floor(r() * n);

export function drawReed(ctx, geom, theme, bx, by, clumpH, seed, shadowOpts = {}, drawShadow) {
  const rx = Math.round(bx);
  const ry = Math.round(by);
  const r = _rng(seed);
  const plumeChance = shadowOpts.plumeChance ?? 0.70;
  const isDry = shadowOpts.isDry !== undefined ? Boolean(shadowOpts.isDry) : (r() > 0.76);

  if (drawShadow) {
    drawShadow(ctx, geom, theme, rx, ry, 20, { backRows: 3, frontRows: 5, mode: "reed", ...shadowOpts });
  }

  const ramp = isDry
    ? [theme.dryGrass.shade, theme.dryGrass.olive, theme.dryGrass.mid, theme.dryGrass.light]
    : [theme.reed.base, theme.reed.mid, theme.reed.tip, theme.dryGrass.straw];

  const plumePal = theme.reedPlume || {
    hi: theme.decor?.flowerPetal || theme.dryGrass.straw,
    mid: theme.reed.tip,
    core: theme.twig?.mid || theme.patch.dark,
    headHi: theme.reed.tip,
    headMid: theme.reed.mid,
    headDark: theme.patch.dark
  };

  const put = (x, y, col) => {
    ctx.fillStyle = toRgb(col);
    ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
  };

  const offs = [-5, -3, -1, 0, 2, 4, 6];
  const wind = (r() < 0.5 ? -1 : 1) * (0.7 + r() * 0.55);

  for (let i = 0; i < 7; i++) {
    const root = rx + offs[i] + Math.round((r() - 0.5) * 1.2);
    const h = 16 + _rInt(r, 11) + (offs[i] === 0 ? 1 : 0);
    const out = offs[i] < 0 ? -1 : offs[i] > 0 ? 1 : 0;
    const bendTotal = wind * h * 0.17 + out * (Math.abs(offs[i]) / 6) * h * 0.10 + (r() - 0.5) * h * 0.08;
    let tipX = root, tipY = ry;

    for (let k = 0; k < h; k++) {
      const t = k / Math.max(1, h - 1);
      const b = t > 0.48 ? Math.pow((t - 0.48) / 0.52, 1.3) * bendTotal : 0;
      const x = root + Math.round(b);
      const y = ry - k;
      const tier = t < 0.34 ? 0 : t < 0.7 ? 1 : t < 0.92 ? 2 : 3;
      put(x, y, ramp[tier]);
      tipX = x;
      tipY = y;
    }

    if (r() < 0.5) {
      const sk = 2 + _rInt(r, 3);
      put(root + (out <= 0 ? -1 : 1), ry - sk, ramp[1]);
    }

    // Konsumsi RNG asli dijaga agar morfologi 7-helai stabil
    const origHead = r() < (offs[i] === 0 ? 0.8 : 0.2);
    if (offs[i] === 0 || i === 2 || i === 4) {
      const rp = _rng((seed + 7919 + i * 131) >>> 0);
      const showPlume = rp() < plumeChance && (offs[i] === 0 || rp() < 0.48);
      if (showPlume) {
        const stalkH = 3 + _rInt(rp, 4);
        const plumeH = 6 + _rInt(rp, 5);
        const leanS = wind > 0 ? 1 : -1;
        let sx = tipX, sy = tipY;
        for (let m = 1; m <= stalkH; m++) {
          sy = tipY - m;
          if (m === stalkH && rp() < 0.6) sx += leanS;
          put(sx, sy, m <= 2 ? ramp[2] : plumePal.headDark);
        }
        for (let pIdx = 0; pIdx < plumeH; pIdx++) {
          const pt = pIdx / Math.max(1, plumeH - 1);
          const px = sx + Math.round(leanS * pt * 1.4);
          const py = sy - pIdx;
          const env = Math.sin(pt * Math.PI);
          const isNode = pIdx % 2 === 1 && pt > 0.12 && pt < 0.88;
          put(px, py, isNode ? plumePal.core : (pt > 0.72 ? plumePal.hi : plumePal.mid));
          if (env > 0.25) {
            const side = pIdx % 2 === 0 ? -1 : 1;
            put(px + side, py, rp() < 0.55 ? plumePal.hi : plumePal.mid);
            if (env > 0.65) {
              put(px - side, py, rp() < 0.45 ? plumePal.hi : plumePal.headHi);
              if (rp() < 0.42) put(px + side * 2, py, plumePal.hi);
            }
          }
        }
        const topX = sx + Math.round(leanS * 1.4);
        put(topX, sy - plumeH, plumePal.hi);
        put(topX + leanS, sy - plumeH, plumePal.headHi);
      } else if (origHead) {
        put(tipX, tipY - 1, plumePal.headMid);
        put(tipX, tipY - 2, plumePal.headHi);
        put(tipX + (wind > 0 ? 1 : -1), tipY - 1, plumePal.headDark);
      }
    } else if (origHead) {
      put(tipX, tipY - 1, plumePal.headMid);
      put(tipX, tipY - 2, plumePal.headHi);
      put(tipX + (wind > 0 ? 1 : -1), tipY - 1, plumePal.headDark);
    }
  }
}
