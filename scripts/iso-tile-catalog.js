/**
 * scripts/iso-tile-catalog.js
 * Katalog terpusat seluruh jenis tile (setara dengan scripts/iso-object-factory.js untuk objek).
 * Setiap definisi permukaan berada di ../tiles/<nama>.js.
 */
import { TILE_META as GRASS_META, sampleGrassRgb } from "../tiles/grass.js";
import { TILE_META as DRY_META, sampleDryRgb } from "../tiles/dry.js";
import { TILE_META as SOIL_META, sampleSoilRgb } from "../tiles/soil.js";
import { TILE_META as WATER_META, sampleCalmLakeRgb } from "../tiles/water.js";
import { TILE_META as SAND_META, sampleSandRgb } from "../tiles/sand.js";

export {
  sampleGrassRgb,
  sampleDryRgb,
  sampleSoilRgb,
  sampleCalmLakeRgb,
  sampleSandRgb
};

export const TILE_TYPES = {
  grass: { ...GRASS_META, sample: sampleGrassRgb },
  dry:   { ...DRY_META,   sample: sampleDryRgb },
  soil:  { ...SOIL_META,  sample: sampleSoilRgb },
  water: { ...WATER_META, sample: sampleCalmLakeRgb },
  sand:  { ...SAND_META,  sample: sampleSandRgb }
};

export function getTileTypeByCode(code) {
  return Object.values(TILE_TYPES).find((t) => t.code === code) || TILE_TYPES.grass;
}
