import { compress, inspect, Cancelled, LockedPdf } from './compress.js';
import { t, lang, locale, setLang, onLangChange, applyStatic } from './i18n.js';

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
let nf = new Intl.NumberFormat(locale(), { maximumFractionDigits: 2 });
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
  if (bytes < 5000) return { ok: false, why: 'limitTooSmall' };
  if (bytes > 2_000_000_000) return { ok: false, why: 'limitTooBig' };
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
  if (m) { els.value.value = lang() === 'id' ? m[1].replace('.', ',') : m[1].replace(',', '.'); els.unit.value = m[2].toUpperCase(); }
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
    els.hint.textContent = t('limitHint', { size: fmt(p.bytes), bytes: nf.format(p.bytes) });
    els.hint.dataset.bad = 'false';
  } else {
    els.hint.textContent = t(p.why || 'limitBad');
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
        <a class="btn btn-primary" data-role="download" hidden></a>
        <button class="btn btn-quiet" type="button" data-role="remove"></button>
      </div>
    </div>
    <div class="gauge">
      <div class="rail" aria-hidden="true">
        <div class="rail-fill"></div>
        <div class="rail-tries"></div>
        <div class="rail-limit"></div>
      </div>
      <dl class="figures">
        <div><dt data-k="figOrig"></dt><dd data-role="orig">-</dd></div>
        <div><dt data-k="figLimit"></dt><dd data-role="limit">-</dd></div>
        <div><dt data-k="figResult"></dt><dd data-role="result">-</dd></div>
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
  f.el.remove.addEventListener('click', () => removeFile(f));
  els.list.append(li);
}

// Catatan disimpan sebagai fungsi, supaya bisa ditulis ulang saat bahasa diganti.
function setNote(f, build) { f.noteFn = build; f.el.note.innerHTML = build ? build() : ''; }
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
    dl.textContent = t(f.status === 'done' ? 'download' : 'downloadSmallest');
    dl.download = f.outBase + t('outSuffix') + '.pdf';
    dl.className = f.status === 'done' ? 'btn btn-primary' : 'btn';
  }
  el.remove.disabled = f.status === 'working';
  el.remove.textContent = t('remove');
  el.remove.setAttribute('aria-label', t('removeNamed', { name: f.name }));
  for (const dt of el.root.querySelectorAll('[data-k]')) dt.textContent = t(dt.dataset.k);
  const bits = [];
  if (f.pages) bits.push(t('pages', { n: f.pages }));
  if (f.pages) bits.push(f.images ? t('images', { n: f.images }) : t('noImages'));
  el.meta.textContent = f.status === 'reading' ? t('reading') : bits.join(', ');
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
  $('.drop-title', els.drop).textContent = t(has ? 'dropMore' : 'dropEmpty');
}

let addMsgFn = null;
async function addFiles(fileList) {
  els.addMsg.textContent = '';
  const rejected = [];
  for (const file of fileList) {
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    if (!isPdf) { rejected.push(file.name); continue; }
    const f = {
      id: state.nextId++, file, name: file.name, size: file.size,
      outBase: file.name.replace(/\.pdf$/i, ''),
      status: 'reading', bytes: null, result: null, url: null, shown: null,
    };
    state.files.push(f);
    makeItem(f);
    paintState(f);
    refreshDrop();
    refreshRun();
    readFile(f);
  }
  addMsgFn = rejected.length
    ? () => (rejected.length === 1 ? t('notPdfOne', { name: rejected[0] }) : t('notPdfMany', { n: rejected.length }))
    : null;
  els.addMsg.textContent = addMsgFn ? addMsgFn() : '';
}

async function readFile(f) {
  try {
    f.bytes = new Uint8Array(await f.file.arrayBuffer());
    const info = await inspect(f.bytes);
    f.pages = info.pages; f.images = info.images;
    f.status = 'ready';
    setNote(f, null);
  } catch (e) {
    fail(f, e);
  }
  if (f.el.root.isConnected) { paintState(f); refreshRun(); }
}

