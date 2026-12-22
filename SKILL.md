---
name: isopixel
description: Build modular isometric pixel-art 2D HTML5 Canvas terrain scenes by orchestrating separate specialist agents (palette, noise/depth, ground, shadow, objects, camera, and reference-image-to-procedural assets) that each own one layer and return only their outputs, then assembling them into one runnable HTML file. Use when the user asks to create or modify an isometric pixel-art diorama, tile grid, terrain scene, or procedural asset from a reference image.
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
| `agents/image-to-procedural-agent.md` | reference analysis and new procedural pixel-art object modules in `objects/` | palette, noise-depth, object-agent |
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
- **Wave 3 (conditional, sequential):** `image-to-procedural-agent` after `object-agent` when creating an asset from a reference image.
- **Wave 4 (sequential):** assembly by the orchestrator using `templates/iso-terrain-engine.html`

## Assembly (Wave 4)

1. Insert the native `THEME` object from `palette-agent`.
2. Insert helpers from `noise-depth-agent` (`noise-and-dither.js`, `noise-coverage.js`).
3. Insert `createIsoGeometry`, `buildTerrainBuffer`, tile catalog, and boundary helpers from `ground-agent`.
4. Insert static midday shadows and `SHADOW_KEYS` from `shadow-agent` (`iso-shadow-system.js`).
5. Insert `buildObjectLayer` / `renderObjectToSprite` and free placement from `object-agent`.
6. If dispatched, integrate the new object module from `image-to-procedural-agent` using its reported theme keys and registration requirements.
7. Pass the active terrain surface sampler and full object bounds to `scripts/iso-reflection.js`; let it split connected water into local masks and composite reflected layers above terrain and below original objects.
8. Insert `createCameraController` from `camera-agent` and attach to the canvas.
9. Wire time-of-day filter/clock (`iso-atmosphere-filters.js`, `iso-time-cycle.js`) and emit one self-contained HTML file.

## Verification Checklist

- No object pixels appear in `terrainBuffer`.
- Hover, zoom, and pan are smooth, edges stay crisp, and the RAF loop stops when idle.
- Each script in `scripts/` and `objects/` parses cleanly (`node --input-type=module --check`).
- 5 tile types (`grass`, `dry`, `soil`, `sand`, `water`) render with organic boundaries.
- Static midday shadows match all 5 surface keys via `SHADOW_KEYS`.
- Reflections derive per-pond masks from the active surface sampler, clip tall-object reflections independently into each touched pond, and never write reflected pixels to non-water tiles.
- Only `pagi`, `siang`, `sore`, `malam` time controls exist (no season, weather, purnama, custom palette, wind animation, or dynamic shadow cycle).
- Reference-derived objects preserve their defining silhouette, use bounded deterministic variation, and render correctly across multiple seeds.

## Reference Image → Procedural Object Workflow

When the user provides a reference image or asks to convert one into an asset, dispatch `agents/image-to-procedural-agent.md` after Wave 2. It creates the asset module and reports any `THEME` keys and catalog/factory registration needed; the orchestrator integrates those changes without duplicating its implementation work. For requests that do not involve a reference image, use `object-agent` for procedural props.

The image-to-procedural agent follows this workflow for objects, characters, plants, structures, and environmental elements. Adapt implementation details to this skill's pixel-art style, engine, and asset constraints. Preserve the reference's defining visual features while producing controlled, repeatable variation.

### 1. Understand the Reference and Project Context

Before creating geometry or code:

1. **Identify visual features:** note the silhouette, proportions, distinctive parts, materials, and details that make the asset recognizable. Do not assume one category or layer order applies to every asset.
2. **Understand intended use:** check display size, perspective, background or ground surface, palette, lighting direction, and similar assets in the project. Follow existing project conventions.
3. **Set canvas bounds:** define the drawing area and safety margin based on the asset size and possible variation. Keep important parts from being clipped.
4. **Choose a suitable representation:** use separate layers or components when they help with depth and draw order; use direct shapes for simple assets. Order components back-to-front only when overlap requires it.
5. **Separate identity from variation:** preserve identifying features; vary only parameters that do not change the asset's type or readability.

### 2. Design the Procedural Model

Translate observations into reusable geometry rules rather than copying coordinates from a single image:

1. Choose a meaningful anchor for the asset (such as its ground contact, center, or a joint) and calculate components relative to it.
2. Use the project's coordinate system and projection. Components that must meet or align should share geometry functions or parameters to prevent gaps and offsets.
3. Define structure, ranges, and parameter relationships before adding detail: part sizes, component counts, curvature, density, thickness, and variation limits.
4. Ensure variations remain plausible at minimum and maximum values, not only at their defaults.
5. Do not add random details unsupported by the reference or details that damage the silhouette and readability.

### 3. Style, Color, and Rendering

- Follow the visual style, palette, and color conventions already used by the project. When the project provides a named theme or palette, use it instead of scattering color values through drawing logic.
- Organize colors by visual function (for example, highlight, base, shadow, and accent); choose names and ramp sizes to fit the asset and project.
- Keep lighting direction, contrast, and material boundaries consistent with the reference and surrounding assets.
- Use outlines, antialiasing, buffers, or other edge techniques appropriate to the project's style. For pixel art, keep edges crisp and avoid unintended fringe colors.
- Ensure details remain visible at the intended display size; do not rely on magnification to hide issues.

### 4. Implementation

1. Follow the project's existing APIs, file structure, helpers, asset formats, and export patterns. Avoid new contracts or dependencies unless needed.
2. Make output deterministic when assets use random variation: the same inputs should produce the same output. Use the project's seeded RNG when available; separate shape variation from texture when that improves stability.
3. Use resolution, coordinate rounding, and smoothing settings appropriate to the output style. For pixel art, keep pixel coordinates consistent and prevent unintended blur.
4. Handle optional features such as shadows, masks, or layers according to existing contracts; check for their presence before calling them when they are truly optional.
5. Keep parameters bounded and meaningful. Provide safe defaults and validate limits when generator inputs may come from outside the project.

### 5. Verification and Iteration

Inspect the output at its intended display size and at a suitable magnification for detail. If the asset has seeded variation, test several seeds, including boundary values:

- [ ] Silhouette, proportions, and identifying features read at the intended scale.
- [ ] Position, anchor, and overlaps match the scene context.
- [ ] Details, materials, colors, and lighting fit the reference and project style.
- [ ] No important part is clipped; there are no unintended gaps or rendering artifacts.
- [ ] Seed variations remain recognizable as the same asset and do not produce broken geometry.
- [ ] The asset works through the project's integration path, including supported optional features.

Fix issues from large forms to small: silhouette and proportions first, followed by structure, color, and detail. After verification, integrate the asset and update relevant project documentation or catalogs. For this repository's specific object conventions and examples, also follow `references/image-to-procedural-guide.md`.
