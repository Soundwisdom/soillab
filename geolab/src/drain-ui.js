/* ---------- Drainage tab: flood estimate and culvert sizing ----------
   Inlined into the page script by build.js (at the DRAINUI marker in app.html). Uses the page's state and helpers like pave-ui.js.
   Calculations are in drain.js (window.GeoDrain), after the Ghana Road Design Guide (2023) Chapter 13 and Appendix C. */
const GD = window.GeoDrain;
function drArea(x) { return Object.assign({ name: '', A: '', C: '', type: 'farm', cn: '' }, x || {}); }
function blankDrain() {
  return { title: '', station: 'Accra', cls: 'D', kind: 'minor', Tr: '', unit: 'ha', L: '', S: '', kf: '1', tc: '', I: '', areas: [drArea()], method: 'auto', soil: 'B', arc: 'II', pond: '', CN: '', P24: '', peaks: '', gaugeA: '',
    culvert: { Q: '', cells: '1', inlet: 'rcpSquare', D: '0.9', B: '', L: '12', So: '1.0', n: '', ke: '', TW: '', AHW: '', multilane: false, bed: '', silt: true, ch: '', invert: '' }, sized: null, sides: [drSide(1)], bridge: blankBridge(), sites: [], siteOpts: { basemap: 'esri', snap: '60', zoom: '13', paste: '' }, lsec: blankLsec() };
}
function normaliseDrain(o) {
  const b = blankDrain(), had = { bridge: !!(o.drain && o.drain.bridge), sites: !!(o.drain && Array.isArray(o.drain.sites)), lsec: !!(o.drain && o.drain.lsec) }; // so the example parts are added when missing
  if (!o.drain) { o.drain = b; if (o.isExample) Object.assign(o.drain, window.GeoDrain.example(), { title: 'Culvert at km 2+350, feeder road near Kumasi (example)', sides: drSideExample() }); }
  o.drain = Object.assign(b, o.drain, { culvert: Object.assign(b.culvert, (o.drain || {}).culvert || {}) });
  o.drain.areas = (o.drain.areas || []).map(drArea);
  o.drain.sides = (Array.isArray(o.drain.sides) && o.drain.sides.length ? o.drain.sides : [drSide(1)]).map((x, k) => drSide(k + 1, x));
  if (!had.bridge) delete o.drain.bridge; if (!had.sites) delete o.drain.sites; if (!had.lsec) delete o.drain.lsec;
  normaliseBridge(o.drain, o.isExample);
  normaliseCatch(o.drain, o.isExample);
  normaliseLsec(o.drain, o.isExample);
}
/* the drainage results depend only on S.drain: recompute them only when it changes (typing elsewhere stays fast on slow phones) */
var DR_MEMO = null; const DR_KEYS = ['drFlood', 'drFloodM', 'drQFrom', 'drCulv', 'drSides', 'drSideHas', 'br', 'brHas', 'ct', 'ctSt', 'ctHas', 'ls', 'lsHas', 'drainHas']; // every R key that computeDrainNow sets
function computeDrain() {
  const key = JSON.stringify(S.drain);
  if (DR_MEMO && DR_MEMO.key === key) { DR_KEYS.forEach((k) => { R[k] = DR_MEMO.out[k]; }); return; }
  computeDrainNow(); DR_MEMO = { key, out: Object.fromEntries(DR_KEYS.map((k) => [k, R[k]])) };
}
function computeDrainNow() {
  const D = S.drain;
  R.drFloodM = GD.floodMethods(D); const FM = R.drFloodM;
  R.drFlood = FM.ok ? { ...FM.base, Q: FM.Q, Qc: FM.Qc, method: FM.pick, methodLabel: FM.row.label, warnings: FM.warnings } : FM.base;
  const Q = nn(D.culvert.Q) ?? (R.drFlood.ok ? +R.drFlood.Q.toFixed(3) : null), Qc = nn(D.culvert.Q) === null && R.drFlood.ok ? R.drFlood.Qc : null;
  R.drQFrom = nn(D.culvert.Q) !== null ? 'entered' : R.drFlood.ok ? 'flood estimate' : null;
  R.drCulv = GD.culvert({ ...D.culvert, Q, Qc, cls: D.cls });
  R.drSides = D.sides.map((x) => GD.sideDrain(x, { station: D.station, cls: D.cls }));
  R.drSideHas = R.drSides.some((x) => x.ok && x.Q > 0);
  computeBridge();
  computeCatch();
  computeLsec();
  R.drainHas = R.drFlood.ok || R.drCulv.ok || R.drSideHas || R.brHas || R.ctHas;
}
const drLabel = () => GD.FREQ[S.drain.kind] ? GD.FREQ[S.drain.kind][0] : '';

