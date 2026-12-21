/**
 * tiles/soil.js
 * Tile tanah kosong (soil) — menggunakan THEME.patch (light, mid, dark, deep, rim).
 */
import { hash2D, fbmNoise } from "../scripts/noise-and-dither.js";

export const TILE_META = { id: "soil", code: "p", label: "Soil", paletteKey: "patch", sideLeftKey: "sideLeft", sideRightKey: "sideRight", shadowKey: "soil" };

export function sampleSoilRgb(geom, theme, x, y, bayer) {
  const s = theme.patch;
  const n = fbmNoise(x, y * 1.3, 30, 3, 37, 97);
  const grain = hash2D(x * 7 + 11, y * 11 + 5);
  const v = n * 0.58 + grain * 0.26 + (bayer - 0.5) * 0.16;
  if (v > 0.72) return s.light;
  if (v > 0.46) return s.mid;
  if (v > 0.26) return s.dark;
  return s.deep;
}
