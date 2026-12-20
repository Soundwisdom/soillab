/* ---------- Gravel roads tab ----------
   Inlined into the page script by build.js (at the GRAVELUI marker in app.html). Uses the page's state and helpers like pave-ui.js.
   Calculations are in gravel.js (window.GeoGravel). Each saved sample is assessed as wearing course from its own grading, linear
   shrinkage and CBR; borrow pits not in the register can be entered by hand. Samples are read at render time (withSample runs
   compute), never from computeGravel. */
const GV = window.GeoGravel;
const GV_SUBS = [['material', 'Wearing course material'], ['design', 'Thickness and re-gravelling']];
const GV_SIEVES = [50, 37.5, 26.5, 20, 10, 5, 4.75, 2, 0.425, 0.075];
function gvSeg(x) { return Object.assign({ name: '', len: '', grad: '' }, x || {}); }
function gvMan(x) { return Object.assign({ name: '', p265: '', p475: '', p2: '', p425: '', LS: '', cbr: '', PI: '', type: 'lateritic' }, x || {}); }
function blankGravel() {
  return { sub: 'material', road: '', adt: '', growth: '5', rain: '', interval: '5', tAdopt: '', type: 'lateritic', fBasis: 'lr1111', f: '', dmin: '100', width: '6.0', cf: '1.3', cross: '4', sh: '1.0', cls: '1', mat: '', types: {},
    segments: [gvSeg({ name: 'Section 1' })], manual: [] };
}
function normaliseGravel(o) {
  const b = blankGravel();
  if (!o.gravel) { o.gravel = b; if (o.isExample) Object.assign(o.gravel, window.GeoGravel.example(), { sub: 'material', road: 'Example feeder road, km 0+000 to 6+000' }); }
  o.gravel = Object.assign(b, o.gravel, { types: Object.assign({}, (o.gravel || {}).types || {}) });
  o.gravel.segments = (o.gravel.segments || []).map(gvSeg); o.gravel.manual = (o.gravel.manual || []).map(gvMan);
}

/* ---------- computation ---------- */
function computeGravel() {
  const V = S.gravel, adt = nn(V.adt) ?? (R.paveT && R.paveT.ok && R.paveT.adt ? R.paveT.adt : null);
  R.gvAdtFrom = nn(V.adt) !== null ? 'entered' : adt !== null ? 'Pavement design tab' : null;
  R.gravel = GV.design({ ...V, adt });
  R.gravelHas = R.gravel.ok;
}
/* materials: each saved sample (from its own test results) and the hand-entered borrow pits */
function gvMaterials() {
  const V = S.gravel, out = [];
  reportSamples().forEach((x, i) => {
    const m = withSample(x.data, (r) => { if (!r.gr || !r.gr.ok) return null; const pass = {}; GV_SIEVES.forEach((d) => { const v = r.gr.passingAt(d); if (v !== null && v !== undefined) pass[d] = v; });
      const c = G.cbrAtCompaction(r.specs || [], 95); return { pass, LS: r.lim ? r.lim.LS : null, PI: r.lim ? r.lim.PI : null, cbr: c ? +c.cbr.toFixed(0) : null }; });
    if (!m) return;
    const id = sampleIdOf(x.data) || `Sample ${i + 1}`, p = x.data.project || {};
    out.push({ key: `s${i}`, src: 'sample', id, label: `${id}${p.location ? `, ${p.location}` : ''}`, r: GV.material({ ...m, name: id, type: V.types[gvTypeKey(id)] || 'lateritic' }) });
  });
  V.manual.forEach((m, k) => out.push({ key: `m${k}`, src: 'manual', k, id: m.name || `Borrow pit ${k + 1}`, label: m.name || `Borrow pit ${k + 1}`, r: GV.material(m) }));
  return out;
}
const gvCls = () => (S.gravel.cls === '2' ? 2 : 1);
/* meets cl. 10.4: zone E, CBR, oversize and the grading envelope of the class */
const gvOk = (m) => m.r.ok && m.r.env[gvCls()].ok !== false;
const gvDone = (m) => m.r.complete && (m.src === 'manual' || m.r.env[gvCls()].ok !== null);
const gvTypeKey = (id) => String(id).replace(/\./g, '_');
const gvAdopted = (mats) => mats.find((m) => m.key === S.gravel.mat) || null;

