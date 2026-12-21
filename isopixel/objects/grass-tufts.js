/**
 * objects/grass-tufts.js
 * Generator legacy helai rumput prosedural (fallback bila terrainAt tidak disediakan).
 */
import { hash2D, fbmNoise, samplePointInTile, getIsoDepth } from "../scripts/noise-and-dither.js";
import { insideTopDiamond } from "../scripts/iso-ground-builder.js";

export function generateGrassTufts(geom, theme, getPatchValue = () => -999) {
  const items = [];
  for (let ty = 0; ty < geom.rows; ty++) {
    for (let tx = 0; tx < geom.cols; tx++) {
      const tileSeed = (tx + 1) * 977 + (ty + 1) * 4099;
      const center = samplePointInTile(geom, tx, ty, 0.5, 0.5, 0.0);
      const density = fbmNoise(center.x, center.y, 140, 3, 41, 89);
      const baseCount = 14 + Math.floor(density * 22) + Math.floor(hash2D(tileSeed, 17) * 6);

      const clusterCount = 2 + (hash2D(tileSeed, 23) > 0.55 ? 1 : 0);
      const clusters = Array.from({ length: clusterCount }, (_, c) => ({
        u: 0.16 + hash2D(tileSeed + c * 71, 31) * 0.68,
        v: 0.16 + hash2D(tileSeed + c * 83, 47) * 0.68,
        spread: 0.15 + hash2D(tileSeed + c * 97, 59) * 0.16
      }));

      for (let i = 0; i < baseCount; i++) {
        let r1 = hash2D(tileSeed + i * 13, 31);
        let r2 = hash2D(tileSeed + i * 29, 53);
        if (hash2D(tileSeed + i * 43, 67) < 0.65) {
          const cl = clusters[i % clusters.length];
          const angle = hash2D(tileSeed + i * 61, 73) * Math.PI * 2;
          const dist = Math.pow(hash2D(tileSeed + i * 79, 83), 0.75) * cl.spread;
          r1 = Math.min(0.92, Math.max(0.08, cl.u + Math.cos(angle) * dist));
          r2 = Math.min(0.92, Math.max(0.08, cl.v + Math.sin(angle) * dist));
        }

        const pt = samplePointInTile(geom, tx, ty, r1, r2, 0.12);
        if (!insideTopDiamond(geom, pt.x, pt.y)) continue;

        const patchVal = getPatchValue(pt.x, pt.y);
        if (patchVal > 0.02) continue;
        if (patchVal > -0.07 && hash2D(tileSeed + i * 31, 167) < 0.55) continue;

        const colorRoll = hash2D(tileSeed + i * 19, 97);
        items.push({
          type: "grass",
          x: pt.x,
          y: pt.y,
          bladeH: 4 + Math.floor(hash2D(tileSeed + i * 7, 79) * 7),
          leanDir: hash2D(tileSeed + i * 17, 107) > 0.5 ? 1 : -1,
          hasRight: hash2D(tileSeed + i * 23, 113) > 0.42,
          hasLeft: hash2D(tileSeed + i * 37, 131) > 0.65,
          col: colorRoll > 0.66 ? theme.ground.light : colorRoll > 0.30 ? theme.ground.mid : theme.ground.olive,
          depth: getIsoDepth(tx, ty, pt.u, pt.v)
        });
      }
    }
  }
  return items;
}
