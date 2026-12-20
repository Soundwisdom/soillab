/* ---------- Pavement rehabilitation and overlay design tab ----------
   Inlined into the page script by build.js (at the REHABUI marker in app.html). Uses the page's state and helpers like pave-ui.js.
   Calculations are in rehab.js (window.GeoRehab), after TRL Overseas Road Note 18 (1999). The future traffic comes from the
   Pavement design tab, the subgrade CBR from the DCP survey and the overlay density from the Asphalt mix tab, unless entered. */
const GR = window.GeoRehab;
const RH_SUBS = [['survey', 'Condition survey'], ['defl', 'Deflection survey'], ['design', 'Rehabilitation design']];
const RH_BASIS = { auto: 'Deflection approach when it is calibrated, else structural', defl: 'Deflection approach (ORN 18 paras 9.11–9.14)', struct: 'Structural approach (AASHTO 1993 structural number)', max: 'The thicker of the two' };
function rhPoint(x) { return Object.assign({ ch: '', wp: 'V', r0: '', rmax: '', rf: '', r0b: '', rmaxb: '', rfb: '', T: '', rut: '', excl: false }, x || {}); }
function rhBlock(x) { return Object.assign({ ch: '', ctype: '', ci: '', pos: '', cw: '', cx: '', rut: '', shove: false, pot: '', bleed: '', fret: '', stone: '', edge: '', edgeX: '', drain: false }, x || {}); }
function rhLayer(x) { return Object.assign({ type: 'g80', D: '', a: '', m: '1.0' }, x || {}); }
function blankRehab() {
  return { sub: 'survey', road: '', date: '', surf: 'asphalt', overlay: 'orig', width: '7.3', block: '100', entry: 'dial', ratio: '2', load: '62.3', tcoef: '', tstd: '35', critRut: '', beta: '', Dc: '', N0: '', Nf: '', breaks: '', minPts: '3',
    cbrSrc: 'dcp', band: '', cbr: '', aOl: '0.44', density: '', basis: 'auto',
    points: [0, 0, 50, 50].map((x, k) => rhPoint({ wp: k % 2 ? 'O' : 'V' })), blocks: [1, 2, 3, 4, 5].map(() => rhBlock()),
    layers: [rhLayer({ type: 'ac', a: '' }), rhLayer({ type: 'g80' }), rhLayer({ type: 'g30' })], diag: [] };
}
function normaliseRehab(o) {
  const b = blankRehab();
  if (!o.rehab) { o.rehab = b; if (o.isExample) Object.assign(o.rehab, window.GeoRehab.example(), { sub: 'survey', road: 'Example feeder road, km 6+000 to 8+000', cbrSrc: 'dcp' }); }
  o.rehab = Object.assign(b, o.rehab);
  o.rehab.points = (o.rehab.points || []).map(rhPoint); o.rehab.blocks = (o.rehab.blocks || []).map(rhBlock); o.rehab.layers = (o.rehab.layers || []).map(rhLayer);
  o.rehab.diag = (o.rehab.diag || []).map((d) => Object.assign({}, d || {}));
}

