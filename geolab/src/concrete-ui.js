/* ---------- Concrete tab ----------
   Inlined into the page script by build.js (at the CONCUI marker in app.html). Uses the page's state and helpers like lab-ui.js.
   Calculations are in concrete.js (window.GeoConcrete). */
const GC = window.GeoConcrete;
const CC_SUBS = [['mix', 'Mix design'], ['cubes', 'Cube tests and conformity']];
function ccSpec(x) { return Object.assign({ age: '28', mass: '', load: '', l: '', w: '', h: '' }, x || {}); }
function ccSample(x, n) { return Object.assign({ id: n ? `CC-${String(n).padStart(2, '0')}` : '', date: '', element: '', volume: '', slump: '', trial: false, specimens: ['7', '7', '28', '28', '28', '28'].map((age) => ccSpec({ age })) }, x || {}); }
function blankConc() {
  return { sub: 'mix', cls: 'C25/30', exposure: 'A', margin: 'gha', sd: '', k: '1.64', M: '', cement: 'opc', coarse: 'crushed', fine: 'uncrushed', size: '20', slump: '75', wc: '', W: '', rd: '', rdc: '3.15', air: '1', fines: '', p600: '', densityBy: 'fig5', nResults: '',
    vol: '0.05', fineMc: '', fineAbs: '', coarseMc: '', coarseAbs: '', basis: 'cube', shape: 'cube', a: '150', element: '', target: '75', lotVol: '', samples: [ccSample({}, 1)] };
}
function normaliseConc(o) {
  const b = blankConc();
  if (!o.conc) { o.conc = b; if (o.isExample) Object.assign(o.conc, window.GeoConcrete.example(), { sub: 'mix' }); }
  o.conc = Object.assign(b, o.conc);
  o.conc.samples = (o.conc.samples || []).map((s) => ccSample({ ...s, specimens: (s.specimens || []).map(ccSpec) }));
}

/* ---------- computation ---------- */
function computeConc() {
  const K = S.conc, def = { shape: K.shape, a: K.a };
  R.ccMix = GC.mixDesign(K);
  R.ccBatch = R.ccMix.ok ? GC.batch(R.ccMix, K.vol, K) : null;
  R.ccSamples = K.samples.map((s) => GC.sample(s, def));
  const C = GC.CLASSES[K.cls], fck = C ? (K.basis === 'cyl' ? C.cyl : C.cube) : null;
  R.ccFck = fck;
  R.ccConf = GC.conformity(R.ccSamples.map((r, i) => ({ id: r.id || `Sample ${i + 1}`, f: r.f28, date: K.samples[i].date, i })).filter((x, i) => !K.samples[i].trial), fck);
  const trial = K.samples.map((s, i) => ({ s, r: R.ccSamples[i] })).filter((x) => x.s.trial);
  R.ccTrial = trial.length ? GC.trialMix(trial.flatMap((x) => (x.r.ages.find((a) => a.age === 28) || { fs: [] }).fs.map(half05)), fck) : null;
  R.concHas = R.ccSamples.some((r) => r.f28 !== null) || (R.ccMix.ok && K.cls !== '');
}
const half05 = (v) => Math.round(v * 2) / 2;
const ccDefSize = () => (S.conc.shape === 'cyl' ? `${S.conc.a || 150} mm × ${2 * (nn(S.conc.a) || 150)} mm cylinders` : `${S.conc.a || 150} mm cubes`);

