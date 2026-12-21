/**
 * tiles/water.js
 * Tile air danau tenang (water) dengan refleksi putih jarang & alami (tanpa animasi/garis ombak rapat).
 */
import { hash2D, fbmNoise } from "../scripts/noise-and-dither.js";
import { sampleWaterRgb } from "../scripts/iso-ground-builder.js";

export const TILE_META = { id: "water", code: "w", label: "Water", paletteKey: "water", sideLeftKey: "waterSideLeft", sideRightKey: "waterSideRight", shadowKey: null };
export { sampleWaterRgb };

export function sampleCalmLakeRgb(geom, theme, x, y, bayer) {
  const w = theme.water;
  const n = fbmNoise(x, y * 1.25, 58, 3, 19, 83);
  const glint = hash2D(x * 13 + 7, y * 17 + 11);
  if (glint > 0.985 && n > 0.48) return w.glint ?? [242, 248, 252];
  return sampleWaterRgb ? sampleWaterRgb(geom, theme, x, y, bayer) : (n > 0.55 ? w.light : w.mid);
}