/* ---------- charts ---------- */
function gvZoneChart(mats, small) {
  const pts = mats.filter((m) => m.r.Gc !== null && m.r.Sp !== null);
  const F = frame({ x: [0, 44], y: [0, 500], xl: 'Grading coefficient Gc', yl: 'Shrinkage product Sp', w: small ? 500 : 560, h: small ? 300 : 340, xd: 0, yd: 0 });
  let s = F.open('Gravel wearing course material classification, GHA Figure 10.1');
  const box = (x0, x1, y0, y1, z, fill) => `<rect x="${F.X(x0)}" y="${F.Y(y1)}" width="${F.X(x1) - F.X(x0)}" height="${F.Y(y0) - F.Y(y1)}" fill="${fill}" fill-opacity="0.1" stroke="var(--ink)" stroke-opacity="0.45"/><text x="${(F.X(x0) + F.X(x1)) / 2}" y="${(F.Y(y0) + F.Y(y1)) / 2}" text-anchor="middle" style="font-size:11px"><tspan font-weight="600">${z}</tspan> ${GV.ZONES[z]}</text>`;
  s += box(0, 44, 365, 500, 'D', 'var(--crit)') + box(0, 16, 100, 365, 'A', 'var(--crit)') + box(16, 34, 100, 365, 'E', 'var(--good)') + box(34, 44, 100, 365, 'C', 'var(--crit)') + box(0, 44, 0, 100, 'B', 'var(--crit)');
  pts.forEach((m, k) => { const x = F.X(Math.min(44, Math.max(0, m.r.Gc))), y = F.Y(Math.min(500, Math.max(0, m.r.Sp))); s += dot(x, y, m.key === S.gravel.mat ? 'var(--accent)' : 'var(--s1)', `${esc(m.label)}: Gc ${f(m.r.Gc, 1)}, Sp ${f(m.r.Sp, 0)}, zone ${m.r.zone} (${m.r.zoneName.toLowerCase()})`, 4.5) + `<text x="${x + 7}" y="${k % 2 ? y + 14 : y - 6}" style="font-size:10px">${esc(String(m.id).split(/[\s/]/)[0])}</text>`; });
  return `${s}${F.close}${pts.length ? '' : '<p class="sub">Enter the grading and linear shrinkage of a material to plot it.</p>'}`;
}

