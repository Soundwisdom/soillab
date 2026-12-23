/* ---------- Asphalt mix design tab (Marshall) ----------
   Inlined into the page script by build.js (at the MIXUI marker in app.html). Uses the page's state and helpers like lab-ui.js.
   Calculations are in asphalt.js (window.GeoAsphalt). The design density feeds the pavement quantities. */
const GA = window.GeoAsphalt;
const MIX_SUBS = [['blend', 'Aggregate blend'], ['marshall', 'Marshall tests'], ['design', 'Mix design']];
/* stockpile gradings are kept as arrays on GeoAsphalt.SIEVES (sieve sizes cannot be path keys) */
function mixPile(p, k) {
  const SV = window.GeoAsphalt.SIEVES;
  const grad = Array.isArray(p && p.grad) ? SV.map((_, j) => (p.grad[j] ?? '')) : SV.map((s) => (p && p.pass && p.pass[s] != null ? String(p.pass[s]) : ''));
  return { name: (p && p.name) || `Stockpile ${k + 1}`, pct: (p && p.pct) ?? '', gsb: (p && p.gsb) ?? '', gsa: (p && p.gsa) ?? '', active: !!(p && (p.active === true || p.active === 'true')), grad };
}
function mixSpecimen(x) { return Object.assign({ A: '', C: '', B: '', h: '', stab: '', flow: '' }, x || {}); }
function blankMix() {
  return { sub: 'blend', id: 'MIX-1', source: '', date: '', binder: 'AC-20 viscosity graded bitumen', mix: 'I-WC14', criteria: 'gha', mould: '4', gb: '1.030', ring: '1', vaDesign: '', method: 'va', nmps: '', gse: '', soaked: { unsoaked: '', soaked: '' },
    piles: ['Coarse aggregate', 'Medium aggregate', 'Fine aggregate (crusher dust)', 'Filler'].map((name, k) => mixPile({ name, active: k === 3 }, k)),
    sets: ['4.5', '5.0', '5.5', '6.0', '6.5'].map((pb) => ({ pb, gmm: '', specimens: [1, 2, 3].map(() => mixSpecimen()) })) };
}
function normaliseMix(o) {
  const b = blankMix();
  if (!o.mix) { o.mix = b; if (o.isExample) { const ex = window.GeoAsphalt.example(); Object.assign(o.mix, ex, { sub: 'blend', id: 'MIX-1', source: 'Example quarry, km 4+200', date: '', binder: b.binder }); } }
  o.mix = Object.assign(b, o.mix, { soaked: Object.assign(b.soaked, o.mix.soaked || {}) });
  o.mix.piles = (o.mix.piles || []).map(mixPile);
  o.mix.sets = (o.mix.sets || []).map((s) => ({ pb: s.pb ?? '', gmm: s.gmm ?? '', specimens: (s.specimens || []).map(mixSpecimen) }));
}

/* ---------- computation ---------- */
const mixPiles = () => S.mix.piles.map((p) => ({ ...p, pass: Object.fromEntries(GA.SIEVES.map((s, j) => [s, p.grad[j]]).filter(([, v]) => v !== '' && v != null)) }));
var MIX_MEMO = null; // the mix results depend only on S.mix
function computeMix() {
  const key = JSON.stringify(S.mix);
  if (MIX_MEMO && MIX_MEMO.key === key) { R.mix = MIX_MEMO.mix; R.mixHas = MIX_MEMO.mixHas; return; }
  computeMixNow(); MIX_MEMO = { key, mix: R.mix, mixHas: R.mixHas };
}
function computeMixNow() {
  const M = S.mix;
  R.mix = GA.design({ ...M, piles: mixPiles() });
  R.mixHas = R.mix.ok && R.mix.opt !== null;
}
const mixLc = (t) => t.charAt(0).toLowerCase() + t.slice(1);
const mixSpec = () => GA.MIXES[S.mix.mix] || GA.MIXES['I-WC14'];
const mixVaD = () => nn(S.mix.vaDesign) ?? (mixSpec().dbm ? 6 : 4);