/* ---------- mix design page ---------- */
function ccMixOut() {
  const d = R.ccMix; if (!d.ok) return notes(d.warnings);
  const tiles = `<div class="results">${tile('Target mean', f(d.target, 0), 'N/mm²', `fck ${d.fck} + ${f(d.margin, 1)} (${esc(d.marginFrom)})`)}${tile('Free w/c', f(d.wc, 2), '', `${esc(d.wcFrom)}; max. ${d.wcMax}`, true)}${tile('Free water', f(d.W, 0), 'kg/m³', `slump ${GC.SLUMP_BANDS['s' + (d.band + 1)].split(' (')[0]}`)}${tile('Cement', f(d.Cm, 0), 'kg/m³', `min. ${d.cmin}`, true)}${tile('Wet density', f(d.D, 0), 'kg/m³', esc(d.densityFrom))}</div>`;
  const rows = [['Cement', d.Cm], ['Free water', d.W], [`Fine aggregate (${f(d.p, 0)}%, ${esc(d.pFrom)})`, d.fine], ...d.split.map((x) => [`Coarse aggregate ${x.d === 10 ? '5–10' : x.d === 20 ? '10–20' : '20–40'} mm`, x.mass])];
  const B = R.ccBatch;
  const tbl = `<div class="tbl-wrap"><table>${thr(['<Constituent', 'Per m³ (kg, SSD)', `Trial batch ${B ? f(B.V, 3) : ''} m³ (kg, as weighed)`])}<tbody>${rows.map(([n, m], k) => `<tr><td style="text-align:left">${n}</td><td class="num">${f(m, 0)}</td><td class="num">${B ? f(k === 0 ? B.cement : k === 1 ? B.water : k === 2 ? B.fine : B.coarse[k - 3].mass, 2) : '—'}</td></tr>`).join('')}
    <tr><td style="text-align:left"><b>Total</b></td><td class="num"><b>${f(d.D, 0)}</b></td><td class="num"><b>${B ? f(B.cement + B.water + B.fine + B.coarse.reduce((s, x) => s + x.mass, 0), 2) : '—'}</b></td></tr></tbody></table></div>`;
  const chk = `<div class="tbl-wrap"><table>${thr(['<Requirement (GHA Table 18.3)', 'Value', 'Limit', ''])}<tbody>
    <tr><td style="text-align:left">Free water/cement ratio</td><td class="num">${f(d.wc, 2)}</td><td class="num">≤ ${d.wcMax}</td><td>${d.wc <= d.wcMax + 1e-9 ? '<span class="pill PASS">PASS</span>' : '<span class="pill FAIL">FAIL</span>'}</td></tr>
    <tr><td style="text-align:left">Cement content</td><td class="num">${f(d.Cm, 0)} kg/m³</td><td class="num">≥ ${d.cmin}</td><td>${d.Cm >= d.cmin - 1e-9 ? '<span class="pill PASS">PASS</span>' : '<span class="pill FAIL">FAIL</span>'}</td></tr>
    <tr><td style="text-align:left">Estimated 7-day strength</td><td class="num">${f(d.target * d.f7est, 0)} N/mm²</td><td class="num">${f(100 * d.f7est, 0)}% of 28-day (DoE Table 2)</td><td></td></tr></tbody></table></div>`;
  return `${tiles}${tbl}<p class="sub">DoE method: free water from Table 3 (${d.fa === d.ca ? `${d.ca} aggregate` : `uncrushed fine, crushed coarse: 2/3 W(fine) + 1/3 W(coarse)`}), ${d.size} mm maximum size; free w/c for the target mean ${d.target} N/mm² from Figure 4 through the Table 2 value ${d.f05} N/mm² at 0.5 (${d.cem === 'rhpc' ? 'class 52.5' : 'class 42.5'}, ${d.ca} coarse aggregate); cement = W / (w/c) to the nearest 5 kg; wet density ${d.densityFrom === 'absolute volume' ? `by absolute volume (1000 − W − C/${S.conc.rdc || 3.15} − ${f(d.air * 10, 0)} L air) × ${f(d.rdA, 2)}` : `from Figure 5 for relative density ${f(d.rdA, 2)} (SSD)`}; total aggregate = D − C − W (C4); fine aggregate ${f(d.p, 0)}% (${esc(d.pFrom)}); coarse split ${d.size === 40 ? '1 : 1.5 : 3' : d.size === 20 ? '1 : 2' : 'single size'}. Batch masses corrected for the aggregate moisture and absorption entered.</p>${chk}${notes(d.warnings)}`;
}
/* DoE Figure 4: the printed curves, the curve through the Table 2 point and the design point */
function ccFig4(small) {
  const d = R.ccMix; if (!d.ok) return '';
  const xs = []; for (let w = 0.3; w <= 0.9001; w += 0.01) xs.push(+w.toFixed(2));
  const printed = Object.keys(GC.F4_CURVES).map((n) => ({ pts: xs.map((w) => [w, GC.onCurve(+n, w)]).filter((p) => p[1] <= 90), color: 'var(--grid)', marks: false }));
  const mine = xs.map((w) => [w, GC.strengthAt(w, d.f05)]).filter((p) => p[1] <= 90);
  return lineChart({ label: 'DoE Figure 4: compressive strength against free-water/cement ratio', x: [0.3, 0.9], y: [0, 90], xl: 'Free-water/cement ratio', yl: 'Compressive strength (N/mm²)', xd: 1, yd: 0, small: true,
    series: [...printed, { name: `Curve through ${d.f05} N/mm² at 0.5 (Table 2)`, pts: mine, color: 'var(--s1)', marks: false }, { name: 'Design', pts: [[d.wcEst, d.target]], color: 'var(--accent)', line: false, tips: [`Target mean ${d.target} N/mm² at w/c <b>${f(d.wcEst, 3)}</b>`] }],
    extra: (F) => `<line x1="${F.X(d.wcEst)}" x2="${F.X(d.wcEst)}" y1="${F.Y(d.target)}" y2="${F.m.t + F.ph}" stroke="var(--accent)" stroke-dasharray="4 3"/><line x1="${F.m.l}" x2="${F.X(d.wcEst)}" y1="${F.Y(d.target)}" y2="${F.Y(d.target)}" stroke="var(--accent)" stroke-dasharray="4 3"/>` });
}
function ccTrialOut() {
  const t = R.ccTrial; if (!t) return '<p class="sub">Tick "trial mix" on the samples from the three trial batches (Cube tests page) to check them against cl. 18.5.3.</p>';
  return `<p>Trial mixes (cl. 18.5.3): ${t.n} results at 28 days, mean ${f(t.mean, 1)} N/mm² (required ≥ ${R.ccFck + 4}), lowest ${f(t.min, 1)} (required ≥ ${R.ccFck - 4}): <b>${t.ok ? 'accepted' : 'not accepted'}</b>${t.enough ? '' : '; nine results (three batches × three cubes) are required'}.</p>`;
}
function renderCcMix() {
  const K = S.conc, P = 'conc';
  return `<div class="sheet"><h2>Concrete</h2><p class="sub">Designed concrete to the GHA Standard Specification (2007) Section 18 (BS EN 206), proportioned by the DoE method (BRE, Design of normal concrete mixes). The design is a starting point for the trial mixes of cl. 18.5.3.</p>
      <div class="fields">${sel(`${P}.cls`, Object.fromEntries(Object.keys(GC.CLASSES).map((k) => [k, `${k} (cube ${GC.CLASSES[k].cube} N/mm²)`])), K.cls, 'Class (Table 18.3)')}${sel(`${P}.exposure`, { A: 'Moderate or intermediate (A)', B: 'Severe (B)' }, K.exposure, 'Exposure', true)}${sel(`${P}.margin`, { gha: 'GHA: fcm = fck + 12', fig3: 'k × s, s from DoE Figure 3', ks: 'k × standard deviation (entered)', entered: 'Entered' }, K.margin, 'Margin')}
        ${K.margin === 'ks' || K.margin === 'fig3' ? `${field('Standard deviation', `${P}.sd`, { num: 1, unit: 'N/mm²', ph: K.margin === 'fig3' ? 'blank: Figure 3 line A' : '' })}${K.margin === 'fig3' ? field('Number of results', `${P}.nResults`, { num: 1, ph: '20 or more uses s (≥ line B)' }) : ''}${field('k', `${P}.k`, { num: 1, ph: '1.64 (5% defectives)' })}` : K.margin === 'entered' ? field('Margin', `${P}.M`, { num: 1, unit: 'N/mm²' }) : ''}</div></div>
    <div class="sheet"><h2>Materials and workability</h2><div class="fields">${sel(`${P}.cement`, { opc: 'Portland cement CEM I 42.5 (OPC)', rhpc: 'Rapid-hardening (CEM I 52.5)' }, K.cement, 'Cement', true)}${sel(`${P}.coarse`, { crushed: 'Crushed', uncrushed: 'Uncrushed (gravel)' }, K.coarse, 'Coarse aggregate')}${sel(`${P}.fine`, { uncrushed: 'Uncrushed (natural sand)', crushed: 'Crushed' }, K.fine, 'Fine aggregate')}
        ${sel(`${P}.size`, { 10: '10 mm', 20: '20 mm', 40: '40 mm' }, K.size, 'Maximum size')}${field('Target slump', `${P}.slump`, { num: 1, unit: 'mm', ph: '75 (cl. 18.5.5)' })}${field('Free w/c (override)', `${P}.wc`, { num: 1, ph: R.ccMix.ok ? `${f(R.ccMix.wcEst, 2)} from Figure 4` : '' })}${field('Free water (override)', `${P}.W`, { num: 1, unit: 'kg/m³' })}
        ${field('Aggregate relative density (SSD)', `${P}.rd`, { num: 1, ph: K.coarse === 'uncrushed' ? '2.6 (uncrushed)' : '2.7 (crushed)' })}${field('Sand passing 600 µm', `${P}.p600`, { num: 1, unit: '%', ph: 'for Figure 6' })}${field('Fine aggregate (override)', `${P}.fines`, { num: 1, unit: '%', ph: R.ccMix.ok ? `${R.ccMix.p} (${R.ccMix.pFrom.split(',')[0]})` : '' })}
        ${sel(`${P}.densityBy`, { fig5: 'DoE Figure 5', absvol: 'Absolute volume' }, K.densityBy || 'fig5', 'Wet density')}${K.densityBy === 'absvol' ? `${field('Cement relative density', `${P}.rdc`, { num: 1, ph: '3.15' })}${field('Air', `${P}.air`, { num: 1, unit: '%', ph: '1' })}` : ''}</div></div>
    <div class="sheet"><h2>Mix proportions</h2><div class="fields">${field('Trial batch volume', `${P}.vol`, { num: 1, unit: 'm³' })}${field('Sand moisture', `${P}.fineMc`, { num: 1, unit: '%' })}${field('Sand absorption', `${P}.fineAbs`, { num: 1, unit: '%' })}${field('Coarse moisture', `${P}.coarseMc`, { num: 1, unit: '%' })}${field('Coarse absorption', `${P}.coarseAbs`, { num: 1, unit: '%' })}</div>
      <div id="ccMix">${ccMixOut()}</div><div id="ccFig4" style="max-width:560px">${ccFig4()}</div><div id="ccTrial">${ccTrialOut()}</div></div>
    <div class="sheet"><h2>Non-structural concrete (Table 18.4)</h2><div class="tbl-wrap"><table>${thr(['<Class', 'Mix by volume', 'Cement (kg)', 'Aggregate (m³)', 'Max. water (L)', 'Max. w/c', '28-day strength (MPa)'])}<tbody>${Object.entries(GC.NS).map(([k, x]) => `<tr><td style="text-align:left">${k}</td><td class="num">${x.mix}</td><td class="num">${x.cement}</td><td class="num">${x.agg}</td><td class="num">${x.water}</td><td class="num">${x.wc}</td><td class="num">${x.f}</td></tr>`).join('')}</tbody></table></div></div>`;
}

