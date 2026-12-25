/* GeoLab catchment delineation from a digital elevation model. No DOM; used by the page and the tests.
     Elevation: AWS Terrain Tiles (Mapzen "terrarium" PNG encoding, elevation = R·256 + G + B/256 − 32768 m), which in
               Ghana are SRTM 1 arc-second (about 30 m) data, read on the Web Mercator tile grid (zoom 13 ≈ 19 m cells).
     Method:   depressions filled by Priority-Flood+ε (Barnes, Lehman and Mulla 2014); D8 flow directions (steepest drop
               over distance, O'Callaghan and Mark 1984); flow accumulation; the outlet snapped to the largest accumulation
               within a radius; the catchment is every cell that drains to the outlet; the window of tiles grows until the
               catchment no longer touches its edge.
     Results:  area (cells × the cell area at their latitude); the longest flow path (D8 steps of one or √2 cells) and its
               fall H, the slope S = H/L used by Kirpich (Road Design Guide eq. 13.15); the boundary as a polygon; the stream
               network as the cells draining more than a threshold area. */
(function (root) {
  'use strict';
  const TS = 256, R_EARTH_RES = 156543.03392804097; // m per pixel at zoom 0 on the equator (256 px tiles)
  /* Web Mercator: global pixel coordinates at zoom z */
  const lon2px = (lon, z) => ((lon + 180) / 360) * TS * 2 ** z;
  const lat2px = (lat, z) => { const s = Math.sin((lat * Math.PI) / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * TS * 2 ** z; };
  const px2lon = (x, z) => (x / (TS * 2 ** z)) * 360 - 180;
  const px2lat = (y, z) => { const n = Math.PI - (2 * Math.PI * y) / (TS * 2 ** z); return (180 / Math.PI) * Math.atan(Math.sinh(n)); };
  const resAt = (lat, z) => (R_EARTH_RES * Math.cos((lat * Math.PI) / 180)) / 2 ** z;
  const decodeTerrarium = (rgba) => { const n = rgba.length / 4, e = new Float32Array(n); for (let i = 0; i < n; i++) e[i] = rgba[i * 4] * 256 + rgba[i * 4 + 1] + rgba[i * 4 + 2] / 256 - 32768; return e; };

  /* coordinates: decimal degrees, or degrees minutes seconds with N/S/E/W ("6°41'12\"N", "1 37 30 W") */
  function parseCoord(v, isLat) {
    if (v === null || v === undefined) return null; const s = String(v).trim(); if (!s) return null;
    if (/^[-+]?\d+(\.\d+)?$/.test(s)) return +s;
    const hemi = (s.match(/[NSEW]/i) || [''])[0].toUpperCase(), nums = (s.match(/[-+]?\d+(\.\d+)?/g) || []).map(Number); if (!nums.length) return null;
    let d = Math.abs(nums[0]) + (nums[1] || 0) / 60 + (nums[2] || 0) / 3600; if (nums[0] < 0 || hemi === 'S' || hemi === 'W') d = -d;
    if (hemi && ((isLat && /[EW]/.test(hemi)) || (!isLat && /[NS]/.test(hemi)))) return null;
    return d;
  }
  /* paste list: one site a line, "id, latitude, longitude, name or chainage" (comma, tab or semicolon separated) */
  function parseSites(text) {
    return String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => l.split(/\s*[,;\t]\s*/)).map((c) => {
      const latFirst = parseCoord(c[1], true), lonNext = parseCoord(c[2], false);
      if (latFirst !== null && lonNext !== null) return { id: c[0], lat: String(latFirst), lon: String(lonNext), name: c.slice(3).join(', ') };
      const a = parseCoord(c[0], true), b = parseCoord(c[1], false); if (a !== null && b !== null) return { id: '', lat: String(a), lon: String(b), name: c.slice(2).join(', ') };
      return null;
    }).filter(Boolean);
  }

  /* ---------- binary min-heap of cell indices keyed by elevation ---------- */
  function Heap(cap) { this.k = new Float64Array(cap); this.v = new Int32Array(cap); this.n = 0; }
  Heap.prototype.push = function (key, val) { let i = this.n++; const k = this.k, v = this.v; while (i > 0) { const p = (i - 1) >> 1; if (k[p] <= key) break; k[i] = k[p]; v[i] = v[p]; i = p; } k[i] = key; v[i] = val; };
  Heap.prototype.pop = function () { const k = this.k, v = this.v, top = v[0], n = --this.n, key = k[n], val = v[n]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && k[c + 1] < k[c]) c++; if (k[c] >= key) break; k[i] = k[c]; v[i] = v[c]; i = c; } k[i] = key; v[i] = val; return top; };

  const DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1]; // E, SE, S, SW, W, NW, N, NE
  /* Priority-Flood+ε: every cell gets a path downhill to the edge */
  function fill(elev, w, h) {
    const n = w * h, out = new Float64Array(n), seen = new Uint8Array(n), q = new Heap(n);
    for (let i = 0; i < n; i++) out[i] = elev[i];
    for (let x = 0; x < w; x++) { for (const y of [0, h - 1]) { const i = y * w + x; if (!seen[i]) { seen[i] = 1; q.push(out[i], i); } } }
    for (let y = 1; y < h - 1; y++) { for (const x of [0, w - 1]) { const i = y * w + x; if (!seen[i]) { seen[i] = 1; q.push(out[i], i); } } }
    while (q.n) {
      const c = q.pop(), cx = c % w, cy = (c - cx) / w, zc = out[c];
      for (let k = 0; k < 8; k++) { const x = cx + DX[k], y = cy + DY[k]; if (x < 0 || y < 0 || x >= w || y >= h) continue; const i = y * w + x; if (seen[i]) continue; seen[i] = 1;
        const lim = zc + 1e-4 * (1 + Math.abs(zc) * 1e-6); if (out[i] < lim) out[i] = lim; q.push(out[i], i); }
    }
    return out;
  }
  /* D8 flow direction: index 0–7 of the steepest neighbour, 8 for a cell that drains off the edge */
  function d8(z, w, h) {
    const n = w * h, dir = new Uint8Array(n);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (x === 0 || y === 0 || x === w - 1 || y === h - 1) { dir[i] = 8; continue; }
      let best = -1, bk = 8; for (let k = 0; k < 8; k++) { const j = (y + DY[k]) * w + x + DX[k], s = (z[i] - z[j]) / (k & 1 ? Math.SQRT2 : 1); if (s > best) { best = s; bk = k; } }
      dir[i] = best > 0 ? bk : 8;
    }
    return dir;
  }
  const down = (i, dir, w) => { const k = dir[i]; if (k === 8) return -1; const x = (i % w) + DX[k], y = ((i - (i % w)) / w) + DY[k]; return y * w + x; };
  /* flow accumulation in cells (each cell counts itself) */
  function accumulate(dir, w, h) {
    const n = w * h, acc = new Float32Array(n).fill(1), indeg = new Uint8Array(n);
    for (let i = 0; i < n; i++) { const j = down(i, dir, w); if (j >= 0) indeg[j]++; }
    const st = new Int32Array(n); let top = 0; for (let i = 0; i < n; i++) if (!indeg[i]) st[top++] = i;
    while (top) { const i = st[--top], j = down(i, dir, w); if (j < 0) continue; acc[j] += acc[i]; if (--indeg[j] === 0) st[top++] = j; }
    return acc;
  }
  /* every cell that drains to the outlet; returns the cells in upstream order (outlet first) */
  function upstream(dir, w, h, outlet) {
    const mask = new Uint8Array(w * h), order = [outlet]; mask[outlet] = 1;
    for (let q = 0; q < order.length; q++) { const c = order[q], cx = c % w, cy = (c - cx) / w;
      for (let k = 0; k < 8; k++) { const x = cx - DX[k], y = cy - DY[k]; if (x < 0 || y < 0 || x >= w || y >= h) continue; const i = y * w + x; if (!mask[i] && dir[i] === k) { mask[i] = 1; order.push(i); } } }
    return { mask, order };
  }
  /* boundary of the mask: cell edges with the catchment on the left, linked into loops; the longest loop */
  function boundary(mask, w, h) {
    const W = w + 1, next = new Map(), add = (a, b) => { if (!next.has(a)) next.set(a, []); next.get(a).push(b); };
    const m = (x, y) => x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (!mask[y * w + x]) continue;
      if (!m(x, y - 1)) add(y * W + x, y * W + x + 1); if (!m(x + 1, y)) add(y * W + x + 1, (y + 1) * W + x + 1);
      if (!m(x, y + 1)) add((y + 1) * W + x + 1, (y + 1) * W + x); if (!m(x - 1, y)) add((y + 1) * W + x, y * W + x); }
    let best = [];
    while (next.size) {
      const start = next.keys().next().value, loop = [start]; let cur = start, prev = null;
      for (let guard = 0; guard < 4 * w * h; guard++) {
        const outs = next.get(cur); if (!outs || !outs.length) break;
        let pick = 0; if (outs.length > 1 && prev !== null) { // at a pinch point keep turning right so loops do not cross
          const dx0 = (cur % W) - (prev % W), dy0 = Math.floor(cur / W) - Math.floor(prev / W);
          let bs = -9; outs.forEach((o, k) => { const dx = (o % W) - (cur % W), dy = Math.floor(o / W) - Math.floor(cur / W), cr = dx0 * dy - dy0 * dx, dt = dx0 * dx + dy0 * dy, sc = cr > 0 ? 2 : dt > 0 ? 1 : 0; if (sc > bs) { bs = sc; pick = k; } });
        }
        const nx = outs.splice(pick, 1)[0]; if (!outs.length) next.delete(cur); prev = cur; cur = nx; if (cur === start) break; loop.push(cur);
      }
      if (loop.length > best.length) best = loop;
    }
    return best.map((v) => [v % W, Math.floor(v / W)]);
  }
  /* Douglas–Peucker */
  function simplify(pts, tol) {
    if (pts.length < 3) return pts.slice(); const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1; const st = [[0, pts.length - 1]];
    while (st.length) { const [a, b] = st.pop(); let dm = 0, im = -1; const [x1, y1] = pts[a], [x2, y2] = pts[b], L = Math.hypot(x2 - x1, y2 - y1) || 1e-12;
      for (let i = a + 1; i < b; i++) { const d = Math.abs((x2 - x1) * (y1 - pts[i][1]) - (x1 - pts[i][0]) * (y2 - y1)) / L; if (d > dm) { dm = d; im = i; } }
      if (dm > tol && im > 0) { keep[im] = 1; st.push([a, im], [im, b]); } }
    return pts.filter((_, i) => keep[i]);
  }

  /* analyse one grid: g = { w, h, z, px0, py0, elev } (px0, py0 the global pixel of cell 0) */
  function analyse(g, lat, lon, opts) {
    opts = opts || {}; const { w, h, z } = g, warnings = [];
    const filled = fill(g.elev, w, h), dir = d8(filled, w, h), acc = accumulate(dir, w, h);
    const fx = Math.floor(lon2px(lon, z) - g.px0), fy = Math.floor(lat2px(lat, z) - g.py0);
    if (fx < 1 || fy < 1 || fx >= w - 1 || fy >= h - 1) return { ok: false, warnings: ['The site is outside the elevation window.'] };
    const res0 = resAt(lat, z), rad = Math.max(0, Math.round((opts.snap ?? 60) / res0));
    let o = fy * w + fx, best = acc[o];
    for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) { if (dx * dx + dy * dy > rad * rad) continue; const x = fx + dx, y = fy + dy; if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) continue; const i = y * w + x; if (acc[i] > best) { best = acc[i]; o = i; } }
    const { mask, order } = upstream(dir, w, h, o);
    let edge = false; for (const i of order) { const x = i % w, y = (i - x) / w; if (x === 0 || y === 0 || x === w - 1 || y === h - 1 || x === 1 || y === 1 || x === w - 2 || y === h - 2) { edge = true; break; } }
    // area, longest flow path
    const dist = new Float64Array(w * h); let area = 0, far = o; const rowRes = (y) => resAt(px2lat(g.py0 + y + 0.5, z), z);
    for (const i of order) { const x = i % w, y = (i - x) / w, r = rowRes(y); area += r * r;
      if (i !== o) { const j = down(i, dir, w), k = dir[i]; dist[i] = dist[j] + r * (k & 1 ? Math.SQRT2 : 1); if (dist[i] > dist[far]) far = i; } }
    const path = []; for (let i = far, guard = 0; i >= 0 && guard < w * h; guard++) { path.push(i); if (i === o) break; i = down(i, dir, w); }
    const L = dist[far], zTop = g.elev[far], zOut = g.elev[o], H = Math.max(0, zTop - zOut), S = L > 0 ? H / L : 0;
    // 10–85 slope along the path, for reference
    const at = (frac) => { const t = frac * L; let k = path.length - 1; while (k > 0 && dist[path[k]] < t) k--; return g.elev[path[k]]; };
    const S1085 = L > 0 ? Math.max(0, at(0.85) - at(0.10)) / (0.75 * L) : 0;
    // streams
    const thr = Math.max(opts.streamCells ?? 0, Math.round(Math.max(0.02e6, (opts.streamFrac ?? 0.02) * area) / (res0 * res0)), 8);
    const streamCell = new Uint8Array(w * h); for (const i of order) if (acc[i] >= thr) streamCell[i] = 1;
    const hasUp = new Uint8Array(w * h); for (const i of order) if (streamCell[i] && i !== o) { const j = down(i, dir, w); if (j >= 0) hasUp[j] = 1; }
    const used = new Uint8Array(w * h), streams = [];
    for (const i of order) { if (!streamCell[i] || hasUp[i]) continue; const line = []; let c = i;
      for (let guard = 0; c >= 0 && guard < w * h; guard++) { line.push(c); if (used[c] || c === o) break; used[c] = 1; c = down(c, dir, w); }
      if (line.length > 1) streams.push(line); }
    const toLL = (x, y) => [+px2lat(g.py0 + y, z).toFixed(6), +px2lon(g.px0 + x, z).toFixed(6)];
    const cellLL = (i) => { const x = i % w; return toLL(x + 0.5, (i - x) / w + 0.5); };
    const ring = simplify(boundary(mask, w, h), 0.75).map(([x, y]) => toLL(x, y));
    const sl = (line) => simplify(line.map((i) => { const x = i % w; return [x + 0.5, (i - x) / w + 0.5]; }), 0.6).map(([x, y]) => toLL(x, y));
    const ox = o % w, oy = (o - ox) / w, snapped = Math.hypot(ox - fx, oy - fy) * res0;
    if (snapped > 1) warnings.push(`The outlet was moved ${Math.round(snapped)} m to the stream line in the elevation model.`);
    if (area < 0.02e6) warnings.push('The catchment is smaller than about 2 ha in the elevation model: check the coordinates, or measure it on a survey or drawing.');
    return { ok: true, edge, warnings, z, cell: res0, outlet: cellLL(o), site: [lat, lon], snapped, areaKm2: area / 1e6, L, H, S, S1085, zTop, zOut, top: cellLL(far),
      boundary: ring, path: sl(path), streams: streams.map(sl).filter((s) => s.length > 1).slice(0, 400), cells: order.length };
  }

  /* delineate around (lat, lon); getTile(z, x, y) resolves to a Float32Array of 256 × 256 elevations */
  async function delineate(lat, lon, opts, getTile) {
    opts = opts || {}; const z0 = opts.zoom ?? 13, tries = [[z0, 3], [z0, 5], [z0, 7], [z0 - 1, 7], [z0 - 2, 7]];
    if (!(Math.abs(lat) < 85) || !(Math.abs(lon) <= 180)) return { ok: false, warnings: ['Enter the latitude and longitude in decimal degrees (for example 6.6885 and −1.6244).'] };
    let last = null;
    for (const [z, n] of tries) {
      const tx = Math.floor(lon2px(lon, z) / TS), ty = Math.floor(lat2px(lat, z) / TS), x0 = tx - (n - 1) / 2, y0 = ty - (n - 1) / 2, w = n * TS, h = n * TS, elev = new Float32Array(w * h);
      const jobs = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) jobs.push(getTile(z, x0 + i, y0 + j).then((t) => { for (let r = 0; r < TS; r++) elev.set(t.subarray(r * TS, r * TS + TS), (j * TS + r) * w + i * TS); }));
      await Promise.all(jobs);
      if (opts.onProgress) opts.onProgress(`Analysing ${n} × ${n} tiles at zoom ${z}`);
      const r = analyse({ w, h, z, px0: x0 * TS, py0: y0 * TS, elev }, lat, lon, opts); if (!r.ok) return r;
      last = r; if (!r.edge) break;
    }
    if (last && last.edge) last.warnings.push('The catchment reaches the edge of the largest window (about 60–150 km across): it is too big for a culvert; treat the crossing as a bridge and get the flow from a river gauge or a regional flood method.');
    return last;
  }

  /* flood and culvert for a site, with GeoDrain */
  function design(site, res, ctx, GD) {
    if (!res || !res.ok) return null;
    const fm = GD.floodMethods({ station: site.station || ctx.station, cls: ctx.cls, kind: site.kind || 'minor', Tr: site.Tr || '', unit: 'km2', L: String(Math.round(res.L)), S: String(+(res.S * 100).toFixed(3)), kf: site.kf || '1', tc: '', I: '',
      areas: [{ name: 'Catchment', A: String(+res.areaKm2.toFixed(4)), C: site.C || '', type: site.type || 'farm', cover: site.cover || '', cn: site.CN || '' }], soil: site.soil || 'B', method: site.method || 'auto', peaks: site.peaks || '', gaugeA: site.gaugeA || '' });
    const flood = fm.ok ? { ...fm.base, Q: fm.Q, Qc: fm.Qc, method: fm.pick, methodLabel: fm.row.label, warnings: fm.warnings } : fm.base;
    if (!flood.ok) return { flood, culvert: null, station: site.station || ctx.station };
    const inp = { ...ctx.culvert, L: site.length || ctx.culvert.L || '12', So: site.So || ctx.culvert.So || '1.0', TW: site.TW || '', AHW: site.AHW || '', Q: String(+flood.Q.toFixed(3)), cells: '1', D: '', B: '', cls: ctx.cls };
    const sized = GD.sizeUp(inp);
    return { flood, fm, sized, inp, station: site.station || ctx.station };
  }

  const api = { TS, lon2px, lat2px, px2lon, px2lat, resAt, decodeTerrarium, parseCoord, parseSites, Heap, fill, d8, accumulate, upstream, boundary, simplify, analyse, delineate, design };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GeoCatch = api;
})(typeof window !== 'undefined' ? window : this);