/* ---------- charts ---------- */
function blendChart(d, small) {
  const env = mixSpec().env, bl = R.mix.blend || GA.blend(mixPiles());
  if (!bl || !bl.ok) return '<p class="sub">Enter the stockpile gradings and proportions to draw the combined grading.</p>';
  const top = Math.max(...Object.keys(env).map(Number)), x0 = LOG(0.075) - 0.05, x1 = LOG(top) + 0.08;
  const ticks = [0.075, 0.15, 0.3, 1, 2, 4, 6.3, 10, 14, 20, 28, 37.5, 50].filter((t) => LOG(t) >= x0 && LOG(t) <= x1).map((t) => [LOG(t), String(t)]);
  const F = frame({ x: [x0, x1], y: [0, 100], xl: 'Sieve size (mm, log scale)', yl: 'Percentage passing (%)', w: small ? 520 : 600, h: small ? 290 : 330, xTicks: ticks, xGrid: true, yd: 0 });
  let s = F.open('Combined aggregate grading');
  const E = Object.entries(env).map(([k, v]) => ({ d: +k, lo: v[0], hi: v[1] })).sort((a, b) => b.d - a.d);
  const up = E.map((e) => [F.X(LOG(e.d)), F.Y(e.hi)]), lo = E.map((e) => [F.X(LOG(e.d)), F.Y(e.lo)]).reverse();
  s += `<path d="${path(up.concat(lo))}Z" fill="var(--accent)" fill-opacity="0.12" stroke="none" clip-path="url(#${F.clipId})"/>`;
  s += `<path d="${path(up)}" fill="none" stroke="var(--accent)" stroke-width="1.25" stroke-dasharray="5 3"/><path d="${path(lo.slice().reverse())}" fill="none" stroke="var(--accent)" stroke-width="1.25" stroke-dasharray="5 3"/>`;
  const pts = Object.entries(bl.pass).map(([k, v]) => [+k, v]).filter(([k]) => LOG(k) >= x0 && LOG(k) <= x1).sort((a, b) => b[0] - a[0]);
  s += `<path d="${path(pts.map(([k, v]) => [F.X(LOG(k)), F.Y(v)]))}" fill="none" stroke="var(--s1)" stroke-width="2"/>`;
  pts.forEach(([k, v]) => { const e = env[k], out = e && (v < e[0] - 0.05 || v > e[1] + 0.05); s += dot(F.X(LOG(k)), F.Y(v), out ? 'var(--crit)' : 'var(--s1)', `<b>${f(v, 1)}</b>% passing ${k} mm${e ? ` (limits ${e[0]}–${e[1]})` : ''}`, 3.5); });
  return `<div class="legend"><span><i class="dot" style="background:var(--s1)"></i>Combined grading</span><span><i class="dash" style="border-color:var(--accent)"></i>${esc(mixSpec().name)} envelope</span></div>${s}${F.close}`;
}
function mixChart(k, small) {
  const d = R.mix; if (!d.ok) return '';
  const L = { stab: ['Stability (kN)', 1], flow: ['Flow (mm)', 1], va: ['Air voids Va (%)', 1], vma: ['VMA (%)', 1], vfa: ['VFB (%)', 0], gmb: ['Bulk specific gravity Gmb', 3] }[k];
  const pts = d.sets.filter((s) => s[k] !== null).map((s) => [s.pb, s[k]]); if (pts.length < 2) return '';
  const [a, b] = d.range, fit = d.fit[k], curve = []; if (fit) for (let i = 0; i <= 40; i++) { const x = a + ((b - a) * i) / 40; curve.push([x, fit(x)]); }
  const ys = [...pts.map((p) => p[1]), ...curve.map((p) => p[1])], C = d.crit;
  const lim = k === 'stab' ? C.stab.filter((v) => v !== Infinity) : k === 'flow' ? C.flow : k === 'va' ? C.va : k === 'vfa' ? C.vfa : k === 'vma' && d.vmaReq ? [d.vmaReq, null] : null;
  const yl = [Math.min(...ys, ...(lim ? lim.filter((v) => v !== null && v < 50) : [])), Math.max(...ys, ...(lim && k !== 'stab' ? lim.filter((v) => v !== null) : []))], pad = (yl[1] - yl[0]) * 0.12 || 0.5;
  const y = [yl[0] - pad, yl[1] + pad], dd = L[1];
  const extra = (F) => { let s = '';
    if (lim) lim.filter((v) => v !== null && v !== Infinity).forEach((v) => { if (v !== null && v >= y[0] && v <= y[1]) s += `<line x1="${F.m.l}" x2="${F.m.l + F.pw}" y1="${F.Y(v)}" y2="${F.Y(v)}" stroke="var(--crit)" stroke-dasharray="4 3" stroke-opacity="0.7"/>`; });
    if (d.opt !== null) { const x = F.X(d.opt); s += `<line x1="${x}" x2="${x}" y1="${F.m.t}" y2="${F.m.t + F.ph}" stroke="var(--accent)" stroke-width="1.5"/><text x="${x + 4}" y="${F.m.t + 12}" style="font-size:10px;fill:var(--accent)">${f(d.opt, 1)}%</text>`; }
    return s; };
  return lineChart({ label: L[0], x: [a - 0.25, b + 0.25], y, xl: 'Binder content (% of mix)', yl: L[0], xd: 1, yd: dd, small: true, extra,
    series: [{ pts: curve, color: 'var(--s1)', marks: false }, { pts, color: 'var(--s1)', line: false, tips: pts.map((p) => `${f(p[0], 1)}% binder: <b>${f(p[1], dd)}</b>`) }] });
}
function mixCharts(small) {
  if (!R.mix.ok) return '';
  return `<div class="grid2">${['stab', 'flow', 'gmb', 'va', 'vma', 'vfa'].map((k) => `<div>${mixChart(k, small)}</div>`).join('')}</div><p class="sub">Points are the means of the specimens at each binder content; curves are least-squares quadratics. Dashed red lines are the GHA limits; the vertical line is the optimum binder content.</p>`;
}

