// Mesin kompres PDF dengan batas ukuran.
//
// Cara kerja, singkatnya:
//  1. Mode "gambar": gambar di dalam PDF ditulis ulang sebagai JPEG, teks dan vektor dibiarkan.
//  2. Mode "halaman": bila mode 1 tidak cukup, tiap halaman dirender jadi gambar JPEG.
//  Di kedua mode, tingkat kualitas dicari dengan bisection sampai ukuran terbesar yang masih
//  <= batas. Ukuran yang dilaporkan selalu ukuran byte nyata dari berkas hasil.

import {
  PDFDocument, PDFName, PDFArray, PDFRawStream, PDFNumber, PDFRef,
} from '../vendor/pdf-lib.esm.min.js';

const N = (s) => PDFName.of(s);

// ---------------------------------------------------------------------------
// Tangga kualitas, dari terbaik ke terburuk. scale = faktor ukuran piksel gambar.
// ---------------------------------------------------------------------------
const SMART_LADDER = [
  { scale: 1.0, q: 0.9 },
  { scale: 1.0, q: 0.82 },
  { scale: 1.0, q: 0.74 },
  { scale: 0.85, q: 0.74 },
  { scale: 0.75, q: 0.7 },
  { scale: 0.65, q: 0.66 },
  { scale: 0.55, q: 0.62 },
  { scale: 0.47, q: 0.58 },
  { scale: 0.4, q: 0.55 },
  { scale: 0.33, q: 0.5 },
  { scale: 0.27, q: 0.46 },
  { scale: 0.22, q: 0.42 },
  { scale: 0.17, q: 0.38 },
];

const PAGE_LADDER = [
  { dpi: 170, q: 0.76 },
  { dpi: 150, q: 0.72 },
  { dpi: 130, q: 0.68 },
  { dpi: 112, q: 0.64 },
  { dpi: 96, q: 0.6 },
  { dpi: 82, q: 0.56 },
  { dpi: 70, q: 0.52 },
  { dpi: 60, q: 0.48 },
  { dpi: 50, q: 0.44 },
  { dpi: 42, q: 0.4 },
];

const MIN_IMAGE_BYTES = 6000; // gambar lebih kecil dari ini tidak sepadan dikompres ulang
const MAX_FLATE_PIXELS = 16_000_000; // batas aman kanvas di Safari/iOS
const KEEP_IF_SAVES = 0.97; // pakai hasil baru hanya bila minimal 3% lebih kecil

export class Cancelled extends Error {
  constructor() { super('Dibatalkan'); this.name = 'Cancelled'; }
}
export class LockedPdf extends Error {
  constructor() { super('PDF dikunci'); this.name = 'LockedPdf'; }
}
export class BadPdf extends Error {
  constructor(msg) { super(msg || 'PDF tidak bisa dibaca'); this.name = 'BadPdf'; }
}

const tick = () => new Promise((r) => setTimeout(r, 0));

// ---------------------------------------------------------------------------
// Kanvas dan JPEG
// ---------------------------------------------------------------------------
function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function canvasToJpeg(canvas, quality) {
  if (canvas.convertToBlob) return canvas.convertToBlob({ type: 'image/jpeg', quality });
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('JPEG gagal dibuat'))), 'image/jpeg', quality);
  });
}

// Perkecil bertahap (paling banyak setengah per langkah) supaya hasilnya halus.
function drawScaled(source, sw, sh, tw, th) {
  let cur = source, cw = sw, ch = sh;
  while (cw / 2 >= tw && ch / 2 >= th) {
    const nw = Math.max(1, Math.floor(cw / 2)), nh = Math.max(1, Math.floor(ch / 2));
    const c = makeCanvas(nw, nh);
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(cur, 0, 0, nw, nh);
    cur = c; cw = nw; ch = nh;
  }
  const out = makeCanvas(tw, th);
  const g = out.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, tw, th);
  g.imageSmoothingQuality = 'high';
  g.drawImage(cur, 0, 0, tw, th);
  return out;
}

// ---------------------------------------------------------------------------
// Membaca gambar dari PDF
// ---------------------------------------------------------------------------
function filtersOf(dict) {
  const f = dict.lookup(N('Filter'));
  if (!f) return [];
  if (f instanceof PDFArray) return f.asArray().map((x) => dict.context.lookup(x).toString());
  return [f.toString()];
}

function parmsOf(dict) {
  let p = dict.lookup(N('DecodeParms'));
  if (p instanceof PDFArray) p = dict.context.lookup(p.get(0));
  return p && typeof p.lookup === 'function' ? p : null;
}

