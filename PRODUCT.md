# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Statis tanpa build: HTML, CSS, ES modules. Semua pemrosesan berjalan di browser pengguna (pdf-lib untuk menulis ulang PDF, pdf.js untuk merender halaman), jadi berkas tidak pernah diunggah. Alasannya: dokumen pribadi (ijazah, KTP, SK) dipakai tanpa server, tanpa akun, dan bisa offline.

## Users

- Orang Indonesia yang harus mengunggah PDF ke portal dengan batas ukuran (lamaran kerja, pendaftaran, pajak, perbankan, kampus): "maksimal 1 MB", "maksimal 500 KB".
- Situasi: sedang mengisi formulir, sudah ditolak sekali karena berkas kebesaran, ingin selesai dalam satu menit, sering di laptop, kadang di ponsel.
- Pekerjaan: "Aku punya batas ukuran. Beri aku PDF yang pasti di bawah batas itu dan masih terbaca."

## Product Purpose

Pengompres PDF yang berbeda dari alat umum: pengguna menentukan ukuran maksimal hasil (misalnya 1 MB), lalu sistem mencari kualitas tertinggi yang masih muat di bawah batas itu. Hasil tidak pernah melebihi batas. Kalau batas mustahil dicapai, sistem berkata jujur dan memberi hasil terkecil yang bisa dicapai.

Ukuran sukses: berkas hasil <= target, terbaca, dan pengguna tidak perlu mencoba-coba tingkat kompresi berulang kali.

## Positioning

"Tentukan batas ukurannya, kami cari kualitas terbaiknya." Bukan slider kualitas yang menebak-nebak. Diproses di perangkat sendiri, berkas tidak keluar dari browser.

## Operating Context

- Satuan: 1 MB = 1.000.000 byte (lebih ketat dari 1 MiB, aman untuk portal yang memakai salah satunya).
- Dokumen sering berupa hasil pindai (satu gambar per halaman), foto, atau dokumen teks dari Word.
- Berkas bisa puluhan MB. Pemrosesan harus menampilkan kemajuan dan tidak membekukan halaman.

## Capabilities and Constraints

- Mode utama: kompres ulang gambar di dalam PDF, teks dan vektor tetap utuh.
- Cadangan: bila mode utama tak cukup, ubah halaman menjadi gambar (teks tak bisa diseleksi lagi). Pengguna boleh mematikannya, dan hasilnya wajib diberi tahu.
- Tidak bisa: PDF berkata sandi (diberi pesan jelas), PDF rusak.
- Tidak ada angka karangan: semua ukuran yang ditampilkan adalah ukuran nyata hasil proses.

## Brand Commitments

- Bahasa Indonesia, nada lugas dan tenang, kata kerja jelas pada tombol ("Kompres PDF", "Unduh hasil").
- Selera pemilik: bersih, minimal, biru langit dan laut, bukan "AI slop". WCAG 2.2 AA wajib.
- Satu keluarga huruf, tanpa eyebrow, tanpa kartu bersarang, tanpa efek dekoratif.

## Evidence on Hand

Asumsi (belum dikonfirmasi pengguna, diambil dari brief satu kalimat): audiens umum Indonesia, pemrosesan di browser, UI Indonesia, tema terang biru laut.
