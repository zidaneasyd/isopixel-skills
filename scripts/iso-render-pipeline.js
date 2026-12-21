/**
 * scripts/iso-render-pipeline.js
 * Dirty-flag composite cache dan invalidasi layer granular untuk
 * engine Canvas isometrik pixel-art (khusus Waktu: pagi/siang/sore/malam).
 */

export { TIME_FILTERS } from "./iso-atmosphere-filters.js";

export function createDirtyState() {
  return {
    compositeDirty: true,
    terrainDirty: true,
    objectsDirty: true,
    grassDirty: true,
    activeComposite: null,
    cachedObjectsTheme: null,
    cachedObjectsSeed: null,
    cachedObjectsShadows: null,
    cachedGrassTheme: null,
    cachedGrassSeed: null
  };
}

export function shouldBypassFilters(state) {
  return state.time === "siang";
}

export function markRandomSeedDirty(dirty) {
  // Terrain tidak rebuild saat random seed; objek & rumput render ulang di THEME aktif
  dirty.objectsDirty = true;
  dirty.grassDirty = true;
  dirty.compositeDirty = true;
}

export function markThemeDirty(dirty) {
  dirty.terrainDirty = true;
  dirty.objectsDirty = true;
  dirty.grassDirty = true;
  dirty.compositeDirty = true;
}
