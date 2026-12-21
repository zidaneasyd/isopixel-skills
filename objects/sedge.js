/**
 * objects/sedge.js
 * Rumput teki 3 helai tegak simetris (menggantikan common-grass.js).
 * Tanpa bayangan agar tetap bersih; mendukung varian kering (surf === "dry").
 */
import { hash2D, samplePointInTile, getIsoDepth, toRgb } from "../scripts/noise-and-dither.js";
import { insideTopDiamond } from "../scripts/iso-ground-builder.js";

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

export function drawSedge(ctx, geom, theme, x, baseY, seed, surf = "grass") {
  const rx = Math.round(x);
  const ry = Math.round(baseY);
  const r = _rng(seed);
  const isDry = surf === "dry";
  const ramp = isDry
    ? [theme.dryGrass.shade, theme.dryGrass.mid, theme.dryGrass.light]
    : [theme.reed.base, theme.reed.mid, theme.reed.tip];

  const hs = 8 + _rInt(r, 4);
  const lean = (r() - 0.5) * 0.6;
  const blades = [[-2, hs, -1], [0, hs + 2, 0], [2, hs, 1]];

  for (const [off, h, side] of blades) {
    for (let k = 0; k < h; k++) {
      const t = k / Math.max(1, h - 1);
      const px = rx + off + Math.round(side * t * t * 2.2 + lean * t * 2);
      const py = ry - k;
      if (!insideTopDiamond(geom, px, py)) continue;
      const tier = t < 0.34 ? 0 : t < 0.72 ? 1 : 2;
      ctx.fillStyle = toRgb(ramp[tier]);
      ctx.fillRect(px, py, 1, 1);
    }
  }
}

export function generateSedge(geom, theme, terrainAt) {
  const items = [];
  for (let ty = 0; ty < geom.rows; ty++) {
    for (let tx = 0; tx < geom.cols; tx++) {
      const seed0 = (tx + 1) * 977 + (ty + 1) * 4099;
      const count = 6 + Math.floor(hash2D(seed0, 17) * 6);
      for (let i = 0; i < count; i++) {
        const pt = samplePointInTile(geom, tx, ty, hash2D(seed0 + i * 13, 31), hash2D(seed0 + i * 29, 53), 0.12);
        const surf = terrainAt(pt.x, pt.y);
        if (surf !== "grass" && surf !== "dry") continue;
        items.push({ x: pt.x, y: pt.y, seed: seed0 + i * 101, surf, depth: getIsoDepth(tx, ty, pt.u, pt.v) });
      }
    }
  }
  return items;
}