/* ---------- cube tests page ---------- */
function ccSampleCard(s, j) {
  const P = `conc.samples.${j}`, r = R.ccSamples[j], def = { shape: S.conc.shape, a: S.conc.a }, cyl = S.conc.shape === 'cyl';
  const rows = s.specimens.map((x, k) => { const q = GC.specimen(x, def);
    return `<tr><td>${cell(`${P}.specimens.${k}.age`)}</td><td>${cell(`${P}.specimens.${k}.mass`)}</td><td>${cell(`${P}.specimens.${k}.load`)}</td>${cyl ? '' : `<td>${cell(`${P}.specimens.${k}.l`)}</td><td>${cell(`${P}.specimens.${k}.w`)}</td>`}<td>${cell(`${P}.specimens.${k}.h`)}</td>
      <td class="calc" id="ccf${j}_${k}">${q.ok ? f(q.f, 1) : '—'}</td><td class="calc" id="ccd${j}_${k}">${q.density ? f(q.density, 0) : '—'}</td><td><button class="rowx" data-act="ccdelsp" data-i="${j}" data-k="${k}" aria-label="Remove specimen">×</button></td></tr>`; }).join('');
  return `<div class="sheet"><div class="fields">${field('Sample', `${P}.id`)}${field('Date cast', `${P}.date`, { ph: 'dd/mm/yyyy' })}${field('Element / location', `${P}.element`, { wide: true })}${field('Volume represented', `${P}.volume`, { num: 1, unit: 'm³' })}${field('Slump', `${P}.slump`, { num: 1, unit: 'mm' })}<div class="field"><label>&nbsp;</label>${chk(`${P}.trial`, 'Trial mix')}</div></div>
    <div class="tbl-wrap"><table>${thr(['Age (days)', 'Mass (g)', 'Max. load (kN)', ...(cyl ? [] : ['Length (mm)', 'Width (mm)']), cyl ? 'Height (mm)' : 'Height (mm)', 'Strength (N/mm²)', 'Density (kg/m³)', ''])}<tbody>${rows}</tbody></table></div>
    <div class="btns"><button class="btn" data-act="ccaddsp" data-i="${j}">Add specimen</button><button class="btn" data-act="ccdelsample" data-i="${j}">Remove sample</button><span class="sub" id="ccs${j}">${ccSampleLine(r)}</span></div></div>`;
}
const ccSampleLine = (r) => (r ? r.ages.map((a) => `${a.age} days: ${f(a.f, 1)} N/mm² (${a.n})${a.wide ? ' — range over 15%' : ''}`).join('; ') : '');
function ccConfChart(small) {
  const c = R.ccConf; if (!c.ok || c.n < 2) return '';
  const pts = c.rows.map((r, i) => [i + 1, r.f]), gm = c.rows.filter((r) => r.gm !== null).map((r) => [r.i + 1, r.gm]);
  const ys = [...pts.map((p) => p[1]), c.indReq, c.meanReq], y = [Math.floor(Math.min(...ys) - 3), Math.ceil(Math.max(...ys) + 3)];
  const line = (v, col, lbl) => (F) => `<line x1="${F.m.l}" x2="${F.m.l + F.pw}" y1="${F.Y(v)}" y2="${F.Y(v)}" stroke="${col}" stroke-dasharray="5 3"/><text x="${F.m.l + F.pw - 4}" y="${F.Y(v) - 4}" text-anchor="end" style="font-size:10px;fill:${col}">${lbl}</text>`;
  return lineChart({ label: '28-day strength of each sample', x: [0.5, pts.length + 0.5], y, xl: 'Sample (in order of casting)', yl: 'Strength (N/mm²)', xd: 0, yd: 0, small: true,
    series: [{ name: 'Sample result', pts, color: 'var(--s1)', line: false, tips: c.rows.map((r) => `${esc(r.id)}${r.date ? `, ${esc(r.date)}` : ''}: <b>${f(r.f, 1)}</b> N/mm²`) }, { name: 'Mean of three', pts: gm, color: 'var(--s2)' }],
    extra: (F) => line(c.indReq, 'var(--crit)', `individual ≥ ${f(c.indReq, 1)}`)(F) + line(c.meanReq, 'var(--accent)', `mean of 3 ≥ ${f(c.meanReq, 1)}`)(F) + line(c.fck, 'var(--ink)', `fck ${c.fck}`)(F) });
}
function ccVerdict() {
  const c = R.ccConf; if (!c.ok) return '';
  return `${S.conc.cls} (${S.conc.basis === 'cyl' ? 'cylinder' : 'cube'} fck ${c.fck} N/mm²), ${c.n} samples, ${c.mode} production: mean ${f(c.mean, 1)} N/mm², lowest ${f(c.min, 1)}${c.sigma !== null ? `, standard deviation ${f(c.sigma, 1)}` : ''}. ${c.pass ? `The concrete complies with GHA Table 2.4 (mean of any three ≥ ${f(c.meanReq, 1)}, no result below ${f(c.indReq, 1)} N/mm²).` : `Batches not complying (cl. 2.10.3): ${c.bad.join(', ')}.`}`;
}
function ccConfOut() {
  const c = R.ccConf, K = S.conc; if (!c.ok) return notes(c.warnings);
  const d = R.ccMix, ratio = d.ok ? d.f7est : 0.7, tol = GC.slumpTol(nn(K.target));
  const rows = c.rows.map((r) => { const s = R.ccSamples[r.i], sl = s.slump, slOk = sl === null || tol === null ? null : Math.abs(sl - nn(K.target)) <= tol + 1e-9, bad = c.bad.includes(r.id);
    return `<tr><td style="text-align:left">${esc(r.id)}</td><td style="text-align:left">${esc(K.samples[r.i].date || '')}</td><td style="text-align:left;white-space:normal">${esc(K.samples[r.i].element || '')}</td><td class="num">${s.f7 ?? '—'}</td><td class="num">${s.f7 !== null ? f(s.f7 / ratio, 0) : '—'}</td><td class="num"><b>${f(r.f, 1)}</b>${s.wide28 ? ' <span class="pill FAIL" title="Specimen range over 15% of the mean: disregard unless justified (cl. 2.10.2)">range</span>' : ''}</td><td class="num">${r.gm !== null ? f(r.gm, 1) : '—'}</td>
      <td class="num">${sl ?? '—'}${sl !== null ? ` <span class="unit">${GC.slumpClass(sl)}</span>` : ''}${slOk === false ? ' <span class="pill FAIL">±</span>' : ''}</td><td>${bad ? '<span class="pill FAIL">FAIL</span>' : '<span class="pill PASS">PASS</span>'}</td></tr>`; }).join('');
  const vol = nn(K.lotVol) ?? K.samples.reduce((s, x) => s + (nn(x.volume) || 0), 0), need = vol ? GC.lotSamples(vol) : null;
  return `<div class="results">${tile('Samples', c.n, '', `${c.mode} production`)}${tile('Mean', f(c.mean, 1), 'N/mm²', `required ${f(c.meanReq, 1)} (mean of 3)`)}${tile('Lowest', f(c.min, 1), 'N/mm²', `required ≥ ${f(c.indReq, 1)}`)}${tile('Standard deviation', f(c.sigma ?? c.sigmaAll, 1), 'N/mm²', c.sigma !== null ? '15 or more results' : 'indicative')}${tile('Result', c.pass ? 'Complies' : 'Fails', '', 'GHA Table 2.4', true)}</div>
    <div class="verdict" style="margin:10px 0">${esc(ccVerdict())}</div>
    <div class="tbl-wrap"><table>${thr(['<Sample', '<Cast', '<Element', '7-day', '28-day est. from 7', '28-day (N/mm²)', 'Mean of 3', 'Slump (mm)', ''])}<tbody>${rows}</tbody></table></div>
    <p class="sub">Each sample result is the mean of its specimens, to 0.5 N/mm² (cl. 2.10.2). The 28-day estimate from the 7-day result uses the DoE Table 2 ratio (${f(100 * ratio, 0)}%) and is only an early indicator. Slump against the target ${esc(K.target || '—')} mm ± ${tol ?? '—'} mm (Table 18.5); class to BS EN 206. A single low result with a passing group mean condemns only its batch; more than one low result, or a low mean, condemns every batch in the group (cl. 2.10.3).</p>
    ${ccConfChart()}${need ? `<p class="sub">Lot of ${f(vol, 0)} m³: at least ${need} samples (Table 2.10); routine sampling at one sample per 50 m³, three times as often until compliance is established (cl. 2.10.2(a)).${c.n < need ? ` <b>Only ${c.n} samples so far.</b>` : ''}</p>` : ''}${notes([...c.warnings, ...R.ccSamples.flatMap((s) => s.warnings.map((w) => `${s.id}: ${w}`))])}`;
}
function renderCcCubes() {
  const K = S.conc, P = 'conc';
  return `<div class="sheet"><h2>Compressive strength</h2><p class="sub">Specimens made and cured to BS EN 12390-2 (water at 27 ± 2 °C, cl. 18.5.3) and crushed to BS EN 12390-3: strength = maximum load / area; density to BS EN 12390-7. Six specimens per sample, two at 7 days and four at 28 days (cl. 2.10.2(a)). Leave the dimensions blank to use the nominal size.</p>
      <div class="fields">${sel(`${P}.cls`, Object.fromEntries(Object.keys(GC.CLASSES).map((k) => [k, k])), K.cls, 'Class')}${sel(`${P}.basis`, { cube: 'Cube strength', cyl: 'Cylinder strength' }, K.basis, 'Assessed on')}${sel(`${P}.shape`, { cube: 'Cubes', cyl: 'Cylinders' }, K.shape, 'Specimens')}${field(K.shape === 'cyl' ? 'Diameter' : 'Cube size', `${P}.a`, { num: 1, unit: 'mm', ph: '150' })}
        ${field('Target slump', `${P}.target`, { num: 1, unit: 'mm', ph: '75' })}${field('Lot volume', `${P}.lotVol`, { num: 1, unit: 'm³', ph: 'sum of samples' })}${field('Structure', `${P}.element`, { wide: true })}</div></div>
    <div id="ccSamples">${K.samples.map(ccSampleCard).join('')}</div><div class="btns"><button class="btn" data-act="ccaddsample">Add sample</button></div>
    <div class="sheet"><h2>Conformity (GHA Table 2.4)</h2><div id="ccConf">${ccConfOut()}</div></div>`;
}

