# Kompres PDF

Kompres PDF sampai **ukuran maksimal yang kamu tentukan** (misalnya 1 MB). Sistem mencari kualitas
tertinggi yang hasilnya masih di bawah batas itu. Semua berjalan di browser: berkas tidak diunggah ke server dan tidak disimpan di mana pun. Berkas hanya ada di memori tab selama halaman terbuka. Yang disimpan browser hanya pilihan batas ukuran terakhir (`localStorage`).

## Menjalankan

```bash
npm install      # sekali saja, untuk mengambil library
npm run vendor   # menyalin pdf-lib dan pdf.js ke vendor/ (sudah ada di repo ini)
npm start        # http://localhost:4322
```

Aplikasinya statis (HTML, CSS, ES modules, tanpa build). Untuk memasangnya di web, unggah isi folder ini
(kecuali `node_modules/`) ke hosting statis apa pun: GitHub Pages, Cloudflare Pages, Netlify.
Harus lewat `http(s)`; membuka `index.html` langsung dari `file://` tidak jalan karena memakai ES module dan worker.

## Bahasa

Indonesia dan Inggris (tombol ID/EN di pojok kanan atas, atau `?lang=en`). Teks ada di `js/i18n.js`; menambah bahasa berarti menambah satu objek di sana. Pilihan bahasa diingat di `localStorage`.

## Cara kerja

1. **Rapikan struktur.** Aliran yang belum dikompres di-deflate, objek dipadatkan. Gambar tidak disentuh.
2. **Kompres ulang gambar.** Gambar JPEG, dan gambar PNG/Flate RGB atau abu-abu (termasuk yang transparan),
   ditulis ulang sebagai JPEG dengan kombinasi skala dan kualitas. Teks dan vektor tetap utuh dan bisa diseleksi.
   Tangga kualitas dicari dengan bisection, lalu dihaluskan 4 langkah supaya hasil mendekati batas.
   Gambar yang tidak jadi lebih kecil dibiarkan seperti aslinya.
3. **Ubah halaman jadi gambar** (opsional, bisa dimatikan). Bila langkah 2 belum cukup, tiap halaman dirender
   dengan pdf.js menjadi JPEG, dengan pencarian dpi dan kualitas yang sama. Teks tidak bisa diseleksi lagi.
   Sebelum merender semua halaman, empat halaman contoh diuji dulu; dokumen teks sering justru membesar
   kalau dijadikan gambar, dan kalau begitu langkah ini dilewati.

Ukuran yang ditampilkan selalu ukuran byte nyata dari berkas hasil. 1 KB = 1.000 byte dan 1 MB = 1.000.000 byte
(lebih ketat daripada MiB, jadi aman untuk portal mana pun). Kalau batas mustahil dicapai, aplikasi bilang
terus terang dan menawarkan hasil terkecil yang bisa dibuat.

## Yang tidak ditangani

- PDF berkata sandi: diberi pesan jelas, tidak diproses.
- Gambar CMYK, Indexed, JBIG2, CCITT, JPX, dan gambar 1-bit: dibiarkan apa adanya (biasanya sudah kecil).
- Mode "halaman jadi gambar" menghilangkan tautan, daftar isi, dan teks yang bisa diseleksi.
- Browser: Chrome, Edge, Safari 16.4+, atau Firefox terbaru (butuh `CompressionStream`).

## Berkas

```
index.html        Halaman
css/              tokens.css (warna, ukuran), base.css, app.css
js/compress.js    Mesin kompres (tanpa UI)
js/app.js         Antarmuka
vendor/           pdf-lib dan pdf.js (salinan lokal, jalan offline)
serve.mjs         Server statis untuk dipakai lokal
DESIGN.md         Keputusan desain
```
