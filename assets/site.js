/* aliciaxin.art — the page is built from content/site.json and content/products.json. */
{
const $ = (s, el = document) => el.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Only allow site-relative paths or https links from content files.
const safe = u => { u = String(u || '').trim(); if (!u) return ''; if (/^https:\/\//i.test(u)) return u; if (/^[a-z][a-z0-9+.-]*:/i.test(u) || u.startsWith('//')) return ''; return u.replace(/^\/+/, ''); };
const slugify = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-');
let kbd = false;
addEventListener('keydown', e => { if (e.key === 'Tab' || e.key === 'Enter' || e.key === ' ') kbd = true; }, true);
addEventListener('pointerdown', () => { kbd = false; }, true);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- design: design.css holds every visual choice; a few of them are words
// (such as the pop-up style) that we copy onto <html> so the stylesheet can use them ----------
const DESIGN_WORDS = {
  'popup-style': ['popup', ['card', 'sheet', 'side', 'postcard'], 'card'],
  'popup-motion': ['popupMotion', ['gentle', 'lively', 'still'], 'gentle'],
  'popup-picture': ['popupPicture', ['show', 'hide'], 'show'],
};
const cssVar = name => getComputedStyle(document.documentElement).getPropertyValue('--' + name).trim();
function titleFont() { return cssVar('font-titles') || '"Instrument Serif", Georgia, serif'; }
function applyDesign() {
  const root = document.documentElement;
  for (const [name, [key, allowed, fallback]] of Object.entries(DESIGN_WORDS)) {
    const v = cssVar(name).replace(/["']/g, '').toLowerCase();
    root.dataset[key] = allowed.includes(v) ? v : fallback;
  }
  if (parseFloat(cssVar('frame-mat')) > 0) root.dataset.mat = ''; else delete root.dataset.mat;
  // the phone's browser bar matches the page background
  const bar = $('meta[name="theme-color"]');
  if (bar) bar.content = getComputedStyle(document.body).backgroundColor;
}
applyDesign();
window.siteDesign = { apply: applyDesign };

const state = { site: {}, products: [], open: null, opener: null, pageIdx: 0, current: null, pushed: false };

// ---------- downloads: real browser download, or the Claude preview's save capability ----------
let claudeDownloads = null, claudeWait = null;
const inClaude = !!(window.claude && typeof window.claude.use === 'function');
if (inClaude) {
  claudeWait = window.claude.use('downloads').then(d => { claudeDownloads = d; return d; }).catch(() => null);
}

// Safari on iPhone and iPad can show a blank tab instead of a PDF, so there the page fetches the file
// itself and hands it to the share sheet (Save to Files, Print). iPads can call themselves a Mac, hence the touch check.
const onIOS = !inClaude && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1));

async function startDownload(p) {
  const url = safe(p.file);
  if (!url) throw new Error('missing');
  const name = url.split('/').pop().split('?')[0] || 'download.pdf';
  if (inClaude && !claudeDownloads) await Promise.race([claudeWait, new Promise(r => setTimeout(r, 4000))]);
  if (claudeDownloads) {
    const res = await fetch(url);
    if (!res.ok) throw new Error('fetch');
    const blob = await res.blob();
    await claudeDownloads.save({ filename: name, data: blob });
    return;
  }
  const a = document.createElement('a');
  a.href = url; a.download = name; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
}

// ---------- watermark: previews are drawn onto a canvas with the mark baked in ----------
const wmCache = new Map();
function watermark(src) {
  if (wmCache.has(src)) return wmCache.get(src);
  const job = new Promise(resolve => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      const max = 1400, s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.round(img.naturalWidth * s), h = Math.round(img.naturalHeight * s);
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const x = cv.getContext('2d');
      x.drawImage(img, 0, 0, w, h);
      const fs = Math.max(20, Math.round(Math.max(w, h) / 13)); // same size on portrait and landscape pages
      x.save();
      x.translate(w / 2, h / 2); x.rotate(-Math.PI / 6);
      x.font = `italic ${fs}px ${titleFont()}`;
      x.textAlign = 'center'; x.textBaseline = 'middle';
      if ('letterSpacing' in x) x.letterSpacing = `${(fs * .06).toFixed(1)}px`;
      const label = 'aliciaxin.art';
      const tw = x.measureText(label).width + fs * 3.2, th = fs * 4.2;
      const span = Math.hypot(w, h);
      const rows = Math.ceil(span / 2 / th), cols = Math.ceil(span / 2 / tw) + 1;
      for (let r = -rows; r <= rows; r++) { // counted out from the middle, so one whole mark is always centred
        for (let c = -cols; c <= cols; c++) {
          const yy = r * th, xx = (c + (r % 2 ? .5 : 0)) * tw;
          x.lineWidth = Math.max(1, fs / 30);
          x.strokeStyle = 'rgba(255,255,255,.28)'; x.strokeText(label, xx, yy);
          x.fillStyle = 'rgba(40,36,32,.10)'; x.fillText(label, xx, yy);
        }
      }
      x.restore();
      cv.toBlob(b => resolve(b ? URL.createObjectURL(b) : src), 'image/jpeg', .86);
    };
    img.onerror = () => resolve('');
    img.src = src;
  });
  wmCache.set(src, job);
  return job;
}
const fontsReady = document.fonts ? document.fonts.load(`italic 40px ${titleFont()}`).catch(() => {}) : Promise.resolve();
async function fillWatermarked(imgEl, src) {
  await fontsReady;
  const u = await watermark(src);
  if (u) { imgEl.src = u; imgEl.classList.remove('pending'); }
}

// ---------- content ----------
async function getJSON(path) {
  const r = await fetch(path, { cache: 'no-cache' });
  if (!r.ok) throw new Error(path);
  return r.json();
}

function normalizeProducts(list) {
  return (Array.isArray(list) ? list : []).filter(p => p && p.title && p.available !== false && p.hidden !== true).map(p => ({
    ...p,
    slug: p.slug ? slugify(p.slug) : slugify(p.title),
    previews: (Array.isArray(p.previews) ? p.previews : []).map(v => typeof v === 'string' ? v : v && v.image).filter(Boolean),
  }));
}

function renderProducts() {
  if (!state.products.length) { $('#products').innerHTML = '<p class="loading">New printables are coming soon.</p>'; return; }
  $('#products').innerHTML = state.products.map(p => {
    const prev = p.previews.slice(0, 2);
    return `<article class="prod reveal">
      <button class="cover" data-product="${esc(p.slug)}" aria-label="Preview ${esc(p.title)}">
        ${prev.map((src, i) => `<img class="pending" data-wm="${esc(safe(src))}" alt="${i ? '' : 'Watermarked preview of ' + esc(p.title)}">`).join('')}
      </button>
      <span class="kind">${esc(p.kind || '')}</span>
      <h3>${esc(p.title)}</h3>
      ${p.blurb ? `<p class="blurb">${esc(p.blurb)}</p>` : ''}
      <p>${esc(p.details || '')}</p>
      <div class="row">
        <button class="btn btn-solid" data-download="${esc(p.slug)}">Download</button>
        <button class="btn btn-ghost" data-product="${esc(p.slug)}">Preview</button>
      </div>
    </article>`;
  }).join('');
  for (const im of document.querySelectorAll('#products img[data-wm]')) fillWatermarked(im, im.dataset.wm);
}

function renderSite() {
  const s = state.site;
  for (const el of document.querySelectorAll('[data-bind]')) { const v = s[el.dataset.bind]; if (v) el.textContent = v; }
  if (s.name) { $('#hero-title').textContent = s.name; $('.mark').textContent = s.name; }
  const ig = safe(s.instagram);
  if (ig) $('#ig-link').href = ig; else $('#ig-link').hidden = true;
  $('#ig-handle').textContent = s.instagramHandle ? s.instagramHandle : '';
  if (s.email) { $('#mail-link').textContent = s.email; $('#mail-link').href = 'mailto:' + s.email; } else $('#mail-link').hidden = true;
  if (s.email) { $('#license-mail').textContent = s.email; $('#license-mail').href = 'mailto:' + s.email; } else $('#license-mail').hidden = true;
  const photo = safe(s.aboutPhoto);
  if (photo) { $('#about-img').src = photo; $('#about-img').alt = s.aboutPhotoAlt || ''; } else $('.about-art').hidden = true;
  if (s.aiNote === '') $('#ai-note').hidden = true; // emptied in the editor
  $('#year').textContent = new Date().getFullYear();
}

// ---------- sheets ----------
const sheets = { shop: $('#product') };
function showSheet(el) {
  for (const k in sheets) if (sheets[k] !== el && !sheets[k].hidden) hideSheet(sheets[k], true);
  if (!el.hidden) return;
  el.hidden = false; el.scrollTop = 0;
  document.body.classList.add('locked');
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('show')));
  const f = el.querySelector('[data-close]'); if (f) setTimeout(() => { f.focus({ preventScroll: true, focusVisible: kbd }); if (!kbd) { el.tabIndex = -1; el.focus({ preventScroll: true }); } }, 60);
}
function hideSheet(el, instant) {
  if (el.hidden) return;
  el.classList.remove('show');
  const done = () => { el.hidden = true; if (!Object.values(sheets).some(s => !s.hidden)) document.body.classList.remove('locked'); };
  if (instant || reduced) done(); else setTimeout(done, 380);
}

