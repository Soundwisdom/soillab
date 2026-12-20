/* ---------- Drainage tab: flood estimate and culvert sizing ----------
   Inlined into the page script by build.js (at the DRAINUI marker in app.html). Uses the page's state and helpers like pave-ui.js.
   Calculations are in drain.js (window.GeoDrain), after the Ghana Road Design Guide (2023) Chapter 13 and Appendix C. */
const GD = window.GeoDrain;
function drArea(x) { return Object.assign({ name: '', A: '', C: '', type: 'farm' }, x || {}); }
function blankDrain() {
  return { title: '', station: 'Accra', cls: 'D', kind: 'minor', Tr: '', unit: 'ha', L: '', S: '', kf: '1', tc: '', I: '', areas: [drArea()],
    culvert: { Q: '', cells: '1', inlet: 'rcpSquare', D: '0.9', B: '', L: '12', So: '1.0', n: '', ke: '', TW: '', AHW: '', multilane: false, bed: '', silt: true }, sized: null };
}
function normaliseDrain(o) {
  const b = blankDrain();
  if (!o.drain) { o.drain = b; if (o.isExample) Object.assign(o.drain, window.GeoDrain.example(), { title: 'Culvert at km 2+350, feeder road near Kumasi (example)' }); }
  o.drain = Object.assign(b, o.drain, { culvert: Object.assign(b.culvert, (o.drain || {}).culvert || {}) });
  o.drain.areas = (o.drain.areas || []).map(drArea);
}
function computeDrain() {
  const D = S.drain;
  R.drFlood = GD.flood(D);
  const Q = nn(D.culvert.Q) ?? (R.drFlood.ok ? +R.drFlood.Q.toFixed(3) : null), Qc = nn(D.culvert.Q) === null && R.drFlood.ok ? R.drFlood.Qc : null;
  R.drQFrom = nn(D.culvert.Q) !== null ? 'entered' : R.drFlood.ok ? 'flood estimate' : null;
  R.drCulv = GD.culvert({ ...D.culvert, Q, Qc, cls: D.cls });
  R.drainHas = R.drFlood.ok || R.drCulv.ok;
}
const drLabel = () => GD.FREQ[S.drain.kind] ? GD.FREQ[S.drain.kind][0] : '';

