---
name: iso-object-agent
description: Generate decoupled procedural pixel-art isometric props (multi-lobe bushes with flowers or cherries, faceted cracked rocks, curved reed clumps, grass blades) with connected directional ground shadows. Objects are kept separate from the terrain plane for independent placement, depth sorting, and toggling.
---

# Agent: iso-object-agent

**Role:** Owns procedural props (bushes, rocks, reeds, grass), connected shadows and sprite isolation. Must NOT write into terrainBuffer.

**Owned files:** `scripts/iso-object-factory.js` (helper bersama & orkestrator), `scripts/iso-reflection.js`, and existing or non-reference-derived `objects/*.js` modules (`bush.js`, `rock.js`, `reed.js`, `sedge.js`, `grass-tufts.js`, `dry-twig.js`, `teak-tree.js`). New objects created from user reference images are owned by `image-to-procedural-agent`.

**Inputs:** THEME (from palette-agent), helper functions (from noise-depth-agent), sceneObjects descriptors from the orchestrator.

**Outputs:** buildObjectLayer / renderObjectToSprite producing an `objectLayer` canvas or sprites, sorted by depth.

**Dependencies:** palette-agent, noise-depth-agent. Can run in parallel with ground-agent.

**Rules:** Work only inside your owned scope. Do not read other agents' sub-skill bodies. Return only your outputs to the orchestrator, not full transcripts. Keep all colors read from THEME and all drawing on integer pixel coordinates.

Optional object reflections are rendered into local per-water-component layers with `scripts/iso-reflection.js`; render each object sprite once, flip it at its base, clip it independently to every intersecting connected-water mask, and composite between terrain and original objects. Use full object bounds so tall silhouettes can reflect into more than one pond. Rebuild only when objects or terrain composition change.

---

# Procedural Isometric Object Generator (Decoupled Layer)

Every object must be created and rendered **independently** of `terrainBuffer`. Store placement data as plain descriptors so objects can be moved, added, removed, or swapped without redrawing the ground.

## 1. Decoupled Object Descriptor Format

```js
// Example object entries in sceneObjects[]
{ id: "bush-1", type: "bush", tx: 1, ty: 1, r1: 0.42, r2: 0.58, height: 38, width: 34, decor: "flowers", seed: 1401 }
{ id: "rock-1", type: "rock", tx: 2, ty: 3, r1: 0.35, r2: 0.65, width: 18, height: 14, seed: 5381 }
{ id: "reed-1", type: "reed", tx: 0, ty: 2, r1: 0.55, r2: 0.48, height: 22, seed: 6701 }
```

Compute world position (`x, y`) via `samplePointInTile(tx, ty, r1, r2, margin)` and depth via:
```js
const depth = tx + ty + (u + v) * 0.5;
```
Sort ascending before rendering onto the **object canvas/layer** (separate from `terrainBuffer`).

## 2. Sprite-Buffer Rendering (Optional Isolation)

For maximum decoupling (repositioning, drag-and-drop, animation, caching), draw each object onto a small offscreen canvas sprite anchored at its base center `(pivotX, pivotY)`:
- Keeps object pixels completely separate from ground pixels.
- Supports toggling shadows (`showShadows`) or re-rendering only one object when edited.
- Composite onto the main viewport canvas after `terrainBuffer`.

## 3. Connected Ground Shadows

Draw an elliptical connected shadow wrapping behind and in front of each object's base (`oy` from `-backRows` to `+frontRows`, default `3` back / `6` front):
- Adapt shadow colors based on whether the pixel lies on the primary ground (`shadow.ground`), secondary patch (`shadow.patch`), or a dark vegetation mode (`shadow.reed`).
- Clip pixels to `insideTopDiamond(px, py)` so shadows never bleed off the terrain edge.

## 4. Object Recipes

### A. Bush (`type: "bush"`)
- Compose 3 overlapping lobes: center main lobe `(ox: 0)`, left lobe `(-0.26 * w, 0.68 * w, 0.78 * h)`, right lobe `(+0.26 * w, 0.68 * w, 0.76 * h)`.
- Shade with 4-step ramp (`bush.highlight`, `bush.mid`, `bush.deep`, `bush.shadow`) using top-left lighting (`progress * 0.65 + (-dx / rowHalfW) * 0.25 + noise`).
- Optional `decor`:
  - `"flowers"`: 3×3 cream pixel block (`decor.flowerPetal`) with 1×1 gold center (`decor.flowerCore`).
  - `"cherries"`: 2×2 red block (`decor.berryMid`) with top-left highlight (`decor.berryLight`) and bottom-right shade (`decor.berryDark`).
  - `null`: plain foliage bush.

### B. Detailed Rock (`type: "rock"`)
- Clamp width `12..28px`, height `9..22px`.
- Asymmetric faceted arch profile using `Math.pow(Math.cos(...), 0.78)` + small `Math.sin` facet wobble.
- Pick a vertical/diagonal `ridgeX` and a 1px-wide `crack` from `0.24*h` to `0.72*h`.
- Shade with 6-step ramp: `topLight`, `highlight`, `mid`, `shade`, `crack`, `base`.

