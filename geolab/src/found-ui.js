/* ---------- Boreholes and Foundations tabs ----------
   Inlined into the page script by build.js (at the FOUNDUI marker in app.html). It uses the page's state (S, R) and helpers
   (field, cell, sel, tile, thr, notes, frame, esc, f, nn, clone). The calculations are in found.js (window.GeoFound).
   Data that has to exist while saved data is being loaded is created by function declarations, which are hoisted. */
const GF = window.GeoFound;
const BH_METHODS = { cable: 'Cable percussion', rotary: 'Rotary (open hole or coring)', auger: 'Auger (hand or power)', pit: 'Trial pit' };
const BH_TYPES = { SPT: 'SPT, split spoon', SPTC: 'SPT, solid cone', U100: 'U100 undisturbed', B: 'Bulk', D: 'Small disturbed', W: 'Water', C: 'Core run' };
const gk = (t) => `<span class="gk">${t}</span>`; // keeps Greek letters lower case in upper-case labels
const FDN_SUBS = [['shallow', 'Shallow foundation'], ['pile', 'Piles']];
function blankStratum() { return { bottom: '', soil: 'clay', kind: '', desc: '', uscs: '', gamma: '', gsat: '', pi: '', cu: '', phi: '', c: '', mv: '', qa: '', qb: '', qs: '' }; }
function blankBhTest(d) { return { depth: d || '', type: 'SPT', s1: '', s2: '', b1: '', b2: '', b3: '', b4: '', n: '', pen: '', cu: '', w: '', remarks: '' }; }
function blankBh(n) {
  return { id: `BH-${n}`, location: '', easting: '', northing: '', gl: '', date: '', method: 'cable', diameter: '150', er: '60', stickup: '1.0', waterStruck: '', waterStanding: '', remarks: '',
    strata: [blankStratum(), blankStratum(), blankStratum()], tests: ['1.5', '3.0', '4.5', '6.0', '7.5', '9.0'].map((d) => blankBhTest(d)) };
}
function blankFdn() {
  return { sub: 'shallow', bh: '0', phiMethod: 'pht',
    shallow: { shape: 'square', B: '', L: '', Df: '1.0', eB: '', eL: '', G: '', Q: '', H: '', selfWeight: true, gConc: '20', method: 'global', F: '3', zw: '', limit: '25', mu: '1.0', history: 'nc', years: '30', load: 'static' },
    pile: { type: 'bored', shape: 'circle', D: '0.6', head: '1.0', toe: '', load: '', F: '2.5', Fs: '1.5', Fb: '3.0', alpha: '', zw: '' } };
}
function exampleBh() {
  const spt = (depth, s1, s2, b, pen) => Object.assign(blankBhTest(depth), { type: 'SPT', s1, s2, b1: b[0] ?? '', b2: b[1] ?? '', b3: b[2] ?? '', b4: b[3] ?? '', pen: pen || '' });
  return Object.assign(blankBh(1), { location: 'Proposed office block, grid B/3', easting: '', northing: '', gl: '100.00', date: '', method: 'cable', diameter: '150', er: '70',
    waterStruck: '4.5', waterStanding: '4.2', remarks: 'Groundwater struck at 4.5 m, rose to 4.2 m after 20 minutes. Borehole terminated at 15.0 m in very dense weathered granite.',
    strata: [
      Object.assign(blankStratum(), { bottom: '0.5', soil: 'topsoil', desc: 'Dark brown sandy SILT with rootlets (TOPSOIL)' }),
      Object.assign(blankStratum(), { bottom: '3.5', soil: 'clay', desc: 'Firm becoming stiff reddish-brown mottled grey sandy CLAY with occasional lateritic gravel', uscs: 'CL', pi: '22' }),
      Object.assign(blankStratum(), { bottom: '7.0', soil: 'sand', desc: 'Medium dense brownish-yellow clayey fine to coarse SAND', uscs: 'SC' }),
      Object.assign(blankStratum(), { bottom: '12.0', soil: 'residual', desc: 'Dense to very dense light grey silty SAND with relict rock fabric (completely weathered granite)', uscs: 'SM' }),
      Object.assign(blankStratum(), { bottom: '15.0', soil: 'residual', desc: 'Very dense highly weathered GRANITE, recovered as silty gravelly sand', uscs: 'SM' })],
    tests: [Object.assign(blankBhTest('1.0'), { type: 'B' }), spt('1.5', '1', '2', ['2', '3', '2', '3']), Object.assign(blankBhTest('2.0'), { type: 'U100', cu: '72', w: '21' }),
      spt('3.0', '2', '2', ['3', '3', '3', '4']), spt('4.5', '2', '3', ['3', '4', '4', '4']), spt('6.0', '3', '3', ['4', '5', '5', '5']), spt('7.5', '4', '5', ['6', '7', '7', '8']),
      spt('9.0', '5', '6', ['8', '9', '9', '10']), spt('10.5', '6', '8', ['10', '10', '11', '12']), spt('12.0', '10', '12', ['14', '16', '20']), spt('13.5', '15', '', ['25', '25'], '')] });
}
function exampleFdn() {
  const d = blankFdn();
  Object.assign(d.shallow, { shape: 'square', B: '2.2', Df: '1.5', G: '350', Q: '120' });
  Object.assign(d.pile, { type: 'bored', D: '0.6', head: '1.0', toe: '12.0', load: '800' });
  return d;
}
function normaliseFound(o) {
  if (!o.bh || !Array.isArray(o.bh.list) || !o.bh.list.length) o.bh = { list: [o.isExample ? exampleBh() : blankBh(1)] };
  o.bh.list.forEach((b) => { Object.keys(blankBh(1)).forEach((k) => { if (b[k] === undefined) b[k] = blankBh(1)[k]; });
    b.strata = (b.strata || []).map((s) => Object.assign(blankStratum(), s)); b.tests = (b.tests || []).map((t) => Object.assign(blankBhTest(), t)); });
  const d = o.fdn ? blankFdn() : o.isExample ? exampleFdn() : blankFdn();
  o.fdn = Object.assign(d, o.fdn || {}, { shallow: Object.assign(d.shallow, (o.fdn || {}).shallow || {}), pile: Object.assign(d.pile, (o.fdn || {}).pile || {}) });
  normaliseLab(o);
  normalisePave(o);
  normaliseMix(o);
  normaliseRehab(o);
  normaliseGravel(o);
  normaliseDrain(o);
  normaliseSlope(o);
  normaliseWall(o);
  normalisePits(o);
  normaliseConc(o);
  normaliseFeedback(o);
}

