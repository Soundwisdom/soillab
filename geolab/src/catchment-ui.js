/* ---------- Drainage tab: culvert sites, catchments from the elevation model, and maps ----------
   Inlined into the page script by build.js (at the CATCHUI marker in app.html), after drain-ui.js.
   Delineation is in catchment.js (window.GeoCatch). Elevation tiles: AWS Terrain Tiles (SRTM). Basemaps: Esri World
   Imagery, OpenStreetMap, or shaded relief made from the elevation tiles. Maps are drawn on a canvas at twice their
   display size (three times on high-density screens) so lines and text stay sharp on screen, in print and in Word. */
const GCA = window.GeoCatch;
const CT_DEM = (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;
const CT_BASE = {
  esri: { label: 'Satellite (Esri World Imagery)', url: (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`, max: 18, credit: 'Imagery: Esri, Maxar, Earthstar Geographics and the GIS user community' },
  osm: { label: 'Street map (OpenStreetMap)', url: (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`, max: 18, credit: '© OpenStreetMap contributors' },
  relief: { label: 'Shaded relief (from the elevation model)', max: 15, credit: '' },
  none: { label: 'No background', max: 18, credit: '' },
};
function ctSite(n, x) {
  return Object.assign({ id: `C-${String(n).padStart(2, '0')}`, name: '', lat: '', lon: '', station: '', soil: 'B', cover: '', CN: '', method: 'auto', peaks: '', gaugeA: '', type: 'farm', C: '', kind: 'minor', Tr: '', length: '', So: '', AHW: '', res: null, view: '1' }, x || {});
}
function normaliseCatch(d, isExample) {
  if (!Array.isArray(d.sites)) d.sites = isExample ? [ctSite(1, { name: 'km 2+350, stream crossing', lat: '6.6990', lon: '-1.6007', type: 'residential', kind: 'major' }), ctSite(2, { name: 'km 3+900, side valley', lat: '6.6956', lon: '-1.6204' })] : [];
  d.sites = d.sites.map((x, k) => ctSite(k + 1, x));
  d.siteOpts = Object.assign({ basemap: 'esri', snap: '60', zoom: '13', paste: '', offR: '10', offFine: false }, d.siteOpts || {});
}
function computeCatch() {
  const D = S.drain, ctx = { station: D.station, cls: D.cls, culvert: D.culvert };
  R.ctSt = D.sites.map(ctStation);
  R.ct = D.sites.map((s, k) => (s.res && s.res.ok ? GCA.design({ ...s, station: R.ctSt[k].name }, s.res, ctx, GD) : null));
  R.ctHas = D.sites.some((s) => s.res && s.res.ok);
}

/* the rainfall station for a site: the one chosen, or the nearest Appendix C station to its outlet (or its entered position) */
function ctStation(s) {
  const at = s.res && s.res.ok ? s.res.outlet : [GCA.parseCoord(s.lat, true), GCA.parseCoord(s.lon, false)];
  const near = at[0] !== null && at[1] !== null ? GD.nearestStations(at[0], at[1], 3) : [];
  if (s.station && GD.STATIONS[s.station]) { const d = near.find((x) => x.name === s.station); const ll = GD.STATION_LL[s.station];
    const km = d ? d.km : ll && at[0] !== null ? GD.nearestStations(at[0], at[1], 71).find((x) => x.name === s.station).km : null; return { name: s.station, auto: false, km, near }; }
  if (near.length) return { name: near[0].name, auto: true, km: near[0].km, town: near[0].town, near };
  return { name: S.drain.station, auto: false, km: null, near, project: true };
}
function ctStationText(st) {
  if (!st) return ''; if (st.project) return `${st.name} (the station chosen above; enter the coordinates to use the nearest)`;
  const others = st.near.filter((x) => x.name !== st.name).slice(0, 2).map((x) => `${x.name} ${f(x.km, 1)} km`).join(', ');
  return `${st.name}${st.km != null ? `, ${f(st.km, 1)} km away` : ''} (${st.auto ? 'nearest' : 'chosen'}${st.town ? '; position of the town, not given in the Guide' : ''})${others ? `; next: ${others}` : ''}`;
}

/* ---------- tiles ---------- */
const CT_TILES = new Map(), CT_IMG = new Map(), CT_MAPS = new Map();
/* elevation tiles are kept in the device's cache (the same cache the service worker uses), so traced areas and saved areas work offline */
const CT_CACHE = 'geolab-elevation';
async function ctCachedFetch(url) {
  let c = null; try { c = await caches.open(CT_CACHE); const hit = await c.match(url); if (hit) return hit; } catch (_) { c = null; }
  const r = await fetch(url); if (r.ok && c) { try { await c.put(url, r.clone()); } catch (_) { /* storage full */ } } return r;
}
async function ctDemTile(z, x, y) {
  const k = `${z}/${x}/${y}`; if (CT_TILES.has(k)) return CT_TILES.get(k);
  const p = (async () => {
    const r = await ctCachedFetch(CT_DEM(z, x, y)); if (!r.ok) throw new Error(`elevation tile ${k}: HTTP ${r.status}`);
    const bm = await createImageBitmap(await r.blob()), c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bm, 0, 0);
    return GCA.decodeTerrarium(g.getImageData(0, 0, 256, 256).data);
  })();
  CT_TILES.set(k, p); p.catch(() => CT_TILES.delete(k)); return p;
}
function ctImg(url) {
  if (CT_IMG.has(url)) return CT_IMG.get(url);
  const p = new Promise((res, rej) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = () => rej(new Error('tile')); im.src = url; });
  CT_IMG.set(url, p); p.catch(() => CT_IMG.delete(url)); return p;
}
/* a relief tile, or a quarter (sixteenth…) of a coarser one when the detailed elevation is not saved: { im, src: [sx, sy, size] } */
async function ctReliefAny(z, x, y) {
  for (let up = 0; up <= 3 && z - up >= 1; up++) {
    try { const im = await ctReliefTile(z - up, x >> up, y >> up); if (!up) return { im, src: null }; const n = 2 ** up, size = 256 / n; return { im, src: [(x % n) * size, (y % n) * size, size] }; } catch (_) { /* try coarser */ }
  }
  throw new Error('no elevation');
}
async function ctReliefTile(z, x, y) {
  const k = `relief/${z}/${x}/${y}`; if (CT_IMG.has(k)) return CT_IMG.get(k);
  const p = (async () => {
    const e = await ctDemTile(z, x, y), c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), im = g.createImageData(256, 256);
    const res = GCA.resAt(GCA.px2lat((y + 0.5) * 256, z), z); let lo = Infinity, hi = -Infinity; for (const v of e) { if (v < lo) lo = v; if (v > hi) hi = v; }
    for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) {
      const a = (ii, jj) => e[Math.min(255, Math.max(0, jj)) * 256 + Math.min(255, Math.max(0, ii))];
      const dzdx = (a(i + 1, j) - a(i - 1, j)) / (2 * res), dzdy = (a(i, j + 1) - a(i, j - 1)) / (2 * res);
      const sh = Math.max(0, Math.min(1, (1 + (-dzdx + dzdy) * 1.6) / Math.sqrt(1 + 3 * (dzdx * dzdx + dzdy * dzdy)) * 0.75)), t = (e[j * 256 + i] - 0) / 400;
      const o = (j * 256 + i) * 4; im.data[o] = 120 + 110 * sh + 20 * Math.min(1, t); im.data[o + 1] = 135 + 100 * sh; im.data[o + 2] = 105 + 80 * sh; im.data[o + 3] = 255;
    }
    g.putImageData(im, 0, 0); return c;
  })();
  CT_IMG.set(k, p); p.catch(() => CT_IMG.delete(k)); return p;
}