function renderConc() {
  const sub = S.conc.sub || 'mix';
  const nav = `<div class="chips" role="tablist" aria-label="Concrete">${CC_SUBS.map(([k, n]) => `<button class="chip" data-act="ccsub" data-k="${k}" aria-pressed="${k === sub}">${n}</button>`).join('')}</div>`;
  return `<section class="panel">${nav}${sub === 'cubes' ? renderCcCubes() : renderCcMix()}</section>`;
}
function refreshConc() {
  const set = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
  if ((S.conc.sub || 'mix') === 'mix') { set('ccMix', ccMixOut()); set('ccFig4', ccFig4()); set('ccTrial', ccTrialOut()); return; }
  const def = { shape: S.conc.shape, a: S.conc.a };
  S.conc.samples.forEach((s, j) => { s.specimens.forEach((x, k) => { const q = GC.specimen(x, def); set(`ccf${j}_${k}`, q.ok ? f(q.f, 1) : '—'); set(`ccd${j}_${k}`, q.density ? f(q.density, 0) : '—'); }); set('ccs' + j, ccSampleLine(R.ccSamples[j])); });
  set('ccConf', ccConfOut());
}
function concClick(a, btn, i) {
  const K = S.conc;
  switch (a) {
    case 'ccsub': K.sub = btn.dataset.k; return true;
    case 'ccaddsample': { const last = K.samples[K.samples.length - 1]; K.samples.push(ccSample({ element: last ? last.element : '', volume: last ? last.volume : '' }, K.samples.length + 1)); return true; }
    case 'ccdelsample': K.samples.splice(i, 1); return true;
    case 'ccaddsp': K.samples[i].specimens.push(ccSpec()); return true;
    case 'ccdelsp': K.samples[i].specimens.splice(+btn.dataset.k, 1); return true;
    default: return false;
  }
}