function openProduct(p) {
  state.current = p;
  $('#pd-kind').textContent = p.kind || '';
  $('#pd-title').textContent = p.title;
  $('#pd-desc').textContent = p.description || '';
  $('#pd-details').textContent = p.details || '';
  const pages = p.previews.length ? p.previews : [];
  $('#pd-pager').innerHTML = pages.map((src, i) => `<div class="page"><img class="pending" data-wm="${esc(safe(src))}" alt="Watermarked preview, page ${i + 1} of ${pages.length}"></div>`).join('') ||
    '<div class="page"><p class="muted">Preview coming soon.</p></div>';
  for (const im of document.querySelectorAll('#pd-pager img[data-wm]')) fillWatermarked(im, im.dataset.wm);
  state.pageIdx = 0; updatePager();
  showSheet(sheets.shop);
  $('#pd-pager').scrollLeft = 0;
}
function updatePager() {
  const n = $('#pd-pager').children.length;
  $('#pd-count').textContent = n > 1 ? `${state.pageIdx + 1} of ${n}` : '';
  $('#pd-prev').disabled = state.pageIdx <= 0;
  $('#pd-next').disabled = state.pageIdx >= n - 1;
  $('.pager-nav').hidden = n < 2;
}
function goPage(i) {
  const pager = $('#pd-pager'), n = pager.children.length;
  state.pageIdx = Math.max(0, Math.min(n - 1, i));
  pager.scrollTo({ left: pager.clientWidth * state.pageIdx + 16 * state.pageIdx, behavior: reduced ? 'auto' : 'smooth' });
  updatePager();
}
$('#pd-pager').addEventListener('scroll', () => {
  const pager = $('#pd-pager');
  const i = Math.round(pager.scrollLeft / (pager.clientWidth + 16));
  if (i !== state.pageIdx) { state.pageIdx = i; updatePager(); }
}, { passive: true });
$('#pd-prev').addEventListener('click', () => goPage(state.pageIdx - 1));
$('#pd-next').addEventListener('click', () => goPage(state.pageIdx + 1));
$('#pd-pager').addEventListener('keydown', e => {
  if (e.key === 'ArrowRight') { e.preventDefault(); goPage(state.pageIdx + 1); }
  if (e.key === 'ArrowLeft') { e.preventDefault(); goPage(state.pageIdx - 1); }
});
$('#pd-download').addEventListener('click', () => state.current && openPWYW(state.current));