document.addEventListener('toggle', (e) => { const k = e.target.dataset && e.target.dataset.ui; if (k) S.ui[k] = e.target.open; }, true); // panels that stay open across redraws
/* ---------- saving an area for offline use (elevation only: it also gives the shaded relief maps) ---------- */
const CT_OFFLINE_KEY = 'geolab-offline-areas';
const ctAreas = () => { try { return JSON.parse(localStorage.getItem(CT_OFFLINE_KEY)) || []; } catch (_) { return []; } };
/* tiles for tracing (zoom 11–13, with the 3-tile margin the tracing window can grow into) and, if asked, sharper relief (zoom 14) */
function ctAreaTiles(bb, fine) {
  const out = []; [[11, 3], [12, 3], [13, 3], ...(fine ? [[14, 0]] : [])].forEach(([z, m]) => {
    const x0 = Math.floor(GCA.lon2px(bb[1], z) / 256) - m, x1 = Math.floor(GCA.lon2px(bb[3], z) / 256) + m, y0 = Math.floor(GCA.lat2px(bb[2], z) / 256) - m, y1 = Math.floor(GCA.lat2px(bb[0], z) / 256) + m;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.push(CT_DEM(z, x, y)); });
  return out;
}
/* box around points, widened by r km: [south, west, north, east] */
function ctBox(pts, r) {
  const la = pts.map((p) => p[0]), lo = pts.map((p) => p[1]), mid = (Math.min(...la) + Math.max(...la)) / 2, dl = r / 111.2, dn = r / (111.2 * Math.cos((mid * Math.PI) / 180));
  return [Math.min(...la) - dl, Math.min(...lo) - dn, Math.max(...la) + dl, Math.max(...lo) + dn];
}
function ctSitePoints() { return S.drain.sites.flatMap((s) => (s.res && s.res.ok ? [s.res.outlet, ...s.res.boundary] : [[GCA.parseCoord(s.lat, true), GCA.parseCoord(s.lon, false)]])).filter((p) => p[0] !== null && p[1] !== null && Number.isFinite(p[0]) && Number.isFinite(p[1])); }
async function ctSaveArea(pts, name) {
  const o = S.drain.siteOpts, r = Math.max(1, Math.min(40, nn(o.offR) ?? 10)), bb = ctBox(pts, r), urls = ctAreaTiles(bb, !!o.offFine);
  if (urls.length > 3000) { toast(`That is ${urls.length} tiles: choose a smaller distance.`); return; }
  if (navigator.storage && navigator.storage.persist) { try { await navigator.storage.persist(); } catch (_) { /* not granted */ } }
  let c; try { c = await caches.open(CT_CACHE); } catch (_) { toast('This browser cannot store data for offline use.'); return; }
  let done = 0, got = 0, fail = 0, i = 0; const t0 = Date.now();
  const worker = async () => { while (i < urls.length) { const u = urls[i++];
    try { if (!(await c.match(u))) { const res = await fetch(u); if (!res.ok) throw new Error(res.status); await c.put(u, res); got++; } } catch (_) { fail++; }
    done++; if (done % 10 === 0 || done === urls.length) ctStatus(`Saving elevation for offline use: ${done} of ${urls.length} tiles${fail ? ` (${fail} failed)` : ''}…`); } };
  await Promise.all(Array.from({ length: 6 }, worker));
  const list = ctAreas(); list.unshift({ name, bb: bb.map((v) => +v.toFixed(4)), r, fine: !!o.offFine, tiles: urls.length, when: new Date().toISOString().slice(0, 10) });
  try { localStorage.setItem(CT_OFFLINE_KEY, JSON.stringify(list.slice(0, 20))); } catch (_) { /* full */ }
  ctStatus(''); render(); toast(fail ? `${urls.length - fail} of ${urls.length} tiles saved; ${fail} failed (check the connection and save again).` : `Saved for offline use: ${urls.length} tiles (${got} downloaded) in ${Math.round((Date.now() - t0) / 1000)} s.`);
}
function ctOfflineHtml() {
  const o = S.drain.siteOpts, list = ctAreas(), pts = ctSitePoints(), est = pts.length ? ctAreaTiles(ctBox(pts, Math.max(1, Math.min(40, nn(o.offR) ?? 10))), !!o.offFine).length : null;
  return `<h3 class="lbl" style="margin:16px 0 6px">Save for offline use</h3>
    <p class="sub">Download the elevation data for an area before going to site, so catchments can be traced and maps drawn (as shaded relief) without a connection. Satellite and street map backgrounds are not saved: offline, maps fall back to shaded relief.</p>
    <div class="fields">${sel('drain.siteOpts.offR', { 5: '5 km around', 10: '10 km around', 20: '20 km around', 40: '40 km around' }, String(o.offR || '10'), 'Area')}${chk('drain.siteOpts.offFine', 'Sharper relief maps (more data)')}</div>
    <div class="btns"><button class="btn" data-act="ctoffsites"${pts.length ? '' : ' disabled'}>Save the area around the sites${est ? ` (about ${est} tiles, ${Math.max(1, Math.round((est * 25) / 1024))} MB)` : ''}</button><button class="btn" data-act="ctoffme">Save the area around me</button></div>
    ${list.length ? `<div class="tbl-wrap"><table>${thr(['<Saved area', 'Distance (km)', 'Tiles', '<Saved'])}<tbody>${list.map((a) => `<tr><td style="text-align:left">${esc(a.name)}</td><td class="num">${a.r}</td><td class="num">${a.tiles}</td><td style="text-align:left">${esc(a.when)}</td></tr>`).join('')}</tbody></table></div>` : ''}
    <p class="sub"><span id="ctStore"></span> ${list.length ? '<button class="btn" data-act="ctoffclear">Delete the saved elevation data</button>' : ''}</p>`;
}
async function ctStoreInfo() {
  const el = document.getElementById('ctStore'); if (!el || !navigator.storage || !navigator.storage.estimate) return;
  try { const e = await navigator.storage.estimate(), per = navigator.storage.persisted ? await navigator.storage.persisted() : false; el.textContent = `Storage used on this device: ${f((e.usage || 0) / 1048576, 0)} MB of about ${f((e.quota || 0) / 1048576 / 1024, 1)} GB${per ? ' (kept by the browser)' : ''}.`; } catch (_) { /* unavailable */ }
}