/* ---------- blend page ---------- */
function blendTable() {
  const M = S.mix, env = mixSpec().env, bl = R.mix.blend, P = 'mix.piles';
  const sizes = GA.SIEVES.filter((s) => env[s] || M.piles.some((p) => p.grad[GA.SIEVES.indexOf(s)] !== ''));
  const head = thr(['Sieve (mm)', ...M.piles.map((p) => `<${esc(p.name)}`), 'Combined', 'Limits', '']);
  const rows = sizes.map((s) => { const j = GA.SIEVES.indexOf(s), e = env[s], v = bl && bl.ok ? bl.pass[s] : undefined, ok = e && v !== undefined ? v >= e[0] - 0.05 && v <= e[1] + 0.05 : null;
    return `<tr><td class="num">${s}</td>${M.piles.map((_, k) => `<td>${cell(`${P}.${k}.grad.${j}`)}</td>`).join('')}<td class="calc" id="mxc${j}">${v === undefined ? '—' : f(v, 1)}</td><td class="num">${e ? `${e[0]}–${e[1]}` : '—'}</td><td id="mxk${j}">${ok === null ? '' : ok ? '<span style="color:var(--good)">✓</span>' : '<span style="color:var(--crit)">✕</span>'}</td></tr>`; }).join('');
  return `<div class="tbl-wrap"><table>${head}<tbody>${rows}</tbody></table></div>`;
}
function blendOut() {
  const d = R.mix, bl = d.blend;
  if (!bl || !bl.ok) return notes(d.warnings || []);
  const tiles = `<div class="results">${tile('Combined Gsb', bl.gsb ? f(bl.gsb, 3) : '—', '', 'bulk, oven-dry')}${tile('Combined Gsa', bl.gsa ? f(bl.gsa, 3) : '—', '', 'apparent')}${tile('Passing 0.075 mm', bl.pass[0.075] != null ? f(bl.pass[0.075], 1) : '—', '%', '')}${tile('Nominal max. size', d.nmps ?? '—', 'mm', 'Table 17.6 note 1')}${tile('Grading', d.env ? (d.env.ok ? 'Within' : 'Outside') : '—', '', `GHA Table ${mixSpec().dbm ? '17.8' : '17.3'}`, true)}</div>`;
  return tiles + notes((d.warnings || []).filter((w) => /grading|proportions|filler|Gsb/i.test(w)));
}
function renderBlend() {
  const M = S.mix, P = 'mix';
  const piles = M.piles.map((p, k) => `<tr><td style="min-width:200px">${cell(`${P}.piles.${k}.name`, 'tag wide')}</td><td>${cell(`${P}.piles.${k}.pct`)}</td><td>${cell(`${P}.piles.${k}.gsb`)}</td><td>${cell(`${P}.piles.${k}.gsa`)}</td>
    <td style="text-align:center"><input type="checkbox" data-act="set" data-key="${P}.piles.${k}.active" ${p.active ? 'checked' : ''} aria-label="Active filler"></td><td><button class="rowx" data-act="mxdelpile" data-i="${k}" aria-label="Remove stockpile">×</button></td></tr>`).join('');
  return `<div class="sheet"><h2>Mix</h2><p class="sub">Hot-mix asphalt to the GHA Standard Specification (2007) Section 17, designed by the Marshall method (AASHTO T 245, Asphalt Institute MS-2), cl. 17.3.4.</p>
      <div class="fields">${field('Mix design no.', `${P}.id`)}${sel(`${P}.mix`, Object.fromEntries(Object.entries(GA.MIXES).map(([k, m]) => [k, m.name])), M.mix, 'Mix type', true)}${field('Aggregate source', `${P}.source`, { wide: true })}${field('Binder', `${P}.binder`, { wide: true })}${field('Date', `${P}.date`, { ph: 'dd/mm/yyyy' })}</div></div>
    <div class="sheet"><h2>Stockpiles</h2><div class="tbl-wrap"><table>${thr(['<Stockpile', 'Proportion (%)', 'Gsb (bulk)', 'Gsa (apparent)', 'Active filler', ''])}<tbody>${piles}</tbody></table></div>
      <p class="sub">Specific gravities by BS EN 1097-6 or ASTM C127 / C128 (the Aggregate tests on the Road materials tab). Active filler (hydrated lime) is limited to 1% of the aggregate, cl. 17.3.2(c).</p>
      <div class="btns"><button class="btn" data-act="mxaddpile">Add stockpile</button><button class="btn" data-act="mxauto">Suggest proportions</button></div></div>
    <div class="sheet"><h2>Gradings (% passing)</h2>${blendTable()}</div>
    <div class="sheet"><h2>Combined grading</h2><div id="mxBlend">${blendOut()}</div><div id="mxBlendChart" style="max-width:640px">${blendChart()}</div></div>`;
}