function numOf(dict, key, fallback) {
  const v = dict ? dict.lookup(N(key)) : null;
  return v && typeof v.asNumber === 'function' ? v.asNumber() : fallback;
}

function boolOf(dict, key) {
  const v = dict.lookup(N(key));
  return !!(v && typeof v.asBoolean === 'function' && v.asBoolean());
}

// Mengembalikan { comps, keepColorSpace } atau null bila ruang warna tidak didukung.
function colorInfo(dict) {
  const cs = dict.lookup(N('ColorSpace'));
  if (!cs) return null;
  const ctx = dict.context;
  const name = cs instanceof PDFArray ? ctx.lookup(cs.get(0)).toString() : cs.toString();
  if (name === '/DeviceGray' || name === '/CalGray') return { comps: 1, keep: false };
  if (name === '/DeviceRGB' || name === '/CalRGB') return { comps: 3, keep: false };
  if (name === '/ICCBased' && cs instanceof PDFArray) {
    const prof = ctx.lookup(cs.get(1));
    const n = prof && prof.dict ? numOf(prof.dict, 'N', 0) : 0;
    if (n === 1) return { comps: 1, keep: false };
    if (n === 3) return { comps: 3, keep: true };
  }
  return null; // CMYK, Indexed, Lab, Separation, dan lainnya: dibiarkan apa adanya
}

/** Daftar gambar yang aman dikompres ulang. */
function findImages(doc) {
  const ctx = doc.context;
  const all = [];
  const maskRefs = new Set();

  for (const [ref, obj] of ctx.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFRawStream)) continue;
    const d = obj.dict;
    const sub = d.lookup(N('Subtype'));
    if (!sub || sub.toString() !== '/Image') continue;
    all.push([ref, obj]);
    for (const key of ['SMask', 'Mask']) {
      const m = d.get(N(key));
      if (m instanceof PDFRef) maskRefs.add(m.tag);
    }
  }

  const out = [];
  for (const [ref, obj] of all) {
    if (maskRefs.has(ref.tag)) continue; // masker transparansi tidak boleh jadi JPEG
    const d = obj.dict;
    const len = obj.contents.length;
    if (len < MIN_IMAGE_BYTES) continue;
    if (boolOf(d, 'ImageMask')) continue;
    if (d.get(N('Mask')) || d.get(N('Decode'))) continue;
    if (d.lookup(N('SMask'))?.dict?.get(N('Matte'))) continue;
    const w = numOf(d, 'Width', 0), h = numOf(d, 'Height', 0);
    if (!w || !h) continue;
    if (numOf(d, 'BitsPerComponent', 8) !== 8) continue;
    const ci = colorInfo(d);
    if (!ci) continue;
    const f = filtersOf(d);
    let kind = null;
    if (f.length === 1 && f[0] === '/DCTDecode') kind = 'dct';
    else if (f.length === 0) kind = 'raw';
    else if (f.length === 1 && f[0] === '/FlateDecode') {
      const pred = numOf(parmsOf(d), 'Predictor', 1);
      if (pred === 1 || pred >= 10) kind = 'flate';
    }
    if (!kind) continue;
    if (kind !== 'dct' && w * h > MAX_FLATE_PIXELS) continue;
    out.push({ ref, stream: obj, kind, w, h, comps: ci.comps, keepCs: ci.keep, len });
  }
  return out;
}

async function inflate(bytes) {
  const ds = new DecompressionStream('deflate');
  const w = ds.writable.getWriter();
  w.write(bytes); w.close();
  return new Uint8Array(await new Response(ds.readable).arrayBuffer());
}

async function deflate(bytes) {
  const cs = new CompressionStream('deflate');
  const w = cs.writable.getWriter();
  w.write(bytes); w.close();
  return new Uint8Array(await new Response(cs.readable).arrayBuffer());
}

function unpredictPng(data, columns, colors) {
  const bpp = colors; // 8 bit per komponen
  const row = columns * colors;
  const rows = Math.floor(data.length / (row + 1));
  const out = new Uint8Array(rows * row);
  for (let y = 0; y < rows; y++) {
    const ft = data[y * (row + 1)];
    const src = y * (row + 1) + 1;
    const dst = y * row;
    const prev = dst - row;
    for (let x = 0; x < row; x++) {
      const raw = data[src + x];
      const a = x >= bpp ? out[dst + x - bpp] : 0;
      const b = y > 0 ? out[prev + x] : 0;
      const c = x >= bpp && y > 0 ? out[prev + x - bpp] : 0;
      let v;
      switch (ft) {
        case 0: v = raw; break;
        case 1: v = raw + a; break;
        case 2: v = raw + b; break;
        case 3: v = raw + ((a + b) >> 1); break;
        case 4: {
          const p = a + b - c;
          const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
          v = raw + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
          break;
        }
        default: v = raw;
      }
      out[dst + x] = v & 255;
    }
  }
  return out;
}