/* ---------- computation ---------- */
function rehabBand() { const st = R.dcpStats || [], v = S.rehab.band; return v !== '' && v != null && st[+v] ? +v : paveBand(); }
function computeRehab() {
  const H = S.rehab, D = S.pave.design;
  const st = (R.dcpStats || [])[rehabBand()], cbrPts = H.cbrSrc === 'dcp' && st ? st.vals.filter((p) => p.x !== null) : [];
  const Nf = nn(H.Nf) ?? (R.paveT && R.paveT.ok ? +R.paveT.msa.toFixed(3) : null);
  R.rhNfFrom = nn(H.Nf) !== null ? 'entered' : Nf !== null ? 'Pavement design tab' : null;
  R.rhDensity = nn(H.density) ?? paveDensity('ac') ?? 2.35;
  R.rehab = GR.design({ ...H, cbr: H.cbrSrc === 'dcp' ? '' : H.cbr, cbrPts, Nf, R: D.R, S0: D.S0, p0: D.p0, pt: D.pt, mrMethod: D.mrMethod, density: R.rhDensity,
    layers: H.layers.map((L) => ({ ...L, a: nn(L.a) ?? (GR.EXIST_TYPES[L.type] || {}).a })) });
  R.rehabHas = R.rehab.ok && R.rehab.sections.length > 0;
  if (R.rehabHas) while (H.diag.length < R.rehab.sections.length) H.diag.push({});
}
const rhCh = (x) => (x === null || x === undefined ? '—' : G.fmtChainage(x));
const rhKm = (x) => x / 1000;
const rhCrit = () => R.rehab.critRut || (S.rehab.surf === 'seal' ? 15 : 10);
const tsel = (key, opts, cur, aria) => `<select data-act="set" data-key="${key}" aria-label="${esc(aria)}">${Object.entries(opts).map(([v, n]) => `<option value="${v}" ${String(v) === String(cur ?? '') ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
const yesNo = (auto) => ({ '': auto ? `Auto: ${auto === 'yes' ? 'yes' : auto === 'no' ? 'no' : auto}` : 'Choose', yes: 'Yes', no: 'No' });

/* ---------- charts ---------- */
function rhPerfChart(small) {
  const H = S.rehab, L = nn(H.block) || 100, B = H.blocks.map((b) => ({ x: GR.chp(b.ch), rut: nn(b.rut), ci: nn(b.ci) })).filter((b) => b.x !== null);
  if (B.length < 2) return '<p class="sub">Enter two or more survey blocks to draw the performance charts.</p>';
  const x = [rhKm(Math.min(...B.map((b) => b.x))), rhKm(Math.max(...B.map((b) => b.x)) + L)], crit = rhCrit();
  const bars = (k, y, lbl, col, lim) => { const F = frame({ x, y, xl: 'Chainage (km)', yl: lbl, w: small ? 520 : 600, h: small ? 200 : 220, xd: 1, yd: 0, xGrid: true });
    let s = F.open(lbl);
    B.forEach((b) => { const v = b[k]; if (v === null) return; const x0 = F.X(rhKm(b.x)) + 1, x1 = F.X(rhKm(b.x + L)) - 1, y0 = F.Y(Math.min(v, y[1])); s += `<rect x="${x0}" y="${y0}" width="${Math.max(1, x1 - x0)}" height="${F.Y(0) - y0}" fill="${col}" fill-opacity="0.75"/><rect x="${x0}" y="${F.m.t}" width="${Math.max(1, x1 - x0)}" height="${F.ph}" fill="transparent" data-tip="${esc(`${rhCh(b.x)}: ${lbl.toLowerCase()} <b>${v}</b>`)}" tabindex="0"/>`; });
    if (lim !== undefined) s += `<line x1="${F.m.l}" x2="${F.m.l + F.pw}" y1="${F.Y(lim)}" y2="${F.Y(lim)}" stroke="var(--crit)" stroke-dasharray="5 3"/><text x="${F.m.l + F.pw - 4}" y="${F.Y(lim) - 4}" text-anchor="end" style="font-size:10px;fill:var(--crit)">critical ${lim} mm</text>`;
    return s + F.close; };
  const rmax = Math.max(crit + 5, ...B.map((b) => b.rut || 0));
  return `${bars('rut', [0, Math.ceil(rmax / 5) * 5], 'Rut depth (mm)', 'var(--s1)', crit)}${bars('ci', [0, 5], 'Crack intensity', 'var(--s2)')}<p class="sub">Performance charts (ORN 18 ch. 6): rut depth and crack intensity for each block. Compare where rutting and cracking occur to find the initial form of deterioration.</p>`;
}
function rhProfile(small) {
  const d = R.rehab; if (!d.ok || d.chain.length < 2) return '<p class="sub">Enter the deflection readings to draw the deflection profile.</p>';
  const xs = d.chain.map((p) => rhKm(p.x)), ys = d.chain.map((p) => p.v), ymax = Math.max(...ys, ...d.sections.map((s) => s.Dr || 0), d.Dd || 0) * 1.12;
  const F = frame({ x: [Math.min(...xs), Math.max(...xs)], y: [0, Math.ceil(ymax * 10) / 10], xl: 'Chainage (km)', yl: 'Deflection (mm)', w: small ? 520 : 600, h: small ? 280 : 320, xd: 1, yd: 1, xGrid: true });
  let s = F.open('Deflection profile');
  d.sections.forEach((q, k) => { if (k) s += `<line x1="${F.X(rhKm(q.from))}" x2="${F.X(rhKm(q.from))}" y1="${F.m.t}" y2="${F.m.t + F.ph}" stroke="var(--ink)" stroke-opacity="0.5" stroke-dasharray="2 3"/>`;
    if (q.Dr !== null) s += `<line x1="${F.X(rhKm(q.from))}" x2="${F.X(rhKm(q.to))}" y1="${F.Y(q.Dr)}" y2="${F.Y(q.Dr)}" stroke="var(--accent)" stroke-width="2"/><text x="${(F.X(rhKm(q.from)) + F.X(rhKm(q.to))) / 2}" y="${F.Y(q.Dr) - 5}" text-anchor="middle" style="font-size:10px;fill:var(--accent)">${k + 1}: ${f(q.Dr, 2)}</text>`; });
  if (d.Dd) s += `<line x1="${F.m.l}" x2="${F.m.l + F.pw}" y1="${F.Y(d.Dd)}" y2="${F.Y(d.Dd)}" stroke="var(--good)" stroke-dasharray="6 3"/><text x="${F.m.l + F.pw - 4}" y="${F.Y(d.Dd) + 12}" text-anchor="end" style="font-size:10px;fill:var(--good)">design deflection ${f(d.Dd, 2)} mm</text>`;
  s += `<path d="${path(d.chain.map((p) => [F.X(rhKm(p.x)), F.Y(p.v)]))}" fill="none" stroke="var(--s1)" stroke-width="1.5"/>`;
  d.chain.forEach((p) => { s += dot(F.X(rhKm(p.x)), F.Y(p.v), p.excl ? 'var(--crit)' : 'var(--s1)', `${rhCh(p.x)} (${p.wp}): <b>${f(p.v, 2)}</b> mm${p.excl ? ' (special treatment, not in the statistics)' : ''}`, 3); });
  return `<div class="legend"><span><i style="border-color:var(--s1)"></i>Larger wheelpath deflection</span><span><i style="border-color:var(--accent)"></i>Representative (mean + 1.3 s)</span>${d.Dd ? '<span><i class="dash" style="border-color:var(--good)"></i>Design deflection</span>' : ''}</div>${s}${F.close}`;
}
function rhCusum(small) {
  const d = R.rehab; if (!d.ok || (d.z || []).length < 3) return '';
  const pts = d.z.map((p) => [rhKm(p.x), p.z]), ys = pts.map((p) => p[1]), pad = (Math.max(...ys) - Math.min(...ys)) * 0.1 || 0.1;
  return lineChart({ label: 'Cumulative sum of deviations from the mean deflection', x: [pts[0][0], pts[pts.length - 1][0]], y: [Math.min(...ys) - pad, Math.max(...ys) + pad], xl: 'Chainage (km)', yl: 'Cumulative sum (mm)', xd: 1, yd: 1, small: true,
    series: [{ pts, color: 'var(--s2)', marks: false }],
    extra: (F) => d.sections.slice(1).map((q) => `<line x1="${F.X(rhKm(q.from))}" x2="${F.X(rhKm(q.from))}" y1="${F.m.t}" y2="${F.m.t + F.ph}" stroke="var(--ink)" stroke-opacity="0.5" stroke-dasharray="2 3"/>`).join('') });
}
function rhCalibChart(small) {
  const d = R.rehab, c = d.calib; if (!d.ok || !c.ok) return `<p class="sub">${esc((c && c.warnings && c.warnings[0]) || 'Enter the rut depth at the deflection points to calibrate the critical deflection.')}</p>`;
  const P = d.pts.filter((p) => p.rut !== null && !p.excl), xmax = Math.max(...P.map((p) => p.d), c.Dc || 0) * 1.1, ymax = Math.max(...P.map((p) => p.rut), c.critRut) * 1.15;
  const line = (off) => [[0, c.a + off], [xmax, c.a + off + c.b * xmax]];
  return lineChart({ label: 'Rut depth against deflection', x: [0, Math.ceil(xmax * 10) / 10], y: [0, Math.ceil(ymax / 5) * 5], xl: 'Deflection (mm)', yl: 'Rut depth (mm)', xd: 1, yd: 0, small,
    series: [{ name: `Best fit (r = ${f(c.r, 2)})`, pts: line(0), color: 'var(--s1)', marks: false }, { name: '90% confidence limit', pts: line(c.off), color: 'var(--s1)', dash: true, marks: false },
      { pts: P.map((p) => [p.d, p.rut]), color: 'var(--s2)', line: false, tips: P.map((p) => `${rhCh(p.ch)} ${p.wp}: deflection ${f(p.d, 2)} mm, rut ${f(p.rut, 0)} mm`) }],
    extra: (F) => `<line x1="${F.m.l}" x2="${F.m.l + F.pw}" y1="${F.Y(c.critRut)}" y2="${F.Y(c.critRut)}" stroke="var(--crit)" stroke-dasharray="5 3"/><text x="${F.m.l + 4}" y="${F.Y(c.critRut) - 4}" style="font-size:10px;fill:var(--crit)">critical rut ${c.critRut} mm</text>`
      + (c.Dc ? `<line x1="${F.X(c.Dc)}" x2="${F.X(c.Dc)}" y1="${F.Y(c.critRut)}" y2="${F.m.t + F.ph}" stroke="var(--accent)" stroke-width="1.5"/><text x="${F.X(c.Dc) + 4}" y="${F.m.t + F.ph - 6}" style="font-size:10px;fill:var(--accent)">critical deflection ${f(c.Dc, 2)} mm</text>` : '') });
}
function rhCritChart(small) {
  const d = R.rehab; if (!d.ok || !d.hasCrit) return '<p class="sub">The deflection–traffic criterion appears when the critical deflection, the traffic to date and the future traffic are known.</p>';
  const secs = d.sections.filter((q) => q.capacity), Ns = [d.N0, d.N0 + d.Nf, ...secs.map((q) => q.capacity)].filter((v) => v > 0);
  const x0 = Math.floor(LOG(Math.min(...Ns, 0.1)) - 0.2), x1 = Math.ceil(LOG(Math.max(...Ns, 10)) + 0.1), D = (N) => GR.critD(d.Dc, d.N0, d.beta, N);
  const y0 = LOG(0.1), y1 = LOG(3);
  const xt = []; for (let k = x0; k <= x1; k++) [1, 2, 5].forEach((m) => { const v = k + LOG(m); if (v <= x1 + 1e-9) xt.push([v, String(+(m * 10 ** k).toPrecision(2))]); });
  const yt = [0.1, 0.2, 0.4, 0.6, 1, 2, 3].map((v) => [LOG(v), String(v)]);
  const F = frame({ x: [x0, x1], y: [y0, y1], xl: 'Traffic (million esa, log scale)', yl: 'Deflection (mm, log scale)', w: small ? 520 : 600, h: small ? 300 : 340, xTicks: xt, yTicks: yt, xGrid: true });
  let s = F.open('Deflection criterion calibrated to the road');
  const L = [[x0, LOG(D(10 ** x0))], [x1, LOG(D(10 ** x1))]];
  s += `<path d="${path(L.map(([a, b]) => [F.X(a), F.Y(b)]))}" fill="none" stroke="var(--s1)" stroke-width="2" clip-path="url(#${F.clipId})"/>`;
  const mark = (N, Dv, col, tip, lbl) => `<line x1="${F.X(LOG(N))}" x2="${F.X(LOG(N))}" y1="${F.Y(LOG(Dv))}" y2="${F.m.t + F.ph}" stroke="${col}" stroke-dasharray="3 3"/>${dot(F.X(LOG(N)), F.Y(LOG(Dv)), col, tip, 4)}${lbl ? `<text x="${F.X(LOG(N)) + 6}" y="${F.Y(LOG(Dv)) - 6}" style="font-size:10px;fill:${col}">${lbl}</text>` : ''}`;
  s += mark(d.N0, d.Dc, 'var(--ink)', `Traffic to date ${f(d.N0, 2)} msa at the critical deflection ${f(d.Dc, 2)} mm`, 'traffic to date');
  s += mark(d.N0 + d.Nf, d.Dd, 'var(--good)', `Traffic after overlay ${f(d.N0 + d.Nf, 2)} msa: design deflection <b>${f(d.Dd, 2)}</b> mm`, 'design');
  secs.forEach((q) => { if (q.capacity > 10 ** x0 && q.capacity < 10 ** x1) s += dot(F.X(LOG(q.capacity)), F.Y(LOG(q.Dr)), 'var(--accent)', `Section ${q.i + 1}: Dr ${f(q.Dr, 2)} mm carries ${f(q.capacity, 2)} msa in total`, 3.5); });
  return `<div class="legend"><span><i style="border-color:var(--s1)"></i>Criterion through the traffic to date (slope ${f(d.beta, 4)})</span><span><i class="dot" style="background:var(--accent)"></i>Sections</span></div>${s}${F.close}`;
}

/* ---------- condition survey page ---------- */
function rhBlocksTable() {
  const P = 'rehab.blocks', ex = { '': '—', ...GR.EXTENT };
  const rows = S.rehab.blocks.map((b, j) => `<tr><td>${cell(`${P}.${j}.ch`, 'tag')}</td><td>${tsel(`${P}.${j}.ctype`, { '': '—', ...GR.CRACK_TYPES }, b.ctype, 'Crack type')}</td><td>${tsel(`${P}.${j}.ci`, { '': '—', ...GR.INTENSITY }, b.ci, 'Crack intensity')}</td>
    <td>${tsel(`${P}.${j}.pos`, { '': '—', ...GR.POSITION }, b.pos, 'Crack position')}</td><td>${tsel(`${P}.${j}.cw`, { '': '—', ...GR.WIDTH }, b.cw, 'Crack width')}</td><td>${tsel(`${P}.${j}.cx`, ex, b.cx, 'Crack extent')}</td>
    <td>${cell(`${P}.${j}.rut`)}</td><td style="text-align:center"><input type="checkbox" data-act="set" data-key="${P}.${j}.shove" ${b.shove ? 'checked' : ''} aria-label="Shoving"></td>
    <td>${tsel(`${P}.${j}.pot`, ex, b.pot, 'Potholes and patching')}</td><td>${tsel(`${P}.${j}.bleed`, ex, b.bleed, 'Bleeding')}</td><td>${tsel(`${P}.${j}.fret`, ex, b.fret, 'Fretting')}</td><td>${tsel(`${P}.${j}.stone`, ex, b.stone, 'Loss of stone')}</td>
    <td>${tsel(`${P}.${j}.edge`, { '': '—', F: 'F: over 150 mm wide', S: 'S: step over 50 mm' }, b.edge, 'Edge failure')}</td><td>${tsel(`${P}.${j}.edgeX`, ex, b.edgeX, 'Edge extent')}</td>
    <td style="text-align:center"><input type="checkbox" data-act="set" data-key="${P}.${j}.drain" ${b.drain ? 'checked' : ''} aria-label="Drainage problem"></td><td><button class="rowx" data-act="rhdelblk" data-i="${j}" aria-label="Remove block">×</button></td></tr>`).join('');
  return `<div class="tbl-wrap"><table>${thr(['Block start', 'Crack type', 'Intensity', 'Position', 'Width', 'Extent', 'Rut (mm)', 'Shoving', 'Potholes / patches', 'Bleeding', 'Fretting', 'Loss of stone', 'Edge', 'Edge extent', 'Drainage', ''])}<tbody>${rows}</tbody></table></div>`;
}
function rhSurvOut() {
  const s = R.rehab && R.rehab.ok ? R.rehab.surv : null;
  if (!s || !s.n) return '<p class="sub">Enter the survey blocks.</p>';
  const tiles = `<div class="results">${tile('Surveyed', f(s.len / 1000, 2), 'km', `${s.n} blocks`)}${tile('Cracked', f(s.crack, 0), '% of area', `max. intensity ${s.maxCi}`)}${tile('Intensity 3 or more', f(s.crack3, 0), '% of area', 'patch before overlay')}${s.rut ? `${tile('Rut depth', f(s.rut.mean, 1), 'mm', `90th pct. ${f(s.rut.p90, 0)}, max. ${f(s.rut.max, 0)}`)}${tile(`Over ${s.rut.crit} mm`, f(s.rut.overPct, 0), '% of blocks', `${s.shove} with shoving`)}` : ''}</div>`;
  const loc = s.local.length ? `<div class="tbl-wrap"><table>${thr(['<Localised defect', 'Extent (% of length)', `<Treatment (ORN 18 Table ${S.rehab.surf === 'seal' ? 6 : 7})`])}<tbody>${s.local.map((l) => `<tr><td style="text-align:left">${esc(l.label)}</td><td class="num">${f(l.pct, l.pct < 1 ? 1 : 0)}</td><td style="text-align:left;white-space:normal">${esc(l.treat)}</td></tr>`).join('')}</tbody></table></div>` : '';
  return tiles + loc;
}
function renderRhSurvey() {
  const H = S.rehab, P = 'rehab';
  return `<div class="sheet"><h2>Road</h2><p class="sub">Pavement evaluation of a bitumen-surfaced road to TRL Overseas Road Note 18 (1999): condition survey, deflection survey, causes of deterioration and the maintenance or strengthening needed. Survey after the wettest period of the year, when the pavement is weakest (paras 7.1, 9.12).</p>
      <div class="fields">${field('Road / section', `${P}.road`, { wide: true })}${sel(`${P}.surf`, { asphalt: 'Asphalt surfacing', seal: 'Thin bituminous seal (surface dressing)' }, H.surf, 'Existing surfacing', true)}${sel(`${P}.overlay`, { orig: 'Original surfacing', overlay: 'Overlay or reseal' }, H.overlay, 'Surfacing history')}
        ${field('Carriageway width', `${P}.width`, { num: 1, unit: 'm' })}${sel(`${P}.block`, { 10: '10 m', 20: '20 m', 50: '50 m', 100: '100 m' }, H.block, 'Block length')}${field('Critical rut depth', `${P}.critRut`, { num: 1, unit: 'mm', ph: H.surf === 'seal' ? '15 (thin seal)' : '10 (asphalt)' })}${field('Survey date', `${P}.date`, { ph: 'dd/mm/yyyy' })}</div></div>
    <div class="sheet"><h2>Detailed condition survey</h2><p class="sub">One row per block (Figure 4.1). Cracks: type L longitudinal, T transverse, B block, C crocodile, P parabolic; intensity 0–5; position V vergeside, O offside wheelpath, CW carriageway; width 1–4; extent 1 (&lt;10%), 2 (10–50%), 3 (&gt;50%) of the block (Table 3). Rut depth with a 2 m straight-edge in the worse wheelpath; tick shoving where it occurs (para 4.22).</p>
      ${rhBlocksTable()}<div class="btns"><button class="btn" data-act="rhaddblk">Add block</button></div></div>
    <div class="sheet"><h2>Survey summary</h2><div id="rhSurv">${rhSurvOut()}</div><div id="rhPerf" style="max-width:640px">${rhPerfChart()}</div></div>`;
}

/* ---------- deflection page ---------- */
function rhPointsTable() {
  const H = S.rehab, P = 'rehab.points', dial = H.entry !== 'defl', o = { ratio: H.ratio, load: H.load, tcoef: H.tcoef, tstd: H.tstd, entry: H.entry };
  const rows = H.points.map((p, j) => { const r = GR.beam(p, o);
    return `<tr><td>${cell(`${P}.${j}.ch`, 'tag')}</td><td>${tsel(`${P}.${j}.wp`, { V: 'V', O: 'O' }, p.wp, 'Wheelpath')}</td>
      ${dial ? `<td>${cell(`${P}.${j}.r0`)}</td><td>${cell(`${P}.${j}.rmax`)}</td><td>${cell(`${P}.${j}.rf`)}</td><td>${cell(`${P}.${j}.r0b`)}</td><td>${cell(`${P}.${j}.rmaxb`)}</td><td>${cell(`${P}.${j}.rfb`)}</td>` : `<td>${cell(`${P}.${j}.rmax`)}</td><td>${cell(`${P}.${j}.rmaxb`)}</td>`}
      <td>${cell(`${P}.${j}.T`)}</td><td>${cell(`${P}.${j}.rut`)}</td><td style="text-align:center"><input type="checkbox" data-act="set" data-key="${P}.${j}.excl" ${p.excl ? 'checked' : ''} aria-label="Special treatment"></td>
      <td class="calc" id="rhd${j}">${r.ok ? f(r.d, 2) : '—'}</td><td id="rhw${j}">${r.ok && r.warnings.length ? `<span class="unit" title="${esc(r.warnings.join(' '))}">${r.rep && !r.rep.ok ? 'repeat' : ''}${r.plastic ? ' plastic flow' : ''}</span>` : ''}</td><td><button class="rowx" data-act="rhdelpt" data-i="${j}" aria-label="Remove point">×</button></td></tr>`; }).join('');
  const head = dial ? ['Chainage', 'Wheel- path', 'Test 1 initial', 'Test 1 max.', 'Test 1 final', 'Test 2 initial', 'Test 2 max.', 'Test 2 final'] : ['Chainage', 'Wheel- path', 'Deflection test 1 (mm)', 'Deflection test 2 (mm)'];
  return `<div class="tbl-wrap"><table>${thr([...head, 'Surface temp. (°C)', 'Rut (mm)', 'Special treatment', 'Deflection (mm)', '', ''])}<tbody>${rows}</tbody></table></div>`;
}
function rhSecTable() {
  const d = R.rehab; if (!d.ok || !d.chain.length) return '';
  return `<div class="tbl-wrap"><table>${thr(['Section', 'From', 'To', 'Length (m)', 'Points', 'Mean (mm)', 'Std. dev. (mm)', 'CoV', '<Homogeneity', 'Representative Dr (mm)'])}<tbody>${d.sections.map((q) => `<tr><td class="num">${q.i + 1}</td><td class="num">${rhCh(q.from)}</td><td class="num">${rhCh(q.to)}</td><td class="num">${f(q.len, 0)}</td><td class="num">${q.n}${q.excluded ? ` (+${q.excluded})` : ''}</td><td class="num">${f(q.mean, 3)}</td><td class="num">${f(q.sd, 3)}</td><td class="num">${f(q.cov, 2)}</td><td style="text-align:left">${q.homog}</td><td class="num"><b>${f(q.Dr, 2)}</b></td></tr>`).join('')}</tbody></table></div>
    <p class="sub">Deflections normalised to the 62.3 kN standard axle${nn(S.rehab.tcoef) ? ` and corrected to ${S.rehab.tstd || 35} °C` : ''}; the larger wheelpath value at each chainage. Sections by the cumulative sum method; homogeneity good below CoV 0.2, moderate to 0.3, poor above. Dr = mean + 1.3 × standard deviation (90th percentile, Appendix D); points marked for special treatment are left out.</p>`;
}
function rhCalibOut() {
  const d = R.rehab, c = d.ok ? d.calib : null; if (!c || !c.ok) return '';
  return `<div class="results">${tile('Points', c.n, '', 'rut and deflection')}${tile('Correlation r', f(c.r, 2), '', c.sig ? 'significant at 5%' : 'not significant')}${tile('Best fit', `${f(c.a, 1)} + ${f(c.b, 1)} D`, 'mm', `s = ${f(c.s, 2)} mm`)}${tile('Critical rut', c.critRut, 'mm', S.rehab.surf === 'seal' ? 'thin seal' : 'asphalt')}${tile('Critical deflection', c.Dc ? f(c.Dc, 2) : '—', 'mm', '90% confidence limit', true)}</div>${notes(c.warnings)}`;
}
function renderRhDefl() {
  const H = S.rehab, P = 'rehab';
  return `<div class="sheet"><h2>Deflection beam</h2><p class="sub">Benkelman beam under the dual rear wheels of a lorry with a 6350 kg rear axle (62.3 kN), tyres 8.25 × 20 at 585 kPa, in both wheelpaths at 50 or 100 m (Appendices C and D). The transient deflection is the mean of the loading and recovery deflections; two tests at each point within the Table C1 limits. Deflections at other axle loads are scaled to 62.3 kN (para 7.3).</p>
      <div class="fields">${sel(`${P}.entry`, { dial: 'Dial gauge readings (mm)', defl: 'Deflections (mm)' }, H.entry, 'Readings entered as', true)}${H.entry === 'defl' ? '' : field('Beam ratio', `${P}.ratio`, { num: 1, ph: '2 (tip arm : gauge arm)' })}${field('Rear axle load', `${P}.load`, { num: 1, unit: 'kN', ph: '62.3' })}
        ${field('Temperature coefficient', `${P}.tcoef`, { num: 1, unit: 'per °C', ph: 'from a project study' })}${field('Standard temperature', `${P}.tstd`, { num: 1, unit: '°C', ph: '35 at 40 mm' })}${field('Section breaks', `${P}.breaks`, { wide: true, ph: 'e.g. 6+750, 7+400 (blank: automatic)' })}${field('Min. points per section', `${P}.minPts`, { num: 1, ph: '3' })}</div>
      <p class="sub">The temperature correction is d₃₅ = d × (1 + k (35 − T)), with k from the change in deflection on test points from early morning to midday (Appendix C); leave it blank for old, age-hardened or thin surfacings, which need little or no correction.</p></div>
    <div class="sheet"><h2>Readings</h2>${rhPointsTable()}<div class="btns"><button class="btn" data-act="rhaddpt">Add point</button><button class="btn" data-act="rhaddpair">Add chainage (both wheelpaths)</button></div></div>
    <div class="sheet"><h2>Homogeneous sections</h2><div id="rhProf" style="max-width:640px">${rhProfile()}</div><div id="rhSec">${rhSecTable()}</div><div id="rhCus" style="max-width:560px">${rhCusum()}</div><div id="rhDwarn">${R.rehab.ok ? notes(R.rehab.warnings.filter((w) => /\+/.test(w))) : ''}</div></div>
    <div class="sheet"><h2>Rut depth against deflection</h2><p class="sub">Para 9.12 and Figure 9.1: the critical deflection is where the 90% confidence limit reaches the critical rut depth (10 mm for asphalt surfacings, 15 mm for thin seals). Rut depths are entered against the deflection points.</p><div id="rhCal">${rhCalibOut()}</div><div id="rhCalC" style="max-width:560px">${rhCalibChart()}</div></div>`;
}

/* ---------- design page ---------- */
function rhLayersTable() {
  const P = 'rehab.layers';
  const rows = S.rehab.layers.map((L, j) => `<tr><td>${tsel(`${P}.${j}.type`, Object.fromEntries(Object.entries(GR.EXIST_TYPES).map(([k, t]) => [k, t.label])), L.type, 'Layer')}</td><td>${cell(`${P}.${j}.D`)}</td><td>${cell(`${P}.${j}.a`)}</td><td>${cell(`${P}.${j}.m`)}</td><td><button class="rowx" data-act="rhdellay" data-i="${j}" aria-label="Remove layer">×</button></td></tr>`).join('');
  return `<div class="tbl-wrap"><table>${thr(['<Existing layer', 'Thickness (mm)', 'Layer coefficient a', 'Drainage m', ''])}<tbody>${rows}</tbody></table></div>`;
}
function rhAction(q) {
  const A = q.adopt, t = q.diag.ok ? q.diag.treat : null, out = [];
  if (t && t.flags.redesign) out.push('Regard the sub-base as subgrade and redesign the pavement (Pavement design tab).');
  const structural = q.diag.ok && /^(base_|subbase_|wheel_loads|inapprop_surf|poor_surf|croc|slip_general)/.test(q.diag.key);
  if (structural && t) out.push(`${t.remedial}${t.surfacing && t.surfacing !== '—' ? `; then ${t.surfacing.charAt(0).toLowerCase() + t.surfacing.slice(1)}` : ''}.`);
  if (A.recon) out.push(`An overlay of ${A.T} mm is beyond eq. 3 (40–150 mm): reconstruct, or strengthen with a new roadbase layer designed on the Pavement design tab.`);
  else if (A.strengthen) {
    const st = []; if (A.patch > 0) st.push(`patch the areas with crack intensity 3 or more (about ${f(A.patch, 0)}% of the area) and seal wide cracks (para 9.16)`);
    if (q.surv.rut && q.surv.rut.p90 >= 10) st.push('lay a regulating course in the ruts');
    st.push(`${st.length ? 'then ' : ''}lay a ${A.T} mm dense bituminous strengthening overlay${A.governs === 'minimum' ? ' (minimum thickness)' : ` (${A.governs === 'defl' ? 'deflection approach' : 'structural approach'})`}`);
    const t2 = st.join('; '); out.push(`${t2.charAt(0).toUpperCase()}${t2.slice(1)}.`);
  }
  else if (t && !structural) out.push(`${t.remedial ? `${t.remedial}. ` : ''}${t.surfacing ? `New surfacing: ${t.surfacing.charAt(0).toLowerCase() + t.surfacing.slice(1)}.` : ''}`);
  if (!A.strengthen && !structural) out.push('No strengthening is needed for the design traffic.');
  if (t && t.flags.check && !A.strengthen) out.push('Where the cracking is extensive check whether the road needs strengthening.');
  q.surv.n && q.surv.local.forEach((l) => out.push(`${l.label} (${f(l.pct, l.pct < 1 ? 1 : 0)}%): ${l.treat.charAt(0).toLowerCase() + l.treat.slice(1)}.`));
  return out.filter((x) => x.trim());
}
function rhDiagCard(q, k) {
  const P = `rehab.diag.${k}`, u = S.rehab.diag[k] || {}, auto = q.auto, d = q.diag;
  const modeAuto = auto.mode ? GR.MODES[auto.mode] : 'none found in the survey';
  let s = `<div class="fields">${sel(`${P}.mode`, { '': `Auto: ${modeAuto}`, ...GR.MODES, none: 'No rutting or cracking (surface defects only)' }, u.mode || '', 'Initial form of deterioration', true)}</div>`;
  const keys = d.path.map((p) => p[0]).filter((x) => x !== 'mode' && x !== 'surf'); if (!d.ok && d.need && d.need !== 'mode') keys.push(d.need);
  if (keys.length) s += `<div class="fields">${keys.map((key) => { const opts = GR.OPTS[key] ? { '': auto[key] ? `Auto: ${GR.OPTS[key][auto[key]] || auto[key]}` : 'Choose', ...GR.OPTS[key] } : yesNo(auto[key]); return `<div class="field wide"><label for="f-${P}.${key}">${esc(GR.Q[key])}</label><select id="f-${P}.${key}" data-act="set" data-key="${P}.${key}">${Object.entries(opts).map(([v, n]) => `<option value="${v}" ${String(v) === String(u[key] || '') ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>`; }).join('')}</div>`;
  if (d.ok) s += `<p><b>Initial deterioration</b> (ORN 18 Figure ${d.fig}): the result of ${esc(d.cause)}.</p>${d.treat ? `<div class="tbl-wrap"><table>${thr(['<Primary failure', '<Remedial treatment', '<New surfacing', '<Comments'])}<tbody><tr>${[d.treat.failure, d.treat.remedial, d.treat.surfacing, d.treat.comment].map((x) => `<td style="text-align:left;white-space:normal">${esc(x || '—')}</td>`).join('')}</tr></tbody></table></div><p class="sub">ORN 18 Table ${S.rehab.surf === 'seal' ? 10 : 11}.${/note 3/.test(d.treat.surfacing) ? ' ' + esc(GR.NOTE3) : ''}</p>` : ''}`;
  else if (u.mode === 'none' || (!u.mode && !auto.mode)) s += '<p class="sub">No predominant rutting or cracking: treat the localised defects below.</p>';
  else s += '<p class="sub">Answer the questions (from the cores, trial pits and DCP tests) to find the cause (Figures 8.1–8.8).</p>';
  return s;
}
function rhDesignTable() {
  const d = R.rehab; if (!R.rehabHas) return '';
  return `<div class="tbl-wrap"><table>${thr(['Section', 'Length (m)', 'Dr (mm)', 'Capacity (msa)', 'Remaining (msa)', 'Overlay eq. 3 (mm)', 'SN required', 'SNC', 'Overlay by SN (mm)', 'Adopted (mm)'])}<tbody>${d.sections.map((q) => { const st = q.struct;
    return `<tr><td class="num">${q.i + 1}: ${rhCh(q.from)}–${rhCh(q.to)}</td><td class="num">${f(q.len, 0)}</td><td class="num">${q.Dr != null ? f(q.Dr, 2) : '—'}</td><td class="num">${q.capacity ? f(q.capacity, 2) : '—'}</td><td class="num">${q.remaining !== undefined ? (q.remaining < 0 ? 'exceeded' : f(q.remaining, 2)) : '—'}</td><td class="num">${q.TdeflRaw !== undefined ? (q.TdeflRaw > 0 ? f(q.TdeflRaw, 0) : 'none') : '—'}</td>
      <td class="num">${st ? f(st.SNf, 2) : '—'}</td><td class="num">${st && st.SNC !== null ? f(st.SNC, 2) : '—'}</td><td class="num">${st ? (st.ol > 0 ? f(st.ol, 0) : 'none') : '—'}</td><td class="num"><b>${q.adopt.strengthen ? q.adopt.T : '—'}</b></td></tr>`; }).join('')}</tbody></table></div>
    <p class="sub">Capacity = total traffic the section carries from construction on the calibrated criterion; remaining = capacity − traffic to date (para 9.13). Overlay T = (0.036 + 0.818 Dr − Dd) / (0.0027 Dr), Dd the design deflection (eq. 3). Existing SN = 0.0394 Σ a·d·m (eq. 1), SNC = SN + 3.51 log CBR − 0.85 (log CBR)² − 1.43 (eq. 2); SN required by AASHTO 1993 for the future traffic on the in situ subgrade CBR (${S.pave.design.R || 90}% reliability, S0 ${S.pave.design.S0 || 0.45}); overlay by SN = (SNf − SNeff) / (0.0394 × ${f(d.aOl, 2)}). Adopted: ${esc(RH_BASIS[S.rehab.basis] || RH_BASIS.auto).toLowerCase()}, at least 40 mm, rounded up to 5 mm.</p>`;
}
function rhConsistency() {
  const d = R.rehab; if (!R.rehabHas) return '';
  const q = d.sections.find((x) => x.struct); if (!q || !(d.N0 > 0)) return '';
  const st = q.struct, sound = d.sections.filter((x) => x.struct && x.surv.n && x.surv.crack3 < 5 && (!x.surv.rut || x.surv.rut.over === 0));
  return sound.length && st.cap < d.N0 ? `<p class="note info">By AASHTO 1993 the existing structure (SN ${f(st.SNeff, 2)}) would carry only ${f(st.cap, 2)} msa, yet the road has carried ${f(d.N0, 2)} msa and ${sound.map((x) => `section ${x.i + 1}`).join(', ')} ${sound.length > 1 ? 'are' : 'is'} still sound: the structural approach is conservative for this road (ORN 18 para 9.9), so the calibrated deflection approach is preferred.</p>` : '';
}
function rhQuant() {
  const d = R.rehab; if (!R.rehabHas || !nn(S.rehab.width)) return '';
  const rows = d.sections.filter((q) => q.qty), tot = rows.reduce((s, q) => ({ ol: s.ol + q.qty.overlayT, pa: s.pa + q.qty.patch }), { ol: 0, pa: 0 });
  return `<div class="tbl-wrap"><table>${thr(['Section', 'Area (m²)', 'Overlay (mm)', 'Asphalt (t)', 'Patching (m², est.)'])}<tbody>${rows.map((q) => `<tr><td class="num">${q.i + 1}</td><td class="num">${f(q.qty.area, 0)}</td><td class="num">${q.adopt.T || '—'}</td><td class="num">${q.qty.overlayT ? f(q.qty.overlayT, 0) : '—'}</td><td class="num">${q.qty.patch ? f(q.qty.patch, 0) : '—'}</td></tr>`).join('')}
    <tr><td style="text-align:left"><b>Total</b></td><td></td><td></td><td class="num"><b>${f(tot.ol, 0)}</b></td><td class="num"><b>${f(tot.pa, 0)}</b></td></tr></tbody></table></div>
    <p class="sub">Carriageway width ${esc(S.rehab.width)} m; compacted density ${f(R.rhDensity, 3)} Mg/m³ (${R.mixHas && nn(S.rehab.density) === null ? 'Marshall density from the Asphalt mix tab' : nn(S.rehab.density) !== null ? 'entered' : 'typical'}). Patching is estimated from the extent of cracking of intensity 3 or more; regulating course is extra.</p>`;
}
function rhDesignOut() {
  const d = R.rehab; if (!d.ok) return notes(d.warnings || []);
  const tiles = `<div class="results">${tile('Traffic to date', d.N0 ? f(d.N0, 2) : '—', 'msa', 'since construction')}${tile('Future traffic', d.Nf ? f(d.Nf, 2) : '—', 'msa', R.rhNfFrom || 'enter')}${tile('Critical deflection', d.Dc ? f(d.Dc, 2) : '—', 'mm', d.DcFrom || '')}${tile('Design deflection', d.Dd ? f(d.Dd, 2) : '—', 'mm', 'after overlay', true)}${tile('Existing SN', d.SNeff !== null ? f(d.SNeff, 2) : '—', '', 'eq. 1')}</div>`;
  return `${tiles}${rhDesignTable()}${rhConsistency()}${notes(d.warnings.filter((w) => !/\+/.test(w)))}`;
}
function rhSections() {
  const d = R.rehab; if (!R.rehabHas) return '';
  return d.sections.map((q, k) => `<div class="sheet"><h2>Section ${k + 1}: ${rhCh(q.from)} to ${rhCh(q.to)}</h2>
    <p class="sub">${q.Dr != null ? `Dr ${f(q.Dr, 2)} mm (CoV ${f(q.cov, 2)}). ` : ''}${q.surv.n ? `Survey: cracking ${f(q.surv.crack, 0)}% of the area${q.surv.ctype ? `, mostly ${GR.CRACK_TYPES[q.surv.ctype].toLowerCase()}` : ''}${q.surv.pos ? ` (${GR.POSITION[q.surv.pos].toLowerCase()})` : ''}, intensity 3 or more ${f(q.surv.crack3, 0)}%${q.surv.rut ? `; rut depth mean ${f(q.surv.rut.mean, 1)} mm, 90th percentile ${f(q.surv.rut.p90, 0)} mm${q.surv.shove ? `, shoving in ${q.surv.shove} blocks` : ''}` : ''}.` : 'No survey blocks in this section.'}${q.struct ? ` Subgrade CBR ${f(q.struct.cbr, 0)}% (${q.struct.cbrFrom}${q.struct.n ? `, 10th percentile of ${q.struct.n}` : ''}).` : ''}</p>
    ${rhDiagCard(q, k)}<div class="verdict" style="margin-top:10px"><b>Treatment:</b> ${rhAction(q).map(esc).join(' ')}</div>${q.warn.length ? notes(q.warn) : ''}</div>`).join('');
}
function renderRhDesign() {
  const H = S.rehab, P = 'rehab', st = R.dcpStats || [];
  const bands = Object.fromEntries(st.map((b, k) => [k, `${b.name} (${b.n} points)`]));
  return `<div class="sheet"><h2>Traffic and criterion</h2><div class="fields">${field('Traffic to date', `${P}.N0`, { num: 1, unit: 'msa', ph: 'since construction' })}${field('Future design traffic', `${P}.Nf`, { num: 1, unit: 'msa', ph: R.paveT && R.paveT.ok ? `${f(R.paveT.msa, 2)} from pavement` : 'msa' })}
      ${field('Critical deflection', `${P}.Dc`, { num: 1, unit: 'mm', ph: R.rehab.calib && R.rehab.calib.Dc ? `${f(R.rehab.calib.Dc, 2)} calibrated` : 'calibrated or entered' })}${field('Criterion slope', `${P}.beta`, { num: 1, ph: '−0.2438' })}${sel(`${P}.basis`, RH_BASIS, H.basis, 'Design basis', true)}</div>
      <p class="sub">The criterion is a line through the traffic to date at the critical deflection, parallel to an established criterion (Figure 9.1). The default slope is that of the Asphalt Institute MS-17 (1983) curve cited in para 9.11; use a local criterion where one has been established.</p></div>
    <div class="sheet"><h2>Existing pavement</h2><p class="sub">Layer thicknesses from the DCP tests and trial pits (paras 7.9–7.13, Appendix G). Coefficients for the condition of each layer (AASHTO 1993 Part III, Table 5.2); blank uses the typical value for the type.</p>${rhLayersTable()}<div class="btns"><button class="btn" data-act="rhaddlay">Add layer</button></div>
      <div class="fields">${sel(`${P}.cbrSrc`, { dcp: 'DCP survey band (10th percentile in each section)', manual: 'Entered' }, H.cbrSrc, 'In situ subgrade CBR', true)}${H.cbrSrc === 'dcp' ? (st.length ? sel(`${P}.band`, bands, rehabBand(), 'DCP band') : '<p class="sub">No DCP survey: enter the CBR.</p>') : field('Subgrade CBR', `${P}.cbr`, { num: 1, unit: '%' })}
        ${field('Overlay coefficient', `${P}.aOl`, { num: 1, ph: '0.44 (dense asphalt)' })}${field('Overlay density', `${P}.density`, { num: 1, unit: 'Mg/m³', ph: f(R.rhDensity, 3) })}</div></div>
    <div class="sheet"><h2>Design by section</h2><div id="rhDes">${rhDesignOut()}</div><div id="rhCrit" style="max-width:640px">${rhCritChart()}</div></div>
    <div id="rhSecs">${rhSections()}</div>
    <div class="sheet"><h2>Quantities</h2><div id="rhQty">${rhQuant() || '<p class="sub">Enter the carriageway width on the Condition survey page.</p>'}</div></div>`;
}

function renderRehab() {
  const sub = S.rehab.sub || 'survey';
  const nav = `<div class="chips" role="tablist" aria-label="Rehabilitation">${RH_SUBS.map(([k, n]) => `<button class="chip" data-act="rhsub" data-k="${k}" aria-pressed="${k === sub}">${n}</button>`).join('')}</div>`;
  return `<section class="panel">${nav}${sub === 'defl' ? renderRhDefl() : sub === 'design' ? renderRhDesign() : renderRhSurvey()}</section>`;
}
function refreshRehab() {
  const set = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; }, sub = S.rehab.sub || 'survey';
  if (sub === 'survey') { set('rhSurv', rhSurvOut()); set('rhPerf', rhPerfChart()); }
  else if (sub === 'defl') {
    const H = S.rehab, o = { ratio: H.ratio, load: H.load, tcoef: H.tcoef, tstd: H.tstd, entry: H.entry };
    H.points.forEach((p, j) => { const r = GR.beam(p, o); set('rhd' + j, r.ok ? f(r.d, 2) : '—'); set('rhw' + j, r.ok && r.warnings.length ? `<span class="unit" title="${esc(r.warnings.join(' '))}">${r.rep && !r.rep.ok ? 'repeat' : ''}${r.plastic ? ' plastic flow' : ''}</span>` : ''); });
    set('rhProf', rhProfile()); set('rhSec', rhSecTable()); set('rhCus', rhCusum()); set('rhCal', rhCalibOut()); set('rhCalC', rhCalibChart()); set('rhDwarn', R.rehab.ok ? notes(R.rehab.warnings.filter((w) => /\+/.test(w))) : '');
  } else { set('rhDes', rhDesignOut()); set('rhCrit', rhCritChart()); set('rhSecs', rhSections()); set('rhQty', rhQuant() || '<p class="sub">Enter the carriageway width on the Condition survey page.</p>'); }
}
function rehabClick(a, btn, i) {
  const H = S.rehab, L = nn(H.block) || 100;
  switch (a) {
    case 'rhsub': H.sub = btn.dataset.k; return true;
    case 'rhaddblk': { const last = H.blocks.length ? GR.chp(H.blocks[H.blocks.length - 1].ch) : null; H.blocks.push(rhBlock({ ch: last !== null ? String(last + L) : '' })); return true; }
    case 'rhdelblk': H.blocks.splice(i, 1); return true;
    case 'rhaddpt': { const last = H.points[H.points.length - 1]; H.points.push(rhPoint({ ch: last ? last.ch : '', wp: last && last.wp === 'V' ? 'O' : 'V' })); return true; }
    case 'rhaddpair': { const xs = H.points.map((p) => GR.chp(p.ch)).filter((x) => x !== null), x = xs.length ? String(Math.max(...xs) + 50) : ''; H.points.push(rhPoint({ ch: x, wp: 'V' }), rhPoint({ ch: x, wp: 'O' })); return true; }
    case 'rhdelpt': H.points.splice(i, 1); return true;
    case 'rhaddlay': H.layers.push(rhLayer()); return true;
    case 'rhdellay': H.layers.splice(i, 1); return true;
    default: return false;
  }
}

/* ---------- certificate, report ---------- */
function rehabCert() {
  const d = R.rehab; if (!d.ok || !d.pts.length) return null;
  const H = S.rehab, o = { ratio: H.ratio, load: H.load, tcoef: H.tcoef, tstd: H.tstd, entry: H.entry };
  const rows = H.points.map((p) => ({ p, r: GR.beam(p, o) })).filter((x) => x.r.ok);
  const tbl = `<div class="tbl-wrap"><table>${thr(['Chainage', 'Wheelpath', 'Test 1 (mm)', 'Test 2 (mm)', 'Temp. (°C)', 'Deflection (mm)', 'Rut (mm)'])}<tbody>${rows.map(({ r }) => `<tr><td class="num">${rhCh(r.ch)}</td><td>${r.wp}</td><td class="num">${f(r.tests[0], 2)}</td><td class="num">${r.tests[1] !== undefined ? f(r.tests[1], 2) : '—'}</td><td class="num">${r.T ?? '—'}</td><td class="num">${f(r.d, 2)}</td><td class="num">${r.rut ?? '—'}</td></tr>`).join('')}</tbody></table></div>`;
  return { title: 'Deflection survey certificate (deflection beam)', std: 'TRL Overseas Road Note 18 (1999) Appendices C and D', items: H.road || 'Deflection survey',
    extra: [['Survey date', H.date], ['Axle load', `${H.load || 62.3} kN rear axle`], ['Beam ratio', H.entry === 'defl' ? 'deflections entered' : H.ratio || '2'], ['Temperature correction', nn(H.tcoef) ? `k = ${H.tcoef} per °C to ${H.tstd || 35} °C` : 'none']],
    body: `${tbl}${rhProfile(true)}${rhSecTable()}`, verdict: `${d.sections.length} homogeneous section${d.sections.length > 1 ? 's' : ''}; representative deflections ${d.sections.map((q) => `${f(q.Dr, 2)} mm (${rhCh(q.from)}–${rhCh(q.to)})`).join(', ')}.` };
}
function rehabVerdict() {
  const d = R.rehab; if (!R.rehabHas) return '';
  const st = d.sections.filter((q) => q.adopt.strengthen);
  return `${S.rehab.road || 'The road'}: ${d.sections.length} section${d.sections.length > 1 ? 's' : ''} from ${rhCh(d.sections[0].from)} to ${rhCh(d.sections[d.sections.length - 1].to)}. ${st.length ? `Strengthening is needed on ${st.map((q) => `${rhCh(q.from)}–${rhCh(q.to)} (${q.adopt.recon ? 'reconstruction' : `${q.adopt.T} mm overlay`})`).join(', ')}` : 'No strengthening is needed for the design traffic'}${d.Nf ? ` for ${f(d.Nf, 2)} msa` : ''}${st.length < d.sections.length ? `; elsewhere maintenance by the cause of deterioration` : ''}.`;
}
function rehabMethods(meth) {
  if (!R.rehabHas) return;
  meth.add(`Pavement evaluation and rehabilitation: TRL Overseas Road Note 18 (1999), condition survey (ch. 4), causes of deterioration (Figures 8.1–8.8), treatments (Tables 10 and 11)${R.rehab.pts.length ? '; deflection beam (Appendices C, D), deflection approach and overlay eq. 3 (paras 9.11–9.14)' : ''}; structural approach with the AASHTO 1993 structural number`);
}
function rehabReport(add) {
  if (!R.rehabHas) return;
  const d = R.rehab;
  add('Pavement rehabilitation', `<p>${esc(rehabVerdict())}</p><h4>Condition survey</h4>${rhSurvOut()}${rhPerfChart(true)}
    ${d.pts.length ? `<h4>Deflection survey</h4>${rhProfile(true)}${rhSecTable()}<h4>Critical deflection</h4>${rhCalibOut()}${rhCalibChart(true)}${rhCritChart(true)}` : ''}
    <h4>Design by section</h4>${rhDesignOut()}${d.sections.map((q, k) => `<p><b>Section ${k + 1} (${rhCh(q.from)}–${rhCh(q.to)}).</b> ${q.diag.ok ? `Initial deterioration: ${esc(q.diag.cause)} (Figure ${q.diag.fig}). ` : ''}${rhAction(q).map(esc).join(' ')}</p>`).join('')}
    ${rhQuant() ? `<h4>Quantities</h4>${rhQuant()}` : ''}`);
}
function rehabConclusions(con, recs) {
  if (!R.rehabHas) return;
  con.push(rehabVerdict());
  R.rehab.sections.forEach((q, k) => recs.push(`Section ${k + 1} (${rhCh(q.from)}–${rhCh(q.to)}): ${rhAction(q).join(' ')}`));
  if (R.rehab.sections.some((q) => q.adopt.strengthen)) recs.push('Clear the drains and repair the shoulders before the overlay; place the overlay in the dry season and control it against the Marshall density.');
}
function rehabText(H, L) {
  if (!R.rehabHas) return;
  H('Pavement rehabilitation');
  L.push(rehabVerdict());
  R.rehab.sections.forEach((q, k) => L.push(`Section ${k + 1} ${rhCh(q.from)}-${rhCh(q.to)}: Dr ${q.Dr != null ? f(q.Dr, 2) : '-'} mm; ${rhAction(q).join(' ')}`));
}