/* ---------- computation ---------- */
const bhIdx = () => Math.min(+S.fdn.bh || 0, S.bh.list.length - 1);
const curBh = () => Math.min(+S.ui.bhi || 0, S.bh.list.length - 1);
function computeFound() {
  const pm = S.fdn.phiMethod;
  computeLab();
  computePave();
  computeRehab();
  computeGravel();
  computeDrain();
  computeSlope();
  computeWall();
  computeConc();
  R.bhA = S.bh.list.map((b, j) => GF.analyseBorehole(b, { phiMethod: pm, lab: labFor(j) }));
  R.bhHas = R.bhA.some((A) => A.strata.length);
  const k = bhIdx(), B = S.bh.list[k], Sh = S.fdn.shallow, Pl = S.fdn.pile;
  const withWater = (zw) => (nn(zw) === null ? R.bhA[k] : GF.analyseBorehole(B, { phiMethod: pm, zw: nn(zw), lab: labFor(k) }));
  const As = withWater(Sh.zw), Ap = withWater(Pl.zw);
  const sin = { ...Sh, zw: '', selfWeight: Sh.selfWeight !== false };
  R.shal = GF.shallow(sin, As); R.settle = R.shal.ok ? GF.settlement(R.shal, As, Sh) : null; R.shalA = As;
  R.shalLim = shallowLimit(R.shal, R.settle);
  R.pile = GF.pile({ ...Pl, zw: '' }, Ap); R.pileCurve = R.pile.ok ? GF.pileCurve({ ...Pl, zw: '' }, Ap) : []; R.pileA = Ap;
  R.shalHas = R.bhHas && R.shal.ok; R.pileHas = R.bhHas && R.pile.ok;
}
/* Allowable bearing pressure: the lower of the bearing value (global factor) and the pressure that gives the settlement limit */
function shallowLimit(sh, se) {
  if (!sh.ok) return null;
  const bearing = sh.base.kind === 'rock' ? sh.qAllow : S.fdn.shallow.method === 'global' ? sh.qAllow : null;
  let settle = null;
  if (se && se.ok) {
    if (se.qLim !== undefined) settle = se.qLim;
    else if (se.s > 0) settle = sh.q.sv + (se.qn * se.limit) / se.s;
  }
  const v = [bearing, settle].filter((x) => x !== null && Number.isFinite(x));
  return { bearing, settle, value: v.length ? Math.min(...v) : null, governs: v.length < 2 ? (bearing !== null ? 'bearing' : 'settlement') : bearing <= settle ? 'bearing' : 'settlement' };
}

/* ---------- borehole log ---------- */
const LOG_PAT = {
  topsoil: (c) => `<path d="M2 9 l2 -5 M6 9 l0 -6 M10 9 l-2 -5" stroke="${c}" stroke-width="0.9" fill="none"/>`,
  fill: (c) => `<path d="M2 2 l6 6 M8 2 l-6 6" stroke="${c}" stroke-width="0.9"/>`,
  clay: (c) => `<path d="M0 3 h12 M0 9 h12" stroke="${c}" stroke-width="0.9"/>`,
  silt: (c) => `<path d="M0 3 h4 M7 3 h4 M2 9 h4 M9 9 h3" stroke="${c}" stroke-width="0.9"/>`,
  sand: (c) => `<circle cx="3" cy="3" r="0.9" fill="${c}"/><circle cx="9" cy="8" r="0.9" fill="${c}"/><circle cx="8" cy="2" r="0.6" fill="${c}"/>`,
  gravel: (c) => `<circle cx="4" cy="4" r="2.4" fill="none" stroke="${c}" stroke-width="0.9"/><circle cx="9.5" cy="9.5" r="1.6" fill="none" stroke="${c}" stroke-width="0.9"/>`,
  laterite: (c) => `<circle cx="4" cy="4" r="2.2" fill="${c}" fill-opacity="0.35" stroke="${c}" stroke-width="0.9"/><circle cx="9.5" cy="9" r="0.9" fill="${c}"/>`,
  residual: (c) => `<path d="M1 11 l4 -4" stroke="${c}" stroke-width="0.9"/><circle cx="8" cy="3" r="0.9" fill="${c}"/><circle cx="10" cy="9" r="0.7" fill="${c}"/>`,
  peat: (c) => `<path d="M0 4 q2 -2 4 0 t4 0 t4 0 M0 10 q2 -2 4 0 t4 0 t4 0" stroke="${c}" stroke-width="0.9" fill="none"/>`,
  rock: (c) => `<path d="M0 0.5 h12 M0 6.5 h12 M3 0.5 v6 M9 6.5 v6" stroke="${c}" stroke-width="0.9"/>`,
};
function wrapText(s, max) {
  const words = String(s || '').split(/\s+/).filter(Boolean), out = []; let line = '';
  words.forEach((w) => { if ((line + ' ' + w).trim().length > max && line) { out.push(line); line = w; } else line = (line + ' ' + w).trim(); });
  if (line) out.push(line); return out;
}
function bhLog(b, A, small) {
  const id = 'p' + Math.random().toString(36).slice(2, 7), depth = Math.max(A.depth, ...A.tests.map((t) => t.depth), 1);
  const W = 760, top = 46, pxm = Math.max(small ? 26 : 30, Math.min(48, 560 / depth)), H = top + depth * pxm + 18;
  const col = { d: 38, lev: 90, leg: 98, desc: 142, smp: 472, n: 572 }, nW = W - col.n - 14, Y = (z) => top + z * pxm, gl = nn(b.gl), ink = 'var(--ink)';
  let s = `<svg class="chart bhlog" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`Borehole log ${b.id}`)}"><defs>${Object.entries(LOG_PAT).map(([k, fn]) => `<pattern id="${id}${k}" width="12" height="12" patternUnits="userSpaceOnUse">${fn(ink)}</pattern>`).join('')}</defs>`;
  const head = [['Depth', '(m)', col.d, 'end'], ['Level', gl !== null ? '(m)' : '', col.lev, 'end'], ['Legend', '', col.leg], ['Description', '', col.desc], ['Samples', 'and tests', col.smp], ['SPT N', '', col.n]];
  s += head.map(([t, t2, x, a]) => `<text x="${x}" y="14" ${a ? `text-anchor="${a}"` : ''} style="font-weight:600;fill:var(--ink)">${t}</text>${t2 ? `<text x="${x}" y="26" ${a ? `text-anchor="${a}"` : ''}>${t2}</text>` : ''}`).join('');
  s += `<line x1="0" x2="${W}" y1="${top - 4}" y2="${top - 4}" stroke="var(--line-strong)"/>`;
  const bounds = A.strata.map((L) => L.bottom);
  for (let z = 0; z <= depth + 1e-9; z += depth > 20 ? 2 : 1) s += `<line x1="${col.d + 2}" x2="${col.d + 7}" y1="${Y(z)}" y2="${Y(z)}" stroke="var(--line-strong)"/>${bounds.some((x) => Math.abs(x - z) < 0.4) ? '' : `<text x="${col.d}" y="${Y(z) + 4}" text-anchor="end">${z}</text>`}`;
  const chars = small ? 50 : 56;
  A.strata.forEach((L) => {
    const y0 = Y(L.top), y1 = Y(L.bottom), h = y1 - y0;
    s += `<rect x="${col.leg}" y="${y0}" width="34" height="${h}" fill="url(#${id}${L.soil})" stroke="var(--line-strong)"/>`;
    s += `<line x1="${col.desc - 4}" x2="${col.smp - 6}" y1="${y1}" y2="${y1}" stroke="var(--line)"/>`;
    s += `<line x1="${col.d + 2}" x2="${col.leg}" y1="${y1}" y2="${y1}" stroke="var(--line)"/><text x="${col.d}" y="${y1 + 4}" text-anchor="end" style="font-weight:600;fill:var(--ink)">${f(L.bottom, 2)}</text>`;
    if (gl !== null) s += `<text x="${col.lev}" y="${y1 + 4}" text-anchor="end">${f(gl - L.bottom, 2)}</text>`;
    const lines = wrapText(L.desc || GF.SOILS[L.soil].label, chars), fit = Math.max(1, Math.floor((h - 4) / 13));
    const shown = lines.length > fit ? [...lines.slice(0, fit - 1), lines[fit - 1] + '…'] : lines;
    shown.forEach((t, j) => { s += `<text x="${col.desc}" y="${y0 + 13 + j * 13}" style="fill:var(--ink)">${esc(t)}</text>`; });
  });
  const wl = [[nn(b.waterStruck), '▼', 'struck'], [nn(b.waterStanding), '▽', 'standing']].filter((x) => x[0] !== null);
  wl.forEach(([z, sym, lab], j) => { s += `<text x="${col.leg + 38 + j * 0}" y="${Y(z) + 4}" style="fill:var(--s1);font-size:12px" data-tip="Water ${lab} at ${z} m">${sym}</text>`; });
  A.tests.forEach((t) => {
    const y = Y(t.depth);
    s += `<line x1="${col.smp - 6}" x2="${col.smp}" y1="${y}" y2="${y}" stroke="var(--ink)"/><text x="${col.smp + 4}" y="${y + 4}" style="font-size:10px;fill:var(--ink)">${esc(t.type)} ${f(t.depth, 2)}${t.N !== null ? ` N=${esc(t.reported)}` : ''}${t.cuLab !== null ? ` cu=${t.cuLab}` : ''}</text>`;
  });
  const NX = (n) => col.n + (Math.min(n, 60) / 60) * nW;
  [0, 10, 20, 30, 40, 50, 60].forEach((n) => { s += `<line x1="${NX(n)}" x2="${NX(n)}" y1="${top - 4}" y2="${Y(depth)}" stroke="var(--grid)"/><text x="${NX(n)}" y="${top - 9}" text-anchor="middle" style="font-size:9px">${n}</text>`; });
  const pts = A.tests.filter((t) => t.N !== null);
  if (pts.length > 1) s += `<path d="${pts.map((t, j) => `${j ? 'L' : 'M'}${NX(t.N).toFixed(1)} ${Y(t.depth).toFixed(1)}`).join('')}" fill="none" stroke="var(--s1)" stroke-width="1.25"/>`;
  pts.forEach((t) => { s += dot(NX(t.N), Y(t.depth), t.refusal ? 'var(--s2)' : 'var(--s1)', `${esc(b.id)} ${t.depth} m: N = <b>${esc(t.reported)}</b>${t.refusal ? ` (refusal; ${f(t.extrap, 0)} extrapolated, ${f(t.N, 0)} used)` : ''}, N60 = <b>${f(t.N60, 0)}</b>`, 3.5); });
  s += `<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" fill="none" stroke="var(--line-strong)"/>`;
  return s + '</svg>';
}
function nDepthChart(small) {
  const all = R.bhA.flatMap((A, k) => A.tests.filter((t) => t.N60 !== null).map((t) => ({ ...t, k })));
  if (!all.length) return '<p class="sub">Enter SPT results to plot N60 against depth.</p>';
  const dmax = Math.ceil(Math.max(...R.bhA.map((A) => A.depth), ...all.map((t) => t.depth)));
  const F = frame({ x: [0, Math.max(60, Math.ceil(Math.max(...all.map((t) => t.N60)) / 10) * 10)], y: [dmax, 0], xl: 'SPT N60', yl: 'Depth (m)', w: small ? 420 : 460, h: small ? 360 : 420, xd: 0, yd: 0, xGrid: true });
  let s = F.open('SPT N60 against depth');
  const cols = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--accent)'];
  R.bhA.forEach((A, k) => {
    const p = A.tests.filter((t) => t.N60 !== null);
    if (p.length > 1) s += `<path d="${path(p.map((t) => [F.X(t.N60), F.Y(t.depth)]))}" fill="none" stroke="${cols[k % 4]}" stroke-width="1.25"/>`;
    p.forEach((t) => { s += dot(F.X(t.N60), F.Y(t.depth), cols[k % 4], `${esc(S.bh.list[k].id)} ${t.depth} m: N60 <b>${f(t.N60, 0)}</b> (N ${esc(t.reported)})`); });
  });
  return `<div class="legend">${S.bh.list.map((b, k) => `<span><i class="dot" style="background:${cols[k % 4]}"></i>${esc(b.id)}</span>`).join('')}</div>${s}${F.close}`;
}

