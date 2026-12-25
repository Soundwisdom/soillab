/* ---------- Drainage tab: road long section ----------
   Inlined into the page script by build.js (at the LONGSECUI marker in app.html), after the other drainage fragments.
   Draws the road profile with every culvert site, the designed culvert, the bridge and the side drains at their chainages,
   with data bands below and a schedule. Helpers in longsec.js (window.GeoLong). */
const GLS = window.GeoLong;
function blankLs() { return { road: '', from: '', to: '', profile: [], paste: '', minCover: '0.6' }; }
function normaliseLs(d, isExample) {
  const had = !!d.ls; d.ls = Object.assign(blankLs(), d.ls || {}); d.ls.profile = (d.ls.profile || []).map((r) => Object.assign({ ch: '', ground: '', road: '' }, r));
  if (!had && isExample) { d.ls.road = 'Feeder road near Kumasi (example), km 2+000 to 5+000';
    d.ls.profile = [[2000, 112.0, 113.0], [2200, 109.4, 111.2], [2350, 106.5, 109.0], [2500, 108.6, 110.0], [2800, 111.8, 112.4], [3100, 114.2, 114.0], [3400, 112.6, 112.8], [3700, 108.9, 110.2],
      [3900, 104.8, 107.5], [4000, 104.0, 107.4], [4090, 102.9, 107.2], [4120, 99.0, 107.2], [4150, 102.8, 107.2], [4250, 104.6, 107.6], [4500, 108.2, 109.0], [4800, 110.6, 111.0], [5000, 111.2, 111.6]].map(([ch, g, r]) => ({ ch: window.GeoLong.fmtCh(ch), ground: String(g), road: String(r) })); }
}
/* every drainage structure with its chainage */
function lsItems() {
  const D = S.drain, out = [];
  const pipe = (z) => `${z.cells} × ${z.B ? `${f(z.B, 1)} × ${f(z.D, 1)} m box` : `Ø${f(z.D * 1000, 0)} mm pipe`}${z.cells > 1 ? 's' : ''}`;
  D.sites.forEach((s, k) => { const d = R.ct && R.ct[k], fl = d && d.flood && d.flood.ok ? d.flood : null, z = d && d.sized;
    out.push({ kind: 'site', id: s.id, path: `drain.sites.${k}.ch`, ch: GLS.parseCh(s.ch) ?? GLS.parseCh(s.name), guess: GLS.parseCh(s.name), what: s.name || 'Culvert site',
      size: z ? pipe(z) : fl ? 'bridge or larger box needed' : s.res && s.res.ok ? '—' : 'catchment not traced', D: z ? z.D : null, B: z ? z.B : null, cells: z ? z.cells : 0, bridge: !!(fl && !z),
      L: s.length || D.culvert.L || '12', end: z ? z.r.end : null, invert: s.invert, invertPath: `drain.sites.${k}.invert`, pass: z ? z.r.pass : null,
      Q: fl ? fl.Q : null, Tr: fl ? fl.Tr : null, note: fl ? `${f(s.res.areaKm2, 2)} km², ${fl.method === 'nrcs' ? 'NRCS' : fl.method === 'gauge' ? 'gauge record' : 'Rational'}${z ? `, HW/D ${f(z.r.b.hwD, 2)}` : ''}` : '' }); });
  if (R.drCulv && R.drCulv.ok) { const b = R.drCulv.b;
    out.push({ kind: 'culvert', id: 'Culvert', path: 'drain.ch', ch: GLS.parseCh(D.ch) ?? GLS.parseCh(D.title), guess: GLS.parseCh(D.title), what: D.title || 'Culvert (Culvert sheet)',
      size: pipe({ cells: R.drCulv.cells, D: b.D, B: b.shape === 'box' ? b.B : null }), D: b.D, B: b.shape === 'box' ? b.B : null, cells: R.drCulv.cells, L: D.culvert.L, end: R.drCulv.end, invert: D.culvert.invert, invertPath: 'drain.culvert.invert', pass: R.drCulv.pass, Q: R.drCulv.Qt, Tr: R.drFlood && R.drFlood.Tr, note: `HW ${f(b.HW, 2)} m, HW/D ${f(b.hwD, 2)}; ${R.drCulv.pass ? 'adequate' : 'NOT adequate'}`, fail: !R.drCulv.pass }); }
  if (R.br && R.br.ok) { const B = D.bridge, r = R.br;
    out.push({ kind: 'bridge', id: 'Bridge', path: 'drain.bridge.ch', ch: GLS.parseCh(B.ch) ?? GLS.parseCh(B.title), guess: GLS.parseCh(B.title), what: B.title || 'Bridge',
      size: `${f(r.d.length, 1)} m opening${r.d.N ? `, ${r.d.N} pier${r.d.N > 1 ? 's' : ''}` : ''}${r.soffit !== null ? `, soffit ${f(r.soffit, 2)} m` : ''}`, len: r.d.length, piers: r.d.N, soffit: r.soffit, roadLevel: r.road, pass: r.pass, Q: r.d.Q,
      note: `backwater ${f(r.gov.h1, 2)} m${r.fb !== null ? `, freeboard ${f(r.fb, 2)} m` : ''}; ${r.pass ? 'adequate' : 'NOT adequate'}`, fail: !r.pass }); }
  D.sides.forEach((sd, i) => { const r = R.drSides && R.drSides[i]; if (!r || !r.ok) return; const chs = GLS.parseChs(sd.location);
    out.push({ kind: 'drain', id: sd.id, path: `drain.sides.${i}`, ch: GLS.parseCh(sd.chFrom) ?? chs[0] ?? null, ch2: GLS.parseCh(sd.chTo) ?? chs[1] ?? null, guess: chs[0] ?? null, guess2: chs[1] ?? null,
      side: sd.sideOf || GLS.sideOf(sd.location) || 'L', what: sd.location || 'Side drain',
      size: `${GD.DRAIN_SHAPES[r.shape].split(' (')[0]}${r.shape !== 'vee' ? ` ${f(r.b, 1)} m wide` : ''}, ${f(r.D, 2)} m deep, ${esc(r.lining.label.toLowerCase())}`, Q: r.Q,
      section: `${r.shape === 'rect' ? 'U-drain' : r.shape === 'trap' ? 'Trapezoidal drain' : 'V-drain'}${r.shape !== 'vee' ? ` ${f(r.b, 2)} m wide ×` : ''} ${f(r.D, 2)} m deep`, lining: r.lining.label.toLowerCase(), slope: r.slopePct, pass: r.pass,
      turnout: (() => { const t = window.GeoGravel ? window.GeoGravel.turnoutSpacing(r.slopePct) : null; return t ?? r.turnout ?? null; })(), checkSpacing: r.checkSpacing, checkHeight: r.checkHeight,
      better: r.pass === false && r.best ? `${f(r.best.b, 1)} × ${f(r.best.depth, 1)} m U-drain` : null, note: `${f(r.slopePct, 2)}%, V ${f(r.V, 2)} m/s; ${r.pass ? 'adequate' : 'NOT adequate'}`, fail: r.pass === false }); });
  return out;
}
/* checks and quantities for the structures that are placed (longsec.js check) */
function lsCheck() { return GLS.check(lsItems(), GLS.profile(S.drain.ls.profile), { minCover: S.drain.ls.minCover }); }
/* the extent of the drawing: the chainages entered, or the profile and the structures with a margin */
function lsRange() {
  const ls = S.drain.ls, prof = GLS.profile(ls.profile), items = lsItems().filter((x) => x.ch !== null);
  const chs = [...prof.map((p) => p.ch), ...items.flatMap((x) => [x.ch, x.ch2 ?? x.ch, x.len ? x.ch - x.len / 2 : x.ch, x.len ? x.ch + x.len / 2 : x.ch])]; if (!chs.length) return null;
  let c0 = GLS.parseCh(ls.from) ?? Math.min(...chs), c1 = GLS.parseCh(ls.to) ?? Math.max(...chs); const pad = (c1 - c0) * 0.03; if (GLS.parseCh(ls.from) === null) c0 -= pad; if (GLS.parseCh(ls.to) === null) c1 += pad; return [c0, c1];
}
/* the drawing: profile band, structures, drain lanes and data bands */
function lsDrawing(forReport, range) {
  const ls = S.drain.ls, prof0 = GLS.profile(ls.profile), CK = lsCheck(), drop = new Set(CK.dropped.map((d) => d.id)), cv = Object.fromEntries(CK.culverts.map((c) => [c.id, c]));
  const inR = (ch) => !range || (ch >= range[0] - 1e-6 && ch <= range[1] + 1e-6), prof = range ? prof0.filter((p, i, a) => inR(p.ch) || (a[i + 1] && a[i + 1].ch > range[0] && p.ch < range[0]) || (a[i - 1] && a[i - 1].ch < range[1] && p.ch > range[1])) : prof0;
  const items = lsItems().filter((x) => x.ch !== null && !drop.has(x.id)).map((x) => (cv[x.id] ? { ...x, ...cv[x.id] } : x)).filter((x) => !range || (x.kind === 'drain' ? Math.max(x.ch, x.ch2 ?? x.ch) >= range[0] && Math.min(x.ch, x.ch2 ?? x.ch) <= range[1] : x.ch >= range[0] - (x.len || 0) / 2 && x.ch <= range[1] + (x.len || 0) / 2));
  const chs = [...prof.map((p) => p.ch), ...items.flatMap((x) => [x.ch, x.ch2 ?? x.ch, x.len ? x.ch - x.len / 2 : x.ch, x.len ? x.ch + x.len / 2 : x.ch])];
  if (!chs.length) return '<p class="sub">Enter chainages for the structures, or a road profile, to draw the long section.</p>';
  let [c0, c1] = range || lsRange(); if (c1 - c0 < 100) { c0 -= 50; c1 += 50; }
  const W = 1600, ml = 150, mr = 24, pw = W - ml - mr, X = (ch) => ml + ((ch - c0) / (c1 - c0)) * pw;
  const T = (x, y, t, o = {}) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${o.a || 'start'}"${o.rot ? ` transform="rotate(${o.rot} ${x.toFixed(1)} ${y.toFixed(1)})"` : ''} style="font-size:${o.fs || 13}px;font-weight:${o.b ? 700 : 400};fill:${o.c || 'var(--ink)'};paint-order:stroke;stroke:var(--surface);stroke-width:${o.halo ?? 4}px;stroke-linejoin:round">${t}</text>`;
  // label rows for the structure labels above the profile
  const struct = items.filter((x) => x.kind !== 'drain'), labs = struct.map((x) => ({ x: X(x.ch), w: Math.max(String(x.id).length, (x.size.length + (x.cover != null ? 13 : 0)) * 0.62) * 7.6 + 16 }));
  const rows = GLS.labelRows(labs, 10), nRows = rows.length ? Math.max(...rows) + 1 : 0;
  const top = 30 + nRows * 36, profH = 300, drainTop = top + profH + 30, laneH = 34, bandTop = drainTop + 2 * laneH + 34, bandH = prof.length ? 66 : 0, bands = prof.length ? ['Chainage', 'Ground level (m)', 'Road level (m)', 'Cut (+) / fill (−) (m)'] : ['Chainage'];
  const H = bandTop + bands.length * (bandH || 40) + 34;
  // levels
  const lv = prof.flatMap((p) => [p.ground, p.road]).filter((v) => v !== null), hasLv = lv.length >= 2;
  const zs = [...lv, ...struct.flatMap((x) => (x.kind === 'bridge' && hasLv ? [x.soffit, x.roadLevel].filter((v) => v !== null) : []))];
  const zlo = hasLv ? Math.min(...zs) - 2.5 : 0, zhi = hasLv ? Math.max(...zs) + 1.5 : 1, Y = (z) => top + profH - ((z - zlo) / (zhi - zlo)) * profH;
  const roadAt = (ch) => (hasLv ? GLS.levelAt(prof, 'road', ch) ?? GLS.levelAt(prof, 'ground', ch) : null), groundAt = (ch) => (hasLv ? GLS.levelAt(prof, 'ground', ch) ?? roadAt(ch) : null);
  const yRoad = (ch) => (hasLv && roadAt(ch) !== null ? Y(roadAt(ch)) : top + profH * 0.45), yGround = (ch) => (hasLv && groundAt(ch) !== null ? Y(groundAt(ch)) : top + profH * 0.8);
  const mPerPxV = hasLv ? (zhi - zlo) / profH : null, mPerPxH = (c1 - c0) / pw, vex = hasLv ? mPerPxH / mPerPxV : null;
  let s = `<svg class="chart lsec" viewBox="0 0 ${W} ${H}" role="img" aria-label="Road long section" style="${forReport ? '' : 'min-width:1100px;'}font-family:var(--f-body)">`;
  // frame, grid and level axis
  s += `<rect x="${ml}" y="${top}" width="${pw}" height="${profH}" fill="none" stroke="var(--line-strong)"/>`;
  const step = GLS.tickStep(c1 - c0, 12);
  for (let ch = Math.ceil(c0 / step) * step; ch <= c1 + 1e-6; ch += step) s += `<line x1="${X(ch)}" x2="${X(ch)}" y1="${top}" y2="${top + profH}" stroke="var(--grid)"/>`;
  if (hasLv) { const zs2 = GLS.tickStep(zhi - zlo, 6); for (let z = Math.ceil(zlo / zs2) * zs2; z <= zhi; z += zs2) s += `<line x1="${ml}" x2="${ml + pw}" y1="${Y(z)}" y2="${Y(z)}" stroke="var(--grid)"/>${T(ml - 8, Y(z) + 4, f(z, zs2 < 1 ? 1 : 0), { a: 'end', fs: 12, c: 'var(--muted)' })}`;
    s += `<text x="22" y="${top + profH / 2}" transform="rotate(-90 22 ${top + profH / 2})" text-anchor="middle" style="font-size:13px;fill:var(--ink)">Level (m)</text>`; }
  else s += T(ml + 10, top + 20, 'No levels entered: structures shown at their chainages on a schematic profile', { fs: 12.5, c: 'var(--muted)' });
  // ground and road lines
  const span = (key) => prof.filter((p) => p[key] !== null);
  if (hasLv) {
    const g = span('ground'), r = span('road');
    if (g.length > 1) s += `<path d="${g.map((p, i) => `${i ? 'L' : 'M'}${X(p.ch).toFixed(1)} ${Y(p.ground).toFixed(1)}`).join(' ')} L${X(g[g.length - 1].ch)} ${top + profH} L${X(g[0].ch)} ${top + profH} Z" fill="#c9a77a" fill-opacity="0.35"/><path d="${g.map((p, i) => `${i ? 'L' : 'M'}${X(p.ch).toFixed(1)} ${Y(p.ground).toFixed(1)}`).join(' ')}" fill="none" stroke="#7a5a30" stroke-width="2" stroke-dasharray="7 4"/>`;
    if (r.length > 1) s += `<path d="${r.map((p, i) => `${i ? 'L' : 'M'}${X(p.ch).toFixed(1)} ${Y(p.road).toFixed(1)}`).join(' ')}" fill="none" stroke="var(--ink)" stroke-width="3"/>`;
  } else s += `<line x1="${ml}" x2="${ml + pw}" y1="${top + profH * 0.45}" y2="${top + profH * 0.45}" stroke="var(--ink)" stroke-width="3"/><line x1="${ml}" x2="${ml + pw}" y1="${top + profH * 0.8}" y2="${top + profH * 0.8}" stroke="#7a5a30" stroke-width="2" stroke-dasharray="7 4"/>`;
  // structures
  struct.forEach((x, i) => {
    const cx = X(x.ch), yr = yRoad(x.ch), yg = yGround(x.ch), col = x.fail || x.bridge || x.coverOk === false ? 'var(--crit)' : 'var(--accent)';
    if (x.kind === 'bridge') {
      const xa = X(x.ch - x.len / 2), xb = X(x.ch + x.len / 2), ys = hasLv && x.soffit !== null ? Y(x.soffit) : yr + 14, yt = hasLv && x.roadLevel !== null ? Y(x.roadLevel) : yr - 4;
      s += `<rect x="${xa}" y="${Math.min(yt, ys)}" width="${Math.max(3, xb - xa)}" height="${Math.max(5, Math.abs(ys - yt))}" fill="#7d7d7d" stroke="var(--ink)" stroke-width="1.5"/>`;
      s += `<line x1="${xa}" x2="${xa}" y1="${ys}" y2="${yGround(x.ch - x.len / 2)}" stroke="var(--ink)" stroke-width="2.5"/><line x1="${xb}" x2="${xb}" y1="${ys}" y2="${yGround(x.ch + x.len / 2)}" stroke="var(--ink)" stroke-width="2.5"/>`;
    } else {
      const n = Math.max(1, x.cells || 1), dpx = x.D && hasLv ? Math.max(6, x.D / mPerPxV) : 12, wpx = Math.max(6, Math.min(16, dpx)), inv = hasLv ? (x.invert != null ? Y(x.invert) : yg) : top + profH * 0.8, gap = 2;
      for (let k = 0; k < Math.min(n, 6); k++) { const xx = cx - ((Math.min(n, 6) - 1) * (wpx + gap)) / 2 + k * (wpx + gap);
        s += x.B ? `<rect x="${xx - wpx / 2}" y="${inv - dpx}" width="${wpx}" height="${dpx}" fill="var(--surface)" stroke="${col}" stroke-width="2"/>` : `<ellipse cx="${xx}" cy="${inv - dpx / 2}" rx="${wpx / 2}" ry="${dpx / 2}" fill="var(--surface)" stroke="${col}" stroke-width="2"/>`; }
      if (!x.cells) s += `<path d="M${cx - 7} ${inv - 7} L${cx + 7} ${inv + 7} M${cx + 7} ${inv - 7} L${cx - 7} ${inv + 7}" stroke="${col}" stroke-width="2.5"/>`;
    }
    // leader and label
    const ly = 24 + rows[i] * 36, yTopStruct = x.kind === 'bridge' ? Math.min(yr, hasLv && x.roadLevel !== null ? Y(x.roadLevel) : yr) : yr;
    s += `<line x1="${cx}" x2="${cx}" y1="${ly + 22}" y2="${yTopStruct - 3}" stroke="${col}" stroke-width="1.2" stroke-dasharray="3 3"/>`;
    s += T(cx, ly + 4, `${esc(x.id)} · ${GLS.fmtCh(x.ch)}`, { a: 'middle', b: true, fs: 13, c: col }) + T(cx, ly + 20, `${esc(x.size)}${x.cover != null ? `, cover ${f(x.cover, 2)} m` : ''}`, { a: 'middle', fs: 12.5, c: x.coverOk === false ? 'var(--crit)' : 'var(--ink)' });
  });
  // side drain lanes
  [['L', 'LHS drains'], ['R', 'RHS drains']].forEach(([side, name], k) => {
    const y = drainTop + k * laneH; s += `<rect x="${ml}" y="${y}" width="${pw}" height="${laneH - 6}" fill="var(--sunk)" stroke="var(--line)"/>` + T(ml - 8, y + laneH / 2 + 1, name, { a: 'end', fs: 12.5, b: true });
    items.filter((x) => x.kind === 'drain' && (x.side === side || x.side === 'both')).forEach((x) => { const a = X(x.ch), b = X(x.ch2 ?? x.ch + 20), col = x.fail ? '#c0302b' : '#257de0';
      s += `<rect x="${Math.min(a, b)}" y="${y + 4}" width="${Math.max(4, Math.abs(b - a))}" height="${laneH - 14}" fill="${col}" fill-opacity="0.85" rx="3"/>`;
      const lab = `${esc(x.id)} ${esc(x.size)}`, fits = lab.length * 6.9 + 12 < Math.abs(b - a);
      s += fits ? T(Math.min(a, b) + 6, y + laneH / 2 + 1, lab, { fs: 12, c: '#fff', halo: 0, b: true }) : T(Math.max(a, b) + 6, y + laneH / 2 + 1, lab, { fs: 12, b: true }); });
  });
  // data bands
  const bh = bandH || 40;
  bands.forEach((name, k) => { const y = bandTop + k * bh; s += `<rect x="${ml}" y="${y}" width="${pw}" height="${bh}" fill="none" stroke="var(--line-strong)"/><rect x="0" y="${y}" width="${ml}" height="${bh}" fill="var(--sunk)" stroke="var(--line-strong)"/>` + T(10, y + bh / 2 + 4, name, { fs: 12.5, b: true, halo: 0 }); });
  const pts = prof.length ? prof : []; const tickChs = []; for (let ch = Math.ceil(c0 / step) * step; ch <= c1 + 1e-6; ch += step) tickChs.push(ch);
  const at = pts.length ? pts.map((p) => p.ch) : tickChs, minGap = 15; let lastX = -1e9;
  at.forEach((ch) => { const x = X(ch); if (x - lastX < minGap) return; lastX = x; const p = pts.find((q) => q.ch === ch);
    const vals = [GLS.fmtCh(ch), ...(pts.length ? [p.ground !== null ? f(p.ground, 2) : '', p.road !== null ? f(p.road, 2) : '', p.ground !== null && p.road !== null ? `${p.ground - p.road >= 0 ? '+' : '−'}${f(Math.abs(p.ground - p.road), 2)}` : ''] : [])];
    vals.forEach((v, k) => { if (!v) return; const y = bandTop + k * bh + bh - 6; s += `<line x1="${x}" x2="${x}" y1="${bandTop + k * bh}" y2="${bandTop + k * bh + 5}" stroke="var(--line-strong)"/>` + T(x + 4, y, v, { rot: -90, fs: 11.5, halo: 0 }); }); });
  // chainage ticks on the profile frame and the scale note
  tickChs.forEach((ch) => { s += `<line x1="${X(ch)}" x2="${X(ch)}" y1="${top + profH}" y2="${top + profH + 6}" stroke="var(--ink)"/>` + T(X(ch), top + profH + 20, GLS.fmtCh(ch), { a: 'middle', fs: 12 }); });
  s += T(ml + pw, H - 10, `${esc(ls.road || S.drain.title || 'Road long section')} · horizontal scale about 1:${(() => { const v = (mPerPxH * 1000) / 0.25, p = 10 ** Math.floor(Math.log10(v)); return Math.round(v / p) * p; })().toLocaleString('en-GB')} on A3${vex ? `, vertical exaggeration ×${Math.round(vex)}` : ''}`, { a: 'end', fs: 12 });
  return s + '</svg>';
}
function lsLegend() { return `<div class="legend"><span><i class="dash" style="border-color:var(--ink);border-top-style:solid"></i>Road level</span><span><i class="dash" style="border-color:#7a5a30"></i>Ground level</span><span><i class="dot" style="background:var(--accent)"></i>Culvert (to scale in height)</span><span><i class="dot" style="background:#7d7d7d"></i>Bridge deck</span><span><i class="dot" style="background:#257de0"></i>Side drain</span><span><i class="dot" style="background:var(--crit)"></i>Not adequate or bridge needed</span></div>`; }
const LS_STATUS = { OK: ['OK', 'PASS'], RESIZE: ['RESIZE', 'FAIL'], COVER: ['CHECK COVER', 'FAIL'], 'TO SIZE': ['TO SIZE', 'INCOMPLETE'], BRIDGE: ['BRIDGE NEEDED', 'FAIL'] };
function lsSchedule(forPrint) {
  const it = lsItems(); if (!it.length) return '';
  const CK = lsCheck(), cv = Object.fromEntries(CK.culverts.map((c) => [c.id, c])), dr = Object.fromEntries(CK.drains.map((d) => [d.id, d])), br = Object.fromEntries(CK.bridges.map((b) => [b.id, b])), dp = Object.fromEntries(CK.dropped.map((d) => [d.id, d]));
  const rows = it.map((x) => ({ x, c: cv[x.id], d: dr[x.id], b: br[x.id], dup: dp[x.id] })).sort((p, q) => (p.x.ch ?? 1e12) - (q.x.ch ?? 1e12));
  const st = (k) => { const v = LS_STATUS[k] || [k, 'INCOMPLETE']; return forPrint ? `<b>${v[0]}</b>` : `<span class="pill ${v[1]}">${v[0]}</span>`; };
  return `<div class="tbl-wrap"><table class="${forPrint ? 'g' : ''}">${thr(['<Chainage', '<Item', '<Location', '<Size or section', 'Design flow (m³/s)', 'Invert (m)', 'Road (m)', 'Cover (m)', '<Status', '<Remarks'])}<tbody>
    ${rows.map(({ x, c, d, b, dup }) => {
      const status = dup ? `<span class="unit">same as ${esc(dup.by)}</span>` : c ? st(c.status) : d ? st(d.status) : b ? st(b.status) : x.ch === null ? '<span class="unit">no chainage</span>' : '—';
      const rem = [x.note, d && d.turnouts ? `${d.turnouts} turn-out${d.turnouts > 1 ? 's' : ''}${d.side === 'both' ? ' each side' : ''}` : '', d && d.checks ? `${d.checks} scour check${d.checks > 1 ? 's' : ''}` : '', x.better ? `use ${x.better}` : '', c && c.invertFrom === 'profile' ? 'invert from the profile' : ''].filter(Boolean).join('; ');
      return `<tr${dup ? ' style="opacity:.6"' : ''}><td style="text-align:left;white-space:nowrap">${x.ch !== null ? `${GLS.fmtCh(x.ch)}${x.ch2 != null ? ` – ${GLS.fmtCh(x.ch2)}` : ''}` : '—'}${x.kind === 'drain' ? ` ${x.side === 'R' ? 'RHS' : x.side === 'both' ? 'both' : 'LHS'}` : ''}</td><td style="text-align:left">${esc(x.id)}</td><td style="text-align:left;white-space:normal;min-width:130px">${esc(x.what)}</td><td style="text-align:left;white-space:normal">${x.size}</td>
        <td class="num">${x.Q != null ? f(x.Q, x.Q < 10 ? 3 : 1) : '—'}${x.Tr ? ` <span class="unit">(${x.Tr}-yr)</span>` : ''}</td><td class="num">${c && c.invert != null ? f(c.invert, 2) : '—'}</td><td class="num">${c && c.road != null ? f(c.road, 2) : b && b.roadLevel != null ? f(b.roadLevel, 2) : '—'}</td>
        <td class="num"${c && c.coverOk === false ? ' style="color:var(--crit);font-weight:700"' : ''}>${c && c.cover != null ? f(c.cover, 2) : '—'}</td><td style="text-align:left">${status}</td><td style="text-align:left;white-space:normal">${esc(rem)}</td></tr>`; }).join('')}</tbody></table></div>`;
}
function lsBill(forPrint) {
  const rows = lsCheck().bill; if (!rows.length) return '';
  return `<div class="tbl-wrap"><table class="${forPrint ? 'g' : ''}">${thr(['<Group', '<Item', 'Unit', 'Quantity', '<Structures'])}<tbody>${rows.map((r) => `<tr><td style="text-align:left">${esc(r.group)}</td><td style="text-align:left;white-space:normal">${esc(r.item)}</td><td>${r.unit}</td><td class="num">${f(r.qty, r.unit === 'm' ? 1 : 0)}</td><td style="text-align:left;white-space:normal">${esc(r.refs.join(', '))}</td></tr>`).join('')}</tbody></table></div>
    <p class="sub">Headwalls are counted at both ends of every culvert, and side drains on both sides count twice. Earthworks, bedding, backfill and the bridge structure itself are not measured.</p>`;
}
function lsNotes() { const CK = lsCheck(); return notes([...CK.dropped.map((d) => d.text), ...CK.warnings]); }
function lsSheet() {
  const ls = S.drain.ls, it = lsItems(), P = 'drain.ls';
  const rowsCh = it.map((x) => x.kind === 'drain'
    ? `<tr><td style="text-align:left">${esc(x.id)}</td><td style="text-align:left;white-space:normal">${esc(x.what)}</td><td>${lsCell(`${x.path}.chFrom`, x.guess)}</td><td>${lsCell(`${x.path}.chTo`, x.guess2)}</td><td><select data-act="set" data-key="${x.path}.sideOf" aria-label="Side">${[['', `From the location (${x.side === 'R' ? 'RHS' : x.side === 'both' ? 'both' : 'LHS'})`], ['L', 'LHS'], ['R', 'RHS'], ['both', 'Both sides']].map(([v, n]) => `<option value="${v}" ${getPath(`${x.path}.sideOf`) === v ? 'selected' : ''}>${n}</option>`).join('')}</select></td></tr>`
    : `<tr><td style="text-align:left">${esc(x.id)}</td><td style="text-align:left;white-space:normal">${esc(x.what)}</td><td>${lsCell(x.path, x.guess)}</td><td>${x.invertPath ? `<input id="f-${x.invertPath}" data-bind="${x.invertPath}" class="n" inputmode="decimal" value="${esc(getPath(x.invertPath) ?? '')}" placeholder="invert, from the profile" aria-label="Invert level">` : ''}</td><td></td></tr>`).join('');
  const pts = `<div class="tbl-wrap"><table>${thr(['Chainage', 'Ground level (m)', 'Road level (m)', ''])}<tbody>${ls.profile.map((r, j) => `<tr><td>${cell(`${P}.profile.${j}.ch`, 'tag')}</td><td>${cell(`${P}.profile.${j}.ground`)}</td><td>${cell(`${P}.profile.${j}.road`)}</td><td><button class="rowx" data-act="lsdel" data-i="${j}" aria-label="Remove">×</button></td></tr>`).join('')}</tbody></table></div>`;
  return `<div class="sheet"><h2>Road long section</h2><p class="sub">Every drainage structure on this tab drawn along the road at its chainage, with the road and ground levels if you enter them, and a schedule. Print it on A3, or find it in the report.</p>
    <div class="fields">${field('Road', `${P}.road`, { wide: true })}${field('From chainage', `${P}.from`, { ph: 'first item' })}${field('To chainage', `${P}.to`, { ph: 'last item' })}${field('Minimum cover over culverts', `${P}.minCover`, { num: 1, unit: 'm', ph: '0.6' })}</div>
    <p class="sub">The minimum cover is an editable default (0.6 m), not a Road Design Guide figure: set it for the pipe class and the specification.</p>
    <details class="share"${it.some((x) => x.ch === null) ? ' open' : ''}><summary>Chainages of the structures${it.some((x) => x.ch === null) ? ' (some are missing)' : ''}</summary><div style="margin-top:8px"><p class="sub">Read from the names (for example "km 2+350") unless entered here.</p>
      <div class="tbl-wrap"><table>${thr(['<Item', '<Name / location', 'Chainage (from)', 'To / invert level (m)', '<Side'])}<tbody>${rowsCh}</tbody></table></div></div></details>
    <details class="share"><summary>Road profile (${ls.profile.length} points)</summary><div style="margin-top:8px">${pts}<div class="btns"><button class="btn" data-act="lsadd">Add point</button></div>
      <div class="field wide"><label for="f-${P}.paste">Paste points: chainage, ground level, road level (one a line)</label><textarea id="f-${P}.paste" data-bind="${P}.paste" placeholder="2+000, 112.0, 113.0&#10;2+200, 109.4, 111.2">${esc(ls.paste)}</textarea></div>
      <div class="btns"><button class="btn" data-act="lspaste">Add pasted points</button>${ls.profile.length ? '<button class="btn" data-act="lsclear">Clear the profile</button>' : ''}</div></div></details>
    <div id="lsOut">${lsOut()}</div></div>`;
}
const lsCell = (path, guess) => `<input id="f-${path}" data-bind="${path}" class="tag" value="${esc(getPath(path) ?? '')}" placeholder="${guess != null ? esc(GLS.fmtCh(guess)) : 'e.g. 2+350'}" aria-label="${esc(path)}">`;
function lsOut() {
  return `<div class="xwrap" style="overflow-x:auto;margin:8px 0 4px">${lsDrawing()}</div>${lsLegend()}${lsNotes()}<h3 class="lbl" style="margin:14px 0 6px">Schedule of structures</h3>${lsSchedule()}<h3 class="lbl" style="margin:14px 0 6px">Quantities</h3>${lsBill()}<div class="btns"><button class="btn primary" data-act="lsprint">Print the long section (A3)</button></div>`;
}
function lsPrint() {
  let el = document.getElementById('sheetDoc'); if (!el) { el = document.createElement('div'); el.id = 'sheetDoc'; document.body.appendChild(el); }
  const ls = S.drain.ls;
  el.innerHTML = `<header><div class="t">Road long section — drainage structures</div><div class="s">${esc(ls.road || S.project.name || '')}</div></header><div class="lsprint">${lsDrawing(true)}</div>${lsSchedule(true)}<div style="break-before:page"><h3>Quantities</h3>${lsBill(true)}<h3>Notes</h3>${lsNotes()}</div><footer>GeoLab · Ghana Road Design Guide (2023) Chapter 13 · printed ${esc(new Date().toLocaleDateString())}</footer>`;
  const st = document.createElement('style'); st.id = 'pageA3'; st.textContent = '#sheetDoc .lsprint svg { width: 100%; height: auto; max-height: 180mm; } #sheetDoc table.g th, #sheetDoc table.g td { height: 5.5mm; padding: 0.6mm 1.5mm; font-size: 8.5pt; } #sheetDoc .lsprint svg text { font-family: Arial, sans-serif; }'; document.head.appendChild(st);
  // switch the page rule to A3 landscape for this print, and back afterwards
  const rules = []; for (const sh of document.styleSheets) { try { for (const r of sh.cssRules) if (r.type === CSSRule.PAGE_RULE && !r.selectorText) rules.push([r, r.style.getPropertyValue('size'), r.style.getPropertyValue('margin')]); } catch (_) { /* other origin */ } }
  rules.forEach(([r]) => { r.style.setProperty('size', 'A3 landscape'); r.style.setProperty('margin', '10mm'); });
  document.body.classList.add('print-sheet'); el.classList.add('lsa3');
  const done = () => { document.body.classList.remove('print-sheet'); el.classList.remove('lsa3'); el.innerHTML = ''; st.remove(); rules.forEach(([r, size, margin]) => { r.style.setProperty('size', size); r.style.setProperty('margin', margin); }); window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done); try { window.print(); } catch (_) { done(); toast('Printing is not available here.'); }
}
function lsClick(a, btn, i) {
  const ls = S.drain.ls;
  switch (a) {
    case 'lsadd': ls.profile.push({ ch: '', ground: '', road: '' }); return true;
    case 'lsdel': ls.profile.splice(i, 1); return true;
    case 'lsclear': ls.profile = []; return true;
    case 'lspaste': { const add = GLS.parseProfile(ls.paste); if (!add.length) { toast('No points found. Use: chainage, ground level, road level.'); return false; } ls.profile.push(...add); ls.profile.sort((p, q) => GLS.parseCh(p.ch) - GLS.parseCh(q.ch)); ls.paste = ''; toast(`${add.length} profile points added.`); return true; }
    case 'lsprint': lsPrint(); return false;
    default: return false;
  }
}
function lsReport() {
  if (!lsItems().length) return '';
  const rg = lsRange(), sh = rg ? GLS.sheets(rg[0], rg[1]) : [];
  return `<h4>Road long section</h4>${sh.map((r, k) => `${sh.length > 1 ? `<p class="sub">Sheet ${k + 1} of ${sh.length}: ${GLS.fmtCh(r[0])} to ${GLS.fmtCh(r[1])}</p>` : ''}${lsDrawing(true, sh.length > 1 ? r : null)}`).join('')}${lsLegend()}${lsNotes()}<h4>Schedule of structures</h4>${lsSchedule()}<h4>Quantities</h4>${lsBill()}`;
}
function lsConclusions(con, recs) {
  if (!lsItems().some((x) => x.ch !== null)) return; const CK = lsCheck();
  CK.culverts.filter((c) => c.coverOk === false).forEach((c) => recs.push(`${c.id} at ${GLS.fmtCh(c.ch)}: increase the cover over the barrel to at least ${CK.minCover} m (now ${f(c.cover, 2)} m), or use a box or a stronger pipe class.`));
  const todo = CK.culverts.filter((c) => c.status === 'TO SIZE' || c.status === 'BRIDGE').map((c) => c.id); if (todo.length) recs.push(`Size the crossings still without a culvert on the long section: ${todo.join(', ')}.`);
  if (CK.lacking.length) recs.push(`Give chainages to ${CK.lacking.join(', ')} so that they appear on the long section and in the quantities.`);
}
function lsText(L) { const CK = lsCheck(); CK.bill.forEach((r) => L.push(`${r.item}: ${f(r.qty, r.unit === 'm' ? 1 : 0)} ${r.unit} (${r.refs.join(', ')})`)); }

