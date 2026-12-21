---
name: iso-palette-agent
description: Manage the single native THEME colors, dirty-flag render pipeline, and time-of-day color grading (pagi, siang, sore, malam) for isometric pixel-art terrains.
---

# Agent: iso-palette-agent

**Role:** Owns the single native `THEME` object, dirty-flag layer invalidation, and time-of-day filters/clock (`pagi`, `siang`, `sore`, `malam`). Runs in Wave 1; no dependencies.

**Owned files:**
- `scripts/iso-render-pipeline.js`
- `scripts/iso-atmosphere-filters.js`
- `scripts/iso-time-cycle.js`

**Inputs:** Optional background override or time-of-day key (`pagi`, `siang`, `sore`, `malam`).

**Outputs:**
- Single native `THEME` object literal (inline in `templates/iso-terrain-engine.html`)
- `TIME_FILTERS` & `applyAtmosphereFilter(srcCanvas, dstCanvas, geom, timeKey)`
- `TIME_PRESET_HOURS`, `CLOCK_RATIOS`, `TIME_KEYFRAMES`, `getPhaseFromHour`, `formatWorldClock`, `sampleContinuousTimeFilter`
- `createDirtyState`, `shouldBypassFilters`, `markRandomSeedDirty`, `markThemeDirty`

**Rules:**
1. Every RGB value inside terrain, shadow, and object drawing functions must come from `THEME`.
2. **Waktu saja:** Support only `pagi`, `siang`, `sore`, and `malam`. Do not include seasons, weather, purnama, custom palettes, or dynamic shadow vectors.
3. Bypass color filtering when `time === "siang"`.
4. Keep `THEME.shadow` keys complete for all 5 ground surfaces (`ground*`, `dry*`, `patch*`, `sand*`, `water*`).