/* ---------- Marshall page ---------- */
function setTable(s, j) {
  const P = `mix.sets.${j}`, d = R.mix, ds = d.ok ? d.sets.find((x) => x.i === j) : null;
  const rows = s.specimens.map((x, k) => { const r = GA.specimen(x, S.mix.ring, S.mix.mould);
    return `<tr><td class="num">${k + 1}</td>${['A', 'C', 'B', 'h', 'stab', 'flow'].map((c) => `<td>${cell(`${P}.specimens.${k}.${c}`)}</td>`).join('')}
      <td class="calc" id="mxg${j}_${k}">${r.ok ? f(r.gmb, 3) : '—'}</td><td class="calc" id="mxv${j}_${k}">${r.ok ? f(r.vol, 1) : '—'}</td><td class="calc" id="mxr${j}_${k}">${r.ok && r.ratio ? f(r.ratio, 2) : '—'}</td><td class="calc" id="mxs${j}_${k}">${r.ok && r.stab !== null ? f(r.stab, 2) : '—'}</td>
      <td><button class="rowx" data-act="mxdelsp" data-i="${j}" data-k="${k}" aria-label="Remove specimen">×</button></td></tr>`; }).join('');
  return `<div class="sheet"><div class="fields">${field('Binder content', `${P}.pb`, { num: 1, unit: '% of mix' })}${field('Gmm measured (T 209)', `${P}.gmm`, { num: 1, ph: 'if tested' })}<div class="field"><label>&nbsp;</label><button class="btn" data-act="mxdelset" data-i="${j}">Remove this binder content</button></div></div>
    <div class="tbl-wrap"><table>${thr(['No.', 'Mass in air A (g)', 'Mass in water C (g)', 'Mass SSD B (g)', 'Height (mm)', 'Stability reading', 'Flow (mm)', 'Gmb', 'Volume (cm³)', 'Ratio', 'Stability (kN)', ''])}<tbody>${rows}</tbody></table></div>
    <div class="btns"><button class="btn" data-act="mxaddsp" data-i="${j}">Add specimen</button><span class="sub" id="mxset${j}">${ds ? `Mean Gmb ${f(ds.gmb, 3)}, Gmm ${f(ds.gmm, 3)}, Va ${f(ds.va, 1)}%, VMA ${f(ds.vma, 1)}%, VFB ${f(ds.vfa, 0)}%, stability ${f(ds.stab, 1)} kN, flow ${f(ds.flow, 1)} mm` : ''}</span></div></div>`;
}
function renderMarshall() {
  const M = S.mix, P = 'mix';
  return `<div class="sheet"><h2>Marshall specimens</h2><p class="sub">Specimens compacted with ${R.mix.crit ? R.mix.crit.blows : 75} blows on each face (${R.mix.crit ? esc(R.mix.crit.name) : 'GHA Table 17.5'}). Gmb = A / (B − C) (AASHTO T 166). The stability reading is multiplied by the proving ring factor (enter 1 for a load cell reading in kN) and by the correlation ratio for the specimen volume (MS-2 Table 7.1; Table 7.4 for 152.4 mm moulds).</p>
      <div class="fields">${sel(`${P}.mould`, { 4: '101.6 mm (4 in) mould, AASHTO T 245', 6: '152.4 mm (6 in) mould, ASTM D5581 (aggregate over 25 mm)' }, M.mould, 'Mould', true)}${field('Binder specific gravity Gb', `${P}.gb`, { num: 1, ph: '1.030' })}${field('Proving ring factor', `${P}.ring`, { num: 1, unit: 'kN per division', ph: '1 = kN' })}
        ${field('Unsoaked stability', `${P}.soaked.unsoaked`, { num: 1, unit: 'kN', ph: 'immersion test' })}${field('Soaked stability', `${P}.soaked.soaked`, { num: 1, unit: 'kN', ph: '24 h at 60 °C' })}</div></div>
    ${M.sets.map(setTable).join('')}<div class="btns"><button class="btn" data-act="mxaddset">Add binder content</button></div>`;
}

