/* ---------- Drainage tab: road long section and drainage schedule ----------
   Inlined into the page script by build.js (at the LSECUI marker in app.html), after drain-ui.js, bridge-ui.js and catchment-ui.js.
   Places the culvert sheet, the culvert sites, the bridge and the side drains along the road by chainage (lsec.js, window.GeoLsec),
   draws the long section with a plan strip and level bands, and lists the schedule and quantities a contractor prices from. */
const GLS = window.GeoLsec;
function lsPoint(x) { return Object.assign({ ch: '', ground: '', road: '' }, x || {}); }
function blankLsec() { return { from: '', to: '', minCover: '0.6', paste: '', profile: [] }; }
function normaliseLsec(d, isExample) {
  if (!d.lsec) d.lsec = isExample ? window.GeoLsec.example() : blankLsec();
  d.lsec = Object.assign(blankLsec(), d.lsec);
  d.lsec.profile = (Array.isArray(d.lsec.profile) ? d.lsec.profile : []).map(lsPoint);
}
/* the chainage of each structure: entered, or read from its name */
const lsChOf = (entered, ...texts) => { const c = GLS.parseChainage(entered); if (c !== null) return { ch: c, from: 'entered' }; for (const t of texts) { const x = GLS.findChainages(t); if (x.length) return { ch: x[0], from: 'name' }; } return { ch: null, from: null }; };
const lsPh = (...texts) => { const c = lsChOf('', ...texts); return c.ch !== null ? `${GLS.fmtChainage(c.ch)} (from the name)` : 'e.g. 2+350'; };
function lsDrainCh(d) {
  const a = GLS.parseChainage(d.from), b = GLS.parseChainage(d.to), x = GLS.findChainages(d.location);
  return { from: a ?? (x.length >= 2 ? x[0] : null), to: b ?? (x.length >= 2 ? x[1] : null), side: d.side || GLS.findSide(d.location) || '' };
}
function lsInput() {
  const D = S.drain, C = D.culvert, out = { culverts: [], bridges: [], drains: [], profile: D.lsec.profile, minCover: D.lsec.minCover, from: D.lsec.from, to: D.lsec.to }, notesOut = [];
  const c = R.drCulv;
  if (c && c.ok) { const I = GD.INLETS[C.inlet] || GD.INLETS.rcpSquare, at = lsChOf(C.ch, D.title);
    out.culverts.push({ ref: 'CUL-1', name: D.title || 'Culvert sheet', ch: at.ch, shape: I.shape, cells: c.cells, D: c.b.D, B: c.b.B, L: c.b.L ?? nn(C.L), end: c.end, Q: c.Qt, pass: c.pass, source: 'sheet', invert: C.invert, hwD: c.b.hwD }); }
  D.sites.forEach((s, k) => { const at = lsChOf(s.ch, s.name); const d = R.ct[k], z = d && d.sized, traced = s.res && s.res.ok, fl = d && d.flood && d.flood.ok ? d.flood : null;
    const I = GD.INLETS[C.inlet] || GD.INLETS.rcpSquare;
    if (at.ch === null && !traced) return; // an empty site row
    out.culverts.push({ ref: s.id, name: s.name, ch: at.ch, shape: z ? (z.B ? 'box' : 'pipe') : I.shape, cells: z ? z.cells : null, D: z ? z.D : null, B: z ? z.B : null, L: nn(s.length) ?? nn(C.L) ?? 12, end: z ? z.r.end : '', Q: fl ? fl.Q : null,
      pass: z ? true : fl ? false : null, source: 'site', invert: s.invert, hwD: z ? z.r.b.hwD : null, pending: !traced ? 'not sized yet: trace the catchment' : !fl ? 'not sized: no design flood' : !z ? 'no standard culvert: bridge or larger box' : '' }); });
  if (R.brHas) { const B = D.bridge, r = R.br, at = lsChOf(B.ch, B.title);
    out.bridges.push({ ref: 'BR-1', name: B.title || 'Bridge', ch: at.ch, length: r.d.length, piers: r.d.N || 0, spans: (r.d.N || 0) + 1, soffit: r.soffit ?? r.minSoffit, road: r.road, Q: r.d.Q, pass: r.pass }); }
  D.sides.forEach((d, k) => { const r = R.drSides[k]; if (!r || !r.ok) return; const at = lsDrainCh(d), lin = GD.LININGS[d.lining] || GD.LININGS.concrete;
    let side = at.side; if (!side) { side = 'LHS'; notesOut.push(`${d.id}: the side of the road is not given; it is drawn on the LHS.`); }
    const use = !r.pass && r.best ? { b: r.best.b, depth: r.best.depth } : { b: r.b, depth: r.D };
    out.drains.push({ ref: d.id, name: d.location, from: at.from, to: at.to, side, shape: r.shape, b: use.b || 0, depth: use.depth, z1: r.z1, z2: r.z2, lining: d.lining, liningLabel: lin.label.replace(/ \(.*\)$/, '').replace(/^Unlined: /, 'unlined, '),
      turnout: r.turnout, checkSpacing: r.vOk === false && r.checkSpacing ? r.checkSpacing : null, checkHeight: r.checkHeight, slope: r.slopePct, Q: r.Q, pass: r.pass || !!r.best, resized: !r.pass && !!r.best }); });
  return { inp: out, notes: notesOut };
}
function computeLsec() { const { inp, notes: n } = lsInput(); R.ls = GLS.build(inp); R.ls.warnings.unshift(...n); R.lsHas = R.ls.ok; }

