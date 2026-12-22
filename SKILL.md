---
name: isopixel
description: Build modular isometric pixel-art 2D HTML5 Canvas terrain scenes by orchestrating separate specialist agents (palette, noise/depth, ground, shadow, objects, camera) that each own one layer and return only their outputs, then assembling them into one runnable HTML file. Use when the user asks to create or modify an isometric pixel-art diorama, tile grid, or terrain scene with configurable tiles, noise, objects, static shadows, optional angular water reflections, and time-of-day (pagi/siang/sore/malam).
---

# isopixel — Isometric Pixel-Art Terrain Builder (Multi-Agent)

This skill is an **orchestrator**. It dispatches small, independent agents, each responsible for one layer, and assembles their outputs into a single runnable HTML file.

## Agent Roster

| Agent file | Owns | Depends on |
|---|---|---|
| `agents/palette-agent.md` | Native base `THEME`, `scripts/iso-render-pipeline.js`, & time-of-day filters (`scripts/iso-atmosphere-filters.js`, `references/atmosphere-filters.md`) | none |
| `agents/noise-depth-agent.md` | hashing, fBm noise, Bayer dithering, depth helpers (`scripts/noise-and-dither.js`), 5-tile coverage (`scripts/noise-coverage.js`) | none |
| `agents/ground-agent.md` | `terrainBuffer`: diamond geometry, 5 tile types (`tiles/`), organic boundaries, side walls (`scripts/iso-ground-builder.js`, `scripts/iso-tile-boundaries.js`, `scripts/iso-tile-catalog.js`, `references/tile-boundaries.md`) | palette, noise-depth |
| `agents/shadow-agent.md` | static midday surface-aware shadow accumulator & `SHADOW_KEYS` for 5 surfaces (`scripts/iso-shadow-system.js`) | palette, noise-depth, ground |
| `agents/object-agent.md` | `objectLayer`, free collision-free placement (`scripts/iso-free-placement.js`), sprites (`scripts/iso-object-factory.js`), reflections (`scripts/iso-reflection.js`), & modular catalog in `objects/` | palette, noise-depth, ground, shadow |
| `agents/camera-agent.md` | DPR scaling, pan, zoom, hover (`scripts/iso-camera-controller.js`) | noise-depth (optional) |
| `scripts/iso-time-cycle.js` | 24-hour continuous time-of-day cycle (`pagi`, `siang`, `sore`, `malam`) — color/clock only, **no dynamic shadow cycle** | palette |

## Hard Architecture Rules

