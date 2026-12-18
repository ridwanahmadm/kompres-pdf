import { compress, inspect, Cancelled, LockedPdf } from './compress.js';

const $ = (sel, root = document) => root.querySelector(sel);

const UNIT = { KB: 1000, MB: 1_000_000 };
const PRESETS = [
  { v: 100, u: 'KB' }, { v: 200, u: 'KB' }, { v: 500, u: 'KB' },
  { v: 1, u: 'MB' }, { v: 2, u: 'MB' }, { v: 5, u: 'MB' },
];

const els = {
  value: $('#limit-value'), unit: $('#limit-unit'), hint: $('#limit-hint'),
  presets: $('#presets'), allow: $('#allow-raster'),
  run: $('#run'), runHint: $('#run-hint'),
  drop: $('#drop'), pick: $('#pick'), file: $('#file'),
  list: $('#list'), addMsg: $('#add-msg'), unsupported: $('#unsupported'),
};

const state = { files: [], running: false, abort: null, nextId: 1 };

// ---------------------------------------------------------------------------
// Format angka (id-ID). Ukuran dibulatkan ke bawah supaya tidak pernah tampak
// melewati batas padahal sebenarnya tidak.
// ---------------------------------------------------------------------------
const nf = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });
function fmt(bytes) {
  if (bytes < 1000) return `${bytes} B`;
  if (bytes < 1_000_000) return `${nf.format(Math.floor(bytes / 1000))} KB`;
  return `${nf.format(Math.floor(bytes / 10_000) / 100)} MB`;
}

// ---------------------------------------------------------------------------
// Batas ukuran
// ---------------------------------------------------------------------------
function parseLimit() {
  const raw = els.value.value.trim().replace(/\s/g, '').replace(',', '.');
  if (!/^\d*\.?\d+$/.test(raw) && !/^\d+\.?$/.test(raw)) return { ok: false };
  const n = parseFloat(raw);
  if (!isFinite(n) || n <= 0) return { ok: false };
  const bytes = Math.floor(n * UNIT[els.unit.value]);
  if (bytes < 5000) return { ok: false, why: 'Terlalu kecil. Minimal 5 KB.' };
  if (bytes > 2_000_000_000) return { ok: false, why: 'Terlalu besar untuk dipakai di sini.' };
  return { ok: true, bytes };
}

function target() {
  const p = parseLimit();
  return p.ok ? p.bytes : null;
}

function loadInitialLimit() {
  const q = new URLSearchParams(location.search).get('batas');
  const saved = q || localStorage.getItem('kompres-pdf:batas');
  const m = saved && /^(\d+(?:[.,]\d+)?)\s*(KB|MB)$/i.exec(saved.trim());
  if (m) { els.value.value = m[1].replace('.', ','); els.unit.value = m[2].toUpperCase(); }
}

function saveLimit() {
  const t = `${els.value.value.trim().replace(',', '.')}${els.unit.value}`;
  try { localStorage.setItem('kompres-pdf:batas', t); } catch { /* mode privat */ }
  const url = new URL(location.href);
  if (parseLimit().ok) { url.searchParams.set('batas', t); history.replaceState(null, '', url); }
}

function buildPresets() {
  for (const p of PRESETS) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip'; b.dataset.v = p.v; b.dataset.u = p.u;
    b.textContent = `${p.v} ${p.u}`;
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => {
      els.value.value = String(p.v); els.unit.value = p.u;
      onLimitChange();
    });
    els.presets.append(b);
  }
}

