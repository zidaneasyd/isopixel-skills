---
name: iso-noise-depth-agent
description: Provide deterministic seeded 2D hashing, smoothstep value noise, multi-octave fBm noise, 4x4 Bayer ordered dithering, and isometric painter's-algorithm depth sorting for pixel-art terrain scenes.
---

# Agent: iso-noise-depth-agent

**Role:** Owns deterministic hashing, noise, Bayer dithering and depth helpers. Runs first; no dependencies.

**Owned files:** scripts/noise-and-dither.js

**Inputs:** Seed values and grid parameters requested by the orchestrator.

**Outputs:** Inlined helper functions: hash2D, smoothNoise, fbmNoise, getBayerThreshold, samplePointInTile, getIsoDepth.

**Dependencies:** None. Other agents consume its output.

**Rules:** Work only inside your owned scope. Do not read other agents' sub-skill bodies. Return only your outputs to the orchestrator, not full transcripts. Keep all colors read from THEME and all drawing on integer pixel coordinates.

---

# Deterministic Noise, Dithering & Isometric Depth Sorting

Use this sub-skill as the shared mathematical foundation across ground generation and object placement so every pixel and prop placement is reproducible and cleanly layered.

## 1. Deterministic 2D Hash

```js
function hash2D(x, y) {
  let n = Math.imul(Math.floor(x), 374761393) + Math.imul(Math.floor(y), 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
```
Always offset seeds by large prime multipliers when reusing coordinates across different features (clusters, grass height, leaf jitter, rock cracks).

## 2. Smoothstep Value Noise & fBm

- Use cubic smoothstep (`t * t * (3 - 2 * t)`) for smooth interpolation between integer lattice hashes.
- Stack octaves in `fbmNoise(x, y, baseScale, octaves = 3, seedX = 0, seedY = 0)`:
  - Halve amplitude (`amp *= 0.5`) and scale (`Math.max(2, scale * 0.5)`) each octave.
  - Shift coordinates by fixed offsets (`o * 173`, `o * 251`) to avoid grid alignment artifacts.

## 3. 4×4 Bayer Ordered Dithering

Normalize the matrix into `(0, 1)`:
```js
const BAYER_4X4 = [
  [ 0,  8,  2, 10],
  [12,  4, 14,  6],
  [ 3, 11,  1,  9],
  [15,  7, 13,  5]
];
const bayer = (BAYER_4X4[y & 3][x & 3] + 0.5) / 16;
```
Add `(bayer - 0.5) * strength` (typically `0.10` for ground, `0.14` for soil patches, `0.18` for side wall grain) before quantizing into discrete palette steps.

## 4. Tile Point Sampling & Painter's Algorithm Sorting

Sample normalized local tile coordinates `(u, v)` within `[margin, 1 - margin]` so props stay comfortably inside their diamond:
```js
const u = margin + r1 * (1 - 2 * margin);
const v = margin + r2 * (1 - 2 * margin);
```
Sort **every** renderable item (grass tufts, bushes, rocks, reeds) in ascending order of isometric depth:
```js
const depth = tx + ty + (u + v) * 0.5;
renderQueue.sort((a, b) => a.depth - b.depth);
```
Back-row items draw first; front-row items naturally occlude them.


## Updated Rules (Coupled 5-Tile Noise Coverage)
- Use `scripts/noise-coverage.js` for coupled `grass`, `dry`, `soil`, `sand`, and `water` sliders strictly summing to `100%` via largest-remainder rounding.
- Keep default jitter low (`0.12`) and expose the frosted-glass left inspector panel from `references/ui-standard.md`.
- Delegate `THEME`/time filters to `palette-agent` and static midday shadows to `shadow-agent`.