// ---------- pay what you wish ----------
const pw = $('#pwyw');
let pwProduct = null, pwOpener = null;
function openPWYW(p) {
  pwProduct = p; pwOpener = document.activeElement;
  $('#pw-name').textContent = p.title;
  $('#pw-ask').hidden = false; $('#pw-done').hidden = true; $('#pw-note').hidden = true;
  const thumb = $('#pw-thumb');
  if (p.previews[0]) { thumb.hidden = false; thumb.src = ''; fillWatermarked(thumb, safe(p.previews[0])); } else thumb.hidden = true;
  const pay = state.site.payment || {};
  const url = safe(pay.url);
  const payBtn = $('#pw-pay');
  payBtn.textContent = pay.buttonLabel || 'Pay what you wish';
  if (url.startsWith('https://')) {
    payBtn.href = url; payBtn.dataset.ready = '1';
    $('#pw-fine').textContent = `Payments are handled securely by ${pay.provider || 'our payment partner'} in a new tab. ${onIOS ? 'The PDF is yours either way.' : 'Your download starts either way.'}`;
  } else {
    payBtn.href = '#'; payBtn.dataset.ready = '';
    $('#pw-fine').textContent = 'Your download starts either way.';
  }
  pw.hidden = false;
  requestAnimationFrame(() => requestAnimationFrame(() => pw.classList.add('show')));
  setTimeout(() => { if (kbd) $('#pw-free').focus({ preventScroll: true }); else { $('.modal', pw).tabIndex = -1; $('.modal', pw).focus({ preventScroll: true }); } }, 80);
}
function closePWYW() {
  shareJob?.abort(); shareJob = null;
  pw.classList.remove('show');
  setTimeout(() => { pw.hidden = true; }, reduced ? 0 : 300);
  if (pwOpener && pwOpener.focus) pwOpener.focus({ preventScroll: true });
}
async function finish(paid) {
  $('#pw-ask').hidden = true; $('#pw-done').hidden = false;
  $('#pw-done-title').textContent = paid ? 'Thank you!' : 'Your download is on its way';
  $('#pw-done-text').textContent = paid
    ? 'Your file is downloading now; finish your payment in the other tab whenever you are ready.'
    : 'I appreciate your support!';
  const paying = paid && !!$('#pw-pay').dataset.ready;
  if (onIOS && paying) $('#pw-done-text').textContent = 'Your PDF will be here when you come back from the payment page.';
  $('#pw-done').focus({ preventScroll: true });
  if (onIOS) { $('#pw-note').hidden = true; await prepareShare(); return; }
  await doDownload();
}

