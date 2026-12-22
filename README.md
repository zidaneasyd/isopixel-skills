# isopixel — Isometric Pixel-Art Terrain Skill (Multi-Agent)

Skill modular untuk membangun scene terrain isometrik pixel-art 2D HTML5 Canvas dengan fokus pada:
- Geometri plane isometrik & aturan ukuran (`1280×640`, tile `128×64`)
- Kamera pan & cursor zoom dengan skala DPR
- 5 jenis tile (`grass`, `dry`, `soil`, `sand`, `water`) dengan field noise & batas organik
- Katalog objek prosedural (`objects/`) & penempatan bebas anti-tabrakan
- Bayangan statis (midday) berbasis permukaan dengan `SHADOW_KEYS` untuk 5 ground
- Siklus & filter waktu `pagi`, `siang`, `sore`, `malam` (tanpa musim, cuaca, purnama, palet kustom, animasi angin, atau siklus bayangan dinamis)

## Template dan Demo

- [`templates/iso-terrain-engine.html`](templates/iso-terrain-engine.html) adalah template engine/editor lengkap untuk dikembangkan: inspektor komposisi 5 tile, seed noise, objek, kamera, dan filter waktu.
- [`templates/tampilan-kanvas-blueprint.html`](templates/tampilan-kanvas-blueprint.html) adalah template kanvas isometrik 2:1 bergaya blueprint: latar putih, grid snap, node, pan/zoom, panel kaca terang, empat mode hover bergantian (cell, ruas, placement, sudut), dan hook `renderSceneLayer`.
- [`examples/iso-plane.html`](examples/iso-plane.html) adalah demo fitur spesifik: dua kolam water organik, pantulan pohon jati tinggi yang terpotong ke tiap kolam, alang-alang, pan/zoom, dan filter waktu.

Keduanya sengaja dipisah: gunakan template untuk memulai scene baru, dan example untuk mempelajari atau melihat pantulan multi-kolam. Example ini berdiri sendiri dan bukan salinan template.

## Struktur

- `SKILL.md`: orkestrator utama (daftar agen, aturan arsitektur, alur dispatch & perakitan).
- `agents/` (7 agen):
  - `palette-agent.md`: `THEME` nativ tunggal, dirty-flag pipeline, dan filter waktu.
  - `noise-depth-agent.md`: hash, fBm noise, dithering Bayer, urutan kedalaman, dan cakupan 5 tile = 100%.
  - `ground-agent.md`: `terrainBuffer`, geometri diamond, 5 tile, batas organik, dan sisi elevasi.
  - `shadow-agent.md`: bayangan statis midday & `SHADOW_KEYS` 5 permukaan.
  - `object-agent.md`: `objectLayer`, penempatan bebas, dan katalog objek prosedural.
  - `image-to-procedural-agent.md`: mengubah gambar referensi menjadi modul objek pixel-art prosedural.
  - `camera-agent.md`: skala DPR, pan, zoom, dan hover.
- `scripts/` (13 skrip):
  - `noise-and-dither.js`, `noise-coverage.js`
  - `iso-ground-builder.js`, `iso-tile-boundaries.js`, `iso-tile-catalog.js`
  - `iso-shadow-system.js`
  - `iso-object-factory.js`, `iso-free-placement.js`, `iso-reflection.js`
  - `iso-camera-controller.js`
  - `iso-atmosphere-filters.js`, `iso-time-cycle.js`, `iso-render-pipeline.js`
- `tiles/` (5 file): `grass.js`, `dry.js`, `soil.js`, `sand.js`, `water.js`
- `objects/` (14 file): `bush.js`, `cactus.js`, `cattail.js`, `coconut-palm.js`, `sedge.js`, `desert-tree.js`, `desert-vine.js`, `dry-desert-bush.js`, `dry-twig.js`, `grass-tufts.js`, `pickerelweed.js`, `reed.js`, `rock.js`, `teak-tree.js`
- `references/`:
  - `script-catalog.md`: katalog kepemilikan skrip terbaru.
  - `atmosphere-filters.md`: panduan warna waktu (`pagi`, `siang`, `sore`, `malam`).
  - `tile-boundaries.md`: aturan batas resmi antar 5 tile.
  - `reflection.md`: API pantulan objek statis dengan mask per kolam dan distorsi noise.
  - `ui-standard.md`: standar UI terpadu (toolbar kaca gelap bawah + panel inspektor 5 tile kiri).
  - `image-to-procedural-guide.md`: panduan implementasi khusus proyek untuk mengubah referensi gambar menjadi objek prosedural. Standar umum image-to-procedural ada di bagian terkait pada `SKILL.md`.
- `templates/iso-terrain-engine.html`: engine/editor HTML siap pakai dengan inspektor 5 tile, pengacakan noise deterministik (`rng(seed)`), dan warna nativ tunggal (`THEME`) untuk filter `pagi`/`siang`/`sore`/`malam`.

## Catatan Perubahan

- Dihapus: animasi angin (`wind-agent.md`, `iso-wind-motion.js`), file instalasi (`INSTALL.md`, `install.sh`), `custom-palettes.md`, fitur musim/cuaca/purnama, seluruh sistem preset palet (`palette-presets.json`, `temperate-meadow`, `autumn-grove`, `midnight-moss`; warna dasarnya diambil sebagai `THEME` nativ), serta siklus bayangan dinamis (`computeShadowVector`).
- Disatukan: `inspector-panel-ui.md` digabungkan ke dalam `references/ui-standard.md`.
- Dipertahankan: bayangan statis midday + `SHADOW_KEYS` untuk 5 permukaan, siklus waktu 24 jam (`pagi`/`siang`/`sore`/`malam`), dan panduan objek prosedural.