/* ---------- drawing ---------- */
const LS_COL = { culvert: 'var(--s1)', site: '#3d8bd9', bridge: '#7a5cc4', drain: 'var(--s3)', fail: 'var(--crit)' };
function lsDrawing(L, win, o = {}) {
  if (!L || !L.ok || !win) return '';
  const [a, b] = win, len = b - a, P = L.profile, hasLv = P.some((r) => r.ground !== null || r.road !== null), report = !!o.report;
  const fs = report ? 12.5 : 12, labW = 132, pr = 28, pad = 24; // pad: room inside the frame for the first and last chainage labels
  // width: on screen, wide enough that neighbouring structures are at least 24 px apart (scrolls on a phone)
  const pts = L.items.filter((x) => x.kind !== 'drain').map((x) => x.ch).filter((x) => x >= a && x <= b).sort((p, q) => p - q);
  let gap = Infinity; for (let i = 1; i < pts.length; i++) if (pts[i] - pts[i - 1] > 1) gap = Math.min(gap, pts[i] - pts[i - 1]);
  const W = o.W || Math.round(Math.min(3200, Math.max(900, labW + pr + 2 * pad + (isFinite(gap) ? (26 * len) / gap : 0)))), pw = W - labW - pr, iw = pw - 2 * pad;
  const X = (c) => labW + pad + ((c - a) / len) * iw;
  const T = (x, y, t, s = {}) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}"${s.rot ? ` transform="rotate(-90 ${x.toFixed(1)} ${y.toFixed(1)})"` : ''} text-anchor="${s.a || 'start'}" style="font-size:${s.fs || fs}px;font-weight:${s.b ? 700 : 400};fill:${s.c || 'var(--ink)'};paint-order:stroke;stroke:var(--surface);stroke-width:3.5px;stroke-linejoin:round">${t}</text>`;
  const inWin = (x) => (x.kind === 'drain' || x.kind === 'bridge' ? x.z >= a && x.a <= b : x.ch >= a && x.ch <= b);
  const items = L.items.filter(inWin), structs = items.filter((x) => x.kind !== 'drain');
  let y = 28; const parts = [];
  // title
  parts.push(T(labW, 18, `${esc(o.title || 'Road long section')}: ${GLS.fmtChainage(a)} to ${GLS.fmtChainage(b)}`, { b: true, fs: fs + 1 }));
  // profile panel
  const profH = hasLv ? 230 : 0, profTop = y;
  if (hasLv) {
    const lv = [...P.flatMap((r) => [r.ground, r.road]).filter((v) => v !== null), ...structs.flatMap((s) => [s.invert, s.road, s.bed, s.soffit]).filter((v) => v !== null && v !== undefined)];
    const zl = Math.floor(Math.min(...lv) - 0.5), zh = Math.ceil(Math.max(...lv) + 0.8), Y = (z) => profTop + 8 + ((zh - z) / (zh - zl)) * (profH - 16);
    const st = zh - zl > 24 ? 5 : zh - zl > 10 ? 2 : 1;
    for (let z = Math.ceil(zl / st) * st; z <= zh; z += st) parts.push(`<line x1="${labW}" x2="${W - pr}" y1="${Y(z).toFixed(1)}" y2="${Y(z).toFixed(1)}" stroke="var(--grid)"/>${T(labW - 6, Y(z) + 4, z.toFixed(0), { a: 'end', fs: fs - 1, c: 'var(--muted)' })}`);
    parts.push(`<text x="18" y="${profTop + profH / 2}" transform="rotate(-90 18 ${profTop + profH / 2})" text-anchor="middle" style="font-size:${fs}px;fill:var(--ink)">Level (m)</text>`);
    const line = (key) => { const q = P.filter((r) => r[key] !== null); const inside = q.filter((r) => r.ch >= a && r.ch <= b); const ends = [GLS.levelAt(P, a, key), GLS.levelAt(P, b, key)];
      const seq = [...(ends[0] !== null ? [[a, ends[0]]] : []), ...inside.map((r) => [r.ch, r[key]]), ...(ends[1] !== null ? [[b, ends[1]]] : [])].sort((p, q2) => p[0] - q2[0]);
      return seq.length > 1 ? seq : null; };
    const g = line('ground'), rd = line('road');
    if (g) { const d = g.map(([c, z], i) => `${i ? 'L' : 'M'}${X(c).toFixed(1)} ${Y(z).toFixed(1)}`).join(' ');
      parts.push(`<path d="${d} L${X(g[g.length - 1][0]).toFixed(1)} ${(profTop + profH).toFixed(1)} L${X(g[0][0]).toFixed(1)} ${(profTop + profH).toFixed(1)} Z" fill="#c9a77a" fill-opacity="0.45"/><path d="${d}" fill="none" stroke="#8a6a3f" stroke-width="1.6" stroke-linejoin="round"/>`); }
    // bridges under the road line
    structs.filter((s) => s.kind === 'bridge').forEach((s) => { const top = s.road ?? (s.soffit !== null ? s.soffit + 1.2 : null); if (top === null || s.soffit === null || s.soffit === undefined) return;
      const x0 = X(Math.max(a, s.a)), x1 = X(Math.min(b, s.z)); parts.push(`<rect x="${x0.toFixed(1)}" y="${Y(top).toFixed(1)}" width="${Math.max(3, x1 - x0).toFixed(1)}" height="${Math.max(4, Y(s.soffit) - Y(top)).toFixed(1)}" fill="#6b6b6b" fill-opacity="0.8" stroke="var(--ink)"/>`);
      for (let k = 1; k <= (s.piers || 0); k++) { const xc = s.a + (k * (s.z - s.a)) / (s.piers + 1); if (xc < a || xc > b) continue; const gz = GLS.levelAt(P, xc, 'ground');
        if (gz !== null) parts.push(`<line x1="${X(xc).toFixed(1)}" x2="${X(xc).toFixed(1)}" y1="${Y(s.soffit).toFixed(1)}" y2="${Y(gz).toFixed(1)}" stroke="#555" stroke-width="3"/>`); } });
    if (rd) parts.push(`<path d="${rd.map(([c, z], i) => `${i ? 'L' : 'M'}${X(c).toFixed(1)} ${Y(z).toFixed(1)}`).join(' ')}" fill="none" stroke="var(--ink)" stroke-width="2.6" stroke-linejoin="round"/>`);
    // culverts: the barrel at its invert, drawn to the vertical scale
    structs.filter((s) => s.kind === 'culvert').forEach((s) => { if (s.invert === null || s.invert === undefined) return; const x = X(s.ch), rise = s.D || 0.6, col = s.pass === false ? LS_COL.fail : s.source === 'site' ? LS_COL.site : LS_COL.culvert;
      const h = Math.max(5, Y(s.invert) - Y(s.invert + rise)); parts.push(`<rect x="${(x - 5).toFixed(1)}" y="${Y(s.invert + rise).toFixed(1)}" width="10" height="${h.toFixed(1)}" rx="${s.shape === 'pipe' ? 5 : 1}" fill="${col}" fill-opacity="${s.D ? 0.9 : 0.35}" stroke="var(--ink)" stroke-width="1"/>`);
      if (s.cover !== null && s.cover !== undefined) parts.push(T(x + 8, Y(s.invert + rise) - 4, `cover ${f(s.cover, 2)} m`, { fs: fs - 2, c: s.coverOk === false ? 'var(--crit)' : 'var(--muted)' })); });
    if (g || rd) parts.push(`<g>${rd ? `<line x1="${W - pr - 170}" x2="${W - pr - 150}" y1="${profTop + 12}" y2="${profTop + 12}" stroke="var(--ink)" stroke-width="2.6"/>${T(W - pr - 146, profTop + 16, 'road', { fs: fs - 1 })}` : ''}${g ? `<line x1="${W - pr - 100}" x2="${W - pr - 80}" y1="${profTop + 12}" y2="${profTop + 12}" stroke="#8a6a3f" stroke-width="1.6"/>${T(W - pr - 76, profTop + 16, 'ground', { fs: fs - 1 })}` : ''}</g>`);
    y += profH + 10;
  }
  // plan strip: LHS drain, road, RHS drain; culverts cross it
  const planTop = y, planH = 92, roadY0 = planTop + 34, roadY1 = planTop + 58, lhsY = planTop + 20, rhsY = planTop + 72;
  parts.push(`<rect x="${labW}" y="${roadY0}" width="${pw}" height="${roadY1 - roadY0}" fill="#9a9a9a" fill-opacity="0.35" stroke="var(--line-strong)"/><line x1="${labW}" x2="${W - pr}" y1="${(roadY0 + roadY1) / 2}" y2="${(roadY0 + roadY1) / 2}" stroke="var(--surface)" stroke-width="1.5" stroke-dasharray="10 8"/>`);
  parts.push(T(labW - 6, lhsY + 4, 'Drain LHS', { a: 'end', fs: fs - 1 }), T(labW - 6, (roadY0 + roadY1) / 2 + 4, 'Road (plan)', { a: 'end', fs: fs - 1 }), T(labW - 6, rhsY + 4, 'Drain RHS', { a: 'end', fs: fs - 1 }));
  items.filter((x) => x.kind === 'drain').forEach((d) => { const x0 = X(Math.max(a, d.a)), x1 = X(Math.min(b, d.z)), col = d.pass === false ? LS_COL.fail : LS_COL.drain;
    (d.side === 'both' ? ['LHS', 'RHS'] : [d.side]).forEach((s) => { const yy = s === 'RHS' ? rhsY : lhsY;
      parts.push(`<line x1="${x0.toFixed(1)}" x2="${x1.toFixed(1)}" y1="${yy}" y2="${yy}" stroke="${col}" stroke-width="5" stroke-linecap="butt"/><line x1="${x0.toFixed(1)}" x2="${x0.toFixed(1)}" y1="${yy - 6}" y2="${yy + 6}" stroke="${col}" stroke-width="1.5"/><line x1="${x1.toFixed(1)}" x2="${x1.toFixed(1)}" y1="${yy - 6}" y2="${yy + 6}" stroke="${col}" stroke-width="1.5"/>`);
      const txt = `${d.ref} ${d.size.replace(/, sides.*$/, '')}`, room = x1 - x0, ty = s === 'RHS' ? yy + 17 : yy - 9;
      parts.push(T((x0 + x1) / 2, ty, esc(room > txt.length * 6.4 ? txt : room > d.ref.length * 7 ? d.ref : ''), { a: 'middle', fs: fs - 1.5 }));
      if (d.turnout && d.turnouts) for (let k = 1; k <= d.turnouts; k++) { const c = d.a + k * d.turnout; if (c > d.z || c < a || c > b) continue; const xx = X(c), dir = s === 'RHS' ? 1 : -1; parts.push(`<line x1="${xx.toFixed(1)}" x2="${(xx + 7).toFixed(1)}" y1="${yy}" y2="${yy + dir * 9}" stroke="${col}" stroke-width="1.5"/>`); } }); });
  structs.forEach((s) => { const col = s.pass === false ? LS_COL.fail : s.kind === 'bridge' ? LS_COL.bridge : s.source === 'site' ? LS_COL.site : LS_COL.culvert;
    if (s.kind === 'bridge') { const x0 = X(Math.max(a, s.a)), x1 = X(Math.min(b, s.z)); parts.push(`<rect x="${x0.toFixed(1)}" y="${roadY0 - 8}" width="${Math.max(4, x1 - x0).toFixed(1)}" height="${roadY1 - roadY0 + 16}" fill="${col}" fill-opacity="0.35" stroke="${col}" stroke-width="2"/>`); }
    else { const x = X(s.ch); parts.push(`<rect x="${(x - (s.cells > 1 ? 4.5 : 3)).toFixed(1)}" y="${lhsY - 10}" width="${s.cells > 1 ? 9 : 6}" height="${rhsY - lhsY + 20}" fill="${col}" fill-opacity="${s.D ? 0.85 : 0.3}" stroke="var(--ink)" stroke-width="0.8"/>`); } });
  y = planTop + planH;
  // leader lines from the structures down to their labels
  const labTop = y, labH = structs.length ? 224 : 30;
  structs.forEach((s) => { const x = X(Math.min(b, Math.max(a, s.ch))), col = s.pass === false ? LS_COL.fail : s.kind === 'bridge' ? LS_COL.bridge : s.source === 'site' ? LS_COL.site : LS_COL.culvert;
    parts.push(`<line x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${(hasLv ? profTop + 6 : planTop + 6).toFixed(1)}" y2="${labTop + 6}" stroke="${col}" stroke-opacity="0.55" stroke-dasharray="3 3"/>`);
    const what = s.kind === 'bridge' ? `bridge ${f(s.length, 0)} m${s.spans > 1 ? `, ${s.spans} spans` : ''}` : s.D ? s.size : s.pending && /^no standard/.test(s.pending) ? 'no standard size' : 'to be sized';
    parts.push(T(x + 4, labTop + labH - 6, `${esc(s.ref)} ${GLS.fmtChainage(s.ch)}: ${esc(what)}`, { rot: true, fs: fs - 0.5, c: s.pass === false ? 'var(--crit)' : 'var(--ink)', b: s.kind === 'bridge' })); });
  parts.push(T(labW - 6, labTop + labH / 2, 'Structures', { a: 'end', fs: fs - 1 }));
  y = labTop + labH;
  // bands: chainage, ground level, road level
  const step = GLS.tickStep(len, iw), ticks = []; for (let c = Math.ceil(a / step) * step; c <= b + 1e-6; c += step) ticks.push(c);
  const band = (label, val) => { parts.push(`<line x1="8" x2="${W - pr}" y1="${y}" y2="${y}" stroke="var(--line-strong)"/>${T(labW - 6, y + 17, label, { a: 'end', fs: fs - 1 })}`);
    ticks.forEach((c) => { const v = val(c); if (v !== null && v !== '') parts.push(T(X(c), y + 17, v, { a: 'middle', fs: fs - 1.5 })); }); y += 26; };
  ticks.forEach((c) => parts.push(`<line x1="${X(c).toFixed(1)}" x2="${X(c).toFixed(1)}" y1="${labTop}" y2="${labTop + 5}" stroke="var(--line-strong)"/>`));
  band('Chainage', (c) => GLS.fmtChainage(c));
  if (hasLv) { band('Ground level', (c) => { const v = GLS.levelAt(P, c, 'ground'); return v === null ? '' : v.toFixed(2); }); band('Road level', (c) => { const v = GLS.levelAt(P, c, 'road'); return v === null ? '' : v.toFixed(2); }); }
  parts.push(`<line x1="8" x2="${W - pr}" y1="${y}" y2="${y}" stroke="var(--line-strong)"/>`);
  y += 22; parts.push(T(labW, y - 6, hasLv ? 'Levels in m; vertical scale exaggerated. Culverts drawn at their invert with the cover to the road.' : 'No road profile entered: structures and drains placed by chainage only.', { fs: fs - 1.5, c: 'var(--muted)' }));
  return `<svg class="chart lsec" viewBox="0 0 ${W} ${y}" role="img" aria-label="Road long section from ${GLS.fmtChainage(a)} to ${GLS.fmtChainage(b)} with drainage structures" style="${report ? '' : `min-width:${Math.min(W, 900)}px;width:${W}px;max-width:none;`}font-family:var(--f-body)">${parts.join('')}</svg>`;
}
function lsLegend() {
  return `<div class="legend"><span><i class="dot" style="background:var(--s1)"></i>Culvert sheet</span><span><i class="dot" style="background:#3d8bd9"></i>Culvert site</span><span><i class="dot" style="background:#7a5cc4"></i>Bridge</span><span><i style="border-color:var(--s3)"></i>Side drain (ticks: turn-outs)</span><span><i class="dot" style="background:var(--crit)"></i>Not adequate</span></div>`;
}

