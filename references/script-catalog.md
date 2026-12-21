# Katalog Kode & Kepemilikan Agen (`isopixel`)

Setiap skrip hanya memiliki **satu agen pemilik** di `agents/`.

## 1. Skrip Inti & Spesialis (`scripts/`)

| Skrip | Agen Pemilik | Peran Tunggal |
| --- | --- | --- |
| `noise-and-dither.js` | `noise-depth-agent` | Hash deterministik, `smoothNoise`, `fbmNoise`, Bayer 4x4, `samplePointInTile`, `getIsoDepth` |
| `noise-coverage.js` | `noise-depth-agent` | Field fBm 5 tile (`grass`, `dry`, `soil`, `sand`, `water` = 100%), *jitter*, kalibrasi bias |
| `iso-ground-builder.js` | `ground-agent` | Geometri diamond isometrik, `insideTopDiamond`, `screenToIsoTile`, `getPatchFieldValue` |
| `iso-tile-boundaries.js` | `ground-agent` | Aturan batas resmi antartile (`wetTintRgb`, `sampleCalmWaterBoundary`, `sampleBoundaryAwareRgb`) |
| `iso-tile-catalog.js` | `ground-agent` | Registrasi 5 tile (`tiles/`) |
| `iso-render-pipeline.js` | `palette-agent` | *Dirty-flag cache* & invalidasi layer granular (bypass hanya saat `siang`) |
| `iso-atmosphere-filters.js` | `palette-agent` | Preset warna Waktu (`pagi`, `siang`, `sore`, `malam`) statis 1×1 |
| `iso-time-cycle.js` | `palette-agent` | Siklus waktu 24 jam kontinu (`TIME_PRESET_HOURS`, `CLOCK_RATIOS`, `TIME_KEYFRAMES`, `sampleContinuousTimeFilter`) — tanpa siklus bayangan |
| `iso-shadow-system.js` | `shadow-agent` | Bayangan statis (midday) berbasis akumulator piksel & `SHADOW_KEYS` untuk 5 permukaan (`grass`, `dry`, `soil`, `sand`, `water`) |
| `iso-object-factory.js` | `object-agent` | Orkestrator `objectLayer`, helper gambar objek, & ekspor `SHADOW_KEYS` |
| `iso-free-placement.js` | `object-agent` | Penempatan objek bebas `(x, y)` anti-tabrakan elips 2:1 |
| `iso-reflection.js` | `object-agent` | Layer pantulan statis per komponen water terhubung, sprite objek ter-cache, clipping per kolam, tint, dan distorsi baris noise |
| `iso-camera-controller.js` | `camera-agent` | DPR scaling, pan, cursor zoom, pulsing hover 4 segitiga sudut |

## 2. Katalog Tile (`tiles/`)
- `grass.js`, `dry.js`, `soil.js`, `sand.js`, `water.js`

## 3. Katalog Objek (`objects/`)
- Pohon: `teak-tree.js`, `coconut-palm.js`, `desert-tree.js`
- Semak & vegetasi: `bush.js`, `dry-desert-bush.js`, `desert-vine.js`, `sedge.js`, `grass-tufts.js`
- Tepi air: `reed.js`, `cattail.js`, `pickerelweed.js`
- Gurun / karang: `cactus.js`, `rock.js`, `dry-twig.js`

## 4. Kontrak Koordinasi
- `noise-depth-agent` -> menyediakan `surfaceCache` & `terrainAt(px, py)`.
- `palette-agent` -> menyediakan `THEME` nativ tunggal, filter waktu `pagi`/`siang`/`sore`/`malam`, & siklus jam 24 jam.
- `shadow-agent` -> menyediakan bayangan statis midday & `SHADOW_KEYS` 5 permukaan.
- `object-agent` -> merender objek & memanggil bayangan statis sesuai `terrainAt`.
- `camera-agent` -> mengatur transform tampilan, DPR, pan, zoom, & hover.
