---
name: iso-ground-agent
description: Generate isometric diamond ground geometry, procedural noise + Bayer 4x4 dithered terrain textures, organic blended secondary patches (e.g. soil), and beveled elevation side walls into a standalone offscreen terrain buffer.
---

# Agent: iso-ground-agent

**Role:** Owns the terrain buffer: diamond geometry, ground texture, organic patches, side walls. Must NOT draw any props.

**Owned files:** scripts/iso-ground-builder.js

**Inputs:** THEME (from palette-agent), helper functions (from noise-depth-agent), GRID_COLS/GRID_ROWS.

**Outputs:** createIsoGeometry + buildTerrainBuffer producing an offscreen `terrainBuffer` canvas.

**Dependencies:** palette-agent, noise-depth-agent.

**Rules:** Work only inside your owned scope. Do not read other agents' sub-skill bodies. Return only your outputs to the orchestrator, not full transcripts. Keep all colors read from THEME and all drawing on integer pixel coordinates.

---

# Ground Texture, Isometric Geometry & Side Walls

This sub-skill handles **only** the base terrain plane and its extruded sides. Never draw props (bushes, rocks, reeds, grass blades) inside this layer.

## 1. Isometric Geometry & Coordinate Math

Default dimensions:
- World canvas: `WORLD_W = 1280`, `WORLD_H = 640`
- Native tile: `TILE_W = 128`, `TILE_H = 64` (`HALF_TW = 64`, `HALF_TH = 32`)
- Grid: `GRID_COLS = 5`, `GRID_ROWS = 5` (configurable)
- Diamond extents:
  - `halfW = GRID_COLS * HALF_TW`, `halfH = GRID_ROWS * HALF_TH`
  - `cx = WORLD_W / 2`, `midY = WORLD_H / 2`
  - `topY = midY - halfH`, `botY = midY + halfH`
  - `leftX = cx - halfW`, `rightX = cx + halfW`

Top diamond membership test:
```js
function insideTopDiamond(px, py) {
  const dx = Math.abs(px + 0.5 - cx) / halfW;
  const dy = Math.abs(py + 0.5 - midY) / halfH;
  return dx + dy <= 1.0;
}
```

Tile-to-world and world-to-tile conversions:
```js
function screenToIsoTile(px, py) {
  const dx = px - cx;
  const dy = py - topY;
  const tx = Math.floor((dx / HALF_TW + dy / HALF_TH) / 2);
  const ty = Math.floor((dy / HALF_TH - dx / HALF_TW) / 2);
  if (tx < 0 || tx >= GRID_COLS || ty < 0 || ty >= GRID_ROWS) return null;
  return { tx, ty };
}

function isoTileToScreenTop(tx, ty) {
  return {
    x: cx + (tx - ty) * HALF_TW,
    y: topY + (tx + ty) * HALF_TH
  };
}
```

## 2. Deterministic Noise & 4×4 Bayer Dithering

Use deterministic `hash2D(x, y)` → `smoothNoise` → `fbmNoise` so terrain looks organic yet reproducible. Pair it with a normalized `4×4` Bayer matrix:
```js
const BAYER_4X4 = [
  [ 0,  8,  2, 10],
  [12,  4, 14,  6],
  [ 3, 11,  1,  9],
  [15,  7, 13,  5]
];
const bayer = (BAYER_4X4[y & 3][x & 3] + 0.5) / 16;
```

## 3. Primary Ground Surface (e.g., Grass)

Blend 3 scales of noise:
```js
const nLarge = smoothNoise(x, y, 48);
const nMed = smoothNoise(x + 100, y + 50, 20);
const nFine = hash2D(x, y);
const dithered = (nLarge * 0.60 + nMed * 0.27 + nFine * 0.13) + (bayer - 0.5) * 0.10;
```
Map thresholds (`> 0.65`, `> 0.45`, `> 0.28`, else) to the active palette's 4-step `ground` ramp (`light`, `mid`, `olive`, `shade`).

## 4. Organic Secondary Patch (e.g., Soil)

Define a sheared isometric field with fBm domain warping and a border push so the patch never clips harshly against the outer diamond edge:
```js
function getPatchFieldValue(px, py, cfg) {
  if (!insideTopDiamond(px, py)) return -999;
  const rx = px + 0.5 - cfg.centerX;
  const ry = py + 0.5 - cfg.centerY;
  const isoShearX = rx - ry * 0.48;
  const isoShearY = ry + rx * 0.14;
  const normDist = Math.hypot(isoShearX / cfg.radiusX, isoShearY / cfg.radiusY);
  const warpA = fbmNoise(px, py, 36, 3, 191, 313);
  const warpB = fbmNoise(px, py, 15, 2, 577, 733);
  const organicOffset = (warpA - 0.5) * 0.52 + (warpB - 0.5) * 0.22;

  const edgeDx = Math.abs(px + 0.5 - cx) / halfW;
  const edgeDy = Math.abs(py + 0.5 - midY) / halfH;
  const outerMargin = 1.0 - (edgeDx + edgeDy);
  const borderPush = outerMargin < 0.055 ? (0.055 - outerMargin) * 16 : 0;

  return 1.0 - (normDist + organicOffset + borderPush);
}
```
Add a thin dotted transition rim (`0 < fVal < 0.08` and `-0.055 < fVal <= 0`) using `patch.rim`, `patch.light`, and `patch.dark`.

## 5. Extruded Side Walls

Render left and right vertical edges below the bottom two slopes of the diamond with `depthH = 8` (configurable):
- **Left face** (`leftX <= x < cx`): brighter side palette (`sideLeft.light`, `sideLeft.dark`, `sideLeft.rim`).
- **Right face** (`cx <= x < rightX`): darker side palette (`sideRight.light`, `sideRight.dark`, `sideRight.rim`).
- Darken grain slightly as `verticalFactor = (y - topEdgeY) / depthH` increases, and draw the bottom-most row (`y === botEdgeY - 1`) with the rim color.

## Output Contract

Expose:
- `terrainBuffer` (offscreen canvas containing **only** top surface + patches + side walls)
- `insideTopDiamond(px, py)`
- `isSecondaryPatch(px, py)` / `getPatchFieldValue(px, py)`
- `samplePointInTile(tx, ty, r1, r2, margin)`
- `screenToIsoTile(px, py)` and `isoTileToScreenTop(tx, ty)`

## 6. Tipe Tile, Batas Organik, dan Dry Grass (v2)

- **Peta tile.** `tileMap` berupa array string, satu string per baris `ty`. Huruf `g` berarti grass dan `d` berarti dry grass. Contoh: `["ggggg", "gggdd", "gggdd", "gggdd", "ggggg"]`.
- **Batas organik.** `warpXY` menggeser koordinat dengan noise sebelum tile ditentukan (`baseTileAt`). Hasilnya batas tile tidak berupa kotak lurus.
- **Transisi berbintik.** `surfaceAt` memeriksa tetangga pada jarak 3 piksel. Jika ada tipe berbeda, dithering memilih tipe tetangga di sekitar 45% piksel. Dengan begitu batas grass/dry grass tampak berbintik.
- **Prioritas.** Soil menimpa tile. Di luar soil, tipe tile dari peta tile berlaku.
- **Warna dry grass.** `sampleDryGrassRgb` memakai `theme.dryGrass` dengan noise dan pola serat horizontal. Tidak diturunkan dari grass.
- **Pemakaian.** `buildTerrainBuffer(geom, theme, patches, tileMap)`. Jika `tileMap` diberikan, permukaan memakai `surfaceAt`. Jika tidak, perilaku lama tetap berlaku.