function drFloodOut() {
  const r = R.drFlood; if (!r.ok) return notes(r.warnings);
  return `<div class="results">${tile('Catchment', f(r.A, 3), 'km²', `${f(r.A * 100, 1)} ha`)}${tile('Runoff coefficient', f(r.Cw, 2), '', 'weighted (eq. 13.6)')}${tile('Time of concentration', f(r.tcMin, 1), 'min', r.tcK !== null ? 'Kirpich (eq. 13.15)' : 'entered')}${tile('Intensity', f(r.I, 1), 'mm/h', `${r.Tr}-year, ${esc(r.IFrom)}`)}${tile('Design flood', f(r.Q, 3), 'm³/s', `${r.Tr}-year (${esc(r.TrFrom)})${r.Qc ? `; ${r.Trc}-year check ${f(r.Qc, 3)}` : ''}`, true)}</div>
    <p class="sub">${r.modified ? `Modified Rational method Q = ARF · C I A / 3.6, ARF = 1 − 0.04 t^(−1/3) A^(1/2) = ${f(r.ARF, 3)}` : 'Rational method Q = C I A / 3.6 (A in km², I in mm/h)'} (Ghana Road Design Guide 2023 eqs 13.3–13.5). Intensity I = I(0.4 h) / (Tc + 0.6)^0.96 from the Appendix C table for the station; return period from Table 13.2 for ${esc(drLabel().toLowerCase())} on a class ${esc(S.drain.cls)} road unless entered.</p>${notes(r.warnings)}`;
}
function drAreaTable() {
  const P = 'drain.areas', opts = Object.fromEntries(Object.entries(GD.C_PRESETS).map(([k, v]) => [k, `${v[0]} — C ${v[1]}`]));
  return `<div class="tbl-wrap"><table>${thr(['<Sub-area', `Area (${S.drain.unit === 'km2' ? 'km²' : S.drain.unit === 'm2' ? 'm²' : 'ha'})`, '<Surface / land use', 'C (override)', ''])}<tbody>${S.drain.areas.map((a, j) => `<tr><td style="min-width:150px">${cell(`${P}.${j}.name`, 'tag wide')}</td><td>${cell(`${P}.${j}.A`)}</td><td><select data-act="set" data-key="${P}.${j}.type" aria-label="Surface">${Object.entries(opts).map(([v, n]) => `<option value="${v}" ${v === a.type ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></td><td>${cell(`${P}.${j}.C`)}</td><td><button class="rowx" data-act="drdelarea" data-i="${j}" aria-label="Remove">×</button></td></tr>`).join('')}</tbody></table></div>
    <p class="sub">Typical C values are the middle of the ranges in Tables 13.4–13.6; Table 13.6 is recommended for culverts and bridges. Enter a C to override.</p>`;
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
function renderDrain() {
  const D = S.drain, P = 'drain', C = D.culvert, Q = 'drain.culvert', I = GD.INLETS[C.inlet] || GD.INLETS.rcpSquare;
  return `<section class="panel"><div class="sheet"><h2>Catchment and design flood</h2><p class="sub">Peak flow by the Rational method (Modified Rational above 1 km²) with the rainfall intensity–duration–frequency tables of the Ghana Road Design Guide (2023) Appendix C.</p>
      <div class="fields">${field('Structure', `${P}.title`, { wide: true })}${sel(`${P}.station`, Object.fromEntries(Object.keys(GD.STATIONS).map((k) => [k, k])), D.station, 'Rainfall station (Appendix C)')}${sel(`${P}.cls`, { A: 'A1/A2', B: 'B1/B2', C: 'C1/C2', D: 'D1/D2', E: 'E' }, D.cls, 'Road design class')}${sel(`${P}.kind`, Object.fromEntries(Object.entries(GD.FREQ).map(([k, v]) => [k, v[0]])), D.kind, 'Structure type', true)}
        ${field('Return period', `${P}.Tr`, { num: 1, unit: 'years', ph: (() => { const fr = GD.frequency(D.kind, D.cls); return fr ? `${fr.design} (Table 13.2)` : ''; })() })}${sel(`${P}.unit`, { ha: 'hectares', km2: 'km²', m2: 'm²' }, D.unit, 'Area unit')}</div>
      ${drAreaTable()}<div class="btns"><button class="btn" data-act="draddarea">Add sub-area</button></div>
      <div class="fields">${field('Flow path length', `${P}.L`, { num: 1, unit: 'm' })}${field('Average slope', `${P}.S`, { num: 1, unit: '%' })}${field('Kirpich factor', `${P}.kf`, { num: 1, ph: '1 (1.3–1.5 for grassed channels)' })}${field('Tc (override)', `${P}.tc`, { num: 1, unit: 'min' })}${field('Intensity (override)', `${P}.I`, { num: 1, unit: 'mm/h' })}</div>
      <div id="drFlood">${drFloodOut()}</div></div>
    <div class="sheet"><h2>Culvert</h2><div class="fields">${sel(`${Q}.inlet`, Object.fromEntries(Object.entries(GD.INLETS).map(([k, v]) => [k, v.label])), C.inlet, 'Culvert and inlet', true)}${field('Barrels', `${Q}.cells`, { num: 1 })}${I.shape === 'box' ? field('Span B', `${Q}.B`, { num: 1, unit: 'm' }) : ''}${field(I.shape === 'box' ? 'Rise D' : 'Diameter D', `${Q}.D`, { num: 1, unit: 'm' })}
        ${field('Length', `${Q}.L`, { num: 1, unit: 'm' })}${field('Barrel slope', `${Q}.So`, { num: 1, unit: '%' })}${field('Tailwater depth', `${Q}.TW`, { num: 1, unit: 'm' })}${field('Allowable headwater', `${Q}.AHW`, { num: 1, unit: 'm', ph: '0.5 m below shoulder' })}
        ${field('Manning n', `${Q}.n`, { num: 1, ph: String(I.n) })}${field('Entrance loss ke', `${Q}.ke`, { num: 1, ph: `${I.ke} (Table 13.49)` })}${field('Discharge (override)', `${Q}.Q`, { num: 1, unit: 'm³/s' })}
        ${sel(`${Q}.bed`, { '': 'Outlet channel: not checked', ...Object.fromEntries(Object.entries(GD.VLIMITS).map(([k, v]) => [k, v[0]])) }, C.bed, 'Outlet channel bed (Table 13.52)', true)}</div>
      <div class="fields">${chk(`${Q}.multilane`, 'Multilane road (1.2 m minimum pipe)')}${chk(`${Q}.silt`, 'Water carrying silt')}</div>
      <div id="drCulv">${drCulvOut()}</div><div id="drCurve" style="max-width:600px">${drCurve()}</div><div class="btns"><button class="btn" data-act="drsize">Find the smallest adequate size</button></div></div></section>`;
}
function refreshDrain() { const set = (id, h) => { const el = document.getElementById(id); if (el) el.innerHTML = h; }; set('drFlood', drFloodOut()); set('drCulv', drCulvOut()); set('drCurve', drCurve()); }
function drainClick(a, btn, i) {
  const D = S.drain;
  switch (a) {
    case 'draddarea': D.areas.push(drArea()); return true;
    case 'drdelarea': D.areas.splice(i, 1); return true;
    case 'drsize': { const Q = nn(D.culvert.Q) ?? (R.drFlood.ok ? R.drFlood.Q : null); if (!Q) { toast('Work out the design flood first.'); return true; }
      const r = GD.sizeUp({ ...D.culvert, Q, cls: D.cls });
      if (!r) { D.sized = { text: 'No standard size up to six barrels meets HW/D 1.5 and the allowable headwater: consider a bridge or a larger box.' }; return true; }
      if (r.B) { D.culvert.B = String(r.B); } D.culvert.D = String(r.D); D.culvert.cells = String(r.cells);
      D.sized = { text: `Smallest adequate size: ${r.cells} × ${r.B ? `${r.B} m × ${r.D} m box` : `${r.D * 1000} mm pipe`}${r.cells > 1 ? 's' : ''} (HW ${f(r.r.b.HW, 2)} m, HW/D ${f(r.r.b.hwD, 2)}). The culvert fields have been set to it.` }; return true; }
    default: return false;
  }
}
function drainMethods(meth) { if (R.drainHas) meth.add('Drainage: Rational and Modified Rational methods with the Appendix C rainfall tables and Table 13.2 design frequencies, culvert hydraulics by inlet control (FHWA HDS-5) and outlet control, Ghana Road Design Guide (2023) Chapter 13'); }
function drainReport(add) {
  if (!R.drainHas) return;
  add('Drainage and culverts', `${R.drFlood.ok ? `<h4>Design flood</h4>${drAreaTable().replace(/<select[^>]*>[\s\S]*?<option value="[^"]*" selected>([^<]*)<\/option>[\s\S]*?<\/select>/g, '$1').replace(/<input[^>]*value="([^"]*)"[^>]*>/g, '$1').replace(/<button[^>]*>[^<]*<\/button>/g, '')}${drFloodOut()}` : ''}${R.drCulv.ok ? `<h4>Culvert</h4>${drCulvOut()}${drCurve(true)}` : ''}`);
}
function drainConclusions(con, recs) {
  if (!R.drCulv.ok) return; con.push(drVerdict());
  const c = R.drCulv;
  if (!c.pass) recs.push(`Enlarge the culvert at ${S.drain.title || 'the crossing'}${S.drain.sized && S.drain.sized.text ? ` (${S.drain.sized.text.split(':')[1].split('(')[0].trim()})` : ''} so that HW/D is at most 1.5 and the headwater is below the allowable level.`);
  if (c.b.Vo > 1.8) recs.push(`Provide outlet protection at ${S.drain.title || 'the culvert'}: ${c.end} (Road Design Guide Table 13.51).`);
}
function drainText(H, L) { if (!R.drainHas) return; H('Drainage and culverts'); if (R.drFlood.ok) L.push(`Design flood ${f(R.drFlood.Q, 3)} m3/s (${R.drFlood.Tr}-year, ${S.drain.station}).`); if (R.drCulv.ok) L.push(drVerdict()); }