/* ---------- design page ---------- */
function mixVerdict() {
  const d = R.mix; if (!R.mixHas) return '';
  const r = d.res;
  return `${S.mix.id} ${d.mix.name}: optimum binder content ${f(d.opt, 1)}% by mass of mix (${d.method === 'avg' ? 'average of the binder contents at maximum stability, maximum density and the design air voids' : `at ${f(d.vaD, 1)}% air voids`}). At the optimum: stability ${f(r.stab, 1)} kN, flow ${f(r.flow, 1)} mm, Va ${f(r.va, 1)}%, VMA ${f(r.vma, 1)}%${r.vfa !== null ? `, VFB ${f(r.vfa, 0)}%` : ''}, Gmb ${f(r.gmb, 3)}. ${d.pass ? 'The mix meets' : 'The mix does not meet'} the ${d.criteria === 'gha' ? `GHA requirements (Section 17) for ${mixLc(d.mix.name)}` : `${d.crit.name} criteria and the GHA grading for ${mixLc(d.mix.name)}`}${d.okRange ? `; binder contents ${f(d.okRange[0], 1)}–${f(d.okRange[1], 1)}% meet all of them` : ''}.`;
}
function mixChecks() {
  const d = R.mix; if (!R.mixHas) return '';
  const row = (lbl, v, lim, ok, src) => `<tr><td style="text-align:left">${lbl}</td><td class="num">${v}</td><td class="num">${lim}</td><td>${ok === null ? '<span class="unit">—</span>' : ok ? '<span class="pill PASS">PASS</span>' : '<span class="pill FAIL">FAIL</span>'}</td><td style="text-align:left">${src}</td></tr>`;
  let s = d.checks.map((q) => row(q.lbl, q.v === null ? '—' : f(q.v, q.d), q.lim, q.ok, q.k === 'vma' ? 'GHA Table 17.6, MS-2 Table 7.3' : esc(d.crit.name))).join('');
  s += row('Combined grading', d.env.ok ? 'within' : `outside at ${d.env.bad.map((r) => r.size).join(', ')} mm`, 'envelope', d.env.ok, `GHA Table ${d.mix.dbm ? '17.8' : '17.3'}`);
  if (d.retained !== null) s += row('Retained stability after soaking', `${f(d.retained, 0)}%`, d.crit.retained ? `≥ ${d.crit.retained}% (loss ≤ ${100 - d.crit.retained}%)` : '≥ 75% (advisory)', d.crit.retained ? d.retained >= d.crit.retained : d.retained >= 75, d.crit.retained ? 'GHA Table 17.9 (ASTM D1075)' : 'Common practice');
  if (d.res.dp !== null) s += row('Dust proportion P0.075 / Pbe', f(d.res.dp, 2), `${d.dpLim[0]}–${d.dpLim[1]}`, d.res.dp >= d.dpLim[0] && d.res.dp <= d.dpLim[1], 'MS-2 section 5.10 (advisory)');
  return `<div class="tbl-wrap"><table>${thr(['<Property at the optimum', 'Value', 'Requirement', '', '<Source'])}<tbody>${s}</tbody></table></div>`;
}
function mixSummary() {
  const d = R.mix; if (!d.ok) return '';
  return `<div class="tbl-wrap"><table>${thr(['Binder (%)', 'Specimens', 'Gmb', 'Gmm', 'Va (%)', 'VMA (%)', 'VFB (%)', 'Stability (kN)', 'Flow (mm)', 'Pbe (%)'])}<tbody>${d.sets.map((s) => `<tr><td class="num">${f(s.pb, 1)}</td><td class="num">${s.n}</td><td class="num">${f(s.gmb, 3)}</td><td class="num">${f(s.gmm, 3)}${s.gmmIn ? ' <span class="unit">T 209</span>' : ''}</td><td class="num">${f(s.va, 1)}</td><td class="num">${f(s.vma, 1)}</td><td class="num">${s.vfa === null ? '—' : f(s.vfa, 0)}</td><td class="num">${s.stab === null ? '—' : f(s.stab, 1)}</td><td class="num">${s.flow === null ? '—' : f(s.flow, 1)}</td><td class="num">${f(s.pbe, 2)}</td></tr>`).join('')}</tbody></table></div>
    <p class="sub">Gsb ${f(d.gsb, 3)} (combined), Gse ${f(d.gse, 3)} (${esc(d.gseFrom)}), Gb ${f(d.gb, 3)}, absorbed binder Pba ${f(d.pba, 2)}% of aggregate. Gmm at each binder content = 100 / (Ps/Gse + Pb/Gb); Va = 100 (Gmm − Gmb)/Gmm; VMA = 100 − Gmb Ps/Gsb; VFB = 100 (VMA − Va)/VMA (MS-2).</p>`;
}
function jmf() {
  const d = R.mix; if (!R.mixHas) return '';
  const t = d.targets, piles = S.mix.piles.filter((p) => nn(p.pct) > 0);
  return `<div class="tbl-wrap"><table>${thr(['<Job mix formula', 'Value'])}<tbody>
      ${piles.map((p) => `<tr><td style="text-align:left">${esc(p.name)}</td><td class="num">${f((nn(p.pct) * (100 - d.opt)) / d.blend.total, 1)}% of mix (${esc(p.pct)}% of aggregate)</td></tr>`).join('')}
      <tr><td style="text-align:left"><b>Binder (${esc(S.mix.binder)})</b></td><td class="num"><b>${f(d.opt, 1)}% of mix</b></td></tr>
      <tr><td style="text-align:left">Marshall density (Gmb)</td><td class="num">${f(t.gmb, 3)} Mg/m³</td></tr><tr><td style="text-align:left">Maximum density (Gmm)</td><td class="num">${f(t.gmm, 3)} Mg/m³</td></tr>
      <tr><td style="text-align:left">Field compaction (GHA Table 2.8)</td><td class="num">≥ ${f(t.pctGmm, 0)}% of Gmm = ${f(t.byGmm, 3)} Mg/m³, or ≥ 97% of Marshall density = ${f(t.byMarshall, 3)} Mg/m³</td></tr>
      ${d.mix.dbm ? `<tr><td style="text-align:left">Voids in the completed layer</td><td class="num">within ${d.crit.va[0]}–${d.crit.va[1]}% (cl. 17.4.5); layer ${d.mix.minLayer}–150 mm thick</td></tr>` : `<tr><td style="text-align:left">Cores (cl. 17.3.6)</td><td class="num">≥ 93% of Gmm = ${f(t.core, 3)} Mg/m³</td></tr>`}
      <tr><td style="text-align:left">Temperatures (AC-20)</td><td class="num">mixing 150–170 °C, start of compaction ≥ 130 °C${d.mix.dbm ? '' : ', end of compaction ≥ 100 °C'} (cl. ${d.mix.dbm ? '17.4.4' : '17.3.5'})</td></tr></tbody></table></div>
    <p class="sub">The binder content of the working mix is agreed with the Engineer after the plant and site trials (cl. 17.3.4). Tolerances on the job mix formula are set by the Special Specification.</p>`;
}
function mixDesignOut() {
  const d = R.mix;
  if (!d.ok) return notes(d.warnings || []);
  if (!R.mixHas) return `${mixSummary()}${notes(d.warnings)}`;
  const r = d.res;
  return `<div class="results">${tile('Optimum binder', f(d.opt, 1), '% of mix', d.method === 'avg' ? 'average of three' : `at Va ${f(d.vaD, 1)}%`, true)}${tile('Stability', f(r.stab, 1), 'kN', d.crit.stab[1] === Infinity ? `min. ${f(d.crit.stab[0], 1)}` : `${f(d.crit.stab[0], 1)}–${f(d.crit.stab[1], 0)}`)}${tile('Flow', f(r.flow, 1), 'mm', `${f(d.crit.flow[0], 1)}–${f(d.crit.flow[1], 1)}`)}
      ${tile('VMA', f(r.vma, 1), '%', d.vmaReq ? `min. ${f(d.vmaReq, 1)}` : '')}${tile('VFB', r.vfa === null ? '—' : f(r.vfa, 0), '%', d.crit.vfa ? `${d.crit.vfa[0]}–${d.crit.vfa[1]}` : '')}${tile('Gmb', f(r.gmb, 3), 'Mg/m³', `Gmm ${f(r.gmm, 3)}`)}</div>
    <div class="verdict" style="margin:12px 0">${esc(mixVerdict())}</div>${mixChecks()}${notes(d.warnings)}`;
}
function renderMixDesign() {
  const P = 'mix', M = S.mix, d = R.mix;
  const crit = { gha: `GHA Table ${mixSpec().dbm ? '17.9' : '17.5'} for the mix type`, ...Object.fromEntries(Object.entries(GA.MS2).map(([k, c]) => [k, c.name])) };
  return `<div class="sheet"><h2>Design settings</h2><div class="fields">${sel(`${P}.criteria`, crit, M.criteria, 'Marshall criteria', true)}${sel(`${P}.method`, { va: 'At the design air voids (MS-2, 7th edition)', avg: 'Average of max. stability, max. density and design air voids' }, M.method, 'Optimum binder content', true)}
      ${field('Design air voids', `${P}.vaDesign`, { num: 1, unit: '%', ph: mixSpec().dbm ? '6 (middle of 4–8)' : '4 (middle of 3–5)' })}${field('Nominal max. size', `${P}.nmps`, { num: 1, unit: 'mm', ph: d.nmps ? `${d.nmps} from grading` : '' })}${field('Gse (override)', `${P}.gse`, { num: 1, ph: d.ok ? f(d.gse, 3) : 'from Gmm' })}</div></div>
    <div class="sheet"><h2>Result</h2><div id="mxDesign">${mixDesignOut()}</div></div>
    <div class="sheet"><h2>Marshall curves</h2><div id="mxCharts">${mixCharts()}</div></div>
    <div class="sheet"><h2>Volumetrics by binder content</h2><div id="mxSum">${mixSummary()}</div></div><div class="sheet"><h2>Job mix formula</h2><div id="mxJmf">${jmf() || '<p class="sub">The job mix formula appears when the optimum is found.</p>'}</div></div>`;
}