/** Memuat piksel gambar sebagai sumber yang bisa digambar ke kanvas. */
async function decodeSource(im) {
  const bytes = im.stream.contents;
  if (im.kind === 'dct') {
    const blob = new Blob([bytes], { type: 'image/jpeg' });
    let bmp;
    try {
      bmp = await createImageBitmap(blob, { imageOrientation: 'none', colorSpaceConversion: 'none' });
    } catch {
      bmp = await createImageBitmap(blob); // browser yang belum mengenal opsi di atas
    }
    return { src: bmp, w: bmp.width, h: bmp.height, close: () => bmp.close && bmp.close() };
  }
  let raw = im.kind === 'flate' ? await inflate(bytes) : bytes;
  if (im.kind === 'flate') {
    const parms = parmsOf(im.stream.dict);
    const pred = numOf(parms, 'Predictor', 1);
    if (pred >= 10) raw = unpredictPng(raw, numOf(parms, 'Columns', im.w), numOf(parms, 'Colors', im.comps));
  }
  const need = im.w * im.h * im.comps;
  if (raw.length < need) throw new Error('data gambar tidak lengkap');
  const rgba = new Uint8ClampedArray(im.w * im.h * 4);
  if (im.comps === 3) {
    for (let i = 0, j = 0; i < need; i += 3, j += 4) {
      rgba[j] = raw[i]; rgba[j + 1] = raw[i + 1]; rgba[j + 2] = raw[i + 2]; rgba[j + 3] = 255;
    }
  } else {
    for (let i = 0, j = 0; i < need; i += 1, j += 4) {
      const g = raw[i];
      rgba[j] = g; rgba[j + 1] = g; rgba[j + 2] = g; rgba[j + 3] = 255;
    }
  }
  const c = makeCanvas(im.w, im.h);
  c.getContext('2d').putImageData(new ImageData(rgba, im.w, im.h), 0, 0);
  return { src: c, w: im.w, h: im.h, close() {} };
}

async function recompressImage(doc, im, params) {
  const dec = await decodeSource(im);
  try {
    const tw = Math.max(1, Math.round(dec.w * params.scale));
    const th = Math.max(1, Math.round(dec.h * params.scale));
    const canvas = drawScaled(dec.src, dec.w, dec.h, Math.min(tw, dec.w), Math.min(th, dec.h));
    const blob = await canvasToJpeg(canvas, params.q);
    const buf = new Uint8Array(await blob.arrayBuffer());
    if (buf.length >= im.len * KEEP_IF_SAVES) return false; // tidak lebih kecil: biarkan aslinya

    const d = im.stream.dict;
    const nd = doc.context.obj({
      Type: 'XObject', Subtype: 'Image',
      Width: canvas.width, Height: canvas.height,
      BitsPerComponent: 8, Filter: 'DCTDecode', Length: buf.length,
    });
    nd.set(N('ColorSpace'), im.keepCs ? d.get(N('ColorSpace')) : N('DeviceRGB'));
    const sm = d.get(N('SMask'));
    if (sm) nd.set(N('SMask'), sm);
    doc.context.assign(im.ref, PDFRawStream.of(nd, buf));
    return true;
  } finally {
    dec.close();
  }
}

/** Kompres aliran yang belum dikompres (mis. isi halaman mentah). */
async function deflatePlainStreams(doc, signal) {
  for (const [ref, obj] of doc.context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFRawStream)) continue;
    const d = obj.dict;
    if (d.get(N('Filter')) || obj.contents.length < 1024) continue;
    const type = d.lookup(N('Type'));
    if (type && ['/XRef', '/ObjStm'].includes(type.toString())) continue;
    if (d.lookup(N('Subtype'))?.toString() === '/Image') continue;
    const z = await deflate(obj.contents);
    if (z.length < obj.contents.length * 0.95) {
      const nd = d.clone();
      nd.set(N('Filter'), N('FlateDecode'));
      nd.set(N('Length'), PDFNumber.of(z.length));
      doc.context.assign(ref, PDFRawStream.of(nd, z));
    }
    if (signal?.aborted) throw new Cancelled();
  }
}

async function loadDoc(bytes) {
  try {
    return await PDFDocument.load(bytes, { updateMetadata: false, throwOnInvalidObject: false });
  } catch (e) {
    if (/encrypt/i.test(String(e?.message)) || e?.name === 'EncryptedPDFError') throw new LockedPdf();
    throw new BadPdf(e?.message);
  }
}

