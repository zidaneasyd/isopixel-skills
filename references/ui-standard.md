# Standar UI Terpadu (`templates/iso-terrain-engine.html`)

Dokumen ini menyatukan standar tampilan canvas/toolbar bawah dan panel inspektor 5 tile di sisi kiri. Semua kontrol **musim**, **cuaca**, **bulan purnama**, **palet kustom**, **angin**, dan **siklus bayangan dinamis** telah dihapus.

## Template Kanvas Blueprint

Template `templates/tampilan-kanvas-blueprint.html` menggunakan kanvas isometrik 2:1 putih dengan toolbar bawah terpisah dari editor terrain. Empat mode hover bersifat saling bergantian dan hanya satu yang aktif:

- `Cell`: sorotan isometrik pada satu sel grid.
- `Ruas`: sorotan pada ruas grid terdekat.
- `Placement`: marker diamond 16×8 px yang mengikuti kursor.
- `Sudut`: sorotan node/corner terdekat; semua node lain tetap memakai warna normal.

## 1. Struktur Layout Utama
- **Tanpa header atas.** Kanvas memenuhi `100vw × 100vh`.
- **HUD 5 kolom polos** tepat di atas toolbar bawah (menampilkan info ringkas tile/posisi/zoom/waktu).
- **Toolbar kaca gelap bawah** (`backdrop-filter: blur(10px) saturate(1.1);`) berisi:
  - Tombol ikon Lucide tanpa border dalam.
  - Toggle bayangan statis midday (ON/OFF).
  - Kontrol kamera (pan/zoom/reset view).
  - Kontrol **Waktu** hanya 4 preset: `Pagi` (`sunrise`), `Siang` (`sun`), `Sore` (`sunset`), `Malam` (`moon`).
  - Tanpa tombol/dropdown Musim (`Normal`/`Autumn`), Cuaca (`Cerah`/`Mendung`), `Bulan Purnama`, `Palet Kustom`, atau `Angin`.

## 2. Popover Waktu (4 Pilihan)
```html
<div class="pop" id="popAtmo" role="menu">
  <button data-time="pagi" role="menuitem"><i data-lucide="sunrise"></i><span>Pagi</span></button>
  <button class="active" data-time="siang" role="menuitem"><i data-lucide="sun"></i><span>Siang</span></button>
  <button data-time="sore" role="menuitem"><i data-lucide="sunset"></i><span>Sore</span></button>
  <button data-time="malam" role="menuitem"><i data-lucide="moon"></i><span>Malam</span></button>
</div>
```

## 3. Panel Inspektor 5 Tile (Kiri, Transparan)
Panel frosted-glass di sisi kiri dengan bar bertumpuk 5 segmen, 5 slider saling terkait (`sum = 100%`), slider `Jitter`, tombol `Acak`, dan tombol `Rata 20%`:

```html
<aside aria-label="Inspektor 5 jenis tile" class="inspector-left" id="tileInspector">
  <div class="insp-head">
    <span>Inspektor Tile</span>
    <span id="inspSeedLabel">#2026</span>
  </div>
  <div class="insp-stack" aria-hidden="true">
    <div class="insp-seg" id="segGrass"></div>
    <div class="insp-seg" id="segDry"></div>
    <div class="insp-seg" id="segSoil"></div>
    <div class="insp-seg" id="segSand"></div>
    <div class="insp-seg" id="segWater"></div>
  </div>
  <div class="insp-row">
    <div class="insp-label"><span class="insp-name"><span class="insp-dot" id="dotGrass"></span>Grass</span><span class="insp-val" id="valGrass">30%</span></div>
    <input class="insp-slider" id="slGrass" data-tile="grass" type="range" min="0" max="100" step="1" value="30" />
  </div>
  <div class="insp-row">
    <div class="insp-label"><span class="insp-name"><span class="insp-dot" id="dotDry"></span>Dry Grass</span><span class="insp-val" id="valDry">15%</span></div>
    <input class="insp-slider" id="slDry" data-tile="dry" type="range" min="0" max="100" step="1" value="15" />
  </div>
  <div class="insp-row">
    <div class="insp-label"><span class="insp-name"><span class="insp-dot" id="dotSoil"></span>Soil</span><span class="insp-val" id="valSoil">15%</span></div>
    <input class="insp-slider" id="slSoil" data-tile="soil" type="range" min="0" max="100" step="1" value="15" />
  </div>
  <div class="insp-row">
    <div class="insp-label"><span class="insp-name"><span class="insp-dot" id="dotSand"></span>Sand</span><span class="insp-val" id="valSand">20%</span></div>
    <input class="insp-slider" id="slSand" data-tile="sand" type="range" min="0" max="100" step="1" value="20" />
  </div>
  <div class="insp-row">
    <div class="insp-label"><span class="insp-name"><span class="insp-dot" id="dotWater"></span>Water</span><span class="insp-val" id="valWater">20%</span></div>
    <input class="insp-slider" id="slWater" data-tile="water" type="range" min="0" max="100" step="1" value="20" />
  </div>
  <div class="insp-row sep-top">
    <div class="insp-label"><span>Jitter</span><span class="insp-val" id="jitterVal">0.12</span></div>
    <input class="insp-slider" id="soilJitterSlider" type="range" min="0" max="0.50" step="0.01" value="0.12" />
  </div>
  <div class="insp-actions">
    <button class="insp-btn" id="btnNoiseSeed" type="button"><i data-lucide="shuffle"></i><span>Acak</span></button>
    <button class="insp-btn" id="btnEqualize" type="button"><i data-lucide="equal"></i><span>Rata 20%</span></button>
  </div>
</aside>
```

## 4. Aturan Warna & Posisi Panel
- Bobot default seimbang: `{ grass: 30, dry: 15, soil: 15, sand: 20, water: 20 }`.
- Desktop: `left: 14px; top: 50%; transform: translateY(-50%); width: 222px;` dengan `backdrop-filter: blur(10px) saturate(1.1);`.
- Mobile fallback: `top: 10px; left: 8px; width: 184px;`.
- Warna dot/swatch selalu membaca `THEME` (`ground.mid`, `dryGrass.mid`, `patch.mid`, `sand.gold`, `water.light`).

- **Offset kamera (`fitCamera`):** gunakan `leftClear = viewW > 640 ? 180 : 0` dan `focusX = geom.cx - (viewW > 640 ? 70 / zoom : 0)` agar plane tidak tertutup panel inspektor kiri.
- **Pemisahan tombol acak:** `btnNoiseSeed` (`Acak` di panel kiri) mengacak bentuk peta 5 tile, sedangkan `btnRandomSeed` (toolbar bawah) mengacak seed objek & peta.