### C. Reed Clump (`type: "reed"`)
- Clamp height `14..28px`, 7 curved blades spaced by `2px` horizontally (`offsetX = (b - 3) * 2`).
- Bend upper 45% of each blade outward using a power curve (`Math.pow(..., 1.45) * 4 * curveDir`).
- Shade along blade height (`t > 0.78` tip, `t > 0.35` mid, else base).
- Use the `"reed"` shadow mode (darker foliage-tinted shadow).

### D. Organic Grass Tufts (`type: "grass"`) — DIGANTIKAN OLEH E (common grass) pada v2
- Scatter procedurally per tile using cluster centers + fBm density field; skip pixels where `getPatchFieldValue(x, y) > 0.02`.
- 4..10px tall vertical 1px blades with optional left/right side blades and bent top tips.
- Store grass tufts in the separate object/foliage queue so they sort naturally behind/in front of bushes, rocks, and reeds.

### E. Common Grass (`type: "commonGrass"`) — v2
- Sumber: `gambarRumput_01` dari katalog objek bersih (`katalog_objek_bersih.html`). Hanya rumput yang diambil dari katalog; bush dan rock dari katalog tidak dipakai.
- Rumpun berisi 2 sampai 3 helai (`n = 2 + rInt(r, 2)`), tinggi 5 sampai 11 piksel, kemiringan `lean` acak, dan helai ujung kadang bergeser 1 piksel.
- Palet ramp: pangkal `shade`, lalu `olive`, `mid`, dan ujung `light`. Dry grass memakai `theme.dryGrass`.
- Bayangan halus (`soft: true`, `backRows: 1`, `frontRows: 2`, span 6). Hanya dua lapis.
- Dibangkitkan per tile dengan 6 sampai 11 titik. Petak soil dilewati.

### F. Dry Twig (`type: "twig"` — `objects/dry-twig.js`) — v3
- Varian: `"fallen"` (rebah sejajar bidang isometrik), `"cluster"` (silang bertumpuk), atau `"upright"` (ranting bercabang tegak).
- Menggunakan palet `theme.twig` (`highlight`, `mid`, `bark`, `deep`).

### G. Teak Tree (`type: "teak"` — `objects/teak-tree.js`) — v3
- Pohon jati tinggi `166×148` px disimpan sebagai sprite RLE terindeks (`TEAK_SPRITE_META`, `TEAK_SPRITE_RLE`, `getTeakRows`, `drawTeakTree`).
- Gradasi 11-tone dengan dithering Bayer 4×4: 5 tingkat daun (`H`, `B`, `M`, `D`, `S`), 2 tingkat bayangan kanopi bawah senada warna dasar daun (`T`, `U`), dan 4 tingkat kulit kayu/akar banir (`k`, `b`, `d`, `e`).
- Seluruh warna dibaca dari `theme.teak` (tanpa warna hardcoded).

## 5. Aturan Bayangan (v2)

1. Warna bayangan diambil dari permukaan di bawah setiap piksel bayangan, bukan dari satu warna tetap.
2. `grass` memakai `shadow.ground*`, `dry` memakai `shadow.dry*`, dan `soil` memakai `shadow.patch*`.
3. Bush, rock, dan reed memakai bayangan penuh tiga lapis (core, mid, outer).
4. Common grass memakai bayangan halus dua lapis (mid, outer).
5. Bayangan selalu dipotong oleh `insideTopDiamond`.
6. Mode `reed` tetap memakai `shadow.reedDark` dan `shadow.reedDeep`.


## New Procedural Trees (Old Banyan Removed)

- `objects/teak-tree.js` — `drawTeakTree(ctx, geom, theme, bx, by, { seed, scale }, shadowOpts, drawShadow)`: tall procedural teak (`H = 186–209 px`) with ridged bark, buttress roots, tiered branches, and 5-pass broad-leaf shading (`THEME.teak`).
- `objects/coconut-palm.js` — `drawPalmTree(ctx, geom, theme, bx, by, { seed, scale }, shadowOpts, drawShadow)`: procedural coconut palm (`H = 232–245 px`, visual `~213–222 px`, `0.8x` slimmer ringed trunk, straight-then-curved fronds, `1.0 px` leaflet spacing with alternating contrast & dark tips, 4 coconut bunches, `THEME.palm`).
- Old wide umbrella banyan tree sprite has been removed from the catalog.

## Image-to-Procedural Conversion

For new objects based on user reference images, defer the object module implementation to `image-to-procedural-agent`. Integrate its module into the factory/catalog and apply its reported theme requirements. Follow `references/image-to-procedural-guide.md` for project-specific integration conventions.


## Updated Rules (Free Collision-Free Placement & Grass Separation)
- Use `scripts/iso-free-placement.js` for continuous `(x, y)` placement with 2:1 isometric elliptical collision checking instead of 1-object-per-tile limits.
- Keep `grassLayer` separate from `objectLayer` so toggling Grass is instant.
- Bake object sprites without static midday shadows when `shadow-agent` runs dynamic GPU silhouette shadows.