/* ---------- material page ---------- */
function gvMatTable(mats) {
  if (!mats.length) return '<p class="sub">No sample with a grading yet: test a sample on the Grading and Limits tabs, or enter a borrow pit below.</p>';
  const cls = S.gravel.cls === '2' ? 2 : 1, yes = (v) => (v === null ? '<span class="unit">—</span>' : v ? '<span class="pill PASS">PASS</span>' : '<span class="pill FAIL">FAIL</span>');
  return `<div class="tbl-wrap"><table>${thr(['<Material', 'Gc', 'P0.425 (%)', 'LS (%)', 'Sp', '<Zone', `Grading ${GV.ENVELOPES[cls].name}`, 'CBR at 95%', 'Oversize (%)', '<Gravel type', 'Result', ''])}<tbody>${mats.map((m) => { const r = m.r, e = r.env[cls];
    const typeSel = m.src === 'sample' ? `<select data-act="set" data-key="gravel.types.${esc(gvTypeKey(m.id))}" aria-label="Gravel type">${Object.entries(GV.F_TYPES).map(([k, t]) => `<option value="${k}" ${k === r.type ? 'selected' : ''}>${esc(t.label)}</option>`).join('')}</select>` : esc(GV.F_TYPES[r.type].label);
    return `<tr><td style="text-align:left;white-space:normal;min-width:150px">${esc(m.label)}</td><td class="num">${f(r.Gc, 1)}</td><td class="num">${f(r.p425, 0)}</td><td class="num">${f(r.LS, 1)}</td><td class="num">${f(r.Sp, 0)}</td><td style="text-align:left">${r.zone ? `${r.zone} ${esc(r.zoneName.toLowerCase())}` : '—'}</td>
      <td>${yes(e.ok)}${e.bad.length ? ` <span class="unit">${e.bad.join(', ')} mm</span>` : ''}</td><td class="num">${r.cbr ?? '—'}</td><td class="num">${f(r.over, 0)}</td><td style="text-align:left">${typeSel}</td><td>${yes(!gvDone(m) ? null : gvOk(m))}</td>
      <td>${S.gravel.mat === m.key ? '<span class="unit">for design</span>' : `<button class="btn" style="padding:3px 8px;font-size:12px" data-act="gvuse" data-k="${m.key}" data-t="${r.type}">Use for design</button>`}</td></tr>`; }).join('')}</tbody></table></div>
    <p class="sub">Gc = (P26.5 − P2) × P4.75 / 100 and Sp = LS × P0.425 on the grading normalised to 100% passing 37.5 mm (GHA Table 10.1); sizes not sieved are interpolated on log size. Zone E of Figure 10.1 is required unless the Engineer approves otherwise; soaked CBR ≥ 20 at 95% MDD (cl. 10.4). The full grading envelope is checked only for samples tested on the Grading tab, not for hand-entered borrow pits.</p>`;
}
function gvAdvice(mats) {
  const cls = gvCls(), out = [];
  mats.forEach((m) => { if (m.r.zone && m.r.zone !== 'E') out.push(`${m.label}: ${m.r.advice}`);
    const e = m.r.env[cls]; if (e.ok === false) out.push(`${m.label}: outside the ${GV.ENVELOPES[cls].name} grading at ${e.bad.join(', ')} mm${cls === 1 && m.r.env[2].ok ? '; it is within Class 2' : ''}: blend with another gravel or screen it (cl. 10.4, 10.8).`);
    if (m.r.cbr !== null && m.r.cbr < 20) out.push(`${m.label}: soaked CBR ${m.r.cbr} below 20 at 95% MDD.`); });
  return out.length ? notes(out) : '';
}
function gvManTable() {
  const P = 'gravel.manual';
  if (!S.gravel.manual.length) return '<div class="btns"><button class="btn" data-act="gvaddman">Add borrow pit</button></div>';
  return `<div class="tbl-wrap"><table>${thr(['<Borrow pit', 'P26.5 (%)', 'P4.75 (%)', 'P2 (%)', 'P0.425 (%)', 'LS (%)', 'CBR at 95%', 'PI', '<Gravel type', ''])}<tbody>${S.gravel.manual.map((m, k) => `<tr><td style="min-width:180px">${cell(`${P}.${k}.name`, 'tag wide')}</td>${['p265', 'p475', 'p2', 'p425', 'LS', 'cbr', 'PI'].map((c) => `<td>${cell(`${P}.${k}.${c}`)}</td>`).join('')}
    <td><select data-act="set" data-key="${P}.${k}.type" aria-label="Gravel type">${Object.entries(GV.F_TYPES).map(([v, t]) => `<option value="${v}" ${v === m.type ? 'selected' : ''}>${esc(t.label)}</option>`).join('')}</select></td><td><button class="rowx" data-act="gvdelman" data-i="${k}" aria-label="Remove">×</button></td></tr>`).join('')}</tbody></table></div>
    <p class="sub">Percentages passing on the grading normalised to 100% passing 37.5 mm.</p><div class="btns"><button class="btn" data-act="gvaddman">Add borrow pit</button></div>`;
}
function renderGvMaterial() {
  const V = S.gravel, P = 'gravel', mats = gvMaterials();
  return `<div class="sheet"><h2>Road</h2><p class="sub">Gravel wearing course for unsealed roads to the GHA Standard Specification (2007) Section 10, with gravel loss from the TRRL Kenya studies (LR 1111, 1984). The material class (1 or 2, by maximum particle size) is set by the Special Specification.</p>
      <div class="fields">${field('Road', `${P}.road`, { wide: true })}${sel(`${P}.cls`, { 1: 'Class 1 (20 mm maximum)', 2: 'Class 2 (37.5 mm maximum)' }, V.cls, 'Material class', true)}</div></div>
    <div class="sheet"><h2>Samples and borrow pits</h2><div id="gvMat">${gvMatTable(mats)}${gvAdvice(mats)}</div></div>
    <div class="sheet"><h2>Other borrow pits</h2>${gvManTable()}</div>
    <div class="sheet"><h2>Classification (Figure 10.1)</h2><div id="gvZone" style="max-width:600px">${gvZoneChart(mats)}</div></div>`;
}