// ---------- iPhone and iPad: fetch the PDF here, then open the share sheet on a tap ----------
let shareFile = null, shareJob = null;
const canShareFiles = () => {
  try { return !!navigator.canShare && navigator.canShare({ files: [new File(['x'], 'x.pdf', { type: 'application/pdf' })] }); }
  catch { return false; }
};
function iosView(mode, hint) {
  const sharing = mode === 'share';
  $('#pw-save').hidden = !sharing;
  $('#pw-open').hidden = sharing; $('#pw-again').hidden = sharing;
  $('#pw-again').textContent = 'Download';
  $('#pw-ios').hidden = false; $('#pw-ios').textContent = hint;
}
async function prepareShare() {
  shareJob?.abort();
  const job = shareJob = new AbortController();
  const url = safe(pwProduct.file);
  shareFile = null;
  $('#pw-open').href = url;
  if (!canShareFiles()) return iosView('links', 'Open the PDF, tap Share, then Save to Files to keep it.');
  const btn = $('#pw-save');
  iosView('share', 'When the button is ready, tap it, then choose Save to Files to keep the PDF, or Print.');
  btn.disabled = true; btn.textContent = 'Getting your PDF…';
  let timer;
  const alive = () => { clearTimeout(timer); timer = setTimeout(() => job.abort(), 30000); };
  try {
    alive();
    const res = await fetch(url, { signal: job.signal });
    if (!res.ok || !res.body) throw new Error('fetch');
    const total = +res.headers.get('content-length') || 0;
    const reader = res.body.getReader(), parts = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      alive();
      parts.push(value); got += value.length;
      if (total && job === shareJob) btn.textContent = `Getting your PDF… ${Math.min(99, Math.floor(got / total * 100))}%`;
    }
    if (job !== shareJob) return;
    shareFile = new File(parts, url.split('/').pop().split('?')[0] || 'download.pdf', { type: 'application/pdf' });
    btn.textContent = 'Save or print the PDF';
  } catch {
    if (job !== shareJob) return;
    btn.textContent = 'Try again';
    $('#pw-ios').textContent = 'The PDF didn’t finish loading. Check your connection, then tap Try again.';
  } finally {
    clearTimeout(timer);
    if (job === shareJob) btn.disabled = false;
  }
}
$('#pw-save').addEventListener('click', async () => {
  if (!shareFile) return prepareShare();
  try { await navigator.share({ files: [shareFile] }); }
  catch (e) {
    if (e && (e.name === 'AbortError' || e.name === 'InvalidStateError')) return; // closed the sheet, or it is already open
    iosView('links', 'Sharing didn’t work here. Try Download, then look in the Files app under Downloads.');
  }
});
async function doDownload() {
  const note = $('#pw-note');
  note.hidden = true;
  try { await startDownload(pwProduct); }
  catch (e) {
    const code = e && e.code;
    if (code === 'declined') return;
    note.hidden = false;
    note.textContent = code === 'host_unavailable'
      ? 'This app can’t save files. Open the site in your browser to download.'
      : 'The download didn’t start. Try “Download again”, or refresh the page.';
  }
}
$('#pw-pay').addEventListener('click', e => {
  if (!$('#pw-pay').dataset.ready) {
    e.preventDefault();
    const note = $('#pw-note');
    finish(true).then(() => { note.hidden = false; note.textContent = 'Payments aren’t switched on yet, so nothing was charged. Thank you for wanting to support this.'; });
    return;
  }
  finish(true);
});
$('#pw-free').addEventListener('click', () => finish(false));
$('#pw-again').addEventListener('click', () => doDownload());
pw.addEventListener('click', e => { if (e.target === pw || e.target.closest('[data-pw-close]')) closePWYW(); });

