// Teks antarmuka dalam dua bahasa. Versi Inggris menerjemahkan makna versi Indonesia,
// tidak menambah atau mengurangi janji apa pun.

const DICT = {
  id: {
    title: 'Kompres PDF sampai ukuran yang kamu tentukan',
    description: 'Tentukan ukuran maksimal, misalnya 1 MB. Kompres PDF mencari kualitas tertinggi yang hasilnya masih di bawah batas itu. Diproses di browser, berkas tidak diunggah.',
    skip: 'Lewati ke isi',
    langLabel: 'Bahasa',
    barNote: 'Berkas tidak diunggah dan tidak disimpan.',
    h1: 'Kompres PDF sampai muat di batas ukuranmu',
    lead: 'Isi ukuran maksimal, lalu pilih berkas. Kami mencari kualitas tertinggi yang hasilnya tetap di bawah batas itu.',
    hLimit: 'Batas ukuran',
    limitLabel: 'Ukuran maksimal hasil',
    unitLabel: 'Satuan ukuran',
    presetsLabel: 'Pilihan cepat',
    limitHint: '{size} = {bytes} byte. Hasil tidak akan melebihi angka ini.',
    limitBad: 'Isi dengan angka lebih dari 0, misalnya 1 atau 0,5.',
    limitTooSmall: 'Terlalu kecil. Minimal 5 KB.',
    limitTooBig: 'Terlalu besar untuk dipakai di sini.',
    allowTitle: 'Boleh mengubah halaman menjadi gambar bila perlu',
    allowHelp: 'Dipakai hanya jika memperkecil gambar saja belum cukup. Teks di hasilnya tidak bisa diseleksi lagi.',
    runOne: 'Kompres PDF',
    runMany: 'Kompres {n} PDF',
    cancel: 'Batalkan',
    hintWorking: 'Berkas diproses satu per satu di perangkatmu.',
    hintNoFiles: 'Pilih berkas dulu.',
    hintBadLimit: 'Isi batas ukuran dengan angka yang benar.',
    hintReading: 'Membaca berkas...',
    hintRedo: 'Ubah batas ukuran untuk mengompres ulang.',
    hintNothing: 'Tidak ada berkas yang bisa dikompres.',
    hintChanged: 'Batas atau pilihan berubah. Tekan tombol untuk mengompres ulang.',
    hintReady: 'Hasil tidak akan melebihi {limit}. Kalau tidak mungkin, kami bilang terus terang.',
    hFiles: 'Berkas',
    dropEmpty: 'Seret PDF ke sini',
    dropMore: 'Tambah PDF lain',
    dropOr: 'atau',
    pick: 'Pilih PDF',
    privacy: '<strong>PDF-mu tidak dikirim ke server dan tidak disimpan di mana pun.</strong> Berkas hanya dibaca di memori browser pada perangkatmu selama halaman ini terbuka. Begitu tab ditutup atau dimuat ulang, semuanya hilang. Satu-satunya yang diingat browser adalah pilihan batas ukuran terakhirmu.',
    listLabel: 'Daftar berkas',
    figOrig: 'Asli',
    figLimit: 'Batas',
    figResult: 'Hasil',
    download: 'Unduh hasil',
    downloadSmallest: 'Unduh hasil terkecil',
    remove: 'Hapus',
    removeNamed: 'Hapus {name}',
    pages: '{n} halaman',
    images: '{n} gambar bisa dikecilkan',
    noImages: 'tanpa gambar yang bisa dikecilkan',
    reading: 'Membaca berkas...',
    notPdfOne: '"{name}" bukan PDF, jadi dilewati.',
    notPdfMany: '{n} berkas bukan PDF dan dilewati.',
    locked: '<strong>PDF ini dikunci dengan kata sandi.</strong> Buka kuncinya dulu, lalu coba lagi.',
    bad: '<strong>Berkas ini tidak bisa dibaca.</strong> Mungkin rusak. Coba simpan ulang dari aplikasi asalnya, atau pakai berkas lain.',
    errorGeneric: '<strong>Ada masalah saat memproses berkas ini.</strong> {msg}',
    errorFallback: 'Coba muat ulang halaman.',
    preparing: 'Menyiapkan...',
    processing: 'Memproses.',
    'smart.lossless': 'Merapikan struktur berkas tanpa mengubah gambar.',
    'smart.floor': 'Menguji dulu kualitas terendah, untuk memastikan batas ini bisa dicapai.',
    'smart.search': 'Mencari kualitas tertinggi yang masih muat.',
    'smart.refine': 'Menghaluskan supaya hasil mendekati batas.',
    'raster.probe': 'Memeriksa apakah mengubah halaman menjadi gambar akan membantu.',
    'raster.floor': 'Memperkecil gambar saja belum cukup. Mencoba mengubah halaman menjadi gambar.',
    'raster.search': 'Mencari kualitas halaman tertinggi yang masih muat.',
    'raster.refine': 'Menghaluskan supaya hasil mendekati batas.',
    progress: '{done} dari {total}',
    trial: 'Percobaan terakhir: {size}, {state}.',
    trialFits: 'muat',
    trialOver: 'masih di atas batas',
    cancelled: 'Dibatalkan.',
    already: '<strong>Tidak perlu dikompres.</strong> Berkas ini sudah {size}, di bawah batas {limit}.',
    unreachable: '<strong>Batas {limit} tidak bisa dicapai.</strong> Hasil terkecil yang bisa dibuat adalah {size}.',
    unreachableImage: ' Hasil itu berupa gambar halaman, jadi teksnya tidak bisa diseleksi.',
    unreachableRaise: 'Naikkan batas ke {size} atau lebih, atau pecah PDF menjadi beberapa bagian.',
    unreachableAllow: 'Aktifkan "Boleh mengubah halaman menjadi gambar" untuk mencoba lebih jauh, atau naikkan batasnya.',
    done: '<strong>Selesai.</strong> {from} menjadi {to}{saved}.',
    doneSaved: ', lebih kecil {n}%',
    howRaster: 'Halaman diubah menjadi gambar {dpi} dpi supaya muat. Teks tidak bisa diseleksi lagi, dan tautan serta daftar isi hilang.',
    howLossless: 'Gambar tidak diubah, hanya struktur berkas yang dirapikan. Teks tetap bisa diseleksi.',
    howScaled: 'Gambar diperkecil ke {scale}% dari ukuran semula, dengan kualitas JPEG {q}. Teks tetap bisa diseleksi.',
    howRecode: 'Gambar dikompres ulang dengan kualitas JPEG {q}. Teks tetap bisa diseleksi.',
    unsupported: '<strong>Browser ini belum didukung.</strong> Pakai Chrome, Edge, Safari, atau Firefox versi terbaru.',
    howSummary: 'Bagaimana cara kerjanya?',
    how1: 'Pertama kami coba merapikan struktur berkas tanpa menyentuh gambar. Kalau belum cukup, gambar di dalam PDF ditulis ulang sebagai JPEG. Kami mencoba beberapa tingkat kualitas dan memilih yang tertinggi dengan hasil di bawah batasmu. Teks, huruf, dan garis tidak berubah.',
    how2: 'Jika batas masih belum tercapai dan kamu mengizinkan, halaman diubah menjadi gambar. Cara ini paling ampuh, tetapi teks tidak bisa diseleksi lagi.',
    how3: 'Semua langkah berjalan di browser pada perangkatmu. Berkasmu tidak dikirim ke server mana pun dan tidak disimpan setelah tab ditutup. Hasil kompres pun hanya ada di memori sampai kamu mengunduhnya.',
    infaqTitle: 'Infaq untuk aplikasi ini',
    infaqText: 'Kompres PDF gratis dan tanpa iklan. Kalau aplikasi ini membantumu, kamu bisa berinfaq. Tidak wajib, dan tidak ada hubungannya dengan berkasmu.',
    infaqBank: 'Infaq BSI (451)',
    infaqName: 'a.n Ridwan Ahmad Maarif',
    copy: 'Salin nomor',
    copied: 'Nomor tersalin',
    copyFail: 'Gagal menyalin, salin manual ya',
    footerUnits: 'Ukuran dihitung dalam satuan desimal: 1 KB = 1.000 byte, 1 MB = 1.000.000 byte. Angka ini lebih ketat daripada 1 MiB, jadi aman untuk portal mana pun.',
    footerOfficial: 'Alamat resmi aplikasi ini: <a href="https://ridwanahmadm.github.io/kompres-pdf/">ridwanahmadm.github.io/kompres-pdf</a>',
    outSuffix: '-kompres',
  },

  en: {
    title: 'Compress a PDF to the size you choose',
    description: 'Set a maximum size, for example 1 MB. Kompres PDF finds the highest quality whose result still stays under that limit. Processed in the browser; files are not uploaded.',
    skip: 'Skip to content',
    langLabel: 'Language',
    barNote: 'Files are not uploaded and not stored.',
    h1: 'Compress a PDF until it fits your size limit',
    lead: 'Enter the maximum size, then choose a file. We find the highest quality whose result still stays under that limit.',
    hLimit: 'Size limit',
    limitLabel: 'Maximum result size',
    unitLabel: 'Size unit',
    presetsLabel: 'Quick picks',
    limitHint: '{size} = {bytes} bytes. The result will not exceed this number.',
    limitBad: 'Enter a number greater than 0, for example 1 or 0.5.',
    limitTooSmall: 'Too small. The minimum is 5 KB.',
    limitTooBig: 'Too large to use here.',
    allowTitle: 'Allow turning pages into images if needed',
    allowHelp: 'Used only if shrinking the images alone is not enough. Text in the result can no longer be selected.',
    runOne: 'Compress PDF',
    runMany: 'Compress {n} PDFs',
    cancel: 'Cancel',
    hintWorking: 'Files are processed one at a time on your device.',
    hintNoFiles: 'Choose a file first.',
    hintBadLimit: 'Enter a valid number for the size limit.',
    hintReading: 'Reading file...',
    hintRedo: 'Change the size limit to compress again.',
    hintNothing: 'There are no files that can be compressed.',
    hintChanged: 'The limit or options changed. Press the button to compress again.',
    hintReady: 'The result will not exceed {limit}. If that is impossible, we will tell you plainly.',
    hFiles: 'Files',
    dropEmpty: 'Drag PDFs here',
    dropMore: 'Add another PDF',
    dropOr: 'or',
    pick: 'Choose PDF',
    privacy: '<strong>Your PDF is not sent to a server and is not stored anywhere.</strong> The file is only read in your browser\'s memory on your device while this page is open. Once the tab is closed or reloaded, everything is gone. The only thing your browser remembers is your last size limit.',
    listLabel: 'File list',
    figOrig: 'Original',
    figLimit: 'Limit',
    figResult: 'Result',
    download: 'Download result',
    downloadSmallest: 'Download smallest result',
    remove: 'Remove',
    removeNamed: 'Remove {name}',
    pages: '{n} pages',
    pagesOne: '1 page',
    images: '{n} images can be shrunk',
    imagesOne: '1 image can be shrunk',
    noImages: 'no images that can be shrunk',
    reading: 'Reading file...',
    notPdfOne: '"{name}" is not a PDF, so it was skipped.',
    notPdfMany: '{n} files are not PDFs and were skipped.',
    locked: '<strong>This PDF is locked with a password.</strong> Unlock it first, then try again.',
    bad: '<strong>This file cannot be read.</strong> It may be damaged. Try saving it again from the app it came from, or use another file.',
    errorGeneric: '<strong>Something went wrong while processing this file.</strong> {msg}',
    errorFallback: 'Try reloading the page.',
    preparing: 'Preparing...',
    processing: 'Processing.',
    'smart.lossless': 'Tidying up the file structure without changing the images.',
    'smart.floor': 'First testing the lowest quality, to make sure this limit can be reached.',
    'smart.search': 'Looking for the highest quality that still fits.',
    'smart.refine': 'Fine-tuning so the result gets close to the limit.',
    'raster.probe': 'Checking whether turning pages into images will help.',
    'raster.floor': 'Shrinking the images alone is not enough. Trying to turn pages into images.',
    'raster.search': 'Looking for the highest page quality that still fits.',
    'raster.refine': 'Fine-tuning so the result gets close to the limit.',
    progress: '{done} of {total}',
    trial: 'Last attempt: {size}, {state}.',
    trialFits: 'fits',
    trialOver: 'still above the limit',
    cancelled: 'Cancelled.',
    already: '<strong>No need to compress.</strong> This file is already {size}, under the {limit} limit.',
    unreachable: '<strong>The {limit} limit cannot be reached.</strong> The smallest result that can be made is {size}.',
    unreachableImage: ' That result is made of page images, so its text cannot be selected.',
    unreachableRaise: 'Raise the limit to {size} or more, or split the PDF into several parts.',
    unreachableAllow: 'Turn on "Allow turning pages into images" to try further, or raise the limit.',
    done: '<strong>Done.</strong> {from} became {to}{saved}.',
    doneSaved: ', {n}% smaller',
    howRaster: 'Pages were turned into {dpi} dpi images so it fits. Text can no longer be selected, and links and the table of contents are lost.',
    howLossless: 'Images were not changed; only the file structure was tidied up. Text can still be selected.',
    howScaled: 'Images were shrunk to {scale}% of their original size, with JPEG quality {q}. Text can still be selected.',
    howRecode: 'Images were re-compressed with JPEG quality {q}. Text can still be selected.',
    unsupported: '<strong>This browser is not supported yet.</strong> Use the latest version of Chrome, Edge, Safari, or Firefox.',
    howSummary: 'How does it work?',
    how1: 'First we try to tidy up the file structure without touching the images. If that is not enough, the images inside the PDF are rewritten as JPEG. We try several quality levels and pick the highest one whose result is under your limit. Text, fonts, and lines do not change.',
    how2: 'If the limit still is not reached and you allow it, pages are turned into images. This is the most effective method, but the text can no longer be selected.',
    how3: 'Every step runs in the browser on your device. Your file is not sent to any server and is not kept after the tab is closed. The compressed result also exists only in memory until you download it.',
    infaqTitle: 'Infaq for this app',
    infaqText: 'Kompres PDF is free and has no ads. If this app helps you, you can give infaq (a voluntary donation). It is optional, and it has nothing to do with your files.',
    infaqBank: 'Infaq to BSI (bank code 451)',
    infaqName: 'Account name: Ridwan Ahmad Maarif',
    copy: 'Copy number',
    copied: 'Number copied',
    copyFail: 'Could not copy, please copy it manually',
    footerUnits: 'Sizes are counted in decimal units: 1 KB = 1,000 bytes, 1 MB = 1,000,000 bytes. This is stricter than 1 MiB, so it is safe for any portal.',
    footerOfficial: 'Official address of this app: <a href="https://ridwanahmadm.github.io/kompres-pdf/">ridwanahmadm.github.io/kompres-pdf</a>',
    outSuffix: '-compressed',
  },
};