/* ---------- design page ---------- */
function gvSegTable() {
  const P = 'gravel.segments', d = R.gravel; let j = 0;
  const qs = S.gravel.segments.map((s) => (d.ok && nn(s.len) > 0 ? d.sections[j++] : null));
  return `<div class="tbl-wrap"><table>${thr(['<Section', 'Length (km)', 'Gradient (%)', 'Loss, year 1 (mm)', `Loss over ${d.ok ? d.n : '—'} years (mm)`, 'Design thickness (mm)', ...(d.ok && d.tAdopt ? [`Life of ${d.tAdopt} mm (years)`] : []), 'Turnout spacing (m)', ''])}<tbody>${S.gravel.segments.map((s, k) => { const q = qs[k];
    return `<tr><td style="min-width:200px">${cell(`${P}.${k}.name`, 'tag wide')}</td><td>${cell(`${P}.${k}.len`)}</td><td>${cell(`${P}.${k}.grad`)}</td><td class="calc" id="gvl${k}">${q ? f(q.gl1, 1) : '—'}</td><td class="calc" id="gvt${k}">${q ? f(q.total, 0) : '—'}</td><td class="calc" id="gvd${k}"><b>${q ? q.T : '—'}</b></td>${d.ok && d.tAdopt ? `<td class="calc" id="gvy${k}">${q ? f(q.life, 1) : '—'}</td>` : ''}<td class="calc" id="gvs${k}">${q ? f(q.turnout, 0) : '—'}</td><td><button class="rowx" data-act="gvdelseg" data-i="${k}" aria-label="Remove section">×</button></td></tr>`; }).join('')}</tbody></table></div>`;
}
function gvDesignOut() {
  const d = R.gravel; if (!d.ok) return notes(d.warnings || []);
  const L = d.length, wavg = (k) => d.sections.reduce((s, x) => s + x[k] * x.len, 0) / L;
  const tiles = `<div class="results">${tile('Traffic', f(d.adt, 0), 'veh/day', R.gvAdtFrom || '')}${tile('Material constant f', f(d.f, 2), '', GV.F_TYPES[d.type].label.toLowerCase())}${tile('Gravel loss', f(wavg('gl1'), 1), 'mm/year', `${f(d.rate, 0)} mm per 100 veh/day`)}${tile('Design thickness', `${Math.min(...d.sections.map((x) => x.T))}–${Math.max(...d.sections.map((x) => x.T))}`, 'mm', `${d.dmin} mm + ${d.n} years of loss`, true)}${d.width ? tile('Crown height', f(d.crown, 0), 'mm', `${d.cross}% crossfall`) : ''}</div>`;
  const rows = d.sections.map((x) => `<tr><td style="text-align:left">${esc(x.name)}</td><td class="num">${x.T}</td><td class="num">${x.layers} × ${f(x.each, 0)}</td><td class="num">${f(x.perKm.vol, 0)}</td><td class="num">${f(x.perKm.loose, 0)}</td><td class="num">${f(x.perKm.lossVol, 0)}</td><td class="num">${f(x.perKm.regravelLoose, 0)}</td><td class="num">${x.qty ? f(x.qty.loose, 0) : '—'}</td></tr>`).join('');
  const tot = d.totals ? `<tr><td style="text-align:left"><b>Total (${f(L, 2)} km)</b></td><td></td><td></td><td></td><td></td><td class="num"><b>${f(d.totals.annual, 0)}</b></td><td></td><td class="num"><b>${f(d.totals.loose, 0)}</b></td></tr>` : '';
  return `${tiles}<div class="tbl-wrap"><table>${thr(['<Section', 'Thickness (mm)', 'Layers (mm)', 'Compacted (m³/km)', 'Loose (m³/km)', 'Lost a year (m³/km)', `Re-gravel every ${d.n} years, loose (m³/km)`, 'Construction, loose (m³)'])}<tbody>${rows}${tot}</tbody></table></div>
    <p class="sub">Annual gravel loss GLA = f · TA² / (TA² + 50) · (4.2 + 0.092 TA + 3.50 RL² + 1.88 VC) mm (TRRL LR 1111 eqn 4.1), TA = ${f((365 * d.adt) / 1000, 1)} thousand vehicles a year in year 1 growing at ${f(100 * d.r, 1)}%, RL = ${f(d.RL, 2)} m. Design thickness = ${d.dmin} mm to remain at re-gravelling + the loss over ${d.n} years, rounded up to 25 mm; layers 100–200 mm thick (cl. 10.7). Loose volumes at ${f(d.cf, 2)} × compacted; carriageway width ${f(d.width, 1)} m.</p>
    ${notes([...d.warnings, ...d.sections.flatMap((x) => x.warnings.map((w) => `${x.name}: ${w}`))])}`;
}
function gvControl() {
  const d = R.gravel; if (!d.ok || !d.tests) return '';
  const t = d.tests;
  return `<div class="tbl-wrap"><table>${thr(['<Requirement', '<Value', '<Source'])}<tbody>
    <tr><td style="text-align:left">Compaction</td><td style="text-align:left">at least 95% MDD (GHA S1), moisture 80–105% of OMC; final trim in cut before 25% of the compactive effort</td><td style="text-align:left">cl. 10.7</td></tr>
    <tr><td style="text-align:left">Layers</td><td style="text-align:left">100–200 mm compacted; thicker courses in two or more layers; proof roll each layer</td><td style="text-align:left">cl. 10.7, 10.9</td></tr>
    <tr><td style="text-align:left">Crossfall</td><td style="text-align:left">${f(d.cross, 1)}% on the carriageway (crown ${f(d.crown, 0)} mm above the edge); gravel shoulders 4–6%</td><td style="text-align:left">Road Design Guide Tables 6.4, 6.5</td></tr>
    <tr><td style="text-align:left">Turnouts (mitre drains)</td><td style="text-align:left">${d.sections.map((x) => `${esc(x.name)}: every ${f(x.turnout, 0)} m`).join('; ')}; at least 0.6 m wide, 30° (never over 45°) to the side drain</td><td style="text-align:left">Road Design Guide cl. 13.5.6.2.2, Table 13.34</td></tr>
    <tr><td style="text-align:left">Tolerances</td><td style="text-align:left">level Hmax 25 mm; thickness Dmax 30 mm, Daverage 0 mm</td><td style="text-align:left">cl. 10.11</td></tr>
    <tr><td style="text-align:left">Black cotton or swelling soils</td><td style="text-align:left">place the wearing course over an imported selected layer</td><td style="text-align:left">cl. 10.5</td></tr></tbody></table></div>
    <h4>Testing for ${f(t.area, 0)} m² per layer (${f(t.vol, 0)} m³ compacted)</h4>
    <div class="tbl-wrap"><table>${thr(['<Test', '<Frequency', 'Number'])}<tbody>
    <tr><td style="text-align:left">MDD and OMC (GHA S1)</td><td style="text-align:left">each new material and once per 350 m² of each layer</td><td class="num">${t.mdd}</td></tr>
    <tr><td style="text-align:left">Field dry density</td><td style="text-align:left">once per 350 m² of each layer, at least three per section</td><td class="num">${t.fdd}</td></tr>
    <tr><td style="text-align:left">Soaked CBR and plasticity index</td><td style="text-align:left">each new source and once per 150 m³</td><td class="num">${t.cbrPi}</td></tr>
    <tr><td style="text-align:left">Grading</td><td style="text-align:left">once per 300 m³</td><td class="num">${t.grading}</td></tr></tbody></table></div><p class="sub">GHA Standard Specification (2007) Section 2, testing of gravel wearing course.</p>`;
}
function renderGvDesign() {
  const V = S.gravel, P = 'gravel', mats = gvMaterials(), ad = gvAdopted(mats);
  return `<div class="sheet"><h2>Traffic, climate and material</h2><div class="fields">${field('Traffic (both directions)', `${P}.adt`, { num: 1, unit: 'veh/day', ph: R.paveT && R.paveT.ok ? `${f(R.paveT.adt, 0)} (Pavement design)` : 'ADT' })}${field('Traffic growth', `${P}.growth`, { num: 1, unit: '% a year' })}${field('Mean annual rainfall', `${P}.rain`, { num: 1, unit: 'mm' })}
      ${sel(`${P}.type`, Object.fromEntries(Object.entries(GV.F_TYPES).map(([k, t]) => [k, t.label])), V.type, 'Gravel type')}${sel(`${P}.fBasis`, GV.F_BASIS, V.fBasis, 'Material constant')}${field('f (override)', `${P}.f`, { num: 1, ph: f(GV.fOf(V.type, V.fBasis), 2) })}</div>
      <p class="sub">${ad ? `Design material: ${esc(ad.label)} (zone ${ad.r.zone || '—'}${gvOk(ad) ? ', meets cl. 10.4' : gvDone(ad) ? ', does not meet cl. 10.4' : ''}). ` : 'Choose the design material on the Wearing course material page. '}f: lateritic 0.94 (1.29 in LR 1111), quartzitic 1.10 (1.51), volcanic 0.70 (0.96), sandstone 1.38, coral 1.50.</p></div>
    <div class="sheet"><h2>Thickness and re-gravelling</h2><div class="fields">${field('Minimum thickness to remain', `${P}.dmin`, { num: 1, unit: 'mm', ph: '100' })}${field('Re-gravelling interval', `${P}.interval`, { num: 1, unit: 'years', ph: '5' })}${field('Adopted thickness (check)', `${P}.tAdopt`, { num: 1, unit: 'mm', ph: 'life of a thickness' })}
      ${field('Carriageway width', `${P}.width`, { num: 1, unit: 'm' })}${field('Crossfall', `${P}.cross`, { num: 1, unit: '%', ph: '4 (gravel)' })}${field('Loose / compacted volume', `${P}.cf`, { num: 1, ph: '1.3' })}</div>
      ${gvSegTable()}<div class="btns"><button class="btn" data-act="gvaddseg">Add section</button></div><div id="gvDes">${gvDesignOut()}</div></div>
    <div class="sheet"><h2>Construction and control</h2><div id="gvCtl">${gvControl()}</div></div>`;
}