// ---------- routing (plain #names only) ----------
function route() {
  const h = decodeURIComponent(location.hash.slice(1));
  const find = (list, s) => list.find(x => x.slug === s);
  let m;
  if ((m = h.match(/^shop-(.+)$/)) && (m = find(state.products, m[1]))) return openProduct(m);
  for (const k in sheets) hideSheet(sheets[k]);
  if (state.opener && document.contains(state.opener)) { state.opener.focus({ preventScroll: true }); state.opener = null; }
}
function go(hash) {
  state.opener = document.activeElement;
  state.pushed = true;
  location.hash = hash;
}
function closeSheets() {
  if (state.pushed) { state.pushed = false; history.back(); }
  else {
    for (const k in sheets) hideSheet(sheets[k]);
    history.replaceState(null, '', '#shop');
  }
}
addEventListener('hashchange', () => {
  const h = location.hash.slice(1);
  if (!/^shop-/.test(h)) state.pushed = false;
  route();
});

document.addEventListener('click', e => {
  const t = e.target.closest('[data-product],[data-download],[data-close],[data-home]');
  if (!t) return;
  if (t.dataset.product) { e.preventDefault(); go('shop-' + t.dataset.product); }
  else if (t.dataset.download) { e.preventDefault(); const p = state.products.find(x => x.slug === t.dataset.download); if (p) openPWYW(p); }
  else if (t.hasAttribute('data-close')) { e.preventDefault(); closeSheets(); }
  else if (t.hasAttribute('data-home')) { e.preventDefault(); scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }); history.replaceState(null, '', location.pathname + location.search); }
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (!pw.hidden) return closePWYW();
  if (Object.values(sheets).some(s => !s.hidden)) closeSheets();
});
// keep Tab inside whichever overlay is open
document.addEventListener('keydown', e => {
  if (e.key !== 'Tab') return;
  const box = !pw.hidden ? $('.modal', pw) : Object.values(sheets).find(s => !s.hidden);
  if (!box) return;
  const f = [...box.querySelectorAll('a[href],button:not([disabled]),[tabindex="0"]')].filter(el => !el.closest('[hidden]') && el.offsetParent !== null);
  if (!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if (!box.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
  else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});

// ---------- small niceties ----------
const top = $('#top');
addEventListener('scroll', () => top.classList.toggle('scrolled', scrollY > 8), { passive: true });
const navLinks = [...document.querySelectorAll('.top nav a')];
const secObs = new IntersectionObserver(es => {
  for (const e of es) if (e.isIntersecting) navLinks.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id));
}, { rootMargin: '-45% 0px -50% 0px' });
['shop', 'about'].forEach(id => secObs.observe(document.getElementById(id)));
let revealObs = null;
function reveals() {
  const els = document.querySelectorAll('.reveal:not(.in)');
  if (reduced || !('IntersectionObserver' in window)) { els.forEach(el => el.classList.add('in')); return; }
  revealObs = revealObs || new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); revealObs.unobserve(e.target); } }), { rootMargin: '0px 0px -6% 0px' });
  els.forEach(el => revealObs.observe(el));
}

// ---------- boot ----------
(async () => {
  const [site, products] = await Promise.all([
    getJSON('content/site.json').catch(() => ({})),
    getJSON('content/products.json').catch(() => []),
  ]);
  state.site = site || {};
  state.products = normalizeProducts(products);
  renderSite(); renderProducts();
  reveals();
  if (/^shop-/.test(location.hash.slice(1))) route();
  else if (location.hash.length > 1) { const t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }
})();
}