// ---------------------------------------------------------------------------
// Pelari: satu percobaan = satu berkas hasil
// ---------------------------------------------------------------------------
async function runSmart(bytes, params, ctl) {
  const doc = await loadDoc(bytes);
  await deflatePlainStreams(doc, ctl.signal);
  if (params) {
    const imgs = findImages(doc);
    let done = 0, next = 0;
    const worker = async () => {
      while (next < imgs.length) {
        const im = imgs[next++];
        if (ctl.signal?.aborted) throw new Cancelled();
        try { await recompressImage(doc, im, params); } catch (e) { if (e instanceof Cancelled) throw e; /* gambar ini dilewati */ }
        done++;
        ctl.onImage?.(done, imgs.length);
        if (done % 2 === 0) await tick();
      }
    };
    await Promise.all([worker(), worker(), worker()]);
  }
  return doc.save({ useObjectStreams: true, addDefaultPage: false });
}

let pdfjsPromise = null;
function loadPdfjs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import('../vendor/pdf.min.mjs').then((lib) => {
      lib.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdf.worker.min.mjs', import.meta.url).href;
      return lib;
    });
  }
  return pdfjsPromise;
}

async function openRasterSource(bytes) {
  const lib = await loadPdfjs();
  const task = lib.getDocument({
    data: bytes.slice(),
    cMapUrl: new URL('../vendor/cmaps/', import.meta.url).href,
    cMapPacked: true,
    standardFontDataUrl: new URL('../vendor/standard_fonts/', import.meta.url).href,
    isEvalSupported: false,
  });
  return task.promise;
}

async function runRaster(pdf, params, ctl, only = null) {
  const out = await PDFDocument.create();
  const list = only || Array.from({ length: pdf.numPages }, (_, k) => k + 1);
  const total = list.length;
  for (let n = 0; n < total; n++) {
    const i = list[n];
    if (ctl.signal?.aborted) throw new Cancelled();
    const page = await pdf.getPage(i);
    const base = page.getViewport({ scale: 1 });
    let scale = params.dpi / 72;
    const maxSide = Math.max(base.width, base.height);
    scale = Math.min(scale, 4096 / maxSide, Math.sqrt(16_000_000 / (base.width * base.height)));
    const vp = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.ceil(vp.width));
    canvas.height = Math.max(1, Math.ceil(vp.height));
    const g = canvas.getContext('2d', { alpha: false });
    g.fillStyle = '#fff';
    g.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: g, viewport: vp, background: 'rgb(255,255,255)' }).promise;
    const blob = await canvasToJpeg(canvas, params.q);
    const img = await out.embedJpg(new Uint8Array(await blob.arrayBuffer()));
    const p = out.addPage([base.width, base.height]);
    p.drawImage(img, { x: 0, y: 0, width: base.width, height: base.height });
    page.cleanup();
    canvas.width = canvas.height = 0;
    ctl.onImage?.(n + 1, total);
    await tick();
  }
  return out.save({ useObjectStreams: false, addDefaultPage: false });
}

// ---------------------------------------------------------------------------
// Pencarian: cari kualitas tertinggi yang hasilnya <= target
// ---------------------------------------------------------------------------
function mix(a, b, t) {
  const A = a || { scale: 1, q: 0.97, dpi: b.dpi }, B = b;
  const out = { q: A.q + (B.q - A.q) * t };
  if ('scale' in B) out.scale = Math.exp(Math.log(A.scale) + (Math.log(B.scale) - Math.log(A.scale)) * t);
  if ('dpi' in B) out.dpi = A.dpi + (B.dpi - A.dpi) * t;
  return out;
}

/**
 * ladder: parameter dari terbaik ke terburuk. run(params) -> Uint8Array.
 * Mengembalikan { fit, params, bytes } bila ada yang muat, kalau tidak { fit:false, bytes (terkecil) }.
 */
async function search({ ladder, run, target, phase, ctl, refine = 3 }) {
  const tried = [];
  const attempt = async (params, label) => {
    if (ctl.signal?.aborted) throw new Cancelled();
    ctl.onPhase?.(label, phase);
    const bytes = await run(params);
    const rec = { params, bytes, size: bytes.length, ok: bytes.length <= target, phase };
    tried.push(rec);
    ctl.onTrial?.(rec);
    return rec;
  };

  const last = ladder.length - 1;
  const floor = await attempt(ladder[last], 'floor');
  if (!floor.ok) return { fit: false, bytes: floor.bytes, tried };

  let lo = -1, hi = last, best = floor;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    const r = await attempt(ladder[mid], 'search');
    if (r.ok) { hi = mid; best = r; } else lo = mid;
  }
  if (lo >= 0 && hi !== 0) {
    let a = 0, b = 1;
    for (let i = 0; i < refine; i++) {
      const t = (a + b) / 2;
      const r = await attempt(mix(ladder[lo], ladder[hi], t), 'refine');
      if (r.ok) { b = t; best = r; } else a = t;
    }
  }
  return { fit: true, params: best.params, bytes: best.bytes, tried };
}

