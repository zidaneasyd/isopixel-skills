# Refleksi Objek di Air

`scripts/iso-reflection.js` merender pantulan objek secara statis pada layer terpisah dari `terrainBuffer` dan `objectLayer`. Skrip menerima sampler permukaan aktif, daftar objek dengan posisi akar `(x, y)`, dan callback gambar objek; mask water dibuat otomatis.

```js
import { buildIsoReflectionLayers } from "../scripts/iso-reflection.js";

const reflectionLayers = buildIsoReflectionLayers({
  width: geom.worldW,
  height: geom.worldH,
  surfaceAt: (x, y) => surfaceAtMulti(geom, x, y),
  objects: sceneObjects,
  getObjectBounds: boundsForObject,
  drawObject: drawObjectWithoutShadow
});
```

Alur render:
1. Skrip mengelompokkan piksel water yang tersambung menjadi komponen kolam terpisah dan membuat mask/bounds lokal untuk masing-masing.
2. Setiap objek dirender sekali ke sprite ter-cache. Berikan `spriteCache` Map yang sama pada rebuild agar sprite tidak perlu dirender ulang. `getObjectBounds` harus menyertakan seluruh siluet objek tinggi dan garis pangkal `baseY`.
3. Balik sprite pada garis pangkal (`yPantul = 2 * baseY - ySumber`), lalu skip komponen kolam yang tidak beririsan dengan bounds pantulan.
4. Potong ke mask kolam masing-masing, beri tint, dan geser baris menggunakan fBm noise. Fungsi mengembalikan array layer lokal `{ id, x, y, area, canvas }`, satu per komponen air yang menerima pantulan.
5. Komposit setiap layer di posisi `(x, y)` di atas air dan di bawah objek asli. Terapkan filter waktu yang sama dengan layer terrain.

`surfaceAt` adalah sumber kebenaran permukaan aktif (misalnya `surfaceAtMulti` yang membaca cache hasil komposisi inspector). Mask dibuat hanya dari piksel bertipe `water`, jadi pantulan tidak bisa muncul di `grass`, `soil`, `dry`, atau `sand`. Tanaman tinggi yang pantulannya menyentuh dua kolam otomatis terpotong dan masuk ke kedua layer kolam tanpa menetapkan sudut atau pond per tanaman.

`drawObject` menggambar objek pada koordinat dunia aslinya. `getObjectBounds` menentukan ukuran sprite yang dicache; bounds yang terlalu kecil akan memotong objek sebelum dipantulkan. Bangun ulang layers hanya saat objek, seed, atau komposisi tile berubah. Jika descriptor objek dimutasi atau palet berubah, kosongkan `spriteCache` sebelum rebuild. Gunakan integer pixel coordinates dan nonaktifkan image smoothing; jangan menambahkan RAF hanya untuk pantulan.