function renderGravel() {
  const sub = S.gravel.sub || 'material';
  const nav = `<div class="chips" role="tablist" aria-label="Gravel roads">${GV_SUBS.map(([k, n]) => `<button class="chip" data-act="gvsub" data-k="${k}" aria-pressed="${k === sub}">${n}</button>`).join('')}</div>`;
  return `<section class="panel">${nav}${sub === 'design' ? renderGvDesign() : renderGvMaterial()}</section>`;
}
function refreshGravel() {
  const set = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; }, sub = S.gravel.sub || 'material';
  if (sub === 'material') { const mats = gvMaterials(); set('gvMat', gvMatTable(mats) + gvAdvice(mats)); set('gvZone', gvZoneChart(mats)); return; }
  const d = R.gravel; let j = 0;
  S.gravel.segments.forEach((s, k) => { const q = d.ok && nn(s.len) > 0 ? d.sections[j++] : null; set('gvl' + k, q ? f(q.gl1, 1) : '—'); set('gvt' + k, q ? f(q.total, 0) : '—'); set('gvd' + k, `<b>${q ? q.T : '—'}</b>`); set('gvy' + k, q && q.life !== null ? f(q.life, 1) : '—'); set('gvs' + k, q ? f(q.turnout, 0) : '—'); });
  set('gvDes', gvDesignOut()); set('gvCtl', gvControl());
}
function gravelClick(a, btn, i) {
  const V = S.gravel;
  switch (a) {
    case 'gvsub': V.sub = btn.dataset.k; return true;
    case 'gvuse': V.mat = btn.dataset.k; if (btn.dataset.t) V.type = btn.dataset.t; toast('Design material set: its gravel type sets the material constant on the Thickness page.'); return true;
    case 'gvaddman': V.manual.push(gvMan()); return true;
    case 'gvdelman': V.manual.splice(i, 1); if (V.mat === `m${i}`) V.mat = ''; return true;
    case 'gvaddseg': V.segments.push(gvSeg({ name: `Section ${V.segments.length + 1}` })); return true;
    case 'gvdelseg': V.segments.splice(i, 1); return true;
    default: return false;
  }
}