/* ---------- schedule and quantities ---------- */
function lsSchedule(L) {
  if (!L || !L.ok) return '';
  const st = (x) => (x.pass === false ? '<span class="pill FAIL">RESIZE</span>' : x.pass === null || x.pass === undefined ? '<span class="pill">TO SIZE</span>' : '<span class="pill PASS">OK</span>');
  const lvl = (v) => (v === null || v === undefined ? '—' : f(v, 2));
  const rows = L.items.map((x) => {
    if (x.kind === 'drain') return `<tr><td style="text-align:left">${esc(x.ref)}</td><td class="num">${GLS.fmtChainage(x.a)} – ${GLS.fmtChainage(x.z)}</td><td style="text-align:left">Side drain, ${x.side === 'both' ? 'both sides' : x.side}</td><td style="text-align:left;white-space:normal;min-width:180px">${esc(x.size)}, ${esc(x.liningLabel)}${x.resized ? ' <span class="unit">(smallest standard section that works; the entered section fails)</span>' : ''}</td><td class="num">${f(x.length * (x.side === 'both' ? 2 : 1), 0)}</td><td class="num">${x.Q != null ? f(x.Q, 3) : '—'}</td><td class="num">—</td><td class="num">—</td><td style="text-align:left;white-space:normal;min-width:150px">${x.turnouts ? (() => { const n2 = x.turnouts * (x.side === 'both' ? 2 : 1); return `${n2} turn-out${n2 > 1 ? 's' : ''} at ${x.turnout} m`; })() : 'discharge at the ends'}${x.checks ? `; ${x.checks * (x.side === 'both' ? 2 : 1)} scour checks` : ''}${x.slope != null ? `; gradient ${f(x.slope, 2)}%` : ''}</td><td style="text-align:left">${st(x)}</td></tr>`;
    if (x.kind === 'bridge') return `<tr><td style="text-align:left">${esc(x.ref)}</td><td class="num">${GLS.fmtChainage(x.ch)}</td><td style="text-align:left">Bridge</td><td style="text-align:left;white-space:normal;min-width:180px">${f(x.length, 1)} m opening${x.spans > 1 ? `, ${x.spans} spans on ${x.piers} pier${x.piers > 1 ? 's' : ''}` : ', single span'}; soffit not below ${lvl(x.soffit)} m</td><td class="num">${f(x.length, 1)}</td><td class="num">${x.Q != null ? f(x.Q, 1) : '—'}</td><td class="num">${lvl(x.bed)}</td><td class="num">${lvl(x.road)}</td><td style="text-align:left;white-space:normal;min-width:150px">${esc(x.name)}; scour protection as the bridge sheet</td><td style="text-align:left">${st(x)}</td></tr>`;
    return `<tr><td style="text-align:left">${esc(x.ref)}</td><td class="num">${GLS.fmtChainage(x.ch)}</td><td style="text-align:left">${x.source === 'site' ? 'Culvert (traced site)' : 'Culvert'}</td><td style="text-align:left;white-space:normal;min-width:180px">${x.D ? esc(x.size) : `<i>${esc(x.pending || 'to be sized')}</i>`}${x.D ? `, ${f(x.L, 1)} m long` : ''}</td><td class="num">${x.D ? f(x.barrelLength, 1) : '—'}</td><td class="num">${x.Q != null ? f(x.Q, 2) : '—'}</td><td class="num">${lvl(x.invert)}</td><td class="num">${lvl(x.road)}${x.cover != null ? `<br><span class="unit" style="${x.coverOk === false ? 'color:var(--crit)' : ''}">cover ${f(x.cover, 2)}</span>` : ''}</td><td style="text-align:left;white-space:normal;min-width:150px">${x.D ? `Headwalls both ends; outlet: ${esc(x.end || 'none')}` : ''}${x.hwD != null ? `; HW/D ${f(x.hwD, 2)}` : ''}</td><td style="text-align:left">${st(x)}</td></tr>`;
  }).join('');
  const bill = L.bill.length ? `<h3 class="lbl" style="margin:16px 0 6px">Quantities</h3><div class="tbl-wrap"><table>${thr(['<Item', '<Description', 'Unit', 'Quantity', '<Structures'])}<tbody>
    ${L.bill.map((r, k) => `<tr><td style="text-align:left">${k + 1}</td><td style="text-align:left;white-space:normal;min-width:220px">${esc(r.item)}</td><td class="num">${r.unit}</td><td class="num"><b>${r.unit === 'm' ? f(r.qty, 1) : r.qty}</b></td><td style="text-align:left;white-space:normal">${esc(r.refs.join(', '))}</td></tr>`).join('')}</tbody></table></div>
    <p class="sub">Barrel lengths are the number of barrels times the barrel length; side drains on both sides count twice. Headwalls are one at each end of every culvert. Earthworks, bedding, backfill, the bridge structure and the bridge scour protection are not measured here: take them from the drawings and the bridge sheet. Check every quantity against the final setting-out before pricing.</p>` : '';
  return `<div class="tbl-wrap"><table>${thr(['<Ref', 'Chainage', '<Type', '<Size', 'Length (m)', 'Design Q (m³/s)', 'Invert / bed (m)', 'Road level (m)', '<Ends and notes', '<Status'])}<tbody>${rows}</tbody></table></div>${bill}`;
}
function lsOut() {
  const L = R.ls; if (!L) return '';
  if (!L.ok) return `<p class="sub">Nothing to draw yet. Design a culvert, a bridge or a side drain above and give each a chainage (km+m). Culvert sites whose name holds a chainage, such as "km 2+350", are placed automatically.</p>${notes(L.warnings)}`;
  const shown = L.range;
  return `<div class="xwrap" style="overflow-x:auto;margin:6px 0 4px">${lsDrawing(L, shown, { title: S.drain.lsec.title || 'Drainage long section' })}</div><p class="sub xhint">Swipe sideways to see the whole road.</p>${lsLegend()}
    <div class="btns"><button class="btn" data-act="lspng">Download drawing (PNG)</button></div>
    <h3 class="lbl" style="margin:16px 0 6px">Drainage schedule</h3>${lsSchedule(L)}${notes([...L.dropped, ...L.warnings])}`;
}
function lsSheet() {
  const D = S.drain, Ls = D.lsec, P = 'drain.lsec', n = Ls.profile.length;
  const tbl = `<div class="tbl-wrap"><table>${thr(['Point', 'Chainage (km+m)', 'Ground level (m)', 'Road level (m)', ''])}<tbody>${Ls.profile.map((q, j) => `<tr><td class="num">${j + 1}</td><td>${cell(`${P}.profile.${j}.ch`, 'tag')}</td><td>${cell(`${P}.profile.${j}.ground`)}</td><td>${cell(`${P}.profile.${j}.road`)}</td><td><button class="rowx" data-act="lsdelpt" data-i="${j}" aria-label="Remove point ${j + 1}">×</button></td></tr>`).join('')}</tbody></table></div>`;
  return `<div class="sheet"><h2>Road long section and drainage schedule</h2><p class="sub">Every culvert, bridge and side drain designed on this tab, drawn along the road at its chainage with its size, and listed in a schedule with the quantities a contractor prices from. Give each structure a chainage (km+m) on its sheet; a chainage in its name, such as "km 2+350", is used when none is entered. Add the road profile to draw the ground and road levels and check the cover over each culvert.</p>
    <div class="fields">${field('Drawing title', `${P}.title`, { wide: true, ph: 'Drainage long section' })}${field('From chainage', `${P}.from`, { ph: 'first structure' })}${field('To chainage', `${P}.to`, { ph: 'last structure' })}${field('Minimum cover over culverts', `${P}.minCover`, { num: 1, unit: 'm', ph: '0.6' })}</div>
    <details class="share"${n ? '' : ' open'}><summary>Road profile (optional)${n ? `: ${n} point${n > 1 ? 's' : ''}` : ''}</summary><div style="margin-top:8px">
      <p class="sub">Chainage, existing ground level on the centreline and finished road level, from the survey or the vertical alignment. Leave the road level blank where it is not designed yet.</p>${n ? tbl : ''}
      <div class="btns"><button class="btn" data-act="lsaddpt">Add point</button>${n ? '<button class="btn" data-act="lsclear">Clear the profile</button>' : ''}</div>
      <div class="field wide"><label for="f-${P}.paste">Paste points: chainage, ground level, road level a line</label><textarea id="f-${P}.paste" data-bind="${P}.paste" placeholder="2+000, 112.40, 113.00&#10;2+100, 111.80, 112.60">${esc(Ls.paste)}</textarea></div>
      <div class="btns"><button class="btn" data-act="lspaste">Add these points</button></div></div></details>
    <div id="lsOut">${lsOut()}</div></div>`;
}
function lsCentre() { const el = document.querySelector('#lsOut .xwrap'), hint = document.querySelector('#lsOut .xhint'); if (!el) return; if (hint) hint.style.display = el.scrollWidth > el.clientWidth + 2 ? '' : 'none'; }
function lsecClick(a, btn, i) {
  const Ls = S.drain.lsec;
  switch (a) {
    case 'lsaddpt': { const last = Ls.profile[Ls.profile.length - 1], c = last ? GLS.parseChainage(last.ch) : null; Ls.profile.push(lsPoint(c !== null ? { ch: GLS.fmtChainage(c + 100) } : {})); return true; }
    case 'lsdelpt': Ls.profile.splice(i, 1); return true;
    case 'lsclear': Ls.profile = []; return true;
    case 'lspaste': { const add = GLS.parseProfile(Ls.paste); if (!add.length) { toast('No points found. Use: chainage, ground level, road level.'); return false; }
      Ls.profile.push(...add.map(lsPoint)); Ls.profile.sort((p, q) => (GLS.parseChainage(p.ch) ?? 0) - (GLS.parseChainage(q.ch) ?? 0)); Ls.paste = ''; toast(`${add.length} point${add.length > 1 ? 's' : ''} added.`); return true; }
    case 'lspng': { const svg = document.querySelector('#lsOut svg.chart'); if (!svg) return false; const root = document.documentElement, prev = root.getAttribute('data-theme'); root.setAttribute('data-theme', 'light');
      svgToPng(svg).then((p) => { if (prev === null) root.removeAttribute('data-theme'); else root.setAttribute('data-theme', prev); if (!p) { toast('The drawing could not be saved.'); return; } const el = document.createElement('a'); el.href = p.src; el.download = 'drainage long section.png'; document.body.appendChild(el); el.click(); el.remove(); }); return false; }
    default: return false;
  }
}
/* report: one drawing sheet per 2 km or so, then the schedule */
function lsecReport() {
  const L = R.ls; if (!L || !L.ok) return '';
  const sh = GLS.sheets(L.range, L.items, { maxLen: 2000 });
  return `${sh.map((w, k) => `${sh.length > 1 ? `<p class="sub">Sheet ${k + 1} of ${sh.length}</p>` : ''}${lsDrawing(L, w, { report: true, W: 900, title: S.drain.lsec.title || 'Drainage long section' })}`).join('')}${lsLegend()}<h4>Drainage schedule</h4>${lsSchedule(L)}${notes([...L.dropped, ...L.warnings])}`;
}
function lsecConclusions(con, recs) {
  const L = R.ls; if (!L || !L.ok) return;
  const nC = L.culverts.length, nB = L.bridges.length, len = L.drains.reduce((s, d) => s + d.length * (d.side === 'both' ? 2 : 1), 0);
  con.push(`The drainage schedule lists ${[nC ? `${nC} culvert${nC > 1 ? 's' : ''}` : '', nB ? `${nB} bridge${nB > 1 ? 's' : ''}` : '', len ? `${Math.round(len)} m of side drain` : ''].filter(Boolean).join(', ')} between ${GLS.fmtChainage(L.range[0])} and ${GLS.fmtChainage(L.range[1])}.`);
  const low = L.culverts.filter((c) => c.coverOk === false); if (low.length) recs.push(`Increase the cover at ${low.map((c) => `${c.ref} (${GLS.fmtChainage(c.ch)}, ${f(c.cover, 2)} m)`).join(', ')} to at least ${L.minCover} m, or use a box section or a stronger pipe class.`);
  const todo = L.culverts.filter((c) => !c.D); if (todo.length) recs.push(`Size the culverts at ${todo.map((c) => `${c.ref} (${GLS.fmtChainage(c.ch)})`).join(', ')} before the drainage schedule is issued for pricing.`);
}
function lsecText(L2) { const L = R.ls; if (!L || !L.ok) return; L2.push(`Drainage schedule ${GLS.fmtChainage(L.range[0])} to ${GLS.fmtChainage(L.range[1])}:`);
  L.items.forEach((x) => L2.push(x.kind === 'drain' ? `  ${x.ref} ${GLS.fmtChainage(x.a)}-${GLS.fmtChainage(x.z)} ${x.side}: ${x.size}, ${x.liningLabel}, ${f(x.length, 0)} m` : x.kind === 'bridge' ? `  ${x.ref} ${GLS.fmtChainage(x.ch)}: bridge ${f(x.length, 1)} m opening, ${x.spans} span(s), soffit ${f(x.soffit, 2)} m` : `  ${x.ref} ${GLS.fmtChainage(x.ch)}: ${x.D ? `${x.size}, ${f(x.L, 1)} m long${x.cover != null ? `, cover ${f(x.cover, 2)} m` : ''}` : x.pending}`));
  L.bill.forEach((r) => L2.push(`  Quantity: ${r.item}: ${r.unit === 'm' ? f(r.qty, 1) : r.qty} ${r.unit}`)); }