function fail(f, e) {
  f.status = 'error';
  if (e instanceof LockedPdf) {
    setNote(f, () => `<p>${t('locked')}</p>`);
  } else if (e?.name === 'BadPdf') {
    setNote(f, () => `<p>${t('bad')}</p>`);
  } else {
    console.error(e);
    setNote(f, () => `<p>${t('errorGeneric', { msg: e?.message ? esc(e.message) : t('errorFallback') })}</p>`);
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
  const lim = target();
  const reading = state.files.some((f) => f.status === 'reading');
  const todo = lim ? state.files.filter((f) => needsRun(f, lim)) : [];
  if (state.running) {
    els.run.disabled = false;
    els.run.textContent = t('cancel');
    els.run.className = 'btn btn-block';
    els.runHint.textContent = t('hintWorking');
    return;
  }
  els.run.className = 'btn btn-primary btn-block';
  els.run.textContent = todo.length > 1 ? t('runMany', { n: todo.length }) : t('runOne');
  els.run.disabled = !(lim && todo.length && !reading);
  let msg;
  if (!state.files.length) msg = t('hintNoFiles');
  else if (!lim) msg = t('hintBadLimit');
  else if (reading) msg = t('hintReading');
  else if (!todo.length) {
    const changed = state.files.some((f) => ['done', 'already', 'unreachable'].includes(f.status));
    msg = t(changed ? 'hintRedo' : 'hintNothing');
  } else if (state.files.some((f) => f.status !== 'ready' && needsRun(f, lim))) {
    msg = t('hintChanged');
  } else msg = t('hintReady', { limit: fmt(lim) });
  els.runHint.textContent = msg;
}


async function runAll() {
  const lim = target();
  if (!lim) return;
  const queue = state.files.filter((f) => needsRun(f, lim));
  state.running = true;
  state.abort = new AbortController();
  refreshRun();
  for (const f of queue) {
    if (state.abort.signal.aborted) break;
    await runOne(f, lim);
  }
  state.running = false;
  state.abort = null;
  refreshRun();
}

async function runOne(f, lim) {
  const allow = els.allow.checked;
  if (f.url) { URL.revokeObjectURL(f.url); f.url = null; }
  f.result = null; f.shown = 0; f.status = 'working';
  f.el.tries.replaceChildren();
  f.imgLine = '';
  setNote(f, () => `<p>${t('preparing')}</p><p aria-hidden="true"></p>`);
  paintState(f);
  const lines = f.el.note.children;
  const scaleMax = Math.max(f.size, lim);

  try {
    const res = await compress(f.bytes, {
      target: lim, allowRaster: allow, signal: state.abort.signal,
      onPhase: (label, stage) => {
        const key = `${stage}.${label}`;
        lines[0].textContent = t(key) === key ? t('processing') : t(key);
        lines[1].textContent = '';
      },
      onImage: (done, total) => {
        lines[1].textContent = t('progress', { done, total });
      },
      onTrial: (rec) => {
        f.shown = rec.size;
        const m = document.createElement('div');
        m.className = 'rail-try';
        m.dataset.size = rec.size;
        m.style.left = `${(rec.size / scaleMax) * 100}%`;
        f.el.tries.append(m);
        paintGauge(f);
        lines[1].textContent = t('trial', { size: fmt(rec.size), state: t(rec.ok ? 'trialFits' : 'trialOver') });
      },
    });
    f.runTarget = lim; f.runAllow = allow;
    finish(f, res, lim);
  } catch (e) {
    if (e instanceof Cancelled || e?.name === 'Cancelled') {
      f.status = 'ready'; f.shown = null; f.el.tries.replaceChildren();
      setNote(f, () => `<p>${t('cancelled')}</p>`);
    } else {
      fail(f, e);
    }
  }
  paintState(f);
}

function finish(f, res, lim) {
  f.shown = null;
  f.el.tries.replaceChildren();
  if (res.status === 'already') {
    f.status = 'already';
    f.result = null;
    setNote(f, () => `<p>${t('already', { size: fmt(f.size), limit: fmt(lim) })}</p>`);
    f.shown = f.size;
    return;
  }
  f.result = res;
  f.url = URL.createObjectURL(new Blob([res.bytes], { type: 'application/pdf' }));
  const saved = Math.max(0, Math.round((1 - res.size / f.size) * 100));

  if (res.status === 'unreachable') {
    f.status = 'unreachable';
    setNote(f, () => {
      const hint = res.rasterTried
        ? t('unreachableRaise', { size: fmt(Math.ceil(res.size / 10_000) * 10_000) })
        : t('unreachableAllow');
      const asImage = res.mode === 'raster' ? t('unreachableImage') : '';
      return `<p>${t('unreachable', { limit: fmt(lim), size: fmt(res.size) })}${asImage}</p><p>${hint}</p>`;
    });
    return;
  }

  f.status = 'done';
  setNote(f, () => {
    let how;
    if (res.mode === 'raster') how = t('howRaster', { dpi: Math.round(res.params.dpi) });
    else if (res.lossless) how = t('howLossless');
    else {
      const p = res.params;
      how = p.scale >= 0.95
        ? t('howRecode', { q: Math.round(p.q * 100) })
        : t('howScaled', { scale: Math.round(p.scale * 100), q: Math.round(p.q * 100) });
    }
    const sv = saved ? t('doneSaved', { n: saved }) : '';
    return `<p>${t('done', { from: fmt(f.size), to: fmt(res.size), saved: sv })}</p><p>${how}</p>`;
  });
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
    els.unsupported.innerHTML = `<p>${t('unsupported')}</p>`;
    els.run.disabled = true;
    els.pick.disabled = true;
    return false;
  }
  return true;
}

function onLanguage() {
  nf = new Intl.NumberFormat(locale(), { maximumFractionDigits: 2 });
  onLimitChange();
  refreshDrop();
  for (const f of state.files) {
    paintState(f);
    if (f.status !== 'working' && f.noteFn) f.el.note.innerHTML = f.noteFn();
  }
  if (!els.unsupported.hidden) els.unsupported.innerHTML = `<p>${t('unsupported')}</p>`;
  $('#copy-status').textContent = '';
  els.addMsg.textContent = addMsgFn ? addMsgFn() : '';
}

function setupCopy() {
  const btn = $('#copy-account'), status = $('#copy-status');
  btn.addEventListener('click', async () => {
    let ok = false;
    try { await navigator.clipboard.writeText(btn.dataset.number); ok = true; } catch { /* coba cara lama */ }
    if (!ok) {
      const ta = document.createElement('textarea');
      ta.value = btn.dataset.number; ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
      document.body.append(ta); ta.select();
      try { ok = document.execCommand('copy'); } catch { ok = false; }
      ta.remove(); btn.focus();
    }
    status.textContent = t(ok ? 'copied' : 'copyFail');
    clearTimeout(setupCopy.timer);
    setupCopy.timer = setTimeout(() => { status.textContent = ''; }, 4000);
  });
}

function init() {
  applyStatic();
  for (const b of document.querySelectorAll('[data-lang]')) b.addEventListener('click', () => setLang(b.dataset.lang));
  onLangChange(onLanguage);
  setupCopy();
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
