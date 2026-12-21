# Aturan Standar Batas Antar Jenis Tile

Referensi resmi untuk modul `scripts/iso-tile-boundaries.js`. Semua batas dibelokkan menggunakan *dual-scale domain warping* `fbmNoise` (skala `36` dan `15`) agar tidak pernah berupa garis lurus atau kotak.

## 1. Domain Warping
```js
const warpA = (fbmNoise(px, py, 36, 3, 191, 313) - 0.5) * 0.20;
const warpB = (fbmNoise(px, py, 15, 2, 577, 733) - 0.5) * 0.08;
const w = warpA + warpB;
```

## 2. Matriks Transisi Antar Pasangan Tile

| Pasangan | Aturan Visual | Kunci Warna (`THEME`) |
| --- | --- | --- |
| **Water ↔ Sand** | 3 lapis riak buih & dangkal melengkung mengikuti tepi pasir (`d < 0.018`, `0.052`, `0.098`) yang diputus secara organik oleh noise; tepi pasir mendapat pita pasir basah tipis (`wf > -0.012`, `wf > -0.032`). | `water.foam`, `water.shallow`, `water.light`, `sand.shade`, `sand.warm`, `water.deep` |
| **Water ↔ Grass** | **Wajib grass basah** (hijau gelap agak sejuk), **dilarang** memakai warna tanah (`patch.*`). Transisi 2 tingkat (`f.waterF > -0.026` basah pekat, `f.waterF > -0.064` lembap). | `ground.shade` di-tint `wetTintRgb(..., water.deep)` |
| **Water ↔ Soil** | Sisi tanah/lumpur basah gelap di tepi air (`f.waterF > -0.028` lumpur basah, `f.waterF > -0.068` tanah lembap). | `patch.rim`, `patch.deep`, `water.deep` |
| **Soil ↔ Grass** | Pinggiran *soil* gelap (`rim`/`deep` untuk `soilF < 0.045`), plus bintik luar *soil* di atas *grass* (`-0.055 < soilF <= 0`, ambang `> 0.78`). | `patch.rim`, `patch.deep`, `patch.dark` |
| **Dry ↔ Grass** | Tepi berstipple halus (`dryF < 0.042`, ambang `> 0.56`) menyatu ke `ground.olive`. | `dryGrass.*`, `ground.olive` |
| **Sand ↔ Grass / Dry / Soil** | Tepi pasir berbulu (`sandF < 0.032`) dengan bintik acak ke permukaan tetangga. | `sand.warm`, `dryGrass.mid`, `patch.mid`, `ground.olive` |

## 3. Bayangan di Atas Air & Semua Permukaan
Setiap piksel bayangan dari `scripts/iso-shadow-system.js` otomatis memilih palet `SHADOW_KEYS` berdasarkan `terrainAt(ix, iy)`:
- `grass` → `shadow.groundOuter/Mid/Core`
- `dry` → `shadow.dryOuter/Mid/Core`
- `soil` → `shadow.patchOuter/Mid/Core`
- `sand` → `shadow.sandOuter/Mid/Core`
- `water` → `shadow.waterOuter/Mid/Core`