function onLimitChange() {
  const p = parseLimit();
  els.value.setAttribute('aria-invalid', p.ok ? 'false' : 'true');
  if (p.ok) {
    els.hint.textContent = `${fmt(p.bytes)} = ${nf.format(p.bytes)} byte. Hasil tidak akan melebihi angka ini.`;
    els.hint.dataset.bad = 'false';
  } else {
    els.hint.textContent = p.why || 'Isi dengan angka lebih dari 0, misalnya 1 atau 0,5.';
    els.hint.dataset.bad = 'true';
  }
  for (const b of els.presets.children) {
    const on = els.value.value.trim().replace(',', '.') === b.dataset.v && els.unit.value === b.dataset.u;
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  saveLimit();
  for (const f of state.files) paintGauge(f);
  refreshRun();
}

// ---------------------------------------------------------------------------
// Daftar berkas
// ---------------------------------------------------------------------------
function makeItem(f) {
  const li = document.createElement('li');
  li.className = 'file';
  li.innerHTML = `
    <div class="file-head">
      <div class="file-id">
        <div class="file-name"></div>
        <div class="file-meta"></div>
      </div>
      <div class="file-actions">
        <a class="btn btn-primary" data-role="download" hidden>Unduh hasil</a>
        <button class="btn btn-quiet" type="button" data-role="remove">Hapus</button>
      </div>
    </div>
    <div class="gauge">
      <div class="rail" aria-hidden="true">
        <div class="rail-fill"></div>
        <div class="rail-tries"></div>
        <div class="rail-limit"></div>
      </div>
      <dl class="figures">
        <div><dt>Asli</dt><dd data-role="orig">-</dd></div>
        <div><dt>Batas</dt><dd data-role="limit">-</dd></div>
        <div><dt>Hasil</dt><dd data-role="result">-</dd></div>
      </dl>
    </div>
    <div class="note" aria-live="polite"></div>`;
  const q = (r) => $(`[data-role="${r}"]`, li);
  f.el = {
    root: li, name: $('.file-name', li), meta: $('.file-meta', li),
    fill: $('.rail-fill', li), rail: $('.rail', li), tries: $('.rail-tries', li),
    orig: q('orig'), limit: q('limit'), result: q('result'),
    note: $('.note', li), download: q('download'), remove: q('remove'),
  };
  f.el.name.textContent = f.name;
  f.el.remove.setAttribute('aria-label', `Hapus ${f.name}`);
  f.el.remove.addEventListener('click', () => removeFile(f));
  els.list.append(li);
}

function setNote(f, html) { f.el.note.innerHTML = html; }
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function paintGauge(f) {
  if (!f.el) return;
  const t = target();
  const scaleMax = Math.max(f.size, t || 0, 1);
  f.el.root.style.setProperty('--limit', t ? String(t / scaleMax) : '0.5');
  f.el.orig.textContent = fmt(f.size);
  f.el.limit.textContent = t ? fmt(t) : '-';
  const shown = f.shown ?? (f.result ? f.result.size : f.size);
  f.el.fill.style.setProperty('--fill', String(Math.min(1, shown / scaleMax)));
  f.el.result.textContent = f.result ? fmt(f.result.size) : '-';
  // posisi garis percobaan ikut skala
  for (const m of f.el.tries.children) m.style.left = `${(Number(m.dataset.size) / scaleMax) * 100}%`;
}

function paintState(f) {
  const el = f.el;
  el.root.dataset.state = f.status;
  const dl = el.download;
  dl.hidden = true;
  if (f.url && (f.status === 'done' || f.status === 'unreachable')) {
    dl.hidden = false;
    dl.href = f.url;
    dl.download = f.outName;
    dl.textContent = f.status === 'done' ? 'Unduh hasil' : 'Unduh hasil terkecil';
    dl.className = f.status === 'done' ? 'btn btn-primary' : 'btn';
  }
  el.remove.disabled = f.status === 'working';
  const bits = [];
  if (f.pages) bits.push(`${f.pages} halaman`);
  if (f.pages) bits.push(f.images ? `${f.images} gambar bisa dikecilkan` : 'tanpa gambar yang bisa dikecilkan');
  el.meta.textContent = f.status === 'reading' ? 'Membaca berkas...' : bits.join(', ');
  paintGauge(f);
}

function removeFile(f) {
  if (f.status === 'working') return;
  if (f.url) URL.revokeObjectURL(f.url);
  f.el.root.remove();
  state.files = state.files.filter((x) => x !== f);
  f.bytes = null;
  refreshDrop();
  refreshRun();
  els.pick.focus();
}

function refreshDrop() {
  const has = state.files.length > 0;
  els.drop.dataset.compact = has ? 'true' : 'false';
  $('.drop-title', els.drop).textContent = has ? 'Tambah PDF lain' : 'Seret PDF ke sini';
  els.pick.textContent = has ? 'Pilih PDF' : 'Pilih PDF';
}

async function addFiles(fileList) {
  els.addMsg.textContent = '';
  const rejected = [];
  for (const file of fileList) {
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    if (!isPdf) { rejected.push(file.name); continue; }
    const f = {
      id: state.nextId++, file, name: file.name, size: file.size,
      outName: file.name.replace(/\.pdf$/i, '') + '-kompres.pdf',
      status: 'reading', bytes: null, result: null, url: null, shown: null,
    };
    state.files.push(f);
    makeItem(f);
    paintState(f);
    refreshDrop();
    refreshRun();
    readFile(f);
  }
  if (rejected.length) {
    els.addMsg.textContent = rejected.length === 1
      ? `"${rejected[0]}" bukan PDF, jadi dilewati.`
      : `${rejected.length} berkas bukan PDF dan dilewati.`;
  }
}

async function readFile(f) {
  try {
    f.bytes = new Uint8Array(await f.file.arrayBuffer());
    const info = await inspect(f.bytes);
    f.pages = info.pages; f.images = info.images;
    f.status = 'ready';
    setNote(f, '');
  } catch (e) {
    fail(f, e);
  }
  if (f.el.root.isConnected) { paintState(f); refreshRun(); }
}

function fail(f, e) {
  f.status = 'error';
  if (e instanceof LockedPdf) {
    setNote(f, '<p><strong>PDF ini dikunci dengan kata sandi.</strong> Buka kuncinya dulu, lalu coba lagi.</p>');
  } else if (e?.name === 'BadPdf') {
    setNote(f, '<p><strong>Berkas ini tidak bisa dibaca.</strong> Mungkin rusak. Coba simpan ulang dari aplikasi asalnya, atau pakai berkas lain.</p>');
  } else {
    console.error(e);
    setNote(f, `<p><strong>Ada masalah saat memproses berkas ini.</strong> ${esc(e?.message || 'Coba muat ulang halaman.')}</p>`);
  }
}

// ---------------------------------------------------------------------------
// Menjalankan kompres
// ---------------------------------------------------------------------------
function needsRun(f, t) {
  if (f.status === 'ready') return true;
  if (['done', 'already', 'unreachable'].includes(f.status)) {
    return f.runTarget !== t || f.runAllow !== els.allow.checked;
  }
  return false;
}

function refreshRun() {
  const t = target();
  const reading = state.files.some((f) => f.status === 'reading');
  const todo = t ? state.files.filter((f) => needsRun(f, t)) : [];
  if (state.running) {
    els.run.disabled = false;
    els.run.textContent = 'Batalkan';
    els.run.className = 'btn btn-block';
    els.runHint.textContent = 'Berkas diproses satu per satu di perangkatmu.';
    return;
  }
  els.run.className = 'btn btn-primary btn-block';
  els.run.textContent = todo.length > 1 ? `Kompres ${todo.length} PDF` : 'Kompres PDF';
  els.run.disabled = !(t && todo.length && !reading);
  let msg;
  if (!state.files.length) msg = 'Pilih berkas dulu.';
  else if (!t) msg = 'Isi batas ukuran dengan angka yang benar.';
  else if (reading) msg = 'Membaca berkas...';
  else if (!todo.length) {
    const changed = state.files.some((f) => ['done', 'already', 'unreachable'].includes(f.status));
    msg = changed ? 'Ubah batas ukuran untuk mengompres ulang.' : 'Tidak ada berkas yang bisa dikompres.';
  } else if (state.files.some((f) => f.status !== 'ready' && needsRun(f, t))) {
    msg = 'Batas atau pilihan berubah. Tekan tombol untuk mengompres ulang.';
  } else msg = `Hasil tidak akan melebihi ${fmt(t)}. Kalau tidak mungkin, kami bilang terus terang.`;
  els.runHint.textContent = msg;
}

const PHASE_TEXT = {
  smart: {
    lossless: 'Merapikan struktur berkas tanpa mengubah gambar.',
    floor: 'Menguji dulu kualitas terendah, untuk memastikan batas ini bisa dicapai.',
    search: 'Mencari kualitas tertinggi yang masih muat.',
    refine: 'Menghaluskan supaya hasil mendekati batas.',
  },
  raster: {
    probe: 'Memeriksa apakah mengubah halaman menjadi gambar akan membantu.',
    floor: 'Memperkecil gambar saja belum cukup. Mencoba mengubah halaman menjadi gambar.',
    search: 'Mencari kualitas halaman tertinggi yang masih muat.',
    refine: 'Menghaluskan supaya hasil mendekati batas.',
  },
};

async function runAll() {
  const t = target();
  if (!t) return;
  const queue = state.files.filter((f) => needsRun(f, t));
  state.running = true;
  state.abort = new AbortController();
  refreshRun();
  for (const f of queue) {
    if (state.abort.signal.aborted) break;
    await runOne(f, t);
  }
  state.running = false;
  state.abort = null;
  refreshRun();
}

async function runOne(f, t) {
  const allow = els.allow.checked;
  if (f.url) { URL.revokeObjectURL(f.url); f.url = null; }
  f.result = null; f.shown = 0; f.status = 'working';
  f.el.tries.replaceChildren();
  f.imgLine = '';
  setNote(f, '<p>Menyiapkan...</p><p aria-hidden="true"></p>');
  paintState(f);
  const lines = f.el.note.children;
  const scaleMax = Math.max(f.size, t);

  try {
    const res = await compress(f.bytes, {
      target: t, allowRaster: allow, signal: state.abort.signal,
      onPhase: (label, stage) => {
        lines[0].textContent = PHASE_TEXT[stage]?.[label] || 'Memproses.';
        lines[1].textContent = '';
      },
      onImage: (done, total) => {
        lines[1].textContent = `${done} dari ${total}`;
      },
      onTrial: (rec) => {
        f.shown = rec.size;
        const m = document.createElement('div');
        m.className = 'rail-try';
        m.dataset.size = rec.size;
        m.style.left = `${(rec.size / scaleMax) * 100}%`;
        f.el.tries.append(m);
        paintGauge(f);
        lines[1].textContent = `Percobaan terakhir: ${fmt(rec.size)}, ${rec.ok ? 'muat' : 'masih di atas batas'}.`;
      },
    });
    f.runTarget = t; f.runAllow = allow;
    finish(f, res, t);
  } catch (e) {
    if (e instanceof Cancelled || e?.name === 'Cancelled') {
      f.status = 'ready'; f.shown = null; f.el.tries.replaceChildren();
      setNote(f, '<p>Dibatalkan.</p>');
    } else {
      fail(f, e);
    }
  }
  paintState(f);
}

function finish(f, res, t) {
  f.shown = null;
  f.el.tries.replaceChildren();
  if (res.status === 'already') {
    f.status = 'already';
    f.result = null;
    setNote(f, `<p><strong>Tidak perlu dikompres.</strong> Berkas ini sudah ${fmt(f.size)}, di bawah batas ${fmt(t)}.</p>`);
    f.shown = f.size;
    return;
  }
  f.result = res;
  f.url = URL.createObjectURL(new Blob([res.bytes], { type: 'application/pdf' }));
  const saved = Math.max(0, Math.round((1 - res.size / f.size) * 100));

  if (res.status === 'unreachable') {
    f.status = 'unreachable';
    const hint = res.rasterTried
      ? `Naikkan batas ke ${fmt(Math.ceil(res.size / 10_000) * 10_000)} atau lebih, atau pecah PDF menjadi beberapa bagian.`
      : 'Aktifkan "Boleh mengubah halaman menjadi gambar" untuk mencoba lebih jauh, atau naikkan batasnya.';
    const asImage = res.mode === 'raster' ? ' Hasil itu berupa gambar halaman, jadi teksnya tidak bisa diseleksi.' : '';
    setNote(f, `<p><strong>Batas ${fmt(t)} tidak bisa dicapai.</strong> Hasil terkecil yang bisa dibuat adalah ${fmt(res.size)}.${asImage}</p><p>${hint}</p>`);
    return;
  }

  f.status = 'done';
  let how;
  if (res.mode === 'raster') {
    how = `Halaman diubah menjadi gambar ${Math.round(res.params.dpi)} dpi supaya muat. Teks tidak bisa diseleksi lagi, dan tautan serta daftar isi hilang.`;
  } else if (res.lossless) {
    how = 'Gambar tidak diubah, hanya struktur berkas yang dirapikan. Teks tetap bisa diseleksi.';
  } else {
    const p = res.params;
    const sc = p.scale >= 0.95 ? '' : `Gambar diperkecil ke ${Math.round(p.scale * 100)}% dari ukuran semula, `;
    how = `${sc || 'Gambar '}${sc ? 'dengan' : 'dikompres ulang dengan'} kualitas JPEG ${Math.round(p.q * 100)}. Teks tetap bisa diseleksi.`;
  }
  setNote(f, `<p><strong>Selesai.</strong> ${fmt(f.size)} menjadi ${fmt(res.size)}${saved ? `, lebih kecil ${saved}%` : ''}.</p><p>${how}</p>`);
}

// ---------------------------------------------------------------------------
// Pasang
// ---------------------------------------------------------------------------
function checkSupport() {
  const missing = [];
  if (!('DecompressionStream' in window) || !('CompressionStream' in window)) missing.push('kompresi bawaan');
  if (typeof createImageBitmap !== 'function') missing.push('pemecah gambar');
  if (missing.length) {
    els.unsupported.hidden = false;
    els.unsupported.innerHTML = '<p><strong>Browser ini belum didukung.</strong> Pakai Chrome, Edge, Safari, atau Firefox versi terbaru.</p>';
    els.run.disabled = true;
    els.pick.disabled = true;
    return false;
  }
  return true;
}

function init() {
  buildPresets();
  loadInitialLimit();
  els.value.addEventListener('input', onLimitChange);
  els.unit.addEventListener('change', onLimitChange);
  els.allow.addEventListener('change', refreshRun);
  els.pick.addEventListener('click', () => els.file.click());
  els.file.addEventListener('change', () => { addFiles([...els.file.files]); els.file.value = ''; });
  els.run.addEventListener('click', () => {
    if (state.running) state.abort?.abort(); else runAll();
  });

  // Seret dan lepas: di mana pun di halaman, dengan sorotan pada area berkas.
  let depth = 0;
  const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
  window.addEventListener('dragenter', (e) => { if (hasFiles(e)) { depth++; els.drop.dataset.over = 'true'; } });
  window.addEventListener('dragleave', (e) => { if (hasFiles(e) && --depth <= 0) { depth = 0; els.drop.dataset.over = 'false'; } });
  window.addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
  window.addEventListener('drop', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault(); depth = 0; els.drop.dataset.over = 'false';
    addFiles([...e.dataTransfer.files]);
  });

  onLimitChange();
  refreshDrop();
  checkSupport();
}

init();