/* the flood by each method that applies, as the Guide asks (cl. 13.3: compare, do not average) */
function drMethodsTable(M, forReport) {
  if (!M || !M.ok || M.rows.length < 2 && !M.ga) return '';
  const ga = M.ga;
  return `<div class="tbl-wrap" style="margin-top:10px"><table>${thr(['<Method', '<Recommended for', `Q${M.base.Tr} (m³/s)`, ...(M.base.Trc ? [`Q${M.base.Trc} check`] : []), '<Basis'])}<tbody>
    ${M.rows.map((x) => `<tr${x.key === M.pick ? ' style="font-weight:700"' : ''}><td style="text-align:left">${x.key === M.pick ? '▶ ' : ''}${esc(x.label)}</td><td style="text-align:left">${esc(x.range)}${x.applies ? '' : ' <span class="unit">(outside)</span>'}</td><td class="num">${f(x.Q, 2)}</td>${M.base.Trc ? `<td class="num">${x.Qc != null ? f(x.Qc, 2) : '—'}</td>` : ''}<td style="text-align:left;white-space:normal;min-width:180px">${esc(x.note)}</td></tr>`).join('')}</tbody></table></div>
    <p class="sub">Design flood from <b>${esc(M.row.label)}</b>: ${esc(M.why)}. The Guide asks for the methods to be compared, not averaged, and for the reason for the choice to be recorded (cl. 13.3).</p>
    ${ga ? `<details class="share"${forReport ? ' open' : ''}><summary>Log-Pearson type III analysis (${ga.n} annual peaks)</summary><div class="tbl-wrap" style="margin-top:8px"><table>${thr(['Return period (years)', 'K', 'Q at the gauge (m³/s)', ...(ga.Ag ? ['Q at the site (m³/s)'] : [])])}<tbody>${ga.table.map((t) => `<tr><td class="num">${t.T}</td><td class="num">${f(t.K, 3)}</td><td class="num">${f(t.Q, 1)}</td>${ga.Ag ? `<td class="num">${f(t.Q * ga.f, 1)}</td>` : ''}</tr>`).join('')}</tbody></table></div>
      <p class="sub">Mean of log Q ${f(ga.mean, 4)}, standard deviation ${f(ga.sd, 4)}, skew ${f(ga.Cs, 4)} (eqs 13.40–13.43); K from Tables 13.20–13.25${ga.Ag ? `; transposed to the site by √(A/Ag) (eq. 13.44)` : ''}. Largest recorded: ${f(ga.ranked[0].Q, 1)} m³/s (Weibull return period ${f(ga.ranked[0].T, 1)} years).</p></div></details>` : ''}`;
}
function drFloodOut(forReport) {
  const r = R.drFlood; if (!r.ok) return notes(r.warnings);
  return `<div class="results">${tile('Catchment', f(r.A, 3), 'km²', `${f(r.A * 100, 1)} ha`)}${tile('Runoff coefficient', f(r.Cw, 2), '', 'weighted (eq. 13.6)')}${tile('Time of concentration', f(r.tcMin, 1), 'min', r.tcK !== null ? 'Kirpich (eq. 13.15)' : 'entered')}${tile('Intensity', f(r.I, 1), 'mm/h', `${r.Tr}-year, ${esc(r.IFrom)}`)}${tile('Design flood', f(r.Q, 3), 'm³/s', `${r.Tr}-year (${esc(r.TrFrom)}), ${esc(r.methodLabel || '')}${r.Qc ? `; ${r.Trc}-year check ${f(r.Qc, 3)}` : ''}`, true)}</div>${drMethodsTable(R.drFloodM, forReport)}
    <p class="sub">${r.modified ? `Modified Rational method Q = ARF · C I A / 3.6, ARF = 1 − 0.04 t^(−1/3) A^(1/2) = ${f(r.ARF, 3)}` : 'Rational method Q = C I A / 3.6 (A in km², I in mm/h)'} (Ghana Road Design Guide 2023 eqs 13.3–13.5). Intensity I = I(0.4 h) / (Tc + 0.6)^0.96 from the Appendix C table for the station; return period from Table 13.2 for ${esc(drLabel().toLowerCase())} on a class ${esc(S.drain.cls)} road unless entered.</p>${notes(r.warnings)}`;
}
function drAreaTable() {
  const P = 'drain.areas', opts = Object.fromEntries(Object.entries(GD.C_PRESETS).map(([k, v]) => [k, `${v[0]} — C ${v[1]}`]));
  return `<div class="tbl-wrap"><table>${thr(['<Sub-area', `Area (${S.drain.unit === 'km2' ? 'km²' : S.drain.unit === 'm2' ? 'm²' : 'ha'})`, '<Surface / land use', 'C (override)', 'CN (override)', ''])}<tbody>${S.drain.areas.map((a, j) => `<tr><td style="min-width:150px">${cell(`${P}.${j}.name`, 'tag wide')}</td><td>${cell(`${P}.${j}.A`)}</td><td><select data-act="set" data-key="${P}.${j}.type" aria-label="Surface">${Object.entries(opts).map(([v, n]) => `<option value="${v}" ${v === a.type ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></td><td>${cell(`${P}.${j}.C`)}</td><td>${cell(`${P}.${j}.cn`)}</td><td><button class="rowx" data-act="drdelarea" data-i="${j}" aria-label="Remove">×</button></td></tr>`).join('')}</tbody></table></div>
    <p class="sub">Typical C values are the middle of the ranges in Tables 13.4–13.6; Table 13.6 is recommended for culverts and bridges. Enter a C to override. For the NRCS method each land use is given a curve number from Tables 13.14–13.16 for the soil group below; enter a CN to override.</p>`;
}
function drCurve(small) {
  const c = R.drCulv; if (!c.ok) return '';
  const Qm = Math.max(c.Qt, c.Qc || 0) * 1.4, pts = GD.curve({ ...S.drain.culvert }, Qm);
  if (pts.length < 3) return '';
  const lim = c.b.D * 1.5, ys = [...pts.map((p) => p.HW), lim, c.AHW || 0];
  return lineChart({ label: 'Headwater against discharge', x: [0, Qm], y: [0, Math.ceil(Math.max(...ys) * 1.1 * 10) / 10], xl: 'Discharge (m³/s)', yl: 'Headwater depth (m)', xd: 1, yd: 1, small: true,
    series: [{ name: 'Inlet control', pts: pts.map((p) => [p.Q, p.HWi]), color: 'var(--s2)', dash: true, marks: false }, { name: 'Outlet control', pts: pts.map((p) => [p.Q, p.HWo]), color: 'var(--s3)', dash: true, marks: false }, { name: 'Controlling', pts: pts.map((p) => [p.Q, p.HW]), color: 'var(--s1)', marks: false }],
    extra: (F) => `<line x1="${F.m.l}" x2="${F.m.l + F.pw}" y1="${F.Y(lim)}" y2="${F.Y(lim)}" stroke="var(--crit)" stroke-dasharray="5 3"/><text x="${F.m.l + 4}" y="${F.Y(lim) - 4}" style="font-size:10px;fill:var(--crit)">HW/D = 1.5</text>`
      + (c.AHW ? `<line x1="${F.m.l}" x2="${F.m.l + F.pw}" y1="${F.Y(c.AHW)}" y2="${F.Y(c.AHW)}" stroke="var(--accent)" stroke-dasharray="5 3"/><text x="${F.m.l + F.pw - 4}" y="${F.Y(c.AHW) - 4}" text-anchor="end" style="font-size:10px;fill:var(--accent)">allowable HW</text>` : '')
      + `<line x1="${F.X(c.Qt)}" x2="${F.X(c.Qt)}" y1="${F.m.t}" y2="${F.m.t + F.ph}" stroke="var(--ink)" stroke-opacity="0.5" stroke-dasharray="2 3"/><text x="${F.X(c.Qt) + 4}" y="${F.m.t + 12}" style="font-size:10px">design Q</text>` });
}
function drVerdict() {
  const c = R.drCulv; if (!c.ok) return '';
  const b = c.b, size = b.shape === 'box' ? `${c.cells} × ${f(b.B, 2)} m × ${f(b.D, 2)} m box` : `${c.cells} × ${f(b.D * 1000, 0)} mm pipe`;
  return `${S.drain.title || 'The culvert'}: ${size}${c.cells > 1 ? 's' : ''} for ${f(c.Qt, 2)} m³/s (${R.drQFrom}): headwater ${f(b.HW, 2)} m (HW/D ${f(b.hwD, 2)}, ${b.ctrl} control), outlet velocity ${f(b.Vo, 2)} m/s. ${c.pass ? 'The culvert is adequate.' : 'The culvert is not adequate.'}${c.bc ? ` At the check flood (${f(c.Qc, 2)} m³/s) the headwater is ${f(c.bc.HW, 2)} m.` : ''}`;
}
function drCulvOut() {
  const c = R.drCulv; if (!c.ok) return notes(c.warnings);
  const b = c.b;
  const tiles = `<div class="results">${tile('Discharge per barrel', f(c.Qt / c.cells, 3), 'm³/s', `${c.cells} barrel${c.cells > 1 ? 's' : ''}`)}${tile('Inlet control HW', f(b.HWi, 2), 'm', `HW/D ${f(b.hwDi, 2)} (HDS-5)`)}${tile('Outlet control HW', f(b.HWo, 2), 'm', `H ${f(b.H, 2)}, ho ${f(b.ho, 2)}`)}${tile('Headwater', f(b.HW, 2), 'm', `${b.ctrl} control, HW/D ${f(b.hwD, 2)}`, true)}${tile('Outlet velocity', f(b.Vo, 2), 'm/s', esc(c.end))}</div>`;
  return `${tiles}<div class="verdict" style="margin:10px 0">${esc(drVerdict())}</div>
    <p class="sub">Inlet control: HDS-5 equations for ${esc(b.inletLabel.toLowerCase())} (Ku Q / A D^0.5 = ${f(b.X, 2)}). Outlet control: H = (1 + ke + 19.6 n² L / R^1.33) V²/2g with ke ${b.ke}, n ${b.n}, L ${f(b.L, 1)} m, R ${f(b.R, 3)} m, V ${f(b.V, 2)} m/s; ho = ${f(b.ho, 2)} m (critical depth ${f(b.dc, 2)} m); HW = H + ho − L So (eqs 13.96–13.99). Allowable HW/D 1.5${c.AHW ? `, allowable headwater ${c.AHW} m` : ''}; outlet treatment Table 13.51.</p>
    ${notes(c.warnings)}${S.drain.sized ? `<p class="note info">${S.drain.sized.text}</p>` : ''}`;
}
/* Ghana Road Design Guide (2023) section 2.4 and Table 2.2: road design classes */
const DR_CLASSES = [
  ['A', 'Expressway/motorway', 'A1 rural, A2 urban', 'National trunk road; full access control, grade-separated junctions', '> 10,000', '120 / 100 / 80'],
  ['B', 'Major arterial', 'B1 rural, B2 urban', 'National trunk or major urban road; partial access control', '> 3,000', '100 / 80 / 60'],
  ['C', 'Minor arterial', 'C1 rural, C2 urban', 'Inter-regional and regional trunk or minor urban arterial; at-grade junctions', '> 1,000', '80 / 60 / 50'],
  ['D', 'Collector', 'D1 rural, D2 urban', 'Inter-district feeder road or urban collector/distributor; mainly cars', '300–1,000', '60 / 50 / 40'],
  ['E', 'Local/access', 'E', 'Local feeder or urban access road; access to properties', '< 300', '40'],
];
function drHelp() {
  const fr = (k, i) => { const v = GD.FREQ[k][1][i]; return v ? `${v[0]} (${v[1]})` : '–'; };
  return `<details class="share"><summary>What this tab does, and what the road design classes mean</summary>
    <p class="sub" style="margin-top:8px">This tab sizes road drainage in five parts. <b>Culvert sites:</b> enter the coordinates of each crossing and the tab traces its catchment from elevation data, works out the flood and proposes a culvert, with a map of the catchment. <b>1. Design flood:</b> choose the rainfall station nearest the site, the road's design class and the structure; the tab picks the return period (how rare a storm to design for) from Table 13.2, works out the time of concentration from the flow path, and estimates the peak flow from the catchment area and runoff coefficients. <b>2. Culvert:</b> checks a pipe or box culvert under inlet and outlet control, so that the headwater stays within HW/D 1.5 and below the allowable level, and checks the outlet velocity for scour protection. <b>3. Bridge waterway:</b> for a river crossing, works out the water level, the backwater the bridge causes, the freeboard to the deck and the scour at piers and abutments, and can propose the shortest opening. <b>4. Side drains:</b> checks the lined or unlined roadside drain for capacity and velocity, and proposes the smallest standard U-drain or storm drain.</p>
    <p class="sub">The <b>road design class</b> (Ghana Road Design Guide 2023, section 2.4) groups roads by function, traffic and design speed. The 1 and 2 suffixes mean rural and urban; drainage uses the letter only. A more important road gets rarer design storms, so its drainage is bigger: a flood that overtops an expressway costs more than one that closes an access road. Classes A and B (and any multilane road) also need culvert pipes of at least 1.2 m diameter; other roads need 0.9 m (clause 13.6.8).</p>
    <div class="tbl-wrap"><table>${thr(['<Class', '<Typical road', 'Design traffic (AADT)', 'Design speed flat / hilly / mountainous (km/h)', 'Minor culvert return period, design (check), years', 'Side ditch, years'])}<tbody>
    ${DR_CLASSES.map((c, i) => `<tr><td style="text-align:left"><b>${c[0]}</b> ${esc(c[1])}<br><span class="sub">${esc(c[2])}</span></td><td style="text-align:left;white-space:normal;min-width:170px">${esc(c[3])}</td><td class="num">${c[4]}</td><td class="num">${c[5]}</td><td class="num">${fr('minor', i)}</td><td class="num">${fr('ditches', i)}</td></tr>`).join('')}</tbody></table></div>
    <p class="sub">If you are unsure, use the class shown on the project's design brief or the road agency's classification (GHA trunk roads, DFR feeder roads, DUR urban roads). AADT is the daily traffic expected in the design year (10 years for minor roads, 20 for major roads).</p></details>`;
}
function renderDrain() {
  const D = S.drain, P = 'drain', C = D.culvert, Q = 'drain.culvert', I = GD.INLETS[C.inlet] || GD.INLETS.rcpSquare;
  return `<section class="panel">${ctSheet()}<div class="sheet"><h2>Catchment and design flood</h2><p class="sub">Peak flow by the Rational method (Modified Rational above 1 km²) with the rainfall intensity–duration–frequency tables of the Ghana Road Design Guide (2023) Appendix C.</p>
      ${drHelp()}
      <div class="fields">${field('Structure', `${P}.title`, { wide: true })}${sel(`${P}.station`, Object.fromEntries(Object.keys(GD.STATIONS).map((k) => [k, k])), D.station, 'Rainfall station (Appendix C)')}${sel(`${P}.cls`, Object.fromEntries(DR_CLASSES.map((c) => [c[0], `${c[0]} – ${c[1]}`])), D.cls, 'Road design class (RDG §2.4)')}${sel(`${P}.kind`, Object.fromEntries(Object.entries(GD.FREQ).map(([k, v]) => [k, v[0]])), D.kind, 'Structure type', true)}
        ${field('Return period', `${P}.Tr`, { num: 1, unit: 'years', ph: (() => { const fr = GD.frequency(D.kind, D.cls); return fr ? `${fr.design} (Table 13.2)` : ''; })() })}${sel(`${P}.unit`, { ha: 'hectares', km2: 'km²', m2: 'm²' }, D.unit, 'Area unit')}</div>
      ${drAreaTable()}<div class="btns"><button class="btn" data-act="draddarea">Add sub-area</button></div>
      <div class="fields">${field('Flow path length', `${P}.L`, { num: 1, unit: 'm' })}${field('Average slope', `${P}.S`, { num: 1, unit: '%' })}${field('Kirpich factor', `${P}.kf`, { num: 1, ph: '1 (1.3–1.5 for grassed channels)' })}${field('Tc (override)', `${P}.tc`, { num: 1, unit: 'min' })}${field('Intensity (override)', `${P}.I`, { num: 1, unit: 'mm/h' })}</div>
      <h3 class="lbl" style="margin:16px 0 6px">Method (Table 13.3)</h3>
      <div class="fields">${sel(`${P}.method`, GD.METHODS, D.method, 'Design flood from', true)}${sel(`${P}.soil`, GD.SOIL_GROUPS, D.soil, 'Hydrologic soil group (NRCS)', true)}${sel(`${P}.arc`, { II: 'II — average (design)', I: 'I — dry', III: 'III — wet' }, D.arc, 'Antecedent runoff condition')}
        ${field('Ponds and swamps', `${P}.pond`, { num: 1, unit: '% of area', ph: '0' })}${field('Curve number (override)', `${P}.CN`, { num: 1, ph: 'weighted from the land uses' })}${field('24-hour rainfall (override)', `${P}.P24`, { num: 1, unit: 'mm', ph: 'from Appendix C' })}</div>
      <details class="share"><summary>Stream gauge record (statistical analysis)</summary><div style="margin-top:8px"><p class="sub">Annual peak flows from the Hydrological Services Department, one value per year (m³/s), separated by spaces, commas or new lines. For a gauge on another catchment give its area to transpose the result (similar catchments, areas within 50%, outlets within 160 km).</p>
        <div class="field wide"><label for="f-${P}.peaks">Annual peak flows (m³/s)</label><textarea id="f-${P}.peaks" data-bind="${P}.peaks" placeholder="64.8 41.6 62.9 84.1 …">${esc(D.peaks)}</textarea></div>
        <div class="fields">${field('Gauged catchment area', `${P}.gaugeA`, { num: 1, unit: 'km²', ph: 'blank if the gauge is at the site' })}</div></div></details>
      <div id="drFlood">${drFloodOut()}</div></div>
    <div class="sheet"><h2>Culvert</h2><div class="fields">${sel(`${Q}.inlet`, Object.fromEntries(Object.entries(GD.INLETS).map(([k, v]) => [k, v.label])), C.inlet, 'Culvert and inlet', true)}${field('Barrels', `${Q}.cells`, { num: 1 })}${I.shape === 'box' ? field('Span B', `${Q}.B`, { num: 1, unit: 'm' }) : ''}${field(I.shape === 'box' ? 'Rise D' : 'Diameter D', `${Q}.D`, { num: 1, unit: 'm' })}
        ${field('Length', `${Q}.L`, { num: 1, unit: 'm' })}${field('Barrel slope', `${Q}.So`, { num: 1, unit: '%' })}${field('Tailwater depth', `${Q}.TW`, { num: 1, unit: 'm' })}${field('Allowable headwater', `${Q}.AHW`, { num: 1, unit: 'm', ph: '0.5 m below shoulder' })}
        ${field('Manning n', `${Q}.n`, { num: 1, ph: String(I.n) })}${field('Entrance loss ke', `${Q}.ke`, { num: 1, ph: `${I.ke} (Table 13.49)` })}${field('Discharge (override)', `${Q}.Q`, { num: 1, unit: 'm³/s' })}${field('Road chainage', `${Q}.ch`, { ph: lsPh(D.title) })}${field('Invert level', `${Q}.invert`, { num: 1, unit: 'm', ph: 'from the road profile' })}
        ${sel(`${Q}.bed`, { '': 'Outlet channel: not checked', ...Object.fromEntries(Object.entries(GD.VLIMITS).map(([k, v]) => [k, v[0]])) }, C.bed, 'Outlet channel bed (Table 13.52)', true)}</div>
      <div class="fields">${chk(`${Q}.multilane`, 'Multilane road (1.2 m minimum pipe)')}${chk(`${Q}.silt`, 'Water carrying silt')}</div>
      <div id="drCulv">${drCulvOut()}</div><div id="drCurve" style="max-width:600px">${drCurve()}</div><div class="btns"><button class="btn" data-act="drsize">Find the smallest adequate size</button></div></div>
    ${brSheet()}${drSideSheet()}${lsSheet()}</section>`;
}
function refreshDrain() { const set = (id, h) => { const el = document.getElementById(id); if (el) el.innerHTML = h; }; set('drFlood', drFloodOut()); set('drCulv', drCulvOut()); set('drCurve', drCurve()); set('drSide', drSideOut()); const xw = document.querySelector('#brOut .xwrap'), keep = xw ? xw.scrollLeft : null; set('brOut', brOut()); brCentre(keep); const lw = document.querySelector('#lsOut .xwrap'), lkeep = lw ? lw.scrollLeft : 0; set('lsOut', lsOut()); const lw2 = document.querySelector('#lsOut .xwrap'); if (lw2) lw2.scrollLeft = lkeep; lsCentre(); ctFillMaps(); }
function drainClick(a, btn, i) {
  const D = S.drain;
  switch (a) {
    case 'draddarea': D.areas.push(drArea()); return true;
    case 'drdelarea': D.areas.splice(i, 1); return true;
    case 'drssel': S.ui.drs = i; return true;
    case 'drsadd': D.sides.push(drSide(D.sides.length + 1)); S.ui.drs = D.sides.length - 1; return true;
    case 'drsdel': D.sides.splice(curOf(D.sides, 'drs'), 1); S.ui.drs = Math.max(0, (S.ui.drs || 0) - 1); return true;
    case 'drsize': { const Q = nn(D.culvert.Q) ?? (R.drFlood.ok ? R.drFlood.Q : null); if (!Q) { toast('Work out the design flood first.'); return true; }
      const r = GD.sizeUp({ ...D.culvert, Q, cls: D.cls });
      if (!r) { D.sized = { text: 'No standard size up to six barrels meets HW/D 1.5 and the allowable headwater: consider a bridge or a larger box.' }; return true; }
      if (r.B) { D.culvert.B = String(r.B); } D.culvert.D = String(r.D); D.culvert.cells = String(r.cells);
      D.sized = { text: `Smallest adequate size: ${r.cells} × ${r.B ? `${r.B} m × ${r.D} m box` : `${r.D * 1000} mm pipe`}${r.cells > 1 ? 's' : ''} (HW ${f(r.r.b.HW, 2)} m, HW/D ${f(r.r.b.hwD, 2)}). The culvert fields have been set to it.` }; return true; }
    default: return bridgeClick(a, btn, i) || catchClick(a, btn, i) || lsecClick(a, btn, i);
  }
}
function drainMethods(meth) { bridgeMethods(meth); catchMethods(meth); if (R.lsHas) meth.add('Drainage long section: structures placed by chainage, levels interpolated along the surveyed road profile, cover from the culvert invert to the road level, quantities from the adopted sizes'); if (R.drSideHas) meth.add('Side drains: Manning at normal depth with the flow collected along the drain, Table 13.52 velocity limits, GHA Specification 2007 Table 8.4 turn-outs and cl. 8.21 scour checks'); if (R.drFlood.ok || R.drCulv.ok) meth.add('Drainage: Rational and Modified Rational methods with the Appendix C rainfall tables and Table 13.2 design frequencies, culvert hydraulics by inlet control (FHWA HDS-5) and outlet control, Ghana Road Design Guide (2023) Chapter 13'); }
function drainReport(add) {
  if (!R.drainHas) return;
  add('Drainage and culverts', `${R.drFlood.ok ? `<h4>Design flood</h4>${drAreaTable().replace(/<select[^>]*>[\s\S]*?<option value="[^"]*" selected>([^<]*)<\/option>[\s\S]*?<\/select>/g, '$1').replace(/<input[^>]*value="([^"]*)"[^>]*>/g, '$1').replace(/<button[^>]*>[^<]*<\/button>/g, '')}${drFloodOut(true)}` : ''}${R.drCulv.ok ? `<h4>Culvert</h4>${drCulvOut()}${drCurve(true)}` : ''}${drSideReport()}${bridgeReport()}`);
  if (R.ctHas) add('Culvert sites and catchments', catchReport());
  if (R.lsHas) add('Drainage long section and schedule', lsecReport());
}
function drainConclusions(con, recs) {
  if (R.drSideHas) recs.push(...drSideRecs());
  bridgeConclusions(con, recs);
  catchConclusions(con, recs);
  lsecConclusions(con, recs);
  if (!R.drCulv.ok) return; con.push(drVerdict());
  const c = R.drCulv;
  if (!c.pass) recs.push(`Enlarge the culvert at ${S.drain.title || 'the crossing'}${S.drain.sized && S.drain.sized.text ? ` (${S.drain.sized.text.split(':')[1].split('(')[0].trim()})` : ''} so that HW/D is at most 1.5 and the headwater is below the allowable level.`);
  if (c.b.Vo > 1.8) recs.push(`Provide outlet protection at ${S.drain.title || 'the culvert'}: ${c.end} (Road Design Guide Table 13.51).`);
}
function drainText(H, L) { if (!R.drainHas) return; H('Drainage and culverts'); if (R.drFlood.ok) L.push(`Design flood ${f(R.drFlood.Q, 3)} m3/s (${R.drFlood.Tr}-year, ${S.drain.station}).`); if (R.drCulv.ok) L.push(drVerdict());
  R.drSides.forEach((r, k) => { const d = S.drain.sides[k]; if (r.ok && r.Q > 0) L.push(`Side drain ${d.id} ${d.location}: ${GD.DRAIN_SHAPES[r.shape]}, ${r.D} m deep, ${r.slopePct}%: Q ${f(r.Q, 3)} m3/s, depth ${f(r.y, 3)} m, V ${f(r.V, 2)} m/s ${r.pass ? 'PASS' : 'FAIL'}`); }); bridgeText(L); catchText(L); lsecText(L); }

/* ---------- side drains ---------- */
function drSide(n, x) {
  return Object.assign({ id: `SD-${String(n).padStart(2, '0')}`, location: '', shape: 'rect', b: '0.6', z1: '2', z2: '2', depth: '0.6', minDepth: '0.6', freeboard: '0.15', slope: '', lining: 'concrete', n: '', vmax: '', vmin: '0.6', silt: false,
    Tr: '', length: '', width: '', C: '', inletTime: '10', I: '', Q: '', Qin: '', checkHeight: '0.2', from: '', to: '', side: '' }, x || {});
}
function drSideExample() { return [drSide(1, { location: 'Town section km 2+100 to 2+500, RHS', slope: '0.5', length: '400', width: '30', C: '0.85' }),
  drSide(2, { location: 'Rural section km 3+000 to 3+300, LHS', shape: 'trap', b: '0.5', depth: '0.6', lining: 'clay', slope: '1.0', length: '300', width: '15', C: '0.6' })]; }
function drPass(ok) { return ok === undefined || ok === null ? '—' : ok ? '<span class="pill PASS">PASS</span>' : '<span class="pill FAIL">FAIL</span>'; }
function drSideSketch(r) {
  if (!r.ok || !r.D) return '';
  const b = r.b || 0, z1 = r.z1 || 0, z2 = r.z2 || 0, D = r.D, Wt = b + (z1 + z2) * D;
  const sc = Math.min(300 / Math.max(Wt, 0.1), 130 / D), ox = 70, oy = 20, bot = oy + D * sc, W = 520, H = bot + 32, X = (x) => ox + x * sc, Y = (y) => bot - y * sc;
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Side drain cross-section" style="max-width:560px">`;
  if (r.y) { const y = Math.min(r.y, D); s += `<path d="M${X(z1 * (D - y))} ${Y(y)} L${X(z1 * D)} ${bot} L${X(z1 * D + b)} ${bot} L${X(z1 * D + b + z2 * y)} ${Y(y)} Z" fill="var(--s1)" fill-opacity="0.25" stroke="var(--s1)" stroke-width="1.5"/><text x="${X(Wt) + 40}" y="${Y(y) + 4}">water ${f(y, 3)} m</text>`; }
  const fy = D - r.fb; if (fy > 0) s += `<line x1="${X(z1 * (D - fy)) - 10}" x2="${X(z1 * D + b + z2 * fy) + 10}" y1="${Y(fy)}" y2="${Y(fy)}" stroke="var(--accent)" stroke-dasharray="5 4"/><text x="${X(Wt) + 40}" y="${Y(fy) + 4}">design level</text>`;
  s += `<path d="M${X(0) - 30} ${oy} L${X(0)} ${oy} L${X(z1 * D)} ${bot} L${X(z1 * D + b)} ${bot} L${X(Wt)} ${oy} L${X(Wt) + 30} ${oy}" fill="none" stroke="var(--ink)" stroke-width="2"/>`;
  s += `<text x="${X(Wt / 2)}" y="${bot + 20}" text-anchor="middle">${b ? `${f(b, 2)} m wide` : 'V-drain'}${z1 || z2 ? `, side slopes 1:${f(z1, 1)} and 1:${f(z2, 1)}` : ''}, ${f(D, 2)} m deep, gradient ${f(r.slopePct, 2)}%</text>`;
  return s + '</svg>';
}
function drSideOut() {
  const i = curOf(S.drain.sides, 'drs'), r = R.drSides[i]; if (!r || !r.ok) return notes(r ? r.warnings : []);
  const sizes = r.sizes ? `<p>${r.best ? `Smallest standard section that works: <b>${f(r.best.b, 1)} m wide × ${f(r.best.depth, 1)} m deep</b>.` : 'No standard section up to 3.0 × 2.0 m carries this flow: discharge it sooner through more outlets.'}</p>
    <details class="share"><summary>Standard U-drain and storm drain sections checked</summary><div class="tbl-wrap" style="margin-top:8px"><table>${thr(['<Width × depth (m)', 'Q (m³/s)', 'Flow depth (m)', 'V (m/s)', '<Result'])}<tbody>
    ${r.sizes.slice(0, r.best ? r.sizes.indexOf(r.best) + 3 : r.sizes.length).map((x) => `<tr><td style="text-align:left">${f(x.b, 1)} × ${f(x.depth, 1)}</td><td class="num">${f(x.Q, 3)}</td><td class="num">${f(x.y, 3)}</td><td class="num">${f(x.V, 2)}</td><td style="text-align:left">${drPass(x.ok)}</td></tr>`).join('')}</tbody></table></div></details>` : '';
  return `${drSideSketch(r)}<div class="results">${tile('Design flow', f(r.Q, 3), 'm³/s', r.I != null ? `${f(r.I, 0)} mm/h at ${f(r.t, 1)} min, ${r.Tr}-year` : 'entered', true)}${tile('Flow depth', f(r.y, 3), 'm', r.depthReq != null ? `${f(r.depthReq, 3)} m with freeboard` : '')}
      ${tile('Velocity', f(r.V, 2), 'm/s', `limit ${r.vmax} m/s`, true)}${tile('Froude number', f(r.Fr, 2), '', r.Fr == null ? '' : r.Fr < 1 ? 'subcritical' : 'supercritical')}
      ${tile('Capacity', f(r.capacity, 3), 'm³/s', 'inside the freeboard')}${r.maxLength != null ? tile('Longest drain', r.maxLength >= 5000 ? '> 5000' : Math.floor(r.maxLength), 'm', 'before it must discharge') : ''}
      ${(() => { const rdg = window.GeoGravel ? window.GeoGravel.turnoutSpacing(r.slopePct) : null; return tile('Turn-out spacing', rdg !== null ? Math.round(rdg) : r.turnout ?? '—', 'm', rdg !== null ? `Road Design Guide Table 13.34; GSSRB Table 8.4: ${r.turnout} m` : 'GSSRB Table 8.4'); })()}${r.checkSpacing != null ? tile('Scour checks', Math.round(r.checkSpacing * 10) / 10, 'm apart', `${r.checkHeight} m high; stable gradient ${f(r.sStable * 100, 2)}%`) : ''}</div>
    <p>Depth ${drPass(r.depthOk)} Scour ${drPass(r.vOk)} Silting ${drPass(r.vMinOk)}</p>${sizes}${notes(r.warnings, 'The drain carries the design flow within its freeboard and velocity limits.')}`;
}
function drSideSheet() {
  const L = S.drain.sides, i = curOf(L, 'drs'), d = L[i], P = `drain.sides.${i}`, lin = GD.LININGS[d.lining] || GD.LININGS.concrete, fr = GD.frequency('ditches', S.drain.cls);
  const chips = `<div class="chips" role="group" aria-label="Side drains">${L.map((q, k) => `<button class="chip" data-act="drssel" data-i="${k}" aria-pressed="${k === i}">${esc(q.id)} <span class="num">${esc(q.location || '—')}</span></button>`).join('')}
    <button class="btn" data-act="drsadd">Add side drain</button>${L.length > 1 ? `<button class="btn" data-act="drsdel">Remove ${esc(d.id)}</button>` : ''}</div>`;
  return `<div class="sheet"><h2>Side drains</h2><p class="sub">Manning's equation at normal depth. The flow builds up along the drain from the road and verge width draining to it, with the intensity for the rainfall station above at the inlet time plus the travel time along the drain.</p>${chips}
    <div class="grid2"><div>
      <div class="fields">${field('Drain no.', `${P}.id`)}${field('Location / chainages', `${P}.location`, { wide: true })}${(() => { const at = lsDrainCh(Object.assign({}, d, { from: '', to: '', side: '' })); return `${field('From chainage', `${P}.from`, { ph: at.from !== null ? GLS.fmtChainage(at.from) : 'e.g. 2+100' })}${field('To chainage', `${P}.to`, { ph: at.to !== null ? GLS.fmtChainage(at.to) : 'e.g. 2+500' })}${sel(`${P}.side`, { '': at.side ? `${at.side === 'both' ? 'Both sides' : at.side} (from the location)` : 'Side of the road', LHS: 'LHS', RHS: 'RHS', both: 'Both sides' }, d.side, 'Side')}`; })()}</div>
      <h3 class="lbl" style="margin:16px 0 6px">Section and lining</h3>
      <div class="fields">${sel(`${P}.shape`, GD.DRAIN_SHAPES, d.shape, 'Shape', true)}${d.shape !== 'vee' ? field('Bottom width', `${P}.b`, { num: 1, unit: 'm' }) : ''}
        ${d.shape !== 'rect' ? `${field('Side slope, road side 1:', `${P}.z1`, { num: 1 })}${field('Side slope, back 1:', `${P}.z2`, { num: 1 })}` : ''}
        ${field('Depth', `${P}.depth`, { num: 1, unit: 'm' })}${d.shape === 'rect' ? field('Minimum depth', `${P}.minDepth`, { num: 1, unit: 'm' }) : ''}${field('Freeboard', `${P}.freeboard`, { num: 1, unit: 'm' })}${field('Gradient', `${P}.slope`, { num: 1, unit: '%' })}
        ${sel(`${P}.lining`, Object.fromEntries(Object.entries(GD.LININGS).map(([k, v]) => [k, v.label])), d.lining, 'Lining', true)}
        ${field("Manning's n", `${P}.n`, { num: 1, ph: String(lin.n) })}${field('Highest velocity', `${P}.vmax`, { num: 1, unit: 'm/s', ph: String(d.silt && lin.vmaxSilt ? lin.vmaxSilt : lin.vmax) })}${field('Self-cleansing velocity', `${P}.vmin`, { num: 1, unit: 'm/s' })}</div>
      ${lin.vmaxSilt ? `<div class="fields">${chk(`${P}.silt`, 'Water carrying silt (higher Table 13.52 limit)')}</div>` : ''}
      <h3 class="lbl" style="margin:16px 0 6px">Design flow</h3>
      <div class="fields">${field('Return period', `${P}.Tr`, { num: 1, unit: 'years', ph: fr ? `${fr.design} (Table 13.2)` : '' })}${field('Length to the outlet', `${P}.length`, { num: 1, unit: 'm' })}${field('Width draining to it', `${P}.width`, { num: 1, unit: 'm', ph: 'carriageway + shoulder + verge' })}
        ${field('Runoff coefficient C', `${P}.C`, { num: 1, ph: '0.85 paved, 0.5 gravel' })}${field('Inlet time', `${P}.inletTime`, { num: 1, unit: 'min' })}${field('Intensity (override)', `${P}.I`, { num: 1, unit: 'mm/h' })}
        ${field('Inflow from upstream', `${P}.Qin`, { num: 1, unit: 'm³/s', ph: '0' })}${field('Design flow (override)', `${P}.Q`, { num: 1, unit: 'm³/s' })}${field('Scour check height', `${P}.checkHeight`, { num: 1, unit: 'm' })}</div></div>
      <div id="drSide">${drSideOut()}</div></div></div>`;
}
function drSideReport() {
  const rows = R.drSides.map((r, k) => ({ r, d: S.drain.sides[k] })).filter(({ r }) => r.ok && r.Q > 0);
  if (!rows.length) return '';
  return `<h4>Side drains</h4><div class="tbl-wrap"><table>${thr(['<Drain', '<Location', '<Section', 'Gradient (%)', 'Q (m³/s)', 'Depth (m)', 'V (m/s)', 'Longest (m)', '<Result'])}<tbody>
    ${rows.map(({ r, d }) => `<tr><td style="text-align:left">${esc(d.id)}</td><td style="text-align:left">${esc(d.location)}</td><td style="text-align:left;white-space:normal">${esc(GD.DRAIN_SHAPES[r.shape])}${r.shape !== 'vee' ? ` ${r.b} m wide` : ''}${r.shape !== 'rect' ? `, 1:${r.z1}/1:${r.z2}` : ''}, ${r.D} m deep, ${esc(r.lining.label)}</td>
      <td class="num">${r.slopePct}</td><td class="num">${f(r.Q, 3)}</td><td class="num">${f(r.y, 3)}</td><td class="num">${f(r.V, 2)}</td><td class="num">${r.maxLength == null ? '—' : r.maxLength >= 5000 ? '> 5000' : Math.floor(r.maxLength)}</td><td style="text-align:left">${drPass(r.pass)}</td></tr>`).join('')}</tbody></table></div>`;
}
function drSideRecs() {
  return R.drSides.map((r, k) => ({ r, d: S.drain.sides[k] })).filter(({ r }) => r.ok && r.Q > 0).flatMap(({ r, d }) => {
    const name = `Side drain ${d.id}${d.location ? ` (${d.location})` : ''}`, out = [];
    if (!r.depthOk) out.push(`${name}: the section overtops${r.best ? `; use at least ${f(r.best.b, 1)} m × ${f(r.best.depth, 1)} m` : ''}, or discharge it sooner.`);
    if (!r.vOk) out.push(`${name}: velocity ${f(r.V, 2)} m/s exceeds ${r.vmax} m/s, so line it or place scour checks${r.checkSpacing ? ` about ${Math.floor(r.checkSpacing)} m apart` : ''}.`);
    if (r.pass && r.maxLength != null && r.L && r.maxLength < r.L) out.push(`${name}: discharge it through turn-outs or culverts at most ${Math.floor(r.maxLength)} m apart.`);
    return out;
  });
}