/* ---------- delineation ---------- */
async function ctRun(list) {
  const D = S.drain, o = D.siteOpts; let done = 0, fail = 0;
  for (const i of list) {
    const s = D.sites[i], lat = GCA.parseCoord(s.lat, true), lon = GCA.parseCoord(s.lon, false);
    if (lat === null || lon === null) { s.res = { ok: false, warnings: ['Enter the latitude and longitude (decimal degrees, or degrees, minutes and seconds with N/S/E/W).'] }; fail++; continue; }
    ctStatus(`Tracing the catchment of ${s.id}…`);
    try {
      const r = await GCA.delineate(lat, lon, { snap: nn(o.snap) ?? 60, zoom: Math.min(14, Math.max(11, nn(o.zoom) ?? 13)), onProgress: (m) => ctStatus(`${s.id}: ${m}…`) }, ctDemTile);
      if (r.ok && (lat < 4.4 || lat > 11.3 || lon < -3.4 || lon > 1.3)) r.warnings.push('The site is outside Ghana: check the coordinates (latitude north first, longitudes west are negative).');
      s.res = r; s.res.when = new Date().toISOString().slice(0, 10); done++;
    } catch (err) { s.res = { ok: false, warnings: [navigator.onLine === false || /fetch/i.test(err.message) ? 'There is no connection and this area has not been saved for offline use. Connect to the internet, or save the area (under "Paste a list of sites, options, and saving for offline use") before going to site.' : `The elevation tiles could not be read (${err.message}).`] }; fail++; }
  }
  ctStatus(''); save(); render(); toast(fail ? `${done} catchment${done === 1 ? '' : 's'} traced, ${fail} not.` : `${done} catchment${done === 1 ? '' : 's'} traced.`);
}
function ctStatus(t) { const el = document.getElementById('ctStatus'); if (el) { el.textContent = t; el.style.display = t ? '' : 'none'; } }