// ---------------------------------------------------------------------------
// Antarmuka publik
// ---------------------------------------------------------------------------

/** Baca ringkasan berkas: jumlah halaman dan gambar yang bisa dikompres. */
export async function inspect(bytes) {
  const doc = await loadDoc(bytes);
  const imgs = findImages(doc);
  return {
    pages: doc.getPageCount(),
    images: imgs.length,
    imageBytes: imgs.reduce((s, i) => s + i.len, 0),
  };
}

/**
 * Kompres sampai <= target byte.
 * opts: { target, allowRaster, signal, onPhase, onTrial, onImage }
 * Hasil: { status: 'done'|'already'|'unreachable', mode, bytes, params, lossless, trials }
 */
export async function compress(bytes, opts) {
  const { target, allowRaster = true } = opts;
  const ctl = { signal: opts.signal, onPhase: opts.onPhase, onTrial: opts.onTrial, onImage: opts.onImage };
  const original = bytes.length;
  if (original <= target) return { status: 'already', size: original };

  const trials = [];
  const note = (r) => trials.push(...r.tried);
  let smallest = null, smallestMode = 'smart';
  const keepSmallest = (b, mode = 'smart') => { if (!smallest || b.length < smallest.length) { smallest = b; smallestMode = mode; } };

  const info = await inspect(bytes);

  // Tahap 0: hanya rapikan struktur (tanpa mengubah gambar).
  ctl.onPhase?.('lossless', 'smart');
  const lossless = await runSmart(bytes, null, ctl);
  const lrec = { params: null, bytes: lossless, size: lossless.length, ok: lossless.length <= target, phase: 'lossless' };
  trials.push(lrec); ctl.onTrial?.(lrec);
  keepSmallest(lossless);
  if (lossless.length <= target) {
    return { status: 'done', mode: 'smart', lossless: true, bytes: lossless, size: lossless.length, params: null, trials, info };
  }

  // Tahap 1: kompres ulang gambar (hanya bila ada gambar yang bisa dikompres).
  if (info.images > 0) {
    const r = await search({
      ladder: SMART_LADDER, target, phase: 'smart', ctl, refine: 4,
      run: (p) => runSmart(bytes, p, ctl),
    });
    note(r); keepSmallest(r.bytes);
    if (r.fit) {
      return { status: 'done', mode: 'smart', lossless: false, bytes: r.bytes, size: r.bytes.length, params: r.params, trials, info };
    }
  }

  // Tahap 2: ubah halaman menjadi gambar.
  if (allowRaster) {
    const pdf = await openRasterSource(bytes);
    try {
      // Periksa dulu pada beberapa halaman contoh. Dokumen teks sering justru membesar
      // saat dijadikan gambar; kalau begitu, tidak ada gunanya merender semua halaman.
      const n = pdf.numPages;
      if (n > 4) {
        ctl.onPhase?.('probe', 'raster');
        const picks = [0, 1, 2, 3].map((k) => 1 + Math.round((k * (n - 1)) / 3));
        const probe = await runRaster(pdf, PAGE_LADDER[PAGE_LADDER.length - 1], ctl, picks);
        const estimate = (probe.length * n) / picks.length;
        if (estimate > smallest.length * 1.1) {
          return {
            status: 'unreachable', mode: 'smart', bytes: smallest, size: smallest.length,
            trials, info, rasterTried: true, rasterSkipped: true,
          };
        }
      }
      const r = await search({
        ladder: PAGE_LADDER, target, phase: 'raster', ctl, refine: 2,
        run: (p) => runRaster(pdf, p, ctl),
      });
      note(r); keepSmallest(r.bytes, 'raster');
      if (r.fit) {
        return { status: 'done', mode: 'raster', bytes: r.bytes, size: r.bytes.length, params: r.params, trials, info };
      }
    } finally {
      pdf.destroy();
    }
  }

  return {
    status: 'unreachable', mode: smallestMode,
    bytes: smallest, size: smallest.length, trials, info, rasterTried: allowRaster,
  };
}
