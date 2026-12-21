# Refleksi Objek di Air

`scripts/iso-reflection.js` merender pantulan objek secara statis pada layer terpisah dari `terrainBuffer` dan `objectLayer`. Skrip menerima sampler permukaan aktif, daftar objek dengan posisi akar `(x, y)`, dan callback gambar objek; mask water dibuat otomatis.

```js
import { buildIsoReflectionLayer } from "../scripts/iso-reflection.js";

const reflectionLayer = buildIsoReflectionLayer({
  pond: { cx: 700, cy: 320, rx: 225, ry: 112 },
  width: geom.worldW,
  height: geom.worldH,
  surfaceAt: (x, y) => surfaceAtMulti(geom, x, y),
  objects: reeds,
  drawObject(ctx, reed) {
    drawReed(ctx, geom, theme, reed.x, reed.y, reed.height, reed.seed);
  }
});
```

Alur render:
1. Hitung sudut objek terhadap pusat kolam pada koordinat elips. Sudut default berpusat ke arah atas layar (`π/2`) dengan sektor `0.34π`; `featherAngle` melembutkan tepi sektor. Objek depan dan samping di luar sektor tidak dipantulkan.
2. Balik gambar secara vertikal pada garis akar (`translate(0, 2 * y)` dan `scale(1, -1)`).
3. Skrip membuat `surfaceMask` dari permukaan bertipe `water`, memotong hasil dengan mask itu, memberi tint, lalu menggeser baris horizontal menggunakan fBm noise untuk riak pixel-art.
4. Komposit `reflectionLayer` di atas air dan di bawah objek asli. Terapkan filter waktu yang sama dengan layer terrain.

`surfaceAt` adalah sumber kebenaran permukaan aktif (misalnya `surfaceAtMulti` yang membaca cache hasil komposisi inspector). Skrip otomatis membuat mask hanya untuk piksel yang bertipe `water`, sehingga pantulan tak dapat muncul di `grass`, `soil`, `dry`, atau `sand`, meskipun peta tile berubah. Jika juga memberi `waterMask`, mask tersebut hanya mempersempit area water yang berasal dari `surfaceAt`; tidak dapat memperluas pantulan ke tile lain. Bangun ulang layer setelah komposisi/seed berubah agar mengikuti cache terbaru.

Callback hanya menggambar objek pada posisi aslinya; transformasi refleksi, mask, dan distorsi ditangani skrip. Gunakan integer pixel coordinates dan nonaktifkan image smoothing. Efek bawaan statis; jangan menambahkan RAF hanya untuk pantulan.