/* ---------- map drawing ---------- */
/* Chaikin corner cutting, for drawing only: takes the staircase off cell-edge outlines */
function ctSmooth(pts, closed, n = 2) { let p = pts; for (let it = 0; it < n; it++) { const q = closed ? [] : [p[0]], m = p.length; for (let i = 0; i < (closed ? m : m - 1); i++) { const a = p[i], b = p[(i + 1) % m]; q.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]], [0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]]); } if (!closed) q.push(p[m - 1]); p = q; } return p; }
function ctNiceScale(m) { const p = 10 ** Math.floor(Math.log10(m)), r = m / p; return (r >= 5 ? 5 : r >= 2 ? 2 : 1) * p; }
function ctFmtLen(m) { return m >= 1000 ? `${f(m / 1000, m >= 10000 ? 0 : 1)} km` : `${Math.round(m)} m`; }
/* sites: [{ site, res, d (design) }]; returns a PNG data URL */
async function ctDrawMap(items, opts) {
  opts = opts || {}; const W = opts.w || 900, H = opts.h || 600, k = Math.min(3, Math.max(2, Math.round(window.devicePixelRatio || 2))), cw = W * k, ch = H * k;
  const base = CT_BASE[opts.basemap] || CT_BASE.esri;
  const pts = items.flatMap(({ res }) => [...res.boundary, res.outlet]); if (!pts.length) return null;
  const xs = pts.map((p) => GCA.lon2px(p[1], 0)), ys = pts.map((p) => GCA.lat2px(p[0], 0));
  const pad = 0.14 * (+opts.view || 1), bx0 = Math.min(...xs), bx1 = Math.max(...xs), by0 = Math.min(...ys), by1 = Math.max(...ys);
  const bw = Math.max(bx1 - bx0, 1e-7), bh = Math.max(by1 - by0, 1e-7), s0 = Math.min(cw / (bw * (1 + 2 * pad)), ch / (bh * (1 + 2 * pad))) / (+opts.view || 1);
  const cx = (bx0 + bx1) / 2, cy = (by0 + by1) / 2, P = (lat, lon) => [(GCA.lon2px(lon, 0) - cx) * s0 + cw / 2, (GCA.lat2px(lat, 0) - cy) * s0 + ch / 2];
  const c = document.createElement('canvas'); c.width = cw; c.height = ch; const g = c.getContext('2d');
  g.fillStyle = '#eef0ea'; g.fillRect(0, 0, cw, ch);
  let note = '', drawn = false;
  // basemap tiles
  if (opts.basemap !== 'none') {
    const zt = Math.max(1, Math.min(base.max, Math.ceil(Math.log2(s0)))), sc = s0 / 2 ** zt, tpx = 256 * sc;
    const gx0 = (cx - cw / 2 / s0) * 2 ** zt / 256, gy0 = (cy - ch / 2 / s0) * 2 ** zt / 256, gx1 = (cx + cw / 2 / s0) * 2 ** zt / 256, gy1 = (cy + ch / 2 / s0) * 2 ** zt / 256;
    const jobs = [];
    for (let ty = Math.floor(gy0); ty <= Math.floor(gy1); ty++) for (let tx = Math.floor(gx0); tx <= Math.floor(gx1); tx++) {
      const dx = (tx * 256 / 2 ** zt - cx) * s0 + cw / 2, dy = (ty * 256 / 2 ** zt - cy) * s0 + ch / 2;
      jobs.push((opts.basemap === 'relief' ? ctReliefAny(zt, tx, ty) : ctImg(base.url(zt, tx, ty)).then((im) => ({ im, src: null }))).then((t) => ({ ...t, dx, dy })).catch(() => null));
    }
    const got = await Promise.all(jobs); g.imageSmoothingQuality = 'high';
    got.forEach((t) => { if (t) { drawn = true; if (t.src) g.drawImage(t.im, t.src[0], t.src[1], t.src[2], t.src[2], Math.floor(t.dx), Math.floor(t.dy), Math.ceil(tpx) + 1, Math.ceil(tpx) + 1); else g.drawImage(t.im, Math.floor(t.dx), Math.floor(t.dy), Math.ceil(tpx) + 1, Math.ceil(tpx) + 1); } });
    if (!got.some(Boolean) && opts.basemap !== 'relief') { const m = await ctDrawMap(items, { ...opts, basemap: 'relief' }); if (m) m.note = `The ${base.label.toLowerCase()} background could not be loaded (no connection?), so shaded relief from the saved elevation data is shown.${m.note ? ` ${m.note}` : ''}`; return m; }
    if (!got.some(Boolean)) note = `The ${base.label.toLowerCase()} background could not be loaded (no connection, or the server refused); choose another background or shaded relief.`; else if (got.some((t) => !t)) note = 'Some background tiles could not be loaded.';
    try { g.getImageData(0, 0, 1, 1); } catch (_) { note = 'The background could not be used (the tile server refused); shown without it.'; drawn = false; g.clearRect(0, 0, cw, ch); g.fillStyle = '#eef0ea'; g.fillRect(0, 0, cw, ch); }
  }
  const sat = opts.basemap === 'esri';
  const line = (arr, col, wid, halo, dash) => { if (arr.length < 2) return; g.beginPath(); arr.forEach((p, i) => { const [x, y] = P(p[0], p[1]); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.lineJoin = g.lineCap = 'round';
    if (halo) { g.setLineDash([]); g.strokeStyle = halo; g.lineWidth = wid + 3.5 * k; g.stroke(); } g.setLineDash(dash ? dash.map((v) => v * k) : []); g.strokeStyle = col; g.lineWidth = wid; g.stroke(); g.setLineDash([]); };
  const text = (t, x, y, o = {}) => { g.font = `${o.b ? '700 ' : ''}${(o.fs || 13) * k}px system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif`; g.textAlign = o.a || 'left'; g.textBaseline = 'alphabetic';
    g.lineJoin = 'round'; g.strokeStyle = o.halo || 'rgba(255,255,255,0.95)'; g.lineWidth = 4 * k; g.strokeText(t, x, y); g.fillStyle = o.c || '#111'; g.fillText(t, x, y); };
  // catchments
  items.forEach(({ res }) => {
    const ring = ctSmooth(res.boundary, true);
    g.beginPath(); ring.forEach((p, i) => { const [x, y] = P(p[0], p[1]); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.fillStyle = sat ? 'rgba(255,214,0,0.14)' : 'rgba(255,190,0,0.16)'; g.fill();
    line([...ring, ring[0]], '#ffd400', 3 * k, 'rgba(0,0,0,0.75)');
    res.streams.forEach((s) => line(ctSmooth(s, false), '#19b5ff', 1.8 * k, 'rgba(0,30,60,0.6)'));
    line(ctSmooth(res.path, false), '#ff3b30', 2.4 * k, 'rgba(0,0,0,0.6)', [7, 4]);
  });
  items.forEach(({ site, res, d }) => {
    const [x, y] = P(res.outlet[0], res.outlet[1]);
    g.beginPath(); g.arc(x, y, 8 * k, 0, 2 * Math.PI); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2.5 * k; g.strokeStyle = '#111'; g.stroke();
    g.beginPath(); g.arc(x, y, 3.5 * k, 0, 2 * Math.PI); g.fillStyle = '#d0021b'; g.fill();
    const lab = `${site.id}${items.length > 1 ? ` · ${f(res.areaKm2, res.areaKm2 < 1 ? 2 : 1)} km²` : ''}`; text(lab, x + 12 * k, y - 10 * k, { b: true, fs: 14 });
  });
  // data box for a single site
  if (items.length === 1 && W >= 600) {
    const { site, res, d } = items[0], fl = d && d.flood && d.flood.ok ? d.flood : null, sz = d && d.sized;
    const rows = [[`${site.id}${site.name ? ` — ${site.name}` : ''}`, true], [`Outlet ${f(res.outlet[0], 5)}°, ${f(res.outlet[1], 5)}°  (ground ${f(res.zOut, 0)} m)`],
      [`Catchment area ${f(res.areaKm2, res.areaKm2 < 1 ? 3 : 2)} km² (${f(res.areaKm2 * 100, 1)} ha)`, true], [`Longest flow path ${ctFmtLen(res.L)}, fall ${f(res.H, 0)} m, slope ${f(res.S * 100, 2)}%`]];
    if (fl) rows.push([`Tc ${f(fl.tcMin, 0)} min, ${fl.Tr}-year intensity ${f(fl.I, 0)} mm/h (${d.station}), C ${f(fl.Cw, 2)}`], [`Design flood Q${fl.Tr} = ${f(fl.Q, 2)} m³/s (${fl.method === 'nrcs' ? 'NRCS' : fl.method === 'gauge' ? 'gauge record' : fl.modified ? 'Modified Rational' : 'Rational'})`, true]);
    if (sz) rows.push([`Culvert: ${sz.cells} × ${sz.B ? `${f(sz.B, 1)} × ${f(sz.D, 1)} m box` : `${f(sz.D * 1000, 0)} mm pipe`}${sz.cells > 1 ? 's' : ''}, HW/D ${f(sz.r.b.hwD, 2)}`, true]);
    else if (fl) rows.push(['No standard culvert up to six barrels: consider a bridge', true]);
    g.font = `${13 * k}px system-ui, sans-serif`; const bwid = Math.max(...rows.map(([t, b]) => { g.font = `${b ? '700 ' : ''}${13 * k}px system-ui, sans-serif`; return g.measureText(t).width; })) + 22 * k, bh2 = rows.length * 19 * k + 14 * k;
    g.fillStyle = 'rgba(255,255,255,0.92)'; g.strokeStyle = '#333'; g.lineWidth = 1 * k; g.fillRect(10 * k, 10 * k, bwid, bh2); g.strokeRect(10 * k, 10 * k, bwid, bh2);
    rows.forEach(([t, b], i) => { g.font = `${b ? '700 ' : ''}${13 * k}px system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif`; g.textAlign = 'left'; g.fillStyle = '#111'; g.fillText(t, 21 * k, 10 * k + 22 * k + i * 19 * k); });
  }
  // north arrow
  { const x = cw - 30 * k, y = 20 * k; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 9 * k, y + 26 * k); g.lineTo(x, y + 20 * k); g.lineTo(x - 9 * k, y + 26 * k); g.closePath(); g.fillStyle = '#111'; g.strokeStyle = '#fff'; g.lineWidth = 2 * k; g.stroke(); g.fill(); text('N', x, y + 44 * k, { a: 'center', b: true, fs: 14 }); }
  // scale bar
  { const lat0 = GCA.px2lat(cy, 0), mPerPx = GCA.resAt(lat0, 0) / s0, len = ctNiceScale(mPerPx * cw * 0.22), L = len / mPerPx, x = 14 * k, y = ch - (W < 600 ? 66 : 30) * k;
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(x - 6 * k, y - 22 * k, L + 12 * k + 40 * k, 34 * k);
    g.fillStyle = '#111'; g.fillRect(x, y, L / 2, 6 * k); g.fillStyle = '#fff'; g.fillRect(x + L / 2, y, L / 2, 6 * k); g.strokeStyle = '#111'; g.lineWidth = 1.2 * k; g.strokeRect(x, y, L, 6 * k);
    text('0', x, y - 5 * k, { a: 'center', fs: 11.5 }); text(ctFmtLen(len), x + L, y - 5 * k, { a: 'center', fs: 11.5 }); }
  // legend and credits
  { const lg = [['#ffd400', 'Catchment boundary'], ['#19b5ff', 'Streams (elevation model)'], ['#ff3b30', 'Longest flow path'], ['#d0021b', 'Culvert outlet']], x = W < 600 ? 10 * k + (Math.max(...lg.map(([, t]) => { g.font = `${12 * k}px system-ui, sans-serif`; return g.measureText(t).width; })) + 40 * k) : cw - 10 * k;
    g.font = `${12 * k}px system-ui, sans-serif`; const lw = Math.max(...lg.map(([, t]) => g.measureText(t).width)) + 40 * k, top = W < 600 || items.length > 1 && W < 600 ? 10 * k : ch - (lg.length * 18 + 34) * k;
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(x - lw, top, lw, lg.length * 18 * k + 10 * k);
    lg.forEach(([col, t], i) => { const yy = top + 16 * k + i * 18 * k; g.strokeStyle = col; g.lineWidth = 4 * k; g.beginPath(); g.moveTo(x - lw + 8 * k, yy - 4 * k); g.lineTo(x - lw + 28 * k, yy - 4 * k); g.stroke(); g.fillStyle = '#111'; g.textAlign = 'left'; g.fillText(t, x - lw + 34 * k, yy); });
    const cred = [drawn ? base.credit : '', `${opts.basemap === 'relief' && drawn ? 'Relief and elevation' : 'Elevation'}: SRTM via AWS Terrain Tiles; catchment traced in GeoLab`].filter(Boolean).join(' · ');
    g.font = `${10.5 * k}px system-ui, sans-serif`; const parts = g.measureText(cred).width > cw - 20 * k ? cred.split(/ · |; /) : [cred];
    parts.reverse().forEach((t, i) => text(t, cw - 10 * k, ch - (8 + i * 14) * k, { a: 'right', fs: 10.5 })); }
  let url = null; try { url = c.toDataURL('image/png'); } catch (_) { url = null; }
  return { url, note, w: W, h: H };
}
const ctW = () => Math.min(900, Math.max(320, Math.round(((document.getElementById('main') || document.body).clientWidth - 48) / 20) * 20));
const ctKey = (items, o) => JSON.stringify([o.basemap, o.view, o.w || 900, o.h || 600, items.map(({ site, res, d }) => [site.id, site.name, res.outlet, res.areaKm2, d && d.flood && d.flood.ok ? +d.flood.Q.toFixed(3) : 0, d && d.flood && d.flood.method, d && d.station, d && d.sized ? [d.sized.cells, d.sized.D, d.sized.B] : 0])]);
function ctFig(m, alt) { return `<figure class="ctmap" style="margin:8px 0"><img src="${m.url}" width="${m.w}" height="${m.h}" alt="${esc(alt)}" style="width:100%;max-width:${m.w}px;height:auto;display:block;border:1px solid var(--line)">${m.note ? `<figcaption class="sub">${esc(m.note)}</figcaption>` : ''}</figure>`; }
function ctMapImg(items, o, alt) {
  const key = ctKey(items, o), m = CT_MAPS.get(key);
  if (m && m.url) return ctFig(m, alt);
  return `<figure class="ctmap" data-ctkey="${esc(key)}" data-alt="${esc(alt)}" style="margin:8px 0"><div class="sub" style="aspect-ratio:${(o.w || 900)}/${(o.h || 600)};max-width:${o.w || 900}px;display:grid;place-items:center;border:1px dashed var(--line)">Drawing the map…</div></figure>`;
}
const CT_PENDING = new Map();
function ctItems(which) { return S.drain.sites.map((site, k) => ({ site, res: site.res, d: R.ct[k], k })).filter((x) => x.res && x.res.ok && (which === 'all' || x.k === which)); }
async function ctFillMaps() {
  ctStoreInfo();
  const figs = [...document.querySelectorAll('figure.ctmap[data-ctkey]')]; if (!figs.length) return;
  const o = S.drain.siteOpts;
  for (const fig of figs) {
    const key = fig.getAttribute('data-ctkey'); let job = CT_PENDING.get(key);
    if (!job) { const spec = JSON.parse(key), view = spec[1], ids = spec[4].map((x) => x[0]); const items = ctItems('all').filter((x) => ids.includes(x.site.id));
      job = ctDrawMap(items, { basemap: spec[0], view, w: spec[2], h: spec[3] }).then((m) => { CT_MAPS.set(key, m || { url: null, note: 'No map.' }); return m; }).finally(() => CT_PENDING.delete(key)); CT_PENDING.set(key, job); }
    job.then((m) => { document.querySelectorAll('figure.ctmap[data-ctkey]').forEach((el) => { if (el.getAttribute('data-ctkey') !== key) return; el.outerHTML = m && m.url ? ctFig(m, el.getAttribute('data-alt') || 'Catchment map') : `<p class="note">${esc((m && m.note) || 'The map could not be drawn.')}</p>`; }); });
  }
}

/* ---------- sheet ---------- */
function ctSchedule(forReport) {
  const rows = S.drain.sites.map((s, k) => ({ s, r: s.res, d: R.ct[k] })).filter(({ r }) => r && r.ok); if (!rows.length) return '';
  return `<div class="tbl-wrap"><table>${thr(['<Site', '<Location', 'Latitude, longitude', '<Rainfall station', 'Area (km²)', 'Flow path (m)', 'Slope (%)', 'Tc (min)', 'Tr (years)', '<Method', 'Q (m³/s)', '<Proposed culvert', 'HW/D', 'Outlet V (m/s)'])}<tbody>
    ${rows.map(({ s, r, d }) => { const fl = d && d.flood && d.flood.ok ? d.flood : null, z = d && d.sized;
      return `<tr><td style="text-align:left">${esc(s.id)}</td><td style="text-align:left;white-space:normal;min-width:120px">${esc(s.name)}</td><td class="num">${f(r.outlet[0], 5)}, ${f(r.outlet[1], 5)}</td><td style="text-align:left">${esc(R.ctSt[S.drain.sites.indexOf(s)].name)}${R.ctSt[S.drain.sites.indexOf(s)].km != null ? ` (${f(R.ctSt[S.drain.sites.indexOf(s)].km, 0)} km)` : ''}</td><td class="num">${f(r.areaKm2, 3)}</td><td class="num">${f(r.L, 0)}</td><td class="num">${f(r.S * 100, 2)}</td>
        <td class="num">${fl ? f(fl.tcMin, 0) : '—'}</td><td class="num">${fl ? fl.Tr : '—'}</td><td style="text-align:left">${fl ? esc(GD.METHODS[fl.method] && fl.method !== 'rational' ? GD.METHODS[fl.method] : fl.modified ? 'Modified Rational' : 'Rational') : '—'}</td><td class="num"><b>${fl ? f(fl.Q, 2) : '—'}</b></td>
        <td style="text-align:left;white-space:normal">${z ? `${z.cells} × ${z.B ? `${f(z.B, 1)} × ${f(z.D, 1)} m box` : `${f(z.D * 1000, 0)} mm pipe`}${z.cells > 1 ? 's' : ''}` : fl ? 'bridge or larger box' : '—'}</td><td class="num">${z ? f(z.r.b.hwD, 2) : '—'}</td><td class="num">${z ? f(z.r.b.Vo, 2) : '—'}</td></tr>`; }).join('')}</tbody></table></div>
    ${forReport ? '' : '<p class="sub">Each flood uses the nearest Appendix C rainfall station to the site (or the one chosen for it), the road class and Table 13.2 return period above, the land use chosen for the site, Kirpich with the traced flow path, the flood method chosen by catchment size (Rational up to 1 km², NRCS curve number from 0.5 to 65 km², a gauge record when one is entered), and the culvert type, length and slope of the Culvert sheet unless entered for the site.</p>'}`;
}
function ctOut() {
  const D = S.drain, L = D.sites; if (!L.length) return '<p class="sub">Add culvert sites, or paste a list of coordinates.</p>';
  const i = curOf(L, 'cts'), s = L[i], r = s.res, d = R.ct[i];
  let body = '';
  if (!r) body = '<p class="sub">Press <b>Trace catchment</b> to find the area draining to this site from the elevation model.</p>';
  else if (!r.ok) body = notes(r.warnings);
  else {
    const fl = d && d.flood && d.flood.ok ? d.flood : null, z = d && d.sized;
    body = `${(() => { const w = ctW(); return ctMapImg([{ site: s, res: r, d }], { basemap: D.siteOpts.basemap, view: s.view, w, h: w < 600 ? Math.round(w * 1.2) : Math.round((w * 2) / 3) }, `Catchment of ${s.id}`); })()}
      <div class="results">${tile('Catchment area', f(r.areaKm2, r.areaKm2 < 1 ? 3 : 2), 'km²', `${f(r.areaKm2 * 100, 1)} ha; ${r.cells} cells of ${f(r.cell, 0)} m`, true)}${tile('Longest flow path', f(r.L, 0), 'm', `fall ${f(r.H, 1)} m`)}${tile('Slope H/L', f(r.S * 100, 2), '%', `10–85 slope ${f(r.S1085 * 100, 2)}%`)}
        ${(() => { const st = R.ctSt[i]; return tile('Rainfall station', esc(st.name), '', esc(st.km != null ? `${f(st.km, 1)} km, ${st.auto ? 'nearest' : 'chosen'}` : 'from the sheet below')); })()}
        ${fl ? `${tile('Time of concentration', f(fl.tcMin, 0), 'min', 'Kirpich (eq. 13.15)')}${tile('Design flood', f(fl.Q, 2), 'm³/s', `${fl.Tr}-year, ${esc(fl.methodLabel || '')}`, true)}` : ''}
        ${z ? tile('Proposed culvert', `${z.cells} × ${z.B ? `${f(z.B, 1)}×${f(z.D, 1)}` : f(z.D * 1000, 0)}`, z.B ? 'm box' : 'mm pipe', `HW/D ${f(z.r.b.hwD, 2)}, V ${f(z.r.b.Vo, 2)} m/s`, true) : fl ? tile('Proposed culvert', 'none', '', 'no standard size up to six barrels: bridge') : ''}</div>
      ${d && d.fm ? drMethodsTable(d.fm) : ''}<p class="sub">Rainfall: ${esc(ctStationText(R.ctSt[i]))}.</p>${notes([...r.warnings, ...(R.ctSt[i].km > 40 ? [`The nearest Appendix C station is ${f(R.ctSt[i].km, 0)} km away: rainfall can differ a lot over that distance, so check with the Ghana Meteorological Agency for a closer record, or compare the stations around the site.`] : [])])}<div class="btns"><button class="btn" data-act="ctuse">Use this catchment in the flood estimate below</button><button class="btn" data-act="ctzoom" data-i="-1">Zoom in</button><button class="btn" data-act="ctzoom" data-i="1">Zoom out</button><button class="btn" data-act="ctpng">Download map (PNG)</button></div>
      <p class="sub">Traced ${esc(r.when || '')} from SRTM elevation data (about 30 m) at zoom ${r.z}. Check the boundary against a survey or a 1:50 000 map, especially in flat ground, built-up areas and where roads, embankments or drains divert water.</p>`;
  }
  return body;
}
function ctSheet() {
  const D = S.drain, L = D.sites, o = D.siteOpts, i = curOf(L, 'cts'), s = L[i], P = `drain.sites.${i}`;
  const chips = `<div class="chips" role="group" aria-label="Culvert sites">${L.map((q, k) => `<button class="chip" data-act="ctsel" data-i="${k}" aria-pressed="${k === i}">${esc(q.id)} <span class="num">${q.res && q.res.ok ? `${f(q.res.areaKm2, 2)} km²` : esc(q.name || '—')}</span></button>`).join('')}
    <button class="btn" data-act="ctadd">Add site</button>${s ? `<button class="btn" data-act="ctdel">Remove ${esc(s.id)}</button>` : ''}</div>`;
  const types = Object.fromEntries(Object.entries(GD.C_PRESETS).map(([k, v]) => [k, `${v[0]} — C ${v[1]}`]));
  return `<div class="sheet"><h2>Culvert sites and catchments</h2><p class="sub">Enter the coordinates of each culvert or bridge site. GeoLab traces the catchment that drains to it from the SRTM elevation model, measures the area, flow path and slope, works out the design flood and proposes a culvert, and draws the catchment on a satellite image, a street map or shaded relief. Tracing and maps need an internet connection; the results are saved with the project.</p>
    ${chips}
    ${s ? `<div class="fields">${field('Site no.', `${P}.id`)}${field('Name or chainage', `${P}.name`, { wide: true })}${field('Latitude', `${P}.lat`, { ph: '6.6885 or 6°41\'19"N' })}${field('Longitude', `${P}.lon`, { ph: '-1.6244 or 1°37\'28"W' })}
      ${(() => { const st = R.ctSt[i]; return sel(`${P}.station`, { '': st && st.near.length ? `Nearest: ${st.near[0].name} (${f(st.near[0].km, 1)} km)` : 'Nearest station (enter the coordinates)', ...Object.fromEntries(Object.keys(GD.STATIONS).map((k) => [k, k])) }, s.station, 'Rainfall station (Appendix C)', true); })()}${sel(`${P}.type`, types, s.type, 'Land use (runoff coefficient)', true)}${field('C (override)', `${P}.C`, { num: 1 })}${sel(`${P}.soil`, GD.SOIL_GROUPS, s.soil, 'Hydrologic soil group', true)}${sel(`${P}.cover`, { '': `From the land use: ${(GD.CN_COVERS[GD.CN_FROM_C[s.type]] || GD.CN_COVERS.pasture_fair)[0]}`, ...Object.fromEntries(Object.entries(GD.CN_COVERS).map(([k, v]) => [k, `${v[0]} (CN ${v[1].join('/')})`])) }, s.cover, 'NRCS cover (Tables 13.14–13.16)', true)}${field('CN (override)', `${P}.CN`, { num: 1 })}${sel(`${P}.method`, GD.METHODS, s.method, 'Design flood from', true)}${sel(`${P}.kind`, Object.fromEntries(Object.entries(GD.FREQ).map(([k, v]) => [k, v[0]])), s.kind, 'Structure type', true)}${field('Return period', `${P}.Tr`, { num: 1, unit: 'years', ph: 'Table 13.2' })}
      ${field('Culvert length', `${P}.length`, { num: 1, unit: 'm', ph: D.culvert.L || '12' })}${field('Culvert slope', `${P}.So`, { num: 1, unit: '%', ph: D.culvert.So || '1.0' })}${field('Allowable headwater', `${P}.AHW`, { num: 1, unit: 'm' })}</div>
      <details class="share"><summary>Stream gauge record for this site</summary><div style="margin-top:8px"><div class="field wide"><label for="f-${P}.peaks">Annual peak flows (m³/s)</label><textarea id="f-${P}.peaks" data-bind="${P}.peaks" placeholder="one value per year">${esc(s.peaks)}</textarea></div><div class="fields">${field('Gauged catchment area', `${P}.gaugeA`, { num: 1, unit: 'km²', ph: 'blank if at the site' })}</div></div></details>
      <div class="btns"><button class="btn primary" data-act="ctrun">Trace catchment</button><button class="btn" data-act="ctall">Trace all sites</button><button class="btn" data-act="ctgps">Use my location</button></div>` : ''}
    <p class="note info" id="ctStatus" style="display:none"></p>
    <details class="share" data-ui="ctOpts"${S.ui.ctOpts ? ' open' : ''}><summary>Paste a list of sites, options, and saving for offline use</summary><div style="margin-top:8px">
      <div class="field wide"><label for="f-drain.siteOpts.paste">One site a line: number, latitude, longitude, name or chainage</label><textarea id="f-drain.siteOpts.paste" data-bind="drain.siteOpts.paste" placeholder="C-03, 6.7021, -1.5893, km 5+200&#10;C-04, 6°42'30&quot;N, 1°35'10&quot;W, km 6+050">${esc(o.paste)}</textarea></div>
      <div class="btns"><button class="btn" data-act="ctpaste">Add these sites</button></div>
      <div class="fields">${sel('drain.siteOpts.basemap', Object.fromEntries(Object.entries(CT_BASE).map(([k, v]) => [k, v.label])), o.basemap, 'Map background', true)}${field('Snap the outlet to a stream within', 'drain.siteOpts.snap', { num: 1, unit: 'm' })}${sel('drain.siteOpts.zoom', { 14: 'Fine (10 m cells, small catchments)', 13: 'Normal (19 m cells)', 12: 'Coarse (38 m cells, large catchments)' }, o.zoom, 'Elevation detail')}</div>
      <p class="sub">The satellite background is Esri World Imagery, used under Esri's terms with the credit shown on the map; the street map is OpenStreetMap. If a background will not load, choose shaded relief, which is made from the same elevation data.</p>${ctOfflineHtml()}</div></details>
    <div id="ctOut">${ctOut()}</div>
    ${R.ctHas ? `<h3 class="lbl" style="margin:18px 0 6px">All sites</h3>${ctItems('all').length > 1 ? (() => { const w = ctW(); return ctMapImg(ctItems('all'), { basemap: o.basemap, view: '1', w, h: w < 600 ? Math.round(w * 1.2) : Math.round((w * 2) / 3) }, 'All catchments'); })() : ''}${ctSchedule()}` : ''}</div>`;
}
function catchClick(a, btn, i) {
  const D = S.drain, L = D.sites, cur = () => curOf(L, 'cts');
  switch (a) {
    case 'ctsel': S.ui.cts = i; return true;
    case 'ctoffsites': { const pts = ctSitePoints(); if (!pts.length) { toast('Enter the coordinates of at least one site first.'); return false; } ctSaveArea(pts, `Around ${L.map((q) => q.id).join(', ')}`); return false; }
    case 'ctoffme': if (!navigator.geolocation) { toast('Location is not available on this device.'); return false; }
      ctStatus('Finding your location…'); navigator.geolocation.getCurrentPosition((p) => ctSaveArea([[p.coords.latitude, p.coords.longitude]], `Around ${p.coords.latitude.toFixed(4)}, ${p.coords.longitude.toFixed(4)}`), () => { ctStatus(''); toast('Could not get the location.'); }, { enableHighAccuracy: true, timeout: 20000 }); return false;
    case 'ctoffclear': caches.delete(CT_CACHE).then(() => { localStorage.removeItem(CT_OFFLINE_KEY); CT_TILES.clear(); toast('Saved elevation data deleted.'); render(); }); return false;
    case 'ctadd': L.push(ctSite(L.length + 1)); S.ui.cts = L.length - 1; return true;
    case 'ctdel': L.splice(cur(), 1); S.ui.cts = Math.max(0, (S.ui.cts || 0) - 1); return true;
    case 'ctrun': ctRun([cur()]); return false;
    case 'ctall': ctRun(L.map((_, k) => k)); return false;
    case 'ctpaste': { const add = GCA.parseSites(D.siteOpts.paste); if (!add.length) { toast('No coordinates found. Use: number, latitude, longitude, name.'); return false; }
      add.forEach((x) => L.push(ctSite(L.length + 1, { ...x, id: x.id || `C-${String(L.length + 1).padStart(2, '0')}` }))); D.siteOpts.paste = ''; S.ui.cts = L.length - 1; toast(`${add.length} site${add.length > 1 ? 's' : ''} added.`); return true; }
    case 'ctgps': if (!navigator.geolocation) { toast('Location is not available on this device.'); return false; }
      navigator.geolocation.getCurrentPosition((p) => { const s = L[cur()]; s.lat = p.coords.latitude.toFixed(6); s.lon = p.coords.longitude.toFixed(6); s.res = null; save(); render(); toast(`Location set (±${Math.round(p.coords.accuracy)} m).`); }, () => toast('Could not get the location.'), { enableHighAccuracy: true, timeout: 20000 }); return false;
    case 'ctzoom': { const s = L[cur()]; s.view = String(Math.min(8, Math.max(0.5, (+s.view || 1) * (i > 0 ? 1.6 : 1 / 1.6)))); return true; }
    case 'ctuse': { const s = L[cur()], r = s.res; if (!r || !r.ok) return false; const u = D.unit, A = u === 'km2' ? r.areaKm2 : u === 'm2' ? r.areaKm2 * 1e6 : r.areaKm2 * 100;
      D.areas = [drArea({ name: `${s.id} catchment`, A: String(+A.toFixed(4)), C: s.C, type: s.type })]; D.L = String(Math.round(r.L)); D.S = String(+(r.S * 100).toFixed(3)); D.title = D.title || `Culvert ${s.id}${s.name ? `, ${s.name}` : ''}`; D.kind = s.kind; if (s.Tr) D.Tr = s.Tr; D.station = R.ctSt[cur()].name;
      toast(`${s.id}: area, flow path, slope and rainfall station (${R.ctSt[cur()].name}) copied to the flood estimate.`); return true; }
    case 'ctpng': { const s = L[cur()]; if (!s.res || !s.res.ok) return false; toast('Drawing the map…');
      ctDrawMap([{ site: s, res: s.res, d: R.ct[cur()] }], { basemap: D.siteOpts.basemap, view: s.view, w: 900, h: 600 }).then((m) => { if (!m || !m.url) { toast('The map could not be drawn.'); return; } const el = document.createElement('a'); el.href = m.url; el.download = `${s.id} catchment.png`; document.body.appendChild(el); el.click(); el.remove(); }); return false; }
    default: return false;
  }
}
function catchReport() {
  if (!R.ctHas) return ''; const o = S.drain.siteOpts, all = ctItems('all');
  return `<h4>Culvert sites and catchments</h4>${all.length > 1 ? ctMapImg(all, { basemap: o.basemap, view: '1' }, 'All catchments') : ''}${ctSchedule(true)}
    ${all.map((x) => `<h4>${esc(x.site.id)}${x.site.name ? ` — ${esc(x.site.name)}` : ''}</h4>${ctMapImg([x], { basemap: o.basemap, view: x.site.view }, `Catchment of ${x.site.id}`)}${notes(x.res.warnings)}`).join('')}
    <p class="sub">Catchments traced from SRTM 1 arc-second elevation data (AWS Terrain Tiles) by depression filling (Priority-Flood) and D8 flow directions; flow path slope H/L for Kirpich (Road Design Guide eq. 13.15). Boundaries should be confirmed on site or on survey maps.</p>`;
}
function catchMethods(meth) { if (R.ctHas) meth.add('Catchments: traced from SRTM elevation data (AWS Terrain Tiles) by Priority-Flood depression filling and D8 flow directions, with the area, longest flow path and slope feeding the Rational method and the culvert sizing'); }
function catchConclusions(con, recs) {
  if (!R.ctHas) return;
  S.drain.sites.forEach((s, k) => { const r = s.res, d = R.ct[k]; if (!r || !r.ok || !d || !d.flood || !d.flood.ok) return; const z = d.sized;
    con.push(`${s.id}${s.name ? ` (${s.name})` : ''}: catchment ${f(r.areaKm2, 3)} km², design flood ${f(d.flood.Q, 2)} m³/s (${d.flood.Tr}-year)${z ? `; proposed culvert ${z.cells} × ${z.B ? `${f(z.B, 1)} × ${f(z.D, 1)} m box` : `${f(z.D * 1000, 0)} mm pipe`}${z.cells > 1 ? 's' : ''}` : '; no standard culvert is enough, so a bridge is needed'}.`); });
  recs.push('Confirm the traced catchment boundaries on site or on survey maps before the culvert sizes are finalised.');
}
function catchText(L) { S.drain.sites.forEach((s, k) => { const r = s.res, d = R.ct[k]; if (r && r.ok) L.push(`${s.id} ${s.name}: ${f(r.outlet[0], 5)}, ${f(r.outlet[1], 5)}; area ${f(r.areaKm2, 3)} km2, flow path ${f(r.L, 0)} m, slope ${f(r.S * 100, 2)}%${d && d.flood && d.flood.ok ? `, Q ${f(d.flood.Q, 2)} m3/s` : ''}${d && d.sized ? `, culvert ${d.sized.cells} x ${d.sized.B ? `${d.sized.B} x ${d.sized.D} m box` : `${d.sized.D * 1000} mm pipe`}` : ''}`); }); }
