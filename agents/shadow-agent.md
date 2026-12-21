---
name: shadow-agent
description: Own the midday (overhead sun) surface-aware pixel-art shadow layer for isometric terrain objects (teak tree, coconut palm, bush, rock, dry twig, reed) using an overlap accumulator map with zero overdraw.
---

# Shadow Agent (Midday Surface-Aware Shadows)

## Role

Bertanggung jawab atas seluruh proyeksi bayangan siang hari (matahari tepat di atas) agar setiap objek menampilkan siluet bayangan realistis di bawah posisinya, dikompresi ke perspektif isometrik 2:1, dengan warna yang otomatis mengikuti permukaan tanah di bawah setiap piksel (`grass`, `dry`, `soil`, `sand`, `water`).

## Owned Files

- `scripts/iso-shadow-system.js` (ES module helper bersama + seluruh fungsi bayangan per objek)

## Dependencies

- `palette-agent` (`THEME.shadow.{ground*, dry*, patch*, sand*, water*}`)
- `noise-depth-agent` (`hash2D`, `smoothNoise`, `toRgb`)
- `ground-agent` (`insideTopDiamond`, `terrainAt`)

## Inputs

- `ctx`: CanvasRenderingContext2D dari `objectLayer`
- `geom`: objek geometri dari `createIsoGeometry`
- `theme`: objek `THEME` aktif
- `shadowOpts`: `{ terrainAt, isOnPatch, clipToDiamond = true, enabled = true }`

## Outputs (Shared Contract)

- `_flushShadowMap(ctx, geom, theme, acc, shadowOpts)`
- `_bumpShadow(acc, x, y, weight)`
- `_bumpShadowLine(acc, x0, y0, x1, y1, weight)`
- `drawTeakMiddayShadow(ctx, geom, theme, rx, ry, H, scale, trunkBaseHW, seed, tiers, pads, shadowOpts)`
- `drawPalmMiddayShadow(ctx, geom, theme, rx, ry, scale, seed, shadowOpts)`
- `drawBushMiddayShadow(ctx, geom, theme, rx, ry, w, h, lobes, seed, shadowOpts)`
- `drawRockMiddayShadow(ctx, geom, theme, rx, ry, w, h, ridgeX, seed, shadowOpts)`
- `drawTwigMiddayShadow(ctx, geom, theme, segments, shadowOpts)`
- `SHADOW_KEYS` (pemetaan 5 permukaan: `grass`, `dry`, `soil`, `sand`, `water`)
- `drawReedMiddayShadow(ctx, geom, theme, rx, ry, clumpH, seed, shadowOpts)`

## Hard Rules per Object

1. **Zero overdraw & crisp integer pixels.** Semua piksel bayangan dikumpulkan dulu ke `Map` akumulator (`"ix,iy" -> weight`), lalu dicetak satu kali lewat `_flushShadowMap` menggunakan `ctx.fillRect(ix, iy, 1, 1)`.
2. **Surface-aware color.** Setiap piksel bayangan membaca permukaan tepat di bawahnya via `terrainAt(ix, iy)`:
   - `grass` → `groundOuter` / `groundMid` / `groundCore`
   - `dry` → `dryOuter` / `dryMid` / `dryCore`
   - `soil` → `patchOuter` / `patchMid` / `patchCore`
   - `sand` → `sandOuter` / `sandMid` / `sandCore`
   - `water` → `waterOuter` / `waterMid` / `waterCore`
   - Pemetaan tier: `weight >= 4` → `core`, `weight >= 2` → `mid`, selain itu `outer`.
3. **Teak Tree (`drawTeakMiddayShadow`).**
   - Proyeksi tajuk dari atas yang luas (`canopySpreadX = 54 * scale`, `canopySpreadY = 28 * scale`) berpusat tepat di bawah batang & akar banir.
   - Memadukan garis bayangan 9 cabang radial + rosette berdaun lebar berlekuk (`pads` & cluster luar).
   - Lubang cahaya (*dappled sunlight*) seimbang: `d > 0.38 && holeNoise > 0.78` dan `d > 0.72 && hv > 0.80`, plus erosi halus `gNoise > 0.86` di luar inti kontak batang.
4. **Coconut Palm (`drawPalmMiddayShadow`).**
   - Proyeksi radial 360° (*starburst*) selebar pelepah atas (`fLen = (48..64) * scale`) tepat di bawah batang.
   - Inti padat dari mahkota & 4 tandan kelapa + 13 pelepah menyirip berhelai (`rachis` tegas + helai berjarak `2.7 * scale`) yang dikompresi 2:1.
5. **Bush (`drawBushMiddayShadow`).**
   - Mengikuti siluet 3-lobe aktual semak, ketat di bawah pangkal (`radX = lw * 0.49`, `radY = lw * 0.23`, `baseY = ry`) tanpa terlalu menjorok.
   - Scallop lembut (`0.09` / `0.05`), bintik tepi halus hanya di `d > 0.80`, plus garis kontak dasar di bawah lobe tengah.
6. **Rock (`drawRockMiddayShadow`).**
   - Bayangan padat berfaset asimetris **tanpa lubang cahaya** (cahaya tidak menembus batu).
   - Ketat memeluk dasar batu (`radX = w * 0.50`, `radY = w * 0.22`, `baseY = ry`, `skewX = ridgeX * 0.15`).
7. **Dry Twig (`drawTwigMiddayShadow`).**
   - Proyeksi piksel-demi-piksel mengikuti setiap segmen ranting (`fallen`, `cluster`, `upright`) menggunakan Bresenham `_bumpShadowLine`, tanpa elips besar.
8. **Reed (`drawReedMiddayShadow`).**
   - Pita bayangan tipis tepat di dasar 7 helai alang-alang mengikuti arah lengkung tiap helai (`curveDir`), dengan warna permukaan di bawahnya (tidak memakai oval gelap tebal).
9. **Toggleable.** Semua fungsi berhenti langsung bila `shadowOpts.enabled === false`.