export const LANGS = ['id', 'en'];
const KEY = 'kompres-pdf:lang';
let current = detect();
const listeners = new Set();

function detect() {
  const q = new URLSearchParams(location.search).get('lang');
  if (LANGS.includes(q)) return q;
  try {
    const saved = localStorage.getItem(KEY);
    if (LANGS.includes(saved)) return saved;
  } catch { /* mode privat */ }
  const prefs = navigator.languages?.length ? navigator.languages : [navigator.language || 'id'];
  if (prefs.some((l) => /^(id|ms)\b/i.test(l))) return 'id';
  return /^en\b/i.test(prefs[0] || '') ? 'en' : 'id';
}

export const lang = () => current;
export const locale = () => (current === 'id' ? 'id-ID' : 'en-US');

/** t('key', { n: 3 }) — mengganti {n} dengan nilainya. Bentuk tunggal Inggris: kunci + 'One'. */
export function t(key, vars = {}) {
  const d = DICT[current];
  let s = (vars.n === 1 && d[key + 'One']) || d[key] || DICT.id[key] || key;
  for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

export function setLang(next) {
  if (!LANGS.includes(next) || next === current) return;
  current = next;
  try { localStorage.setItem(KEY, next); } catch { /* mode privat */ }
  const url = new URL(location.href);
  url.searchParams.set('lang', next);
  history.replaceState(null, '', url);
  applyStatic();
  for (const fn of listeners) fn(next);
}

export const onLangChange = (fn) => listeners.add(fn);

/** Isi semua teks statis yang ditandai data-i18n di halaman. */
export function applyStatic() {
  document.documentElement.lang = current;
  document.title = t('title');
  document.querySelector('meta[name="description"]')?.setAttribute('content', t('description'));
  for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of document.querySelectorAll('[data-i18n-html]')) el.innerHTML = t(el.dataset.i18nHtml);
  for (const el of document.querySelectorAll('[data-i18n-label]')) el.setAttribute('aria-label', t(el.dataset.i18nLabel));
  for (const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', b.dataset.lang === current ? 'true' : 'false');
}
