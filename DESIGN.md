# Design contract: Kompres PDF

Surface: layar alat (Operate). Bahasa Indonesia. Tema terang, satu aksen. Tanpa dekorasi: warna dan gerak hanya membawa status.

## Warna (semua token di `css/tokens.css`, pasangan teks lulus WCAG 2.2 AA)

| Token | Hex | Peran |
| --- | --- | --- |
| paper | `#F6F9FC` | Latar halaman |
| paper-2 | `#E3F0FB` | Langit: jalur pita ukuran, hover lembut, tombol nonaktif |
| paper-3 | `#FFFFFF` | Panel dan kontrol |
| ink / ink-2 / muted | `#0E2A44` / `#2B4560` / `#475C71` | Teks (13.9 / 9.9 / 6.9 di atas putih atau paper) |
| edge | `#6F8CA8` | Tepi kontrol (3.5:1 pada putih) |
| accent | `#1A619E` | Aksi utama dan pilihan aktif saja (6.5:1 dengan teks putih) |
| success / warn / error | `#1B6B45` / `#7A4A00` / `#A3261F` | Status, selalu disertai kata |

## Huruf

Satu keluarga: tumpukan sistem (`system-ui`). Skala tetap rasio 1.2: 13/14 keterangan, 16 isi, 17 judul bagian, 24 judul drop, 28 judul halaman, 32 angka batas. Angka memakai `tabular-nums`. Kalimat biasa, tanpa kapital berjarak, tanpa eyebrow.

## Tata letak

Wadah 1080px. Dua kolom di layar lebar: kolom kiri (21rem, menempel) berisi Batas ukuran dan tombol Kompres, kolom kanan berisi Berkas. Di bawah 56rem satu kolom, tombol Kompres menjadi bilah menempel di dasar layar.

## Tanda khas: pita ukuran

Satu garis per berkas: panjang pita = ukuran asli, isi = hasil, garis tegak = batas. Tiap percobaan kualitas muncul sebagai goresan tipis di ukuran sebenarnya, jadi pencarian terlihat mendekati batas. Isi hijau saat muat, kuning tua saat batas mustahil, merah saat berkas gagal dibaca. Semua angka nyata, tidak ada yang dikarang.

## Gerak

Hanya `transform` dan `opacity` (isi pita memakai `scaleX`), 120 sampai 420 ms, ease-out eksponensial. `prefers-reduced-motion` dihormati lewat `base.css`.

## Status yang dirancang

kosong, membaca, siap, bekerja (teks fase + percobaan terakhir), selesai, sudah di bawah batas, batas mustahil, berkas rusak atau terkunci, batas tidak valid.