/* ---------- Boreholes tab ---------- */
function bhTests(k) {
  const P = `bh.list.${k}`, b = S.bh.list[k], A = R.bhA[k];
  const rows = b.tests.map((t, j) => { const r = A.tests.find((x) => x.i === j); const spt = /^SPT/.test(t.type);
    return `<tr><td>${cell(`${P}.tests.${j}.depth`)}</td><td><select data-act="set" data-key="${P}.tests.${j}.type" aria-label="Type">${Object.entries(BH_TYPES).map(([v, n]) => `<option value="${v}" ${v === t.type ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></td>
      ${['s1', 's2', 'b1', 'b2', 'b3', 'b4', 'n', 'pen'].map((q) => `<td>${spt ? cell(`${P}.tests.${j}.${q}`) : ''}</td>`).join('')}
      <td class="calc" id="bn${j}">${r && r.N !== null ? esc(r.reported) : '—'}</td><td class="calc" id="b6${j}">${r ? f(r.N60, 0) : '—'}</td>
      <td>${cell(`${P}.tests.${j}.cu`)}</td><td>${cell(`${P}.tests.${j}.w`)}</td><td>${cell(`${P}.tests.${j}.remarks`, 'tag')}</td>
      <td><button class="rowx" data-act="delbht" data-i="${j}" aria-label="Remove test">×</button></td></tr>`; }).join('');
  return `<div class="tbl-wrap"><table>${thr(['Depth (m)', '<Type', 'Seat 1', 'Seat 2', '75 mm', '75 mm', '75 mm', '75 mm', 'Or N', 'Drive (mm)', 'N', 'N60', 'Lab cu (kPa)', 'w (%)', '<Remarks', ''])}<tbody>${rows}</tbody></table></div>
    <p class="sub">SPT: seating drive of 150 mm, then four increments of 75 mm; N is the blows for the last 300 mm. Where the test was stopped (50 blows), enter the blows and the drive achieved. N60 = N × (energy ratio ÷ 60) × rod length factor × borehole diameter factor.</p>
    <div class="btns"><button class="btn" data-act="addbht">Add sample or test</button></div>`;
}
function bhStrata(k) {
  const P = `bh.list.${k}`, b = S.bh.list[k]; let top = 0;
  const rows = b.strata.map((s, j) => { const t = top; const bt = nn(s.bottom); if (bt !== null && bt > top) top = bt;
    return `<tr><td class="calc">${f(t, 2)}</td><td>${cell(`${P}.strata.${j}.bottom`)}</td><td><select data-act="set" data-key="${P}.strata.${j}.soil" aria-label="Soil type">${Object.entries(GF.SOILS).map(([v, x]) => `<option value="${v}" ${v === s.soil ? 'selected' : ''}>${esc(x.label)}</option>`).join('')}</select></td>
      <td style="min-width:320px">${cell(`${P}.strata.${j}.desc`, 'tag wide')}</td><td>${cell(`${P}.strata.${j}.uscs`, 'tag')}</td><td><button class="rowx" data-act="delstrat" data-i="${j}" aria-label="Remove stratum">×</button></td></tr>`; }).join('');
  return `<div class="tbl-wrap"><table>${thr(['From (m)', 'To (m)', '<Soil type (legend)', '<Description (BS 5930)', '<USCS', ''])}<tbody>${rows}</tbody></table></div>
    <div class="btns"><button class="btn" data-act="addstrat">Add stratum</button></div>`;
}
function paramPh(L, key) {
  const d = L.derived, v = L.lab && L.lab[key] != null ? L.lab[key] : d[key];
  if (key === 'gamma') return String(GF.SOILS[L.soil].g); if (key === 'gsat') return String(GF.SOILS[L.soil].gs);
  if (v === null || v === undefined) return '';
  return key === 'mv' ? f(v, 3) : key === 'phi' || key === 'c' ? f(v, 1) : key === 'cu' ? f(v, 0) : String(v);
}
function bhParams(k) {
  const A = R.bhA[k], P = `bh.list.${k}.strata`;
  if (!A.strata.length) return '<p class="sub">Enter the strata above.</p>';
  const inp = (L, key) => `<input id="f-${P}.${L.i}.${key}" data-bind="${P}.${L.i}.${key}" class="n" inputmode="decimal" value="${esc(L.src[key])}" placeholder="${esc(paramPh(L, key))}" aria-label="${key}">`;
  const rows = A.strata.map((L) => {
    const n = L.nStats, co = L.kind === 'cohesive', gr = L.kind === 'granular', rk = L.kind === 'rock';
    return `<tr><td>${f(L.top, 1)}–${f(L.bottom, 1)}</td><td style="text-align:left">${esc(GF.SOILS[L.soil].label)}</td>
      <td><select data-act="set" data-key="${P}.${L.i}.kind" aria-label="Analysis">${[['', `Auto: ${GF.KINDS[GF.SOILS[L.soil].kind].split(' ')[0]}`], ...Object.entries(GF.KINDS)].map(([v, x]) => `<option value="${v}" ${v === (L.src.kind || '') ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></td>
      <td class="calc" id="bp${L.i}">${n.n ? `${f(n.min, 0)}–${f(n.max, 0)}; <b>${f(n.k, 0)}</b> (${n.n})` : '—'}</td>
      <td>${inp(L, 'gamma')}</td><td>${inp(L, 'gsat')}</td><td>${co ? inp(L, 'pi') : ''}</td><td>${co ? inp(L, 'cu') : ''}</td><td>${rk ? '' : inp(L, 'phi')}</td><td>${rk ? '' : inp(L, 'c')}</td><td>${co ? inp(L, 'mv') : ''}</td>
      <td>${rk ? inp(L, 'qa') : ''}</td><td>${rk ? inp(L, 'qb') : ''}</td><td>${rk ? inp(L, 'qs') : ''}</td></tr>`;
  }).join('');
  return `<div class="tbl-wrap"><table>${thr(['Depth (m)', '<Soil', '<Analysed as', 'N60 range; characteristic (tests)', `${gk('γ')} (kN/m³)`, `${gk('γ')}sat (kN/m³)`, 'PI (%)', 'cu (kPa)', `${gk("φ'")} (°)`, "c' (kPa)", 'mv (m²/MN)', 'Rock: allowable bearing (kPa)', 'Rock: ult. base (kPa)', 'Rock: ult. shaft (kPa)'])}<tbody>${rows}</tbody></table></div>
    <p class="sub">Grey values are used unless you enter your own: results of the tests on the Lab strength tab for samples in the stratum where there are any, otherwise SPT correlations. Characteristic value = mean − 0.5 × standard deviation (Schneider), or the lowest with fewer than three results.
    Sands: φ' from (N1)60 by ${esc(GF.PHI_METHODS[S.fdn.phiMethod].label)}, (N1)60 = N60 × (100/σ'v)^0.5. Clays: cu = f1 × N60 (Stroud 1974, f1 from PI) together with lab cu; mv = 1/(f2 × N60) (Stroud & Butler 1975, approximate); drained φ' = φ'crit = 42 − 12.5 log PI (BS 8002). Unit weights default to typical values: replace them with measured values.</p>
    <div class="fields" style="margin-top:8px">${sel('fdn.phiMethod', Object.fromEntries(Object.entries(GF.PHI_METHODS).map(([k2, v]) => [k2, v.label])), S.fdn.phiMethod, `${gk("φ'")} of sands from SPT`, true)}</div>`;
}
function renderBh() {
  const k = curBh(), b = S.bh.list[k], P = `bh.list.${k}`, A = R.bhA[k];
  const chips = `<div class="chips" role="group" aria-label="Boreholes">${S.bh.list.map((q, j) => `<button class="chip" data-act="bhsel" data-i="${j}" aria-pressed="${j === k}">${esc(q.id)} <span class="num">${f(R.bhA[j].depth, 1)} m</span></button>`).join('')}
    <button class="btn" data-act="addbh">Add borehole</button>${S.bh.list.length > 1 ? `<button class="btn" data-act="delbh">Remove ${esc(b.id)}</button>` : ''}</div>`;
  return `<section class="panel">${chips}
    <div class="sheet"><h2>Borehole ${esc(b.id)}</h2><p class="sub">Logged to BS 5930:2015. SPT to BS EN ISO 22476-3. The borehole used for foundation design is chosen on the Foundations tab.</p>
      <div class="fields">${field('Borehole no.', `${P}.id`)}${field('Location', `${P}.location`, { wide: true })}${field('Easting', `${P}.easting`)}${field('Northing', `${P}.northing`)}
        ${field('Ground level', `${P}.gl`, { num: 1, unit: 'm' })}${field('Date', `${P}.date`, { ph: 'dd/mm/yyyy' })}${sel(`${P}.method`, BH_METHODS, b.method, 'Method')}${field('Borehole diameter', `${P}.diameter`, { num: 1, unit: 'mm' })}
        ${field('SPT hammer energy ratio', `${P}.er`, { num: 1, unit: '%', ph: '60 if not calibrated' })}${field('Rod above ground', `${P}.stickup`, { num: 1, unit: 'm' })}
        ${field('Water struck', `${P}.waterStruck`, { num: 1, unit: 'm' })}${field('Water standing', `${P}.waterStanding`, { num: 1, unit: 'm' })}${field('Remarks', `${P}.remarks`, { wide: true })}</div></div>
    <div class="sheet"><h2>Strata</h2>${bhStrata(k)}</div>
    <div class="sheet"><h2>Samples and in-situ tests</h2>${bhTests(k)}</div>
    <div class="grid21"><div class="sheet"><h2>Borehole log</h2><div id="bhLog">${bhLog(b, A)}</div><div id="bhWarn">${notes(A.warnings)}</div></div>
      <div class="sheet"><h2>SPT N60 against depth</h2><div id="bhN">${nDepthChart()}</div></div></div>
    <div class="sheet"><h2>Geotechnical parameters</h2><div id="bhParams">${bhParams(k)}</div></div></section>`;
}
function refreshBh() {
  const k = curBh(), A = R.bhA[k], set = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
  S.bh.list[k].tests.forEach((_, j) => { const r = A.tests.find((x) => x.i === j); set('bn' + j, r && r.N !== null ? esc(r.reported) : '—'); set('b6' + j, r ? f(r.N60, 0) : '—'); });
  set('bhLog', bhLog(S.bh.list[k], A)); set('bhWarn', notes(A.warnings)); set('bhN', nDepthChart());
  A.strata.forEach((L) => { const n = L.nStats; set('bp' + L.i, n.n ? `${f(n.min, 0)}–${f(n.max, 0)}; <b>${f(n.k, 0)}</b> (${n.n})` : '—');
    ['gamma', 'gsat', 'cu', 'phi', 'c', 'mv'].forEach((key) => { const el = document.getElementById(`f-bh.list.${k}.strata.${L.i}.${key}`); if (el) el.placeholder = paramPh(L, key); }); });
  document.querySelectorAll('.chip[data-act="bhsel"]').forEach((ch) => { const j = +ch.dataset.i; ch.firstChild.textContent = S.bh.list[j].id + ' '; ch.querySelector('.num').textContent = `${f(R.bhA[j].depth, 1)} m`; });
}

/* ---------- Foundations tab ---------- */
const bhPick = () => sel('fdn.bh', Object.fromEntries(S.bh.list.map((b, j) => [j, `${b.id}${b.location ? `, ${b.location}` : ''}`])), bhIdx(), 'Borehole', true);
const kn = (v) => (v === null || v === undefined || !Number.isFinite(v) ? '—' : Math.round(v).toLocaleString('en-GB'));
function stratumName(L) { return `${f(L.top, 1)}–${f(L.bottom, 1)} m: ${L.desc || GF.SOILS[L.soil].label}`; }
function shallowOut() {
  const r = R.shal, se = R.settle, lim = R.shalLim, Sh = S.fdn.shallow;
  if (!r.ok) return notes(r.warnings.length ? r.warnings : ['Enter the foundation and loads.']);
  const g = r.geom, P = r.base.design, u = g.unit;
  const geo = `<p class="sub">Founding stratum: <b>${esc(stratumName(r.base))}</b>, analysed as ${esc(GF.KINDS[r.base.kind].toLowerCase())}. Overburden at ${f(g.Df, 2)} m: σv = ${f(r.q.sv, 1)} kPa, σ'v = ${f(r.q.se, 1)} kPa${r.zw !== null ? `; water at ${f(r.zw, 2)} m` : '; no groundwater'}.
    Effective base ${g.strip ? `B' = ${f(g.Bp, 2)} m (per metre run)` : g.circle ? `diameter ${f(g.B, 2)} m` : `B' × L' = ${f(g.Bp, 2)} × ${f(g.Lp, 2)} m`}, A' = ${f(g.Ap, 2)} m²${g.strip ? '/m' : ''}. Loads G = ${kn(r.G)} ${u}${r.W ? ` (incl. base and backfill ${kn(r.W)})` : ''}, Q = ${kn(r.Q)} ${u}.</p>`;
  const rows = (r.checks || []).map((k) => { const x = k.r || {};
    const fac = x.case === 'undrained' ? `Nc ${f(x.Nc, 2)}; sc ${f(x.sc, 2)}; ic ${f(x.ic, 2)}` : x.case === 'drained' ? `φ' ${f(x.phi, 1)}°: Nq ${f(x.Nq, 1)}, Nc ${f(x.Nc, 1)}, Nγ ${f(x.Ng, 1)}; sq ${f(x.sq, 2)}, sγ ${f(x.sg, 2)}` : '';
    const res = k.f ? kn(k.Rd) : f(k.allow, 0), act = k.f ? kn(k.Vd) : f(k.applied, 0);
    return `<tr><td style="text-align:left;white-space:normal">${esc(k.name)}</td><td class="num">${x.q !== undefined ? f(x.q, 0) : '—'}</td><td class="num">${res}</td><td class="num">${act}</td><td class="num">${f(k.ratio, 2)}</td><td style="text-align:left">${fieldPass(k)}</td></tr>
      ${fac ? `<tr><td colspan="6" style="text-align:left;white-space:normal;color:var(--muted);font-size:12px;padding-top:0">${fac}</td></tr>` : ''}`; }).join('');
  const hdr = Sh.method === 'ec7' ? ['<Check', "R/A' (kPa)", `Rd (${u})`, `Vd (${u})`, 'Vd / Rd', '<Result'] : ['<Check', 'qult (kPa)', 'Allowable (kPa)', 'Applied (kPa)', 'Ratio', '<Result'];
  const tbl = `<div class="tbl-wrap"><table>${thr(hdr)}<tbody>${rows}</tbody></table></div>`;
  let sOut = '';
  if (se && se.ok) {
    sOut = se.method.startsWith('Burland') ? `<p class="sub">${esc(se.method)}: mean N ${f(se.N, 1)} over z1 = ${f(se.z1, 2)} m (${se.n} test${se.n === 1 ? '' : 's'}), Ic = ${f(se.Ic, 4)}, fs = ${f(se.fs, 2)}, fl = ${f(se.fl, 2)}, ft = ${f(se.ft, 2)} (${se.t} years). q' = ${f(se.qe, 0)} kPa.</p>`
      : `<p class="sub">${esc(se.method)} to ${f(se.zEnd, 1)} m, net pressure ${f(se.qn, 0)} kPa: ${se.rows.filter((x) => x.kind === 'cohesive').map((x) => `${f(x.from, 1)}–${f(x.to, 1)} m (mv ${x.mv === null ? '—' : f(x.mv, 3)}) ${f(x.s, 1)} mm`).join('; ') || 'no cohesive strata in the zone'}. μ = ${f(se.mu, 2)}. Immediate settlement is not included.</p>`;
  }
  const tiles = `<div class="results">${tile('Applied pressure', f(r.applied, 0), 'kPa', `on A' ${f(g.Ap, 2)} m²`)}${lim && lim.bearing !== null ? tile('Allowable, bearing', f(lim.bearing, 0), 'kPa') : ''}
    ${se && se.ok ? tile('Settlement', f(se.s, 0), 'mm', `limit ${f(se.limit, 0)} mm`, true) : ''}${lim && lim.settle !== null ? tile(`Pressure for ${f(se.limit, 0)} mm`, f(lim.settle, 0), 'kPa') : ''}
    ${lim && lim.value !== null ? tile('Allowable bearing pressure', f(lim.value, 0), 'kPa', `governed by ${lim.governs}`, true) : ''}</div>`;
  const verdict = shallowVerdict();
  return `${geo}${tiles}<div class="verdict" style="margin:12px 0">${esc(verdict)}</div>${tbl}${sOut}${notes([...r.warnings, ...((se && se.warnings) || [])])}`;
}
function shallowVerdict() {
  const r = R.shal, se = R.settle, lim = R.shalLim; if (!r.ok) return '';
  const g = r.geom, name = `${g.strip ? `${f(g.B, 2)} m wide strip` : g.circle ? `${f(g.B, 2)} m diameter pad` : g.shape === 'rect' ? `${f(g.B, 2)} × ${f(g.L, 2)} m pad` : `${f(g.B, 2)} m square pad`} at ${f(g.Df, 2)} m`;
  const bOk = r.checks.every((k) => k.pass), sOk = !se || !se.ok || se.s <= se.limit;
  if (bOk && sOk) return `The ${name} is adequate: bearing ${S.fdn.shallow.method === 'ec7' ? 'resistance (EC7 DA1) is sufficient' : `pressure ${f(r.applied, 0)} kPa is within the allowable`}${se && se.ok ? ` and the estimated settlement is ${f(se.s, 0)} mm` : ''}.`;
  const why = [!bOk ? 'the bearing resistance is not sufficient' : '', !sOk ? `the estimated settlement (${f(se.s, 0)} mm) is above ${f(se.limit, 0)} mm` : ''].filter(Boolean).join(' and ');
  return `The ${name} is not adequate: ${why}. Increase the base size, found deeper, improve the ground, or use piles.`;
}
function bearingChart(small) {
  const Sh = S.fdn.shallow, r = R.shal; if (!r.ok || Sh.method !== 'global' || r.base.kind === 'rock') return '';
  const pts = [];
  for (let B = 0.5; B <= 4.0001; B += 0.25) {
    const sh = GF.shallow({ ...Sh, B: String(B), L: Sh.shape === 'rect' ? String(Math.max(nn(Sh.L) || B, B)) : Sh.L, zw: '', selfWeight: Sh.selfWeight !== false }, R.shalA);
    if (!sh.ok) continue; const se = GF.settlement(sh, R.shalA, Sh), lim = shallowLimit(sh, se);
    pts.push({ B, bear: lim.bearing, settle: lim.settle });
  }
  if (pts.length < 2) return '';
  const vals = pts.flatMap((p) => [p.bear, p.settle]).filter((v) => v !== null && Number.isFinite(v)), bmax = Math.max(...pts.map((p) => p.bear).filter((v) => v !== null), r.applied);
  const ymax = Math.min(Math.max(...vals, r.applied), 2.5 * bmax) * 1.1;
  const F = frame({ x: [0.5, 4], y: [0, Math.ceil(ymax / 50) * 50], xl: 'Foundation width B (m)', yl: 'Pressure (kPa)', w: small ? 520 : 560, h: small ? 280 : 320, xd: 1, yd: 0 });
  let s = F.open('Allowable bearing pressure against foundation width');
  const line = (key, col, dash) => { const p = pts.filter((x) => x[key] !== null && Number.isFinite(x[key])); return p.length > 1 ? `<path d="${path(p.map((x) => [F.X(x.B), F.Y(x[key])]))}" fill="none" stroke="${col}" stroke-width="2" ${dash ? 'stroke-dasharray="6 4"' : ''} clip-path="url(#${F.clipId})"/>` : ''; };
  s += line('bear', 'var(--s1)') + line('settle', 'var(--s2)', true);
  s += dot(F.X(r.geom.B), F.Y(r.applied), 'var(--accent)', `Design: B = ${r.geom.B} m, applied <b>${f(r.applied, 0)}</b> kPa`);
  return `<div class="legend"><span><i style="border-color:var(--s1)"></i>Bearing, F = ${esc(Sh.F || 3)}</span><span><i class="dash" style="border-color:var(--s2)"></i>Settlement ${esc(Sh.limit || 25)} mm</span><span><i class="dot" style="background:var(--accent)"></i>Design</span></div>${s}${F.close}`;
}
function renderShallow() {
  const Sh = S.fdn.shallow, P = 'fdn.shallow', u = Sh.shape === 'strip' ? 'kN/m' : 'kN', A = R.bhA[bhIdx()];
  const base = R.shal.ok ? R.shal.base : null;
  return `<div class="grid2"><div class="sheet"><h2>Shallow foundation</h2><p class="sub">Bearing resistance by BS EN 1997-1 Annex D. Use a global factor (BS 8004) or the partial factors of Design Approach 1 with the UK National Annex. Settlement by Burland & Burbidge on sands and gravels, or the one-dimensional method on clays.</p>
      <div class="fields">${bhPick()}${sel(`${P}.shape`, GF.SHAPES, Sh.shape, 'Shape')}${field('Width B', `${P}.B`, { num: 1, unit: 'm' })}${Sh.shape === 'rect' ? field('Length L', `${P}.L`, { num: 1, unit: 'm' }) : ''}${field('Founding depth', `${P}.Df`, { num: 1, unit: 'm' })}
        ${field('Permanent load G', `${P}.G`, { num: 1, unit: u })}${field('Variable load Q', `${P}.Q`, { num: 1, unit: u })}${field('Horizontal load H', `${P}.H`, { num: 1, unit: u })}
        ${Sh.shape === 'circle' ? '' : field('Eccentricity across B', `${P}.eB`, { num: 1, unit: 'm' })}${Sh.shape === 'rect' || Sh.shape === 'square' ? field('Eccentricity along L', `${P}.eL`, { num: 1, unit: 'm' }) : ''}
        <div class="field"><label><input type="checkbox" data-act="set" data-key="${P}.selfWeight" ${Sh.selfWeight !== false ? 'checked' : ''}> Add base and backfill weight</label></div>${Sh.selfWeight !== false ? field('Unit weight of base and backfill', `${P}.gConc`, { num: 1, unit: 'kN/m³' }) : ''}
        ${field('Design water level', `${P}.zw`, { num: 1, unit: 'm', ph: A.zw === null ? 'none in borehole' : `${A.zw} (borehole)` })}
        ${sel(`${P}.method`, GF.METHODS, Sh.method, 'Design method', true)}${Sh.method === 'global' ? field('Factor of safety', `${P}.F`, { num: 1 }) : ''}
        ${field('Settlement limit', `${P}.limit`, { num: 1, unit: 'mm' })}
        ${!base || base.kind === 'granular' ? `${sel(`${P}.history`, { nc: 'Normally consolidated', oc: 'Overconsolidated or excavated base' }, Sh.history, 'Sand history')}${field('Time', `${P}.years`, { num: 1, unit: 'years' })}${sel(`${P}.load`, { static: 'Static', fluct: 'Fluctuating (silos, machines)' }, Sh.load, 'Loading')}` : ''}
        ${!base || base.kind === 'cohesive' ? field(`Geological factor ${gk('μ')}`, `${P}.mu`, { num: 1, ph: '1.0; 0.5–0.7 overconsolidated' }) : ''}</div></div>
    <div><div class="sheet"><h2>Result</h2><div id="fdnOut">${shallowOut()}</div></div>
      <div class="sheet"><h2>Allowable pressure against width</h2><div id="fdnChart">${bearingChart() || '<p class="sub">Shown for the global factor method on soil.</p>'}</div></div></div></div>`;
}
function pileChart(small) {
  const c = R.pileCurve, p = R.pile; if (c.length < 2) return '<p class="sub">Enter the pile and strata to see capacity with depth.</p>';
  const xmax = Math.max(...c.map((x) => x.Qu), p.load || 0) * 1.08, dmax = Math.ceil(c[c.length - 1].toe);
  const F = frame({ x: [0, xmax], y: [dmax, 0], xl: 'Pile capacity (kN)', yl: 'Toe depth (m)', w: small ? 440 : 480, h: small ? 360 : 420, xd: 0, yd: 0, xGrid: true });
  let s = F.open('Pile capacity against toe depth');
  s += `<path d="${path(c.map((x) => [F.X(x.Qu), F.Y(x.toe)]))}" fill="none" stroke="var(--s1)" stroke-width="2"/>`;
  s += `<path d="${path(c.map((x) => [F.X(x.Qa), F.Y(x.toe)]))}" fill="none" stroke="var(--s3)" stroke-width="2"/>`;
  if (p.load) s += `<line x1="${F.X(p.load)}" x2="${F.X(p.load)}" y1="${F.m.t}" y2="${F.m.t + F.ph}" stroke="var(--accent)" stroke-dasharray="5 4" stroke-width="1.5"/>`;
  if (p.ok) s += dot(F.X(p.Qa), F.Y(p.toe), 'var(--accent)', `Design toe ${p.toe} m: allowable <b>${kn(p.Qa)}</b> kN, ultimate ${kn(p.Qu)} kN`);
  c.forEach((x) => { s += `<circle cx="${F.X(x.Qu)}" cy="${F.Y(x.toe)}" r="8" fill="transparent" data-tip="Toe ${x.toe} m: ultimate <b>${kn(x.Qu)}</b> kN (shaft ${kn(x.Qs)}, base ${kn(x.Qb)}), allowable <b>${kn(x.Qa)}</b> kN"/>`; });
  return `<div class="legend"><span><i style="border-color:var(--s1)"></i>Ultimate</span><span><i style="border-color:var(--s3)"></i>Allowable</span>${p.load ? '<span><i class="dash" style="border-color:var(--accent)"></i>Working load</span>' : ''}</div>${s}${F.close}`;
}
function pileOut() {
  const p = R.pile; if (!p.ok) return notes(p.warnings.length ? p.warnings : ['Enter the pile details.']);
  const A = R.pileA, soft = A.strata.filter((L) => L.top < p.toe && L.bottom > p.head && (L.soil === 'fill' || L.soil === 'peat' || (L.kind === 'cohesive' && L.design.cu !== null && L.design.cu < 25)));
  const w = [...p.warnings]; if (soft.length) w.push(`Fill, peat or soft clay in the shaft (${soft.map((L) => `${L.top}–${L.bottom} m`).join(', ')}): check negative skin friction if the ground will settle.`);
  if (p.toe - A.depth > -3 * p.D && p.toe <= A.depth + 1e-9) w.push('The borehole should extend at least 3 pile diameters (and preferably 5 m) below the toe to confirm the founding stratum.');
  const rows = p.segs.map((sg) => `<tr><td>${f(sg.from, 1)}–${f(sg.to, 1)}</td><td style="text-align:left">${esc(GF.SOILS[sg.stratum.soil].label)}${sg.stratum.uscs ? ` (${esc(sg.stratum.uscs)})` : ''}</td><td style="text-align:left;white-space:normal">${esc(sg.method)}${sg.coef ? ` ${sg.coef}` : ''}</td><td class="num">${f(sg.fs, 0)}</td><td class="num">${kn(sg.Q)}</td></tr>`).join('');
  return `<div class="results">${tile('Shaft Qs', kn(p.Qs), 'kN')}${tile('Base Qb', kn(p.Qb), 'kN', `qb ${f(p.qb, 0)} kPa`)}${tile('Ultimate Qu', kn(p.Qu), 'kN')}${tile('Allowable Qa', kn(p.Qa), 'kN', `lower of Qu/${p.F} and Qs/${p.Fs} + Qb/${p.Fb}`, true)}
      ${p.load !== null ? tile('Working load', kn(p.load), 'kN', `${f((100 * p.load) / p.Qa, 0)}% of allowable`) : ''}</div>
    ${p.load !== null ? `<div class="verdict" style="margin:12px 0">${esc(pileVerdict())}</div>` : ''}
    <div class="tbl-wrap"><table>${thr(['Depth (m)', '<Stratum', '<Method', 'Mean unit shaft (kPa)', 'Shaft (kN)'])}<tbody>${rows}
      <tr><td>${f(p.toe, 1)}</td><td style="text-align:left">Base: ${esc(GF.SOILS[p.toeStratum.soil].label)}</td><td style="text-align:left;white-space:normal">${esc(p.bnote)}</td><td class="num">${f(p.qb, 0)}</td><td class="num">${kn(p.Qb)}</td></tr></tbody></table></div>${notes(w)}`;
}
function pileVerdict() {
  const p = R.pile; if (!p.ok) return '';
  const name = `${f(p.D * 1000, 0)} mm ${p.type} pile${S.fdn.pile.shape === 'square' ? ' (square)' : ''} from ${f(p.head, 1)} m to ${f(p.toe, 1)} m`;
  if (p.load === null) return `A ${name} has an ultimate capacity of ${kn(p.Qu)} kN and an allowable capacity of ${kn(p.Qa)} kN.`;
  if (p.pass) return `The ${name} is adequate for ${kn(p.load)} kN: allowable capacity ${kn(p.Qa)} kN (ultimate ${kn(p.Qu)} kN).`;
  const need = R.pileCurve.find((x) => x.toe > p.toe && x.Qa >= p.load);
  return `The ${name} is not adequate for ${kn(p.load)} kN: allowable capacity ${kn(p.Qa)} kN. ${need ? `Extend the toe to about ${need.toe} m, or increase the diameter.` : 'Increase the diameter or the number of piles; the borehole does not show enough capacity within its depth.'}`;
}
function renderPile() {
  const Pl = S.fdn.pile, P = 'fdn.pile', A = R.bhA[bhIdx()];
  return `<div class="grid2"><div class="sheet"><h2>Single pile</h2><p class="sub">Bored piles: FHWA-IF-99-025 (O'Neill & Reese 1999), shaft α = 0.55 in clay and β method in sand, base 9 cu or 57.5 N60. Driven piles: API RP 2A-WSD, α by cu/σ'v in clay, K = 1.0 and δ by density in sand, base 9 cu or Nq σ'v. Pile weight, group effects and negative skin friction are not included.</p>
      <div class="fields">${bhPick()}${sel(`${P}.type`, GF.PILE_TYPES, Pl.type, 'Pile type', true)}${sel(`${P}.shape`, { circle: 'Circular', square: 'Square' }, Pl.shape, 'Section')}
        ${field(Pl.shape === 'square' ? 'Side' : 'Diameter', `${P}.D`, { num: 1, unit: 'm' })}${field('Cut-off level (depth)', `${P}.head`, { num: 1, unit: 'm' })}${field('Toe depth', `${P}.toe`, { num: 1, unit: 'm' })}
        ${field('Working load', `${P}.load`, { num: 1, unit: 'kN' })}${field('Global factor', `${P}.F`, { num: 1 })}${field('Factor on shaft', `${P}.Fs`, { num: 1 })}${field('Factor on base', `${P}.Fb`, { num: 1 })}
        ${field(`Adhesion factor ${gk('α')} in clay`, `${P}.alpha`, { num: 1, ph: 'by method' })}${field('Design water level', `${P}.zw`, { num: 1, unit: 'm', ph: A.zw === null ? 'none in borehole' : `${A.zw} (borehole)` })}</div>
      <h3 class="lbl" style="margin:16px 0 6px">Result</h3><div id="fdnOut">${pileOut()}</div></div>
    <div class="sheet"><h2>Capacity against toe depth</h2><div id="fdnChart">${pileChart()}</div>
      <p class="sub">Confirm the design by a preliminary pile load test, or by working pile tests, as required by the specification.</p></div></div>`;
}
function renderFdn() {
  const sub = S.fdn.sub || 'shallow';
  const nav = `<div class="chips" role="tablist" aria-label="Foundations">${FDN_SUBS.map(([k, n]) => `<button class="chip" data-act="fdnsub" data-k="${k}" aria-pressed="${k === sub}">${n}</button>`).join('')}</div>`;
  const none = !R.bhHas ? '<div class="note info" style="margin-bottom:12px">Enter a borehole with its strata on the Boreholes tab first. The example project includes one.</div>' : '';
  return `<section class="panel">${nav}${none}${sub === 'pile' ? renderPile() : renderShallow()}</section>`;
}
function refreshFdn() {
  const set = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
  if ((S.fdn.sub || 'shallow') === 'pile') { set('fdnOut', pileOut()); set('fdnChart', pileChart()); }
  else { set('fdnOut', shallowOut()); set('fdnChart', bearingChart() || '<p class="sub">Shown for the global factor method on soil.</p>'); }
}
function foundClick(a, btn, i) {
  const b = S.bh.list[curBh()];
  switch (a) {
    case 'bhsel': S.ui.bhi = i; return true;
    case 'addbh': S.bh.list.push(blankBh(S.bh.list.length + 1)); S.ui.bhi = S.bh.list.length - 1; return true;
    case 'delbh': S.bh.list.splice(curBh(), 1); S.ui.bhi = Math.max(0, curBh() - 1); if (+S.fdn.bh >= S.bh.list.length) S.fdn.bh = '0'; return true;
    case 'addstrat': b.strata.push(blankStratum()); return true;
    case 'delstrat': b.strata.splice(i, 1); return true;
    case 'addbht': { const last = b.tests[b.tests.length - 1], d = nn(last && last.depth); b.tests.push(blankBhTest(d === null ? '' : String(+(d + 1.5).toFixed(2)))); return true; }
    case 'delbht': b.tests.splice(i, 1); return true;
    case 'fdnsub': S.fdn.sub = btn.dataset.k; return true;
    default: return false;
  }
}

/* ---------- report ---------- */
const lc1 = (t, j) => (j && /^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);
function groundSummary(k) {
  const b = S.bh.list[k], A = R.bhA[k]; if (!A.strata.length) return '';
  const st = A.strata.map((L, j) => `${j ? (j === A.strata.length - 1 ? ' and ' : ', ') : ''}${lc1((L.desc || GF.SOILS[L.soil].label).replace(/\.$/, ''), j)} to ${f(L.bottom, 1)} m`).join('');
  const w = nn(b.waterStanding) ?? nn(b.waterStruck);
  return `${b.id}${b.location ? ` (${b.location})` : ''}, ${f(A.depth, 1)} m deep: ${st}. ${w !== null ? `Groundwater ${nn(b.waterStruck) !== null ? `was struck at ${b.waterStruck} m` : ''}${nn(b.waterStanding) !== null ? `${nn(b.waterStruck) !== null ? ' and stood' : 'stood'} at ${b.waterStanding} m` : ''}.` : 'No groundwater was encountered.'}`;
}
function foundMethods(meth) {
  paveMethods(meth);
  if (rp('rehab')) rehabMethods(meth);
  if (rp('gravel')) gravelMethods(meth);
  if (rp('drain')) drainMethods(meth);
  if (rp('lab')) labMethods(meth);
  if (!R.bhHas) return;
  if (rp('bh')) meth.add('Boreholes: BS 5930:2015; SPT BS EN ISO 22476-3, N60 with energy, rod length and borehole diameter corrections');
  if (rp('bh') || rp('fdn')) meth.add(`Parameters: characteristic values as cautious estimates of the mean; sands ${GF.PHI_METHODS[S.fdn.phiMethod].label}; clays Stroud (1974) and Stroud & Butler (1975)`);
  if (R.shalHas && rp('fdn')) meth.add(`Shallow foundations: BS EN 1997-1 Annex D, ${GF.METHODS[S.fdn.shallow.method]}; settlement ${R.settle && R.settle.ok ? R.settle.method : 'not calculated'}`);
  if (R.pileHas && rp('fdn')) meth.add(`Piles: ${GF.PILE_TYPES[R.pile.type]}`);
}
function foundReport(add) {
  paveReport(add);
  if (rp('rehab')) rehabReport(add);
  if (rp('gravel')) gravelReport(add);
  if (rp('drain')) drainReport(add);
  const lab = () => { if (rp('lab')) labReport(add); };
  if (!R.bhHas) { lab(); return; }
  const bhs = S.bh.list.map((b, k) => ({ b, A: R.bhA[k], k })).filter((x) => x.A.strata.length);
  if (rp('bh')) add('Ground investigation', `<div class="tbl-wrap"><table>${thr(['<Borehole', '<Location', 'Ground level (m)', 'Depth (m)', '<Method', 'Water struck / standing (m)', 'SPT'])}<tbody>
    ${bhs.map(({ b, A }) => `<tr><td style="text-align:left">${esc(b.id)}</td><td style="text-align:left">${esc(b.location)}</td><td class="num">${esc(b.gl || '—')}</td><td class="num">${f(A.depth, 2)}</td><td style="text-align:left">${esc(BH_METHODS[b.method] || '')}</td><td class="num">${esc(b.waterStruck || '—')} / ${esc(b.waterStanding || '—')}</td><td class="num">${A.tests.filter((t) => t.N !== null).length}</td></tr>`).join('')}</tbody></table></div>
    ${bhs.map(({ k }) => `<p>${esc(groundSummary(k))}</p>`).join('')}
    ${bhs.map(({ b, A }) => `<h4>Borehole log ${esc(b.id)}</h4>${bhLog(b, A, true)}${b.remarks ? `<p class="sub">${esc(b.remarks)}</p>` : ''}`).join('')}
    <h4>SPT N60 against depth</h4>${nDepthChart(true)}`);
  lab();
  if (rp('bh') || rp('fdn')) add('Geotechnical parameters', bhs.map(({ b, A }) => `<p><b>${esc(b.id)}</b></p><div class="tbl-wrap"><table>${thr(['Depth (m)', '<Stratum', 'N60 (char.)', `${gk('γ')} / ${gk('γ')}sat (kN/m³)`, 'cu (kPa)', `${gk("φ'")} (°)`, "c' (kPa)", 'mv (m²/MN)'])}<tbody>
    ${A.strata.map((L) => { const d = L.design, src = (key) => (L.from[key] === 'lab' ? '†' : L.from[key] === 'derived' ? '*' : '');
      return `<tr><td>${f(L.top, 1)}–${f(L.bottom, 1)}</td><td style="text-align:left;white-space:normal">${esc(L.desc || GF.SOILS[L.soil].label)}</td><td class="num">${f(L.nStats.k, 0)}</td><td class="num">${f(d.gamma, 1)} / ${f(d.gsat, 1)}</td>
        <td class="num">${d.cu !== null ? f(d.cu, 0) + src('cu') : '—'}</td><td class="num">${d.phi !== null ? f(d.phi, 1) + src('phi') : '—'}</td><td class="num">${d.c !== null ? f(d.c, 0) + src('c') : '—'}</td><td class="num">${d.mv !== null ? f(d.mv, 3) + src('mv') : '—'}</td></tr>`; }).join('')}</tbody></table></div>`).join('') + '<p class="sub">† from the laboratory tests in the stratum (Laboratory strength and consolidation tests); * derived from SPT correlations; other values entered by the engineer.</p>');
  const parts = [];
  if (R.shalHas) parts.push(`<h4>Shallow foundation (${esc(S.bh.list[bhIdx()].id)})</h4>${shallowOut()}${bearingChart(true)}`);
  if (R.pileHas) parts.push(`<h4>Piles (${esc(S.bh.list[bhIdx()].id)})</h4>${pileOut()}${pileChart(true)}`);
  if (parts.length && rp('fdn')) add('Foundation design', parts.join(''));
}
function foundConclusions(con, recs) {
  paveConclusions(con, recs);
  if (rp('rehab')) rehabConclusions(con, recs);
  if (rp('gravel')) gravelConclusions(con, recs);
  if (rp('drain')) drainConclusions(con, recs);
  if (!R.bhHas) return;
  if (rp('bh')) S.bh.list.forEach((_, k) => { const t = groundSummary(k); if (t) con.push(`Ground conditions, ${t}`); });
  if (R.shalHas && rp('fdn')) {
    con.push(shallowVerdict());
    const lim = R.shalLim, g = R.shal.geom;
    if (lim && lim.value !== null) recs.push(`Pad and strip foundations ${g.Df ? `at ${f(g.Df, 2)} m depth ` : ''}on ${(R.shal.base.desc || GF.SOILS[R.shal.base.soil].label).replace(/\.$/, '')} may be designed for an allowable bearing pressure of ${Math.floor(lim.value / 5) * 5} kPa for a ${f(g.B, 2)} m base (governed by ${lim.governs}). Inspect each formation before concrete is placed; soft spots are to be removed and replaced with lean concrete.`);
    if (R.shal.zw !== null && R.shal.zw < g.Df + g.B) recs.push('Groundwater is close to the founding level: allow for dewatering of excavations.');
  }
  if (R.pileHas && rp('fdn')) { con.push(pileVerdict()); recs.push('Confirm the pile design by a preliminary static load test (or working pile tests) before production piling, and record each pile against the borehole strata.'); }
}
function foundText(H, L) {
  paveText(H, L);
  if (rp('rehab')) rehabText(H, L);
  if (rp('gravel')) gravelText(H, L);
  if (rp('drain')) drainText(H, L);
  const lab = () => { if (rp('lab')) labText(H, L); };
  if (!R.bhHas) { lab(); return; }
  if (rp('bh')) { H('Ground investigation'); S.bh.list.forEach((_, k) => { const t = groundSummary(k); if (t) L.push(t); }); }
  lab();
  if (rp('bh') || rp('fdn')) R.bhA.forEach((A, k) => { if (!A.strata.length) return; L.push('', `${S.bh.list[k].id} parameters:`); A.strata.forEach((x) => { const d = x.design; L.push(`  ${f(x.top, 1)}-${f(x.bottom, 1)} m ${GF.SOILS[x.soil].label}: N60 ${f(x.nStats.k, 0)}, cu ${d.cu !== null ? f(d.cu, 0) : '-'} kPa, phi' ${d.phi !== null ? f(d.phi, 1) : '-'}, mv ${d.mv !== null ? f(d.mv, 3) : '-'} m2/MN`); }); });
  if (rp('fdn') && (R.shalHas || R.pileHas)) { H('Foundation design'); if (R.shalHas) L.push(shallowVerdict()); if (R.pileHas) L.push(pileVerdict()); }
}
