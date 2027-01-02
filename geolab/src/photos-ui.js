/* ---------- site and sample photographs ----------
   Inlined into the page script by build.js (at the PHOTOUI marker in app.html).
   S.photos.list holds the captions, in the order of the report. The pictures are far too large for the storage that holds the
   project (about 5 MB), so they are kept in the browser's database (IndexedDB), by the same id, and in PH while the page is open.
   The backup file holds both. */
const GPH = window.GeoPhotos;
const PH = new Map(); // id -> { blob, url }
var PH_MEMORY = false, PH_BUSY = '';
function blankPhotos() { return { list: [], cols: '2' }; }
function ensurePhotos(o) { if (!o.photos || !Array.isArray(o.photos.list)) o.photos = blankPhotos(); }
function normalisePhotos(o) { const P = o.photos || {}; o.photos = { list: window.GeoPhotos.cleanList(P.list), cols: P.cols === '1' ? '1' : '2' }; }
function phDb() {
  return new Promise((ok, no) => { const q = indexedDB.open('geolab-photos', 1); q.onupgradeneeded = () => q.result.createObjectStore('img'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); q.onblocked = () => no(new Error('blocked')); });
}
/* run fn(store) in one transaction; resolves with the result of the request fn returns, once the data are safely written */
async function phTx(mode, fn) {
  const db = await phDb();
  try { return await new Promise((ok, no) => { const t = db.transaction('img', mode), r = fn(t.objectStore('img')); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(t.error || new Error('not saved')); }); } finally { db.close(); }
}
function phSet(id, blob) { const old = PH.get(id); if (old) URL.revokeObjectURL(old.url); PH.set(id, { blob, url: URL.createObjectURL(blob) }); }
async function phStore(id, blob) { await phTx('readwrite', (s) => s.put(blob, id)); }
/* read the pictures of this project */
async function phLoad() {
  const want = S.photos.list.map((x) => x.id).filter((id) => !PH.has(id)); if (!want.length) return;
  try { for (const id of want) { const b = await phTx('readonly', (s) => s.get(id)); if (b) phSet(id, b); } } catch (_) { PH_MEMORY = true; }
  render();
}
/* delete the pictures that no longer belong to a photo of the project; only after the user has replaced or cleared it */
async function phPrune() {
  const keep = new Set(S.photos.list.map((x) => x.id));
  [...PH.keys()].filter((id) => !keep.has(id)).forEach((id) => { URL.revokeObjectURL(PH.get(id).url); PH.delete(id); });
  try { const keys = await phTx('readonly', (s) => s.getAllKeys()); const old = keys.filter((id) => !keep.has(id)); if (old.length) await phTx('readwrite', (s) => { old.forEach((id) => s.delete(id)); }); } catch (_) { /* no database */ }
}
const phDataUrl = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
/* the pictures for the backup file */
async function phExport() { const out = {}; for (const x of S.photos.list) { const p = PH.get(x.id); if (p) out[x.id] = await phDataUrl(p.blob); } return out; }
/* after a backup or pasted data has replaced the project */
async function phAfterRestore(pics) {
  let full = false;
  for (const x of S.photos.list) { const q = pics && GPH.parseDataUrl(pics[x.id]); if (!q) continue; const b = new Blob([q.bytes], { type: q.type }); phSet(x.id, b); try { await phStore(x.id, b); } catch (_) { full = true; } }
  if (full) { PH_MEMORY = true; toast('The photos are open but could not be stored in this browser. Keep the backup file.'); }
  await phPrune(); await phLoad(); render();
}
function phDraw(img, w, h, turn) {
  const c = document.createElement('canvas'), z = GPH.fit(w, h); c.width = turn ? z.h : z.w; c.height = turn ? z.w : z.h;
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  if (turn) { g.translate(c.width, 0); g.rotate(Math.PI / 2); }
  g.drawImage(img, 0, 0, z.w, z.h);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok({ blob: b, w: c.width, h: c.height }) : no(new Error('not drawn'))), 'image/jpeg', 0.88));
}
function phImage(blob) { return new Promise((ok, no) => { const u = URL.createObjectURL(blob), im = new Image(); im.onload = () => { URL.revokeObjectURL(u); ok(im); }; im.onerror = () => { URL.revokeObjectURL(u); no(new Error('not a picture')); }; im.src = u; }); }
/* The picture is redrawn smaller, which also removes the hidden data that cameras add; the date and position are shown in the fields, where they can be cleared. */
async function phAdd(files) {
  const bad = [], list = S.photos.list; let n = 0, lost = 0;
  for (const file of files) {
    PH_BUSY = `Adding photo ${++n} of ${files.length}…`; const el = $('#phBusy'); if (el) el.textContent = PH_BUSY;
    try {
      const meta = GPH.exif(await file.slice(0, 262144).arrayBuffer()), im = await phImage(file), z = await phDraw(im, im.naturalWidth, im.naturalHeight);
      const id = `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8).padEnd(6, '0')}`;
      phSet(id, z.blob); try { await phStore(id, z.blob); } catch (_) { lost++; PH_MEMORY = true; }
      if (S.photos.list !== list) { await phPrune(); break; } // the project was changed while the photos were being read
      list.push({ id, caption: '', kind: S.ui.phKind || 'site', link: S.ui.phLink || '', place: '', coords: meta.lat === null ? '' : `${meta.lat.toFixed(5)}, ${meta.lon.toFixed(5)}`, date: meta.date, w: z.w, h: z.h, on: true }); save();
    } catch (_) { bad.push(file.name); }
  }
  PH_BUSY = ''; render();
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (_) { /* not offered */ }
  const ok = files.length - bad.length;
  toast(bad.length ? `${ok ? `${ok} added. ` : ''}Could not read ${bad.join(', ')}. Save ${bad.length === 1 ? 'it' : 'them'} as JPG and try again.` : lost ? 'This browser has no room to keep the photos. Download the backup file before you close GeoLab.' : `${ok} photo${ok === 1 ? '' : 's'} added. Write a caption for each.`);
}
/* names already used in the project, offered for "Sample, pit or test" */
function phNames() {
  const ids = [...reportSamples().map((x) => sampleIdOf(x.data)), ...ptNames(), ...S.field.map((t) => t.id), ...S.bh.list.map((b) => b.id)];
  return [...new Set(ids.map((x) => String(x || '').trim()).filter(Boolean))];
}
function ptNames() { return [...new Set(reportSamples().map((x) => window.GeoPits.pitKey(sampleIdOf(x.data), (x.data.project || {}).location)).filter(Boolean))]; }
/* the photos that the report prints, numbered in order */
const phShown = () => S.photos.list.filter((x) => x.on && PH.has(x.id)).map((x, i) => ({ ...x, n: i + 1, url: PH.get(x.id).url }));
const phLine = (x) => [GPH.KINDS[x.kind], x.link, x.place, x.coords, x.date].map((t) => String(t || '').trim()).filter(Boolean).join(' · ');
const phOf = (id) => (rp('photos') ? phShown().filter((x) => id && x.link.trim().toLowerCase() === String(id).trim().toLowerCase()).map((x) => x.n) : []);