function renderMix() {
  const sub = S.mix.sub || 'blend';
  const nav = `<div class="chips" role="tablist" aria-label="Asphalt mix design">${MIX_SUBS.map(([k, n]) => `<button class="chip" data-act="mxsub" data-k="${k}" aria-pressed="${k === sub}">${n}</button>`).join('')}</div>`;
  return `<section class="panel">${nav}${sub === 'marshall' ? renderMarshall() : sub === 'design' ? renderMixDesign() : renderBlend()}</section>`;
}
function refreshMix() {
  const set = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; }, sub = S.mix.sub || 'blend', d = R.mix;
  if (sub === 'blend') {
    const env = mixSpec().env, bl = d.blend;
    GA.SIEVES.forEach((s, j) => { const v = bl && bl.ok ? bl.pass[s] : undefined, e = env[s], ok = e && v !== undefined ? v >= e[0] - 0.05 && v <= e[1] + 0.05 : null;
      set('mxc' + j, v === undefined ? '—' : f(v, 1)); set('mxk' + j, ok === null ? '' : ok ? '<span style="color:var(--good)">✓</span>' : '<span style="color:var(--crit)">✕</span>'); });
    set('mxBlend', blendOut()); set('mxBlendChart', blendChart());
  } else if (sub === 'marshall') {
    S.mix.sets.forEach((s, j) => { s.specimens.forEach((x, k) => { const r = GA.specimen(x, S.mix.ring, S.mix.mould); set(`mxg${j}_${k}`, r.ok ? f(r.gmb, 3) : '—'); set(`mxv${j}_${k}`, r.ok ? f(r.vol, 1) : '—'); set(`mxr${j}_${k}`, r.ok && r.ratio ? f(r.ratio, 2) : '—'); set(`mxs${j}_${k}`, r.ok && r.stab !== null ? f(r.stab, 2) : '—'); });
      const ds = d.ok ? d.sets.find((q) => q.i === j) : null; set('mxset' + j, ds ? `Mean Gmb ${f(ds.gmb, 3)}, Gmm ${f(ds.gmm, 3)}, Va ${f(ds.va, 1)}%, VMA ${f(ds.vma, 1)}%, VFB ${f(ds.vfa, 0)}%, stability ${f(ds.stab, 1)} kN, flow ${f(ds.flow, 1)} mm` : ''); });
  } else {
    set('mxDesign', mixDesignOut()); set('mxCharts', mixCharts()); set('mxSum', mixSummary()); set('mxJmf', jmf() || '<p class="sub">The job mix formula appears when the optimum is found.</p>');
  }
}
function mixClick(a, btn, i) {
  const M = S.mix;
  switch (a) {
    case 'mxsub': M.sub = btn.dataset.k; return true;
    case 'mxaddpile': M.piles.push(mixPile({}, M.piles.length)); return true;
    case 'mxdelpile': M.piles.splice(i, 1); return true;
    case 'mxauto': { const p = GA.autoBlend(mixPiles(), mixSpec().env); if (!p) { toast('Enter the gradings of two to six stockpiles first.'); return true; } p.forEach((x, k) => { M.piles[k].pct = String(x); }); toast('Proportions set to bring the blend closest to the middle of the envelope. Check them against what the plant can feed; the Marshall specimens must be made with the blend you adopt.'); return true; }
    case 'mxaddset': { const last = M.sets[M.sets.length - 1]; M.sets.push({ pb: last && nn(last.pb) !== null ? String(+(nn(last.pb) + 0.5).toFixed(1)) : '', gmm: '', specimens: [1, 2, 3].map(() => mixSpecimen()) }); return true; }
    case 'mxdelset': M.sets.splice(i, 1); return true;
    case 'mxaddsp': M.sets[i].specimens.push(mixSpecimen()); return true;
    case 'mxdelsp': M.sets[i].specimens.splice(+btn.dataset.k, 1); return true;
    default: return false;
  }
}

