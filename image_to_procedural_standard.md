# Standar Umum: Image-to-Procedural

Dokumen ini menjadi panduan umum untuk menerjemahkan gambar referensi menjadi aset visual prosedural. Terapkan pada objek, karakter, tanaman, struktur, dan elemen lingkungan; sesuaikan detail implementasi dengan gaya proyek, engine, dan batasan aset yang digunakan. Tujuannya adalah mempertahankan ciri visual utama referensi sambil menghasilkan variasi yang terkontrol dan dapat diulang.

---

## 1. Pahami Referensi dan Konteks Proyek

Sebelum membuat geometri atau kode:

1. **Kenali identitas visual:** catat siluet, proporsi, bagian khas, material, dan detail yang membuat aset mudah dikenali. Jangan menganggap kategori atau urutan lapisan tertentu berlaku untuk semua aset.
2. **Pahami tujuan pemakaian:** periksa ukuran tampilan, perspektif, latar/permukaan, palet, arah cahaya, serta aset sejenis yang sudah ada di proyek. Ikuti konvensi proyek bila tersedia.
3. **Tetapkan batas kanvas:** tentukan area gambar dan ruang aman berdasarkan ukuran serta kemungkinan variasi. Pastikan bagian penting tidak terpotong.
4. **Pilih representasi yang sesuai:** gunakan lapisan atau komponen terpisah bila membantu kedalaman dan pengurutan; gunakan bentuk langsung bila aset sederhana. Susun bagian dari belakang ke depan hanya jika tumpang tindih memerlukannya.
5. **Pisahkan ciri tetap dan variasi:** pertahankan fitur identitas; variasikan hanya parameter yang tidak mengubah jenis atau keterbacaan aset.

---

## 2. Rancang Model Prosedural

Ubah pengamatan menjadi aturan geometri yang dapat digunakan kembali, bukan salinan koordinat dari satu gambar:

1. Pilih titik acuan yang bermakna untuk aset (misalnya titik pijak, pusat, atau titik sambungan) dan hitung komponen relatif terhadapnya.
2. Gunakan sistem koordinat dan proyeksi yang sama dengan proyek. Untuk komponen yang harus bertemu atau sejajar, gunakan fungsi/parameter geometri bersama agar tidak terjadi celah atau pergeseran.
3. Tentukan struktur, rentang, dan relasi parameter sebelum menambahkan detail: ukuran bagian, jumlah komponen, lengkungan, kepadatan, ketebalan, dan batas variasi.
4. Pastikan parameter variasi menghasilkan bentuk yang tetap masuk akal pada batas minimum dan maksimum, bukan hanya pada nilai default.
5. Jangan menambahkan detail acak yang tidak didukung referensi atau yang merusak siluet dan keterbacaan aset.

---

## 3. Gaya, Warna, dan Rendering

- Ikuti gaya visual, palet, dan konvensi warna yang sudah dipakai proyek. Jika proyek menyediakan tema atau palet bernama, gunakan itu alih-alih menyebarkan nilai warna di logika gambar.
- Susun warna berdasarkan fungsi visual (misalnya terang, dasar, bayangan, aksen); nama dan jumlah tingkat warna mengikuti kebutuhan aset dan sistem proyek.
- Jaga arah cahaya, kontras, dan batas material tetap konsisten dengan referensi dan lingkungan aset.
- Gunakan outline, antialiasing, buffer, atau teknik tepi lain sesuai gaya proyek. Untuk pixel art, pertahankan tepi tajam dan hindari warna fringe yang tidak disengaja.
- Buat detail cukup besar dan kontras untuk terbaca pada ukuran pemakaian sebenarnya; jangan mengandalkan pembesaran untuk menyamarkan masalah.

---

## 4. Implementasi

1. Ikuti API, struktur file, helper, format aset, dan pola ekspor yang sudah digunakan proyek. Hindari memperkenalkan kontrak fungsi atau ketergantungan baru tanpa kebutuhan.
2. Buat hasil deterministik bila aset memiliki variasi acak: input yang sama harus menghasilkan output yang sama. Gunakan mekanisme seed proyek jika tersedia, dan pisahkan variasi bentuk dari tekstur bila itu membantu kestabilan.
3. Gunakan resolusi, pembulatan koordinat, dan pengaturan smoothing yang tepat untuk gaya output. Pada pixel art, koordinat piksel harus konsisten dan tidak menghasilkan blur yang tidak disengaja.
4. Tangani fitur opsional seperti bayangan, mask, atau layer sesuai kontrak yang ada; periksa keberadaannya sebelum memanggil jika memang bersifat opsional.
5. Jaga parameter tetap terbatas dan bermakna. Berikan nilai default yang aman dan validasi batas jika input dapat berasal dari luar generator.

---

## 5. Verifikasi dan Iterasi

Periksa output pada ukuran pemakaian sebenarnya dan pada pembesaran yang sesuai untuk menilai detail. Bila aset memiliki variasi seed, uji beberapa seed termasuk nilai batas:

- [ ] Siluet, proporsi, dan fitur identitas terbaca pada skala pemakaian.
- [ ] Posisi, titik acuan, dan tumpang tindih sesuai dengan konteks scene.
- [ ] Detail, material, warna, dan pencahayaan konsisten dengan referensi serta gaya proyek.
- [ ] Tidak ada bagian penting yang terpotong, celah tak disengaja, atau artefak rendering.
- [ ] Variasi seed tetap dapat dikenali sebagai aset yang sama dan tidak menghasilkan geometri rusak.
- [ ] Aset berfungsi melalui jalur integrasi proyek, termasuk fitur opsional yang didukung.

Perbaiki masalah dari bentuk besar ke kecil: siluet dan proporsi terlebih dahulu, lalu struktur, warna, dan detail. Setelah lolos, integrasikan aset dan perbarui dokumentasi atau katalog proyek yang relevan.