1. **Pixel crispness.** Native world coordinates (`WORLD_W = 1280`, `WORLD_H = 640`, tile `128×64`). Disable smoothing and use `Math.round` / `Math.floor` for all pixel and pan positions.
2. **Layer separation.** `terrainBuffer` contains only ground and side walls. `objectLayer` contains only props. Never draw props into `terrainBuffer`. Never draw hover or camera transforms into either layer.
3. **Single native color source.** Every RGB value comes from the single native `THEME` object used as the base for `pagi`, `siang`, `sore`, and `malam` filters (no preset system, no hardcoded colors inside drawing functions).
4. **Shared contracts.** Agents communicate only through the names and shapes listed in each agent's Inputs/Outputs section.
5. **5 Tipe tile.** Setiap petak mendukung `grass`, `dry`, `soil`, `sand`, dan `water` dengan bobot coverage fBm = 100% (`scripts/noise-coverage.js`).
6. **Batas organik.** Batas antar tile dibelokkan dengan noise (`warpXY`) dan mengikuti `scripts/iso-tile-boundaries.js` serta `references/tile-boundaries.md`.
7. **Bayangan statis 5 permukaan.** Semua bayangan menggunakan mode statis (matahari tepat di atas / midday) dari `scripts/iso-shadow-system.js` dengan `SHADOW_KEYS` untuk 5 permukaan: `grass` (`ground*`), `dry` (`dry*`), `soil` (`patch*`), `sand` (`sand*`), dan `water` (`water*`). Tanpa siklus bayangan dinamis.
8. **Waktu saja (Pagi/Siang/Sore/Malam).** Gunakan `scripts/iso-atmosphere-filters.js` dan `scripts/iso-time-cycle.js` hanya untuk transisi warna dan jam waktu `pagi`, `siang`, `sore`, `malam` (tanpa musim, cuaca, purnama, palet kustom, atau animasi angin).
9. **Standar UI & Inspektor 5 Tile.** Preview scene lengkap menggunakan template `templates/iso-terrain-engine.html` (inspektor 5 tile kiri, pengacakan noise deterministik `rng(seed)`, dan `fitCamera` `leftClear`) sesuai `references/ui-standard.md`. Untuk kanvas grid murni 2:1, gunakan `templates/tampilan-kanvas-blueprint.html` sebagai pondasi tanpa logika terrain, dengan mode hover saling bergantian: `cell`, `ruas`, `placement`, dan `sudut`. Demo mandiri untuk satu fitur spesifik boleh berdiri sendiri, seperti `examples/iso-plane.html` untuk pantulan multi-kolam.
10. **Refleksi statis.** Render pantulan memakai `scripts/iso-reflection.js`; beri sampler permukaan aktif (`surfaceAtMulti`/`terrainAt`) agar water dikelompokkan otomatis per kolam, pantulkan seluruh sprite objek pada pangkalnya, lalu clip ke mask tiap kolam yang disentuh. Cache/build ulang hanya saat objek atau komposisi berubah; tidak ada RAF refleksi (`references/reflection.md`).

## Dispatch Plan

- **Wave 1 (parallel):** `palette-agent`, `noise-depth-agent`
- **Wave 2 (parallel):** `ground-agent`, `shadow-agent`, `object-agent`, `camera-agent`
- **Wave 3 (sequential):** assembly by the orchestrator using `templates/iso-terrain-engine.html`

## Assembly (Wave 3)

1. Insert the native `THEME` object from `palette-agent`.
2. Insert helpers from `noise-depth-agent` (`noise-and-dither.js`, `noise-coverage.js`).
3. Insert `createIsoGeometry`, `buildTerrainBuffer`, tile catalog, and boundary helpers from `ground-agent`.
4. Insert static midday shadows and `SHADOW_KEYS` from `shadow-agent` (`iso-shadow-system.js`).
5. Insert `buildObjectLayer` / `renderObjectToSprite` and free placement from `object-agent`.
6. Pass the active terrain surface sampler and full object bounds to `scripts/iso-reflection.js`; let it split connected water into local masks and composite reflected layers above terrain and below original objects.
7. Insert `createCameraController` from `camera-agent` and attach to the canvas.
8. Wire time-of-day filter/clock (`iso-atmosphere-filters.js`, `iso-time-cycle.js`) and emit one self-contained HTML file.

## Verification Checklist

- No object pixels appear in `terrainBuffer`.
- Hover, zoom, and pan are smooth, edges stay crisp, and the RAF loop stops when idle.
- Each script in `scripts/` and `objects/` parses cleanly (`node --input-type=module --check`).
- 5 tile types (`grass`, `dry`, `soil`, `sand`, `water`) render with organic boundaries.
- Static midday shadows match all 5 surface keys via `SHADOW_KEYS`.
- Reflections derive per-pond masks from the active surface sampler, clip tall-object reflections independently into each touched pond, and never write reflected pixels to non-water tiles.
- Only `pagi`, `siang`, `sore`, `malam` time controls exist (no season, weather, purnama, custom palette, wind animation, or dynamic shadow cycle).

## Reference Image → Procedural Object Workflow

When converting a reference image into a procedural asset, first follow the general workflow in `image_to_procedural_standard.md`, then apply the project-specific conventions in `references/image-to-procedural-guide.md`. Preserve the reference's defining features, use deterministic variation where applicable, and visually verify the result at its intended display size before integration.