/* ---------- certificate, report ---------- */
function mixCert() {
  const d = R.mix; if (!d.ok) return null;
  return { title: 'Asphalt mix design certificate (Marshall)', std: 'AASHTO T 245, T 166, T 209; Asphalt Institute MS-2; GHA Standard Specification (2007) Section 17', items: `${S.mix.id}: ${d.mix.name}`,
    extra: [['Aggregate source', S.mix.source], ['Binder', S.mix.binder], ['Date', S.mix.date]],
    body: `${mixDesignOut()}${mixSummary()}${mixCharts(true)}${jmf()}`, verdict: R.mixHas ? mixVerdict() : 'The mix design is incomplete.' };
}
function mixMethods(meth) {
  if (!R.mix.ok) return;
  meth.add('Asphalt mix design: Marshall method, AASHTO T 245 (2 × 75 blows), T 166 (Gmb), T 209 (Gmm), Asphalt Institute MS-2 volumetrics; GHA Standard Specification (2007) Tables 17.3, 17.5, 17.6 (17.8, 17.9 for dense bitumen macadam)');
}
function mixReport(add) {
  if (!R.mix.ok) return;
  add('Asphalt mix design', `<p>${esc(S.mix.id)}: ${esc(R.mix.mix.name)}${S.mix.source ? `, aggregate from ${esc(S.mix.source)}` : ''}; binder ${esc(S.mix.binder)}.</p>
    <h4>Aggregate blend</h4>${blendTable().replace(/<input[^>]*value="([^"]*)"[^>]*>/g, '$1')}${blendChart(null, true)}
    <h4>Marshall test results</h4>${mixSummary()}${mixCharts(true)}<h4>Design</h4>${mixDesignOut()}<h4>Job mix formula</h4>${jmf()}`);
}
function mixConclusions(con, recs) {
  if (!R.mixHas) return;
  con.push(mixVerdict());
  if (R.mix.pass) recs.push(`Use the job mix formula of ${S.mix.id} (binder ${f(R.mix.opt, 1)}%) for the plant and site trials; confirm the working mix with the Engineer and control field density against ${f(R.mix.targets.byGmm, 3)} Mg/m³ (${f(R.mix.targets.pctGmm, 0)}% of Gmm).`);
  else recs.push(`Redesign ${S.mix.id}: adjust the aggregate proportions or sources until the mix meets GHA Section 17, then repeat the Marshall tests.`);
}
function mixText(H, L) {
  if (!R.mix.ok) return;
  H('Asphalt mix design');
  R.mix.sets.forEach((s) => L.push(`${f(s.pb, 1)}%: Gmb ${f(s.gmb, 3)}, Va ${f(s.va, 1)}%, VMA ${f(s.vma, 1)}%, VFB ${s.vfa === null ? '-' : f(s.vfa, 0)}%, stability ${s.stab === null ? '-' : f(s.stab, 1)} kN, flow ${s.flow === null ? '-' : f(s.flow, 1)} mm`));
  if (R.mixHas) L.push(mixVerdict());
}
