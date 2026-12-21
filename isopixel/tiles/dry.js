/**
 * tiles/dry.js
 * Tile rumput kering (dry) — menggunakan THEME.dryGrass (light, mid, olive, shade, straw).
 */
import { hash2D, fbmNoise } from "../scripts/noise-and-dither.js";

export const TILE_META = { id: "dry", code: "d", label: "Dry Grass", paletteKey: "dryGrass", sideLeftKey: "sideLeft", sideRightKey: "sideRight", shadowKey: "dry" };

export function sampleDryRgb(geom, theme, x, y, bayer) {
  const d = theme.dryGrass;
  const n = fbmNoise(x, y * 1.25, 38, 3, 71, 13);
  const grain = hash2D(x * 5 + 1, y * 7 + 3);
  if (grain > 0.96 && n > 0.52) return d.straw;
  const v = n * 0.62 + grain * 0.22 + (bayer - 0.5) * 0.16;
  if (v > 0.68) return d.light;
  if (v > 0.42) return d.mid;
  if (v > 0.24) return d.olive;
  return d.shade;
}