/* ---------- certificate, report ---------- */
function concCert() {
  const K = S.conc, def = { shape: K.shape, a: K.a }; if (!R.ccSamples.some((r) => r.ages.length)) return null;
  const rows = K.samples.flatMap((s, j) => s.specimens.map((x) => ({ s, x, q: GC.specimen(x, def) })).filter((o) => o.q.ok).map((o) => `<tr><td style="text-align:left">${esc(o.s.id)}</td><td style="text-align:left">${esc(o.s.date || '')}</td><td style="text-align:left;white-space:normal">${esc(o.s.element || '')}</td><td class="num">${esc(o.x.age)}</td><td class="num">${o.q.density ? f(o.q.density, 0) : '—'}</td><td class="num">${esc(o.x.load)}</td><td class="num">${f(o.q.f, 1)}</td></tr>`)).join('');
  return { title: 'Concrete compressive strength test certificate', std: 'BS EN 12390-2, BS EN 12390-3, BS EN 12390-7; GHA Standard Specification (2007) cl. 2.10 and Section 18', items: K.samples.map((s) => s.id).filter(Boolean).join(', '),
    extra: [['Structure', K.element], ['Class', `${K.cls} (${K.basis === 'cyl' ? 'cylinder' : 'cube'} basis)`], ['Specimens', ccDefSize()]],
    body: `<div class="tbl-wrap"><table>${thr(['<Sample', '<Cast', '<Element', 'Age (days)', 'Density (kg/m³)', 'Max. load (kN)', 'Strength (N/mm²)'])}<tbody>${rows}</tbody></table></div>${R.ccConf.ok ? ccConfOut() : ''}`, verdict: R.ccConf.ok ? ccVerdict() : '' };
}
function concMethods(meth) {
  if (!R.concHas) return;
  meth.add('Concrete: mix design by the DoE method (BRE, Design of normal concrete mixes) to GHA Section 18 Table 18.3; compressive strength BS EN 12390-3 on specimens cured to BS EN 12390-2; slump BS EN 12350-2; conformity GHA Table 2.4 (BS EN 206) and cl. 2.10.3');
}
function concReport(add) {
  if (!R.concHas) return;
  const parts = [];
  if (R.ccMix.ok) parts.push(`<h4>Mix design (${esc(S.conc.cls)})</h4>${ccMixOut()}${ccTrialOut()}`);
  if (R.ccConf.ok) parts.push(`<h4>Compressive strength and conformity</h4>${ccConfOut()}`);
  add('Concrete', parts.join(''));
}
function concConclusions(con, recs) {
  if (!R.concHas) return;
  if (R.ccConf.ok) { con.push(ccVerdict()); if (!R.ccConf.pass) recs.push(`Investigate the non-complying concrete (${R.ccConf.bad.join(', ')}): increase the sampling, carry out non-destructive tests or cores, and adjust the mix with the Engineer's approval (cl. 2.10.3).`); }
  if (R.ccMix.ok) recs.push(`Make three trial batches of the ${S.conc.cls} mix (about ${f(R.ccMix.Cm, 0)} kg/m³ cement, free w/c ${f(R.ccMix.wc, 2)}) and accept it when the nine 28-day results average at least ${R.ccMix.fck + 4} N/mm² with none below ${R.ccMix.fck - 4} (cl. 18.5.3).`);
}
function concText(H, L) {
  if (!R.concHas) return;
  H('Concrete'); if (R.ccMix.ok) L.push(`${S.conc.cls}: target mean ${f(R.ccMix.target, 0)} N/mm², free w/c ${f(R.ccMix.wc, 2)}, cement ${f(R.ccMix.Cm, 0)} kg/m3, water ${f(R.ccMix.W, 0)} kg/m3.`);
  if (R.ccConf.ok) L.push(ccVerdict());
}