function phSection() {
  const P = S.photos, size = P.list.reduce((s, x) => s + (PH.has(x.id) ? PH.get(x.id).blob.size : 0), 0) / 1048576, gone = P.list.filter((x) => !PH.has(x.id)).length;
  const num = new Map(phShown().map((x) => [x.id, x.n]));
  const cards = P.list.map((x, i) => { const p = PH.get(x.id), b = `photos.list.${i}`;
    return `<div class="ph-card${x.on ? '' : ' off'}"><div class="ph-pic">${p ? `<a href="${p.url}" target="_blank" rel="noopener" title="Open the full picture"><img src="${p.url}" alt="${esc(x.caption || GPH.KINDS[x.kind])}"></a>` : '<div class="ph-none">The picture is not on this device. Open the backup file that holds it.</div>'}
      <div class="ph-tools"><button class="btn" data-act="phup" data-i="${i}" aria-label="Move photo up" ${i ? '' : 'disabled'}>↑</button><button class="btn" data-act="phdown" data-i="${i}" aria-label="Move photo down" ${i < P.list.length - 1 ? '' : 'disabled'}>↓</button>${p ? `<button class="btn" data-act="phturn" data-i="${i}">Rotate</button>` : ''}
        ${S.ui.phRm === x.id ? `<button class="btn" style="color:var(--crit)" data-act="phrmok" data-i="${i}">Delete photo</button><button class="btn" data-act="phrmno">Keep</button>` : `<button class="btn" data-act="phrm" data-i="${i}">Remove</button>`}</div></div>
      <div class="ph-f"><div class="lbl">${num.has(x.id) ? `Photo ${num.get(x.id)}` : 'Not in the report'}</div><div class="fields">${field('Caption', `${b}.caption`, { wide: true, ph: 'What the photo shows' })}
        ${sel(`${b}.kind`, GPH.KINDS, x.kind, 'Type of photo')}<div class="field"><label for="f-${b}.link">Sample, pit or test</label><input id="f-${b}.link" data-bind="${b}.link" list="phNames" value="${esc(x.link)}"></div>
        ${field('Location / chainage', `${b}.place`)}${field('Coordinates', `${b}.coords`, { ph: 'latitude, longitude' })}${field('Date taken', `${b}.date`, { ph: 'dd/mm/yyyy' })}</div>${chk(`${b}.on`, 'Include in the report')}</div></div>`; }).join('');
  return `<div class="sheet" id="phSheet"><h2>Site and sample photos</h2><p class="sub">Borrow pits, trial pits, samples, test locations, defects. They are printed with their captions at the end of the report. Photos stay on this device and work without internet.</p>
    <datalist id="phNames">${phNames().map((n) => `<option value="${esc(n)}"></option>`).join('')}</datalist>
    <div class="fields"><div class="field"><label for="f-phkind">New photos show</label><select id="f-phkind" data-act="phkind">${Object.entries(GPH.KINDS).map(([k, v]) => `<option value="${k}" ${k === (S.ui.phKind || 'site') ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      <div class="field"><label for="f-phlink">Sample, pit or test <span class="unit">(optional)</span></label><input id="f-phlink" data-bind="ui.phLink" list="phNames" value="${esc(S.ui.phLink || '')}"></div>
      ${P.list.length ? sel('photos.cols', { 2: 'Two across the page', 1: 'One across the page, larger' }, P.cols, 'Size in the report') : ''}</div>
    <div class="btns"><button class="btn primary" data-act="phcam">Take a photo</button><button class="btn" data-act="phpick">Choose photos</button><input type="file" id="phCam" data-act="phadd" accept="image/*" capture="environment" hidden><input type="file" id="phPick" data-act="phadd" accept="image/*" multiple hidden></div>
    <p class="sub" id="phBusy" role="status">${PH_BUSY}</p>
    ${notes([...(gone && PH.size + gone ? [`${gone} photo${gone === 1 ? '' : 's'} without a picture on this device will not be printed.`] : []), ...(PH_MEMORY ? ['This browser is not keeping the photos. Download the backup file before you close GeoLab.'] : [])])}
    ${cards ? `<div class="ph-list">${cards}</div><p class="sub" style="margin-top:16px">${P.list.length} photo${P.list.length === 1 ? '' : 's'}, ${f(size, 1)} MB. "Download backup file" below saves the photos with the project. "Copy project data" copies only the captions.</p>` : ''}</div>`;
}
function phClick(a, btn, i) {
  const L = S.photos.list;
  switch (a) {
    case 'phcam': $('#phCam').click(); return false;
    case 'phpick': $('#phPick').click(); return false;
    case 'phup': if (i > 0) L.splice(i - 1, 0, L.splice(i, 1)[0]); return true;
    case 'phdown': if (i < L.length - 1) L.splice(i + 1, 0, L.splice(i, 1)[0]); return true;
    case 'phrm': S.ui.phRm = L[i].id; return true;
    case 'phrmno': S.ui.phRm = null; return true;
    case 'phrmok': { const [x] = L.splice(i, 1); S.ui.phRm = null; const p = PH.get(x.id); if (p) URL.revokeObjectURL(p.url); PH.delete(x.id); phTx('readwrite', (s) => s.delete(x.id)).catch(() => {}); toast('Photo deleted.'); return true; }
    case 'phturn': { const x = L[i], p = PH.get(x.id); if (!p) return false;
      phImage(p.blob).then((im) => phDraw(im, im.naturalWidth, im.naturalHeight, true)).then(async (z) => { if (!PH.has(x.id)) return; phSet(x.id, z.blob); x.w = z.w; x.h = z.h; save(); render(); try { await phStore(x.id, z.blob); } catch (_) { PH_MEMORY = true; render(); } }).catch(() => toast('The photo could not be rotated.')); return false; }
    default: return false;
  }
}

/* ---- report ---- */
const phTitle = (M) => `Appendix ${M.samples.length ? 'B' : 'A'}: Photographs`;
function photoReport(M) {
  if (!rp('photos')) return '';
  const L = phShown(), n = S.photos.cols === '1' ? 1 : 2, rows = [];
  for (let i = 0; i < L.length; i += n) rows.push(L.slice(i, i + n));
  return `<section class="rsec pb"><h3>${phTitle(M)}</h3>${rows.map((r) => `<div class="ph-row c${n}">${r.map((x) => `<figure class="ph"><img src="${x.url}" data-ph="${x.id}" width="${x.w}" height="${x.h}" alt="${esc(x.caption || GPH.KINDS[x.kind])}"><figcaption><b>Photo ${x.n}.</b> ${esc(x.caption)}<span>${esc(phLine(x))}</span></figcaption></figure>`).join('')}</div>`).join('')}</section>`;
}
function photoText(M, L) { if (!rp('photos')) return; L.push('', phTitle(M).toUpperCase()); phShown().forEach((x) => L.push(`Photo ${x.n}. ${[x.caption, phLine(x)].filter(Boolean).join('. ')}`)); }
/* Word keeps neither the page's own picture addresses nor its grid: real pictures in a table, sized to fit the page */
async function photosForWord(cl) {
  for (const row of cl.querySelectorAll('.ph-row')) {
    const one = row.classList.contains('c1'), W = one ? 560 : 285, H = one ? 400 : 270, cells = [];
    for (const fig of row.querySelectorAll('figure')) { const im = fig.querySelector('img'), p = PH.get(im.dataset.ph); if (!p) continue;
      const w = +im.getAttribute('width'), h = +im.getAttribute('height'), k = Math.min(W / w, H / h);
      cells.push(`<td width="${one ? '100%' : '50%'}" valign="top" align="center" style="padding:4pt;border:none"><img src="${await phDataUrl(p.blob)}" width="${Math.round(w * k)}" height="${Math.round(h * k)}"><p style="font-size:9pt;margin:3pt 0 8pt;text-align:left">${fig.querySelector('figcaption').innerHTML.replace('<span>', '<br><span style="color:#555">')}</p></td>`); }
    row.outerHTML = `<table border="0" width="100%" style="border-collapse:collapse;width:100%;font-family:Arial,sans-serif"><tr style="page-break-inside:avoid">${cells.join('')}${!one && cells.length < 2 ? '<td width="50%" style="border:none"></td>' : ''}</tr></table>`;
  }
}