/* ---------- report ---------- */
function gravelVerdict(mats) {
  const d = R.gravel; if (!d.ok) return '';
  const ad = gvAdopted(mats), good = mats.filter(gvOk);
  return `${S.gravel.road || 'The road'} (${f(d.length, 2)} km, ${f(d.adt, 0)} vehicles a day): gravel loss ${f(d.sections.reduce((s, x) => s + x.gl1 * x.len, 0) / d.length, 0)} mm a year on average, design wearing course ${d.sections.map((x) => `${x.T} mm (${x.name})`).join(', ')} for re-gravelling every ${d.n} years.${ad ? ` Design material ${ad.label}: zone ${ad.r.zone || '—'} of GHA Figure 10.1${gvOk(ad) ? ', meets cl. 10.4' : gvDone(ad) ? ', does not meet cl. 10.4' : ''}.` : ''}${mats.length ? ` ${good.length} of ${mats.length} materials meet the GHA wearing course requirements${good.length ? ` (${good.map((m) => m.id).join(', ')})` : ''}.` : ''}`;
}
function gravelMethods(meth) {
  if (!R.gravelHas) return;
  meth.add('Gravel roads: GHA Standard Specification (2007) Section 10 (Table 10.1, Figure 10.1, cl. 10.4–10.11); gravel loss by the TRRL equation (LR 1111, 1984, eqn 4.1); crossfall and turnouts to the Ghana Road Design Guide (2023) Tables 6.4, 6.5, 13.34');
}
function gravelReport(add) {
  if (!R.gravelHas) return;
  const mats = gvMaterials();
  add('Gravel road design', `<p>${esc(gravelVerdict(mats))}</p><h4>Wearing course material</h4>${gvMatTable(mats).replace(/<button[^>]*>[^<]*<\/button>/g, '').replace(/<select[^>]*>[\s\S]*?<option value="[^"]*" selected>([^<]*)<\/option>[\s\S]*?<\/select>/g, '$1')}${gvAdvice(mats)}${gvZoneChart(mats, true)}
    <h4>Thickness and re-gravelling</h4>${gvDesignOut()}<h4>Construction and control</h4>${gvControl()}`);
}
function gravelConclusions(con, recs) {
  if (!R.gravelHas) return;
  const mats = gvMaterials(), d = R.gravel; con.push(gravelVerdict(mats));
  recs.push(`Construct the gravel wearing course ${d.sections.map((x) => `${x.T} mm thick on ${x.name}`).join(', ')}, in ${Math.max(...d.sections.map((x) => x.layers))} layer(s) compacted to 95% MDD at ${f(d.cross, 1)}% crossfall, and programme re-gravelling every ${d.n} years (about ${d.totals ? f(d.totals.regravelLoose, 0) : '—'} m³ loose each time); grade regularly to keep the camber and the drains open.`);
  const bad = mats.filter((m) => gvDone(m) && !gvOk(m)); if (bad.length) recs.push(`Do not use ${bad.map((m) => m.id).join(', ')} as wearing course as dug: blend or screen them (mechanical stabilisation, cl. 10.8) and retest against Table 10.1 and Figure 10.1.`);
  if (d.sections.some((x) => x.grad > 6)) recs.push('On the steep sections consider spot improvement (sealing or a paved surface) to reduce gravel loss and erosion.');
}
function gravelText(H, L) {
  if (!R.gravelHas) return;
  H('Gravel road design'); L.push(gravelVerdict(gvMaterials()));
}
