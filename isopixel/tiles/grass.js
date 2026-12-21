/**
 * tiles/grass.js
 * Tile rumput padang (grass) — menggunakan THEME.ground (light, mid, olive, shade).
 */
import { hash2D, fbmNoise } from "../scripts/noise-and-dither.js";

export const TILE_META = { id: "grass", code: "g", label: "Grass", paletteKey: "ground", sideLeftKey: "sideLeft", sideRightKey: "sideRight", shadowKey: "grass" };

export function sampleGrassRgb(geom, theme, x, y, bayer) {
  const g = theme.ground;
  const n = fbmNoise(x, y * 1.2, 42, 3, 11, 29);
  const grain = hash2D(x * 3, y * 5);
  const v = n * 0.64 + grain * 0.20 + (bayer - 0.5) * 0.16;
  if (v > 0.68) return g.light;
  if (v > 0.44) return g.mid;
  if (v > 0.26) return g.olive;
  return g.shade;
}
