/* ---------- Lab strength and consolidation tab ----------
   Inlined into the page script by build.js (at the LABUI marker in app.html). Uses the page's state and helpers like found-ui.js.
   Calculations are in lab.js (window.GeoLabTests). Results feed the borehole strata through computeFound (labFor). */
const GL = window.GeoLabTests;
/* constants as a function so that saved data can be loaded (normaliseLab) before this part of the script has run */
function LABC() {
  return { kinds: { oed: 'Oedometer', tx: 'Triaxial', sb: 'Shear box', ucs: 'Unconfined compression' }, prefix: { oed: 'OED', tx: 'TX', sb: 'SB', ucs: 'UCS' },
    P: [25, 50, 100, 200, 400, 800, 200, 50], T: [0, 0.1, 0.25, 0.5, 1, 2.25, 4, 6.25, 9, 16, 25, 36, 49, 64, 100, 225, 400, 1440],
    TX: [0, 0.25, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11.4, 13.3, 15.2], SB: [0, 0.2, 0.4, 0.6, 0.8, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 5.0, 6.0, 7.0, 8.0, 10.0],
    UCS: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 6, 7, 8, 9, 10, 12, 15] };
}
const LAB_KINDS = LABC().kinds, LAB_PREFIX = LABC().prefix;
const LAB_SAMPLES = { U100: 'U100 undisturbed', UT100: 'UT100 thin-wall', Block: 'Block', Core: 'Core', B: 'Bulk (remoulded)', D: 'Small disturbed (remoulded)' };
const SER = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--accent)'];
function blankOedStage(p) { return { p: String(p), gauge: '', deform: '', t90: '', t50: '', readings: LABC().T.map((t) => ({ t: String(t), gauge: '' })) }; }
function blankTxSpec(cell, back) { return { cell: String(cell), back: String(back || ''), D: '38', H: '76', wet: '', dry: '', dVc: '', B: '', readings: LABC().TX.map((d) => ({ disp: String(d), load: '', u: '', dV: '' })) }; }
function blankSbSpec(sigma) { return { sigma: String(sigma), readings: LABC().SB.map((d) => ({ dx: String(d), force: '', dy: '' })) }; }
function blankLab(kind, n) {
  const c = { kind, id: `${LABC().prefix[kind]}-${n || 1}`, bh: '0', depth: '', sample: kind === 'sb' ? 'B' : 'U100', desc: '', date: '', remarks: '' };
  if (kind === 'oed') return { ...c, D: '75', H0: '19', Gs: '', wet0: '', dry: '', gauge0: '0', increases: 'true', stages: LABC().P.map(blankOedStage) };
  if (kind === 'tx') return { ...c, type: 'UU', loadFactor: '1', criterion: 'q', forceOrigin: false, Gs: '', specimens: [100, 200, 400].map((p) => blankTxSpec(p)) };
  if (kind === 'sb') return { ...c, L: '60', loadFactor: '1', areaCorrection: false, specimens: [50, 100, 200].map(blankSbSpec) };
  return { ...c, D: '38', H: '76', Gs: '', wet: '', dry: '', loadFactor: '1', remoulded: '', readings: LABC().UCS.map((d) => ({ disp: String(d), load: '' })) };
}
function normaliseLab(o) {
  if (!o.lab || !Array.isArray(o.lab.list)) o.lab = { list: o.isExample ? window.GeoLabTests.examples() : [] };
  o.lab.list = o.lab.list.filter((t) => t && LABC().kinds[t.kind]).map((t) => Object.assign(blankLab(t.kind), t));
}

/* ---------- computation ---------- */
/* the oedometer stage whose time readings are shown: the chosen one, else the first with readings */
function oedStage(t) {
  if (S.ui.labst == null || S.ui.labst === '') { const j = t.stages.findIndex((s) => (s.readings || []).some((x) => nn(x.gauge) !== null)); S.ui.labst = j < 0 ? 0 : j; }
  return Math.min(+S.ui.labst || 0, t.stages.length - 1);
}
const labIdx = () => Math.min(Math.max(+S.ui.labi || 0, 0), Math.max(S.lab.list.length - 1, 0));
function labAnalyse(t) {
  if (t.kind === 'oed') return GL.oedometer({ ...t, increases: String(t.increases) !== 'false' });
  if (t.kind === 'tx') return GL.triaxial(t);
  if (t.kind === 'sb') return GL.shearBox(t);
  return GL.ucs(t);
}
function computeLab() { R.lab = S.lab.list.map(labAnalyse); }
/* Results for the strata of borehole k, as found.js analyseBorehole expects them */
function labFor(k) {
  return S.lab.list.map((t, j) => ({ t, r: R.lab[j] })).filter(({ t, r }) => +t.bh === k && nn(t.depth) !== null && r && r.ok).map(({ t, r }) => {
    const x = { id: t.id, depth: nn(t.depth) };
    if (t.kind === 'oed') { x.mvAt = (a, b) => GL.mvRange(r, a, b); x.cvAt = (a, b) => GL.cvRange(r, a, b); }
    if (t.kind === 'tx' && r.type === 'UU') x.cu = r.cu;
    if (t.kind === 'tx' && r.type !== 'UU' && r.phi !== null) { x.phi = r.phi; x.c = r.c; }
    if (t.kind === 'sb' && r.phi !== null) { x.phi = r.phi; x.c = r.c; }
    if (t.kind === 'ucs') x.cu = r.cu;
    return x;
  });
}
const labHas = () => S.lab.list.some((t, j) => R.lab[j] && R.lab[j].ok);
/* the stratum (and its design values) a test sits in */
function labStratum(t) {
  const A = R.bhA && R.bhA[+t.bh]; if (!A) return null;
  return A.strata.find((L) => (L.labTests || []).includes(t.id)) || null;
}
function labState(t, r) {
  if (t.kind === 'oed') return r.st0 || null;
  if (t.kind === 'ucs') return r.st0 || null;
  if (t.kind === 'tx') { const s = (r.specs || []).filter((x) => x.ok && x.st0 && x.st0.w !== null); if (!s.length) return null;
    const m = (k) => { const v = s.map((x) => x.st0[k]).filter((q) => q !== null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
    return { w: m('w'), rho: m('rho'), rd: m('rd'), e: m('e'), Sr: m('Sr') }; }
  return null;
}
/* one-line result for tables and text */
function labResult(t, r, plain) {
  if (!r || !r.ok) return 'incomplete';
  const g = (x) => (plain ? x.replace(/<[^>]+>/g, '') : x), phi = plain ? "phi'" : "φ'", sp = plain ? "s'p" : "σ'p";
  if (t.kind === 'oed') { const L = labStratum(t), m = L && L.lab.mvTests ? L.lab.mvTests.find((x) => x.id === t.id) : null;
    return g([r.Cc !== null ? `Cc ${f(r.Cc, 3)}` : '', r.Cs !== null ? `Cs ${f(r.Cs, 3)}` : '', r.pc !== null ? `${sp} ≈ ${f(r.pc, 0)} kPa` : '', m ? `mv ${f(m.mv, 3)} m²/MN, cv ${m.cv !== null ? f(m.cv, 2) : '—'} m²/yr (${f(m.sv, 0)}–${f(m.p2, 0)} kPa)` : ''].filter(Boolean).join(', ')); }
  if (t.kind === 'tx') return r.type === 'UU' ? `cu ${f(r.cu, 0)} kPa (${f(r.cuMin, 0)}–${f(r.cuMax, 0)})` : r.phi !== null ? `c' ${f(r.c, 1)} kPa, ${phi} ${f(r.phi, 1)}°${r.type === 'CU' && r.tot ? `; total c ${f(r.tot.c, 0)} kPa, ${plain ? 'phi' : 'φ'} ${f(r.tot.phi, 1)}°` : ''}` : 'one specimen';
  if (t.kind === 'sb') return r.phi !== null ? `peak c' ${f(r.c, 1)} kPa, ${phi} ${f(r.phi, 1)}°${r.final ? `; final c' ${f(r.final.c, 1)}, ${phi} ${f(r.final.phi, 1)}°` : ''}` : 'one specimen';
  return `qu ${f(r.qu, 0)} kPa, cu ${f(r.cu, 0)} kPa${r.sensitivity ? `, sensitivity ${f(r.sensitivity, 1)}` : ''}`;
}
const labStd = (t) => ({ oed: 'BS 1377-5:1990 cl. 3 (ASTM D2435)', sb: 'BS 1377-7:1990 cl. 4 (ASTM D3080)', ucs: 'BS 1377-7:1990 cl. 7 (ASTM D2166)' }[t.kind]
  || { UU: 'BS 1377-7:1990 cl. 8 (ASTM D2850)', CU: 'BS 1377-8:1990 cl. 7 (ASTM D4767)', CD: 'BS 1377-8:1990 cl. 8 (ASTM D7181)' }[t.type]);
const labName = (t) => (t.kind === 'tx' ? `Triaxial ${t.type}` : LAB_KINDS[t.kind]);

/* ---------- charts ---------- */
function niceMax(v) { if (!(v > 0)) return 1; const m = 10 ** Math.floor(Math.log10(v)), s = v / m; return (s <= 1 ? 1 : s <= 2 ? 2 : s <= 2.5 ? 2.5 : s <= 5 ? 5 : 10) * m; }
/* series: [{ name, pts: [[x, y]], color, dash, marks }] */
function lineChart(o) {
  const all = o.series.flatMap((s) => s.pts); if (all.length < 2) return `<p class="sub">${o.empty || 'Enter the readings to draw the curve.'}</p>`;
  const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
  const x = o.x || [Math.min(0, ...xs), niceMax(Math.max(...xs))], y = o.y || [Math.min(0, ...ys), niceMax(Math.max(...ys) * 1.05)];
  const F = frame({ x, y, xl: o.xl, yl: o.yl, w: o.small ? 500 : 540, h: o.small ? 280 : 320, xd: o.xd, yd: o.yd, xGrid: true });
  let s = F.open(o.label);
  o.series.forEach((se, k) => { const c = se.color || SER[k % 4];
    if (se.pts.length > 1 && se.line !== false) s += `<path d="${path(se.pts.map((p) => [F.X(p[0]), F.Y(p[1])]))}" fill="none" stroke="${c}" stroke-width="1.75" ${se.dash ? 'stroke-dasharray="6 4"' : ''} clip-path="url(#${F.clipId})"/>`;
    if (se.marks !== false) se.pts.forEach((p, j) => { s += se.tips ? dot(F.X(p[0]), F.Y(p[1]), c, se.tips[j], 3) : `<circle cx="${F.X(p[0])}" cy="${F.Y(p[1])}" r="2.5" fill="${c}"/>`; });
    if (se.peak) s += `<rect x="${F.X(se.peak[0]) - 4}" y="${F.Y(se.peak[1]) - 4}" width="8" height="8" fill="none" stroke="${c}" stroke-width="1.5" transform="rotate(45 ${F.X(se.peak[0])} ${F.Y(se.peak[1])})"/>`; });
  if (o.extra) s += o.extra(F);
  const leg = o.series.filter((se) => se.name).map((se, k) => `<span><i class="${se.dash ? 'dash' : ''}" style="border-color:${se.color || SER[k % 4]}"></i>${se.name}</span>`).join('');
  return `${leg ? `<div class="legend">${leg}</div>` : ''}${s}${F.close}`;
}
function eLogP(r, small) {
  if (!r.ok) return '<p class="sub">Enter the load stages to draw the e–log p curve.</p>';
  const P = r.stages.filter((s) => s.p > 0), lo = Math.floor(Math.log10(Math.min(...P.map((s) => s.p)))), hi = Math.ceil(Math.log10(Math.max(...P.map((s) => s.p))));
  const es = [...P.map((s) => s.e), r.e0], y0 = Math.floor((Math.min(...es) - 0.01) * 50) / 50, y1 = Math.ceil((Math.max(...es) + 0.01) * 50) / 50;
  const ticks = []; for (let d = lo; d <= hi; d++) ticks.push([d, String(10 ** d)]);
  const F = frame({ x: [lo, hi], y: [y0, y1], xl: 'Effective vertical pressure p (kPa, log scale)', yl: 'Voids ratio e', w: small ? 500 : 540, h: small ? 280 : 320, xTicks: ticks, xGrid: true, yd: 2 });
  let s = F.open('Voids ratio against log pressure');
  for (let d = lo; d < hi; d++) [2, 5].forEach((m) => { const x = F.X(d + Math.log10(m)); s += `<line x1="${x}" x2="${x}" y1="${F.m.t}" y2="${F.m.t + F.ph}" stroke="var(--grid)" stroke-dasharray="2 3"/>`; });
  const XY = (q) => [F.X(Math.log10(q.p)), F.Y(q.e)];
  const ld = r.load.filter((q) => q.p > 0), ul = [ld[ld.length - 1], ...r.unload].filter((q) => q && q.p > 0);
  s += `<path d="${path(ld.map(XY))}" fill="none" stroke="var(--s1)" stroke-width="2"/>`;
  if (ul.length > 1) s += `<path d="${path(ul.map(XY))}" fill="none" stroke="var(--s2)" stroke-width="2" stroke-dasharray="6 4"/>`;
  if (r.pc) s += `<line x1="${F.X(Math.log10(r.pc))}" x2="${F.X(Math.log10(r.pc))}" y1="${F.m.t}" y2="${F.m.t + F.ph}" stroke="var(--accent)" stroke-dasharray="3 3"/><text x="${F.X(Math.log10(r.pc)) + 5}" y="${F.m.t + 14}" style="fill:var(--ink)">σ'p ≈ ${f(r.pc, 0)} kPa</text>`;
  P.forEach((q) => { const [x, y] = XY(q); s += dot(x, y, q.loading ? 'var(--s1)' : 'var(--s2)', `${q.loading ? 'Loading' : 'Unloading'} ${q.p} kPa: e = <b>${f(q.e, 3)}</b>${q.mv !== null ? `, mv ${f(q.mv, 3)} m²/MN` : ''}${q.cv !== null ? `, cv ${f(q.cv, 2)} m²/yr` : ''}`, 3.5); });
  s += `<text x="${F.m.l + 6}" y="${F.Y(r.e0) - 5}" style="font-size:10px">e0 = ${f(r.e0, 3)}</text><line x1="${F.m.l}" x2="${F.m.l + 14}" y1="${F.Y(r.e0)}" y2="${F.Y(r.e0)}" stroke="var(--ink)"/>`;
  return `<div class="legend"><span><i style="border-color:var(--s1)"></i>Loading</span><span><i class="dash" style="border-color:var(--s2)"></i>Unloading</span></div>${s}${F.close}`;
}
function rootTime(st, small) {
  if (!st || st.readings.length < 3) return '<p class="sub">Enter the time readings of this stage to find t90 by the root-time method.</p>';
  const rd = st.readings, cmax = Math.max(...rd.map((q) => q.c)) * 1.08 || 0.1, tmax = Math.sqrt(Math.max(...rd.map((q) => q.t)));
  const xr = Math.min(tmax, Math.max(8, st.taylor && st.taylor.t90 ? Math.sqrt(st.taylor.t90) * 2.5 : 12));
  const F = frame({ x: [0, Math.ceil(xr)], y: [cmax, Math.min(0, ...rd.map((q) => q.c))], xl: '√time (√min)', yl: 'Compression (mm)', w: small ? 500 : 540, h: small ? 280 : 320, xd: 0, yd: 2, xGrid: true });
  let s = F.open('Root-time plot');
  const pts = rd.filter((q) => Math.sqrt(q.t) <= xr);
  s += `<path d="${path(pts.map((q) => [F.X(Math.sqrt(q.t)), F.Y(q.c)]))}" fill="none" stroke="var(--s1)" stroke-width="1.75"/>`;
  pts.forEach((q) => { s += dot(F.X(Math.sqrt(q.t)), F.Y(q.c), 'var(--s1)', `t = ${q.t} min: <b>${f(q.c, 3)}</b> mm`, 3); });
  const T = st.taylor;
  if (T && T.line) {
    const ln = (k) => `<line x1="${F.X(0)}" y1="${F.Y(T.line.a)}" x2="${F.X(xr)}" y2="${F.Y(T.line.a + (T.line.b * xr) / k)}" stroke="${k === 1 ? 'var(--s3)' : 'var(--accent)'}" stroke-width="1.25" ${k === 1 ? '' : 'stroke-dasharray="6 4"'} clip-path="url(#${F.clipId})"/>`;
    s += ln(1) + ln(1.15);
    if (T.t90) s += `<line x1="${F.X(Math.sqrt(T.t90))}" x2="${F.X(Math.sqrt(T.t90))}" y1="${F.Y(T.c90)}" y2="${F.m.t + F.ph}" stroke="var(--accent)" stroke-dasharray="2 3"/><text x="${F.X(Math.sqrt(T.t90)) + 5}" y="${F.m.t + F.ph - 6}" style="fill:var(--ink)">t90 = ${f(T.t90, 1)} min</text>`;
  }
  return `<div class="legend"><span><i style="border-color:var(--s1)"></i>Readings</span><span><i style="border-color:var(--s3)"></i>Initial straight line</span><span><i class="dash" style="border-color:var(--accent)"></i>1.15 × abscissae</span></div>${s}${F.close}`;
}
/* Mohr circles at failure with the envelope (equal scales) */
function mohrChart(r, small) {
  const ok = (r.specs || []).filter((x) => x.ok); if (!ok.length) return '';
  const uu = r.type === 'UU', C = ok.map((x) => (uu ? GL.mohr(x.fail.s3total, x.fail.s1total) : GL.mohr(x.fail.s3, x.fail.s1)));
  const W = small ? 500 : 540, H = small ? 280 : 320, pw = W - 74, ph = H - 56;
  const xmax = niceMax(Math.max(...C.map((c) => c.c + c.r)) * 1.05), ymax = (xmax * ph) / pw;
  const F = frame({ x: [0, xmax], y: [0, ymax], xl: uu ? 'Total normal stress σ (kPa)' : "Effective normal stress σ' (kPa)", yl: 'Shear stress τ (kPa)', w: W, h: H, xd: 0, yd: 0, xGrid: true });
  let s = F.open('Mohr circles at failure');
  C.forEach((c, k) => { const rx = c.r * (F.pw / xmax), ry = c.r * (F.ph / ymax);
    s += `<path d="M${F.X(c.c - c.r)} ${F.Y(0)} A${rx} ${ry} 0 0 1 ${F.X(c.c + c.r)} ${F.Y(0)}" fill="none" stroke="${SER[k % 4]}" stroke-width="1.75" clip-path="url(#${F.clipId})"/>`;
    s += dot(F.X(c.c), F.Y(c.r), SER[k % 4], `Specimen ${k + 1}: ${uu ? 'σ3' : "σ'3"} ${f(c.c - c.r, 0)}, ${uu ? 'σ1' : "σ'1"} ${f(c.c + c.r, 0)} kPa, t = <b>${f(c.r, 0)}</b>`, 3); });
  const env = uu ? (r.cu ? { c: r.cu, phi: 0 } : null) : r.eff;
  if (env) { const tn = Math.tan((env.phi * Math.PI) / 180);
    s += `<line x1="${F.X(0)}" y1="${F.Y(env.c)}" x2="${F.X(xmax)}" y2="${F.Y(env.c + tn * xmax)}" stroke="var(--ink)" stroke-width="1.25" stroke-dasharray="6 4" clip-path="url(#${F.clipId})"/>`;
    s += `<text x="${F.m.l + 8}" y="${F.m.t + 14}" style="fill:var(--ink);font-weight:600">${uu ? `cu = ${f(env.c, 0)} kPa (φu = 0)` : `c' = ${f(env.c, 1)} kPa, φ' = ${f(env.phi, 1)}°`}</text>`; }
  return s + F.close;
}
function sbEnvChart(r, small) {
  const ok = r.specs.filter((x) => x.ok); if (!ok.length) return '';
  const xmax = niceMax(Math.max(...ok.map((x) => x.peak.sn)) * 1.1), ymax = niceMax(Math.max(...ok.map((x) => x.peak.tau)) * 1.1);
  const env = (e) => (F) => (e ? `<line x1="${F.X(0)}" y1="${F.Y(e.c)}" x2="${F.X(xmax)}" y2="${F.Y(e.c + Math.tan((e.phi * Math.PI) / 180) * xmax)}" stroke="var(--ink)" stroke-width="1.25" stroke-dasharray="6 4" clip-path="url(#${F.clipId})"/>` : '');
  return lineChart({ label: 'Shear stress against normal stress', xl: "Normal stress σ'n (kPa)", yl: 'Shear stress τ (kPa)', small, x: [0, xmax], y: [0, ymax], xd: 0, yd: 0,
    series: [{ name: 'Peak', pts: ok.map((x) => [x.peak.sn, x.peak.tau]), color: 'var(--s1)', tips: ok.map((x) => `σn ${x.sigma} kPa: peak τ <b>${f(x.peak.tau, 1)}</b> kPa`) },
      { name: 'Final', pts: ok.map((x) => [x.final.sn, x.final.tau]), color: 'var(--s2)', dash: true, tips: ok.map((x) => `σn ${x.sigma} kPa: final τ <b>${f(x.final.tau, 1)}</b> kPa`) }].map((se) => ({ ...se, pts: se.pts })),
    extra: (F) => env(r.peak)(F) + (r.peak ? `<text x="${F.m.l + 8}" y="${F.m.t + 14}" style="fill:var(--ink);font-weight:600">Peak: c' = ${f(r.peak.c, 1)} kPa, φ' = ${f(r.peak.phi, 1)}°</text>` : '') });
}
function labCharts(t, r, small) {
  if (!r || !r.ok) return `<p class="sub">${esc((r && r.warnings[0]) || 'Enter the test readings.')}</p>`;
  const sp = (r.specs || []).filter((x) => x.ok);
  if (t.kind === 'oed') { const k = oedStage(t), st = r.stages.find((q) => q.i === k && q.readings.length >= 3);
    const tay = small || !st ? r.stages.find((q) => q.taylor && q.taylor.t90) : st;
    return `<div class="grid2"><div>${eLogP(r, small)}</div><div>${tay ? `<p class="sub" style="margin:0 0 4px">Stage ${f(tay.p, 0)} kPa</p>${rootTime(tay, small)}` : ''}</div></div>`; }
  if (t.kind === 'tx') {
    const q = lineChart({ label: 'Deviator stress against axial strain', xl: 'Axial strain εa (%)', yl: 'Deviator stress q (kPa)', small, xd: 0, yd: 0,
      series: sp.map((x, k) => ({ name: `${r.type === 'UU' ? 'σ3' : "σ'3c"} ${f(r.type === 'UU' ? x.fail.s3total : x.s3e0, 0)} kPa`, pts: x.rows.map((w) => [w.ea, w.q]), marks: false, peak: [x.fail.ea, x.fail.q], color: SER[k % 4] })) });
    const second = r.type === 'CU' ? lineChart({ label: 'Excess pore pressure against axial strain', xl: 'Axial strain εa (%)', yl: 'Excess pore pressure Δu (kPa)', small, xd: 0, yd: 0,
      series: sp.map((x, k) => ({ pts: x.rows.filter((w) => w.du !== null).map((w) => [w.ea, w.du]), marks: false, color: SER[k % 4] })) })
      : r.type === 'CD' ? lineChart({ label: 'Volumetric strain against axial strain', xl: 'Axial strain εa (%)', yl: 'Volumetric strain εv (%)', small, xd: 0, yd: 1,
        series: sp.map((x, k) => ({ pts: x.rows.map((w) => [w.ea, w.ev]), marks: false, color: SER[k % 4] })) }) : '';
    return `<div class="grid2"><div>${q}</div><div>${mohrChart(r, small)}</div></div>${second ? `<div class="grid2"><div>${second}</div><div></div></div>` : ''}`;
  }
  if (t.kind === 'sb') {
    const c = lineChart({ label: 'Shear stress against horizontal displacement', xl: 'Horizontal displacement (mm)', yl: 'Shear stress τ (kPa)', small, xd: 0, yd: 0,
      series: sp.map((x, k) => ({ name: `σn ${x.sigma} kPa`, pts: x.rows.map((w) => [w.dx, w.tau]), marks: false, peak: [x.peak.dx, x.peak.tau], color: SER[k % 4] })) });
    return `<div class="grid2"><div>${c}</div><div>${sbEnvChart(r, small)}</div></div>`;
  }
  return `<div class="grid2"><div>${lineChart({ label: 'Stress against strain', xl: 'Axial strain (%)', yl: 'Compressive stress (kPa)', small, xd: 0, yd: 0,
    series: [{ pts: r.rows.map((w) => [w.ea, w.s]), marks: false, peak: [r.fail.ea, r.fail.s] }] })}</div><div></div></div>`;
}

/* ---------- result tables ---------- */
const stLine = (st) => (st && st.w !== null ? `w ${f(st.w, 1)}%${st.rho !== null ? `, ρ ${f(st.rho, 2)} Mg/m³, ρd ${f(st.rd, 2)} Mg/m³` : ''}${st.e !== null ? `, e ${f(st.e, 3)}` : ''}${st.Sr !== null ? `, Sr ${f(st.Sr, 0)}%` : ''}` : '');
function labTiles(t, r) {
  if (!r || !r.ok) return '';
  const L = labStratum(t);
  if (t.kind === 'oed') { const m = L && L.lab.mvTests ? L.lab.mvTests.find((x) => x.id === t.id) : null;
    return `<div class="results">${tile('Initial voids ratio', f(r.e0, 3), '', stLine(r.st0).replace(/, e .*$/, ''))}${tile(gk('Cc'), r.Cc !== null ? f(r.Cc, 3) : '—', '', 'last two loading stages')}${tile(gk('Cs'), r.Cs !== null ? f(r.Cs, 3) : '—', '', 'unloading')}
      ${tile(gk("σ'p"), r.pc !== null ? f(r.pc, 0) : '—', 'kPa', 'bilinear construction')}${m ? tile(`${gk('mv')} for design`, f(m.mv, 3), 'm²/MN', `${f(m.sv, 0)} → ${f(m.p2, 0)} kPa (σ'v0 + 100)`, true) + tile(gk('cv'), m.cv !== null ? f(m.cv, 2) : '—', 'm²/yr', 'same range') : ''}</div>`; }
  if (t.kind === 'tx') return `<div class="results">${r.type === 'UU' ? tile(gk('cu'), f(r.cu, 0), 'kPa', `mean; ${f(r.cuMin, 0)}–${f(r.cuMax, 0)}`, true) : `${tile(gk("c'"), r.c !== null ? f(r.c, 1) : '—', 'kPa', r.eff && r.eff.forced ? 'through the origin' : 'effective', true)}${tile(`${gk("φ'")}`, r.phi !== null ? f(r.phi, 1) : '—', '°', 'effective', true)}${r.tot ? tile(`Total ${gk('c, φ')}`, `${f(r.tot.c, 0)}, ${f(r.tot.phi, 1)}°`, '', 'above back pressure') : ''}`}
    ${stLine(labState(t, r)) ? tile('Specimen', f(labState(t, r).w, 1), '%', stLine(labState(t, r)).replace(/^w [^,]+, ?/, '')) : ''}</div>`;
  if (t.kind === 'sb') return `<div class="results">${tile(`Peak ${gk("c'")}`, r.peak ? f(r.peak.c, 1) : '—', 'kPa', '', true)}${tile(`Peak ${gk("φ'")}`, r.peak ? f(r.peak.phi, 1) : '—', '°', '', true)}${tile(`Final ${gk("c'")}`, r.final ? f(r.final.c, 1) : '—', 'kPa')}${tile(`Final ${gk("φ'")}`, r.final ? f(r.final.phi, 1) : '—', '°')}</div>`;
  return `<div class="results">${tile(gk('qu'), f(r.qu, 0), 'kPa', `at ${f(r.fail.ea, 1)}% strain`)}${tile(gk('cu = qu/2'), f(r.cu, 0), 'kPa', '', true)}${r.sensitivity ? tile('Sensitivity', f(r.sensitivity, 1), '', 'undisturbed / remoulded') : ''}${r.st0 && r.st0.w !== null ? tile('Specimen', f(r.st0.w, 1), '%', stLine(r.st0).replace(/^w [^,]+, ?/, '')) : ''}</div>`;
}
function labTable(t, r) {
  if (!r || !r.ok) return '';
  if (t.kind === 'oed') return `<div class="tbl-wrap"><table>${thr(['Pressure (kPa)', 'Height (mm)', ` ${gk("e")}`, ` ${gk("mv")} (m²/MN)`, ` ${gk("t90")} (min)`, ` ${gk("cv")} (m²/yr)`, ` ${gk("k")} (m/s)`])}<tbody>${r.stages.map((q) => `<tr><td class="num">${q.p}${q.loading ? '' : ' (unload)'}</td><td class="num">${f(q.H, 3)}</td><td class="num">${f(q.e, 3)}</td><td class="num">${q.mv !== null ? f(q.mv, 3) : '—'}</td><td class="num">${q.t90 !== null ? f(q.t90, 1) : q.t50 !== null ? `t50 ${q.t50}` : '—'}</td><td class="num">${q.cv !== null ? f(q.cv, 2) : '—'}</td><td class="num">${q.k !== null ? q.k.toExponential(1) : '—'}</td></tr>`).join('')}</tbody></table></div>`;
  if (t.kind === 'tx') { const uu = r.type === 'UU';
    return `<div class="tbl-wrap"><table>${thr(['Specimen', 'Cell (kPa)', ...(uu ? [] : ['Back (kPa)', ` ${gk("σ'3c")} (kPa)`, ` ${gk("B")}`]), ` ${gk("w")} (%)`, ` ${gk("ρd")} (Mg/m³)`, ` ${gk("εa")} at failure (%)`, ` ${gk("q")} at failure (kPa)`, ...(uu ? [` ${gk("cu")} (kPa)`] : [` ${gk("σ'3")} (kPa)`, ` ${gk("σ'1")} (kPa)`, ...(r.type === 'CU' ? [` ${gk("Δu")} (kPa)`, ` ${gk("Af")}`] : [])])])}<tbody>
      ${r.specs.map((x, k) => { const s = t.specimens[k]; if (!x.ok) return `<tr><td>${k + 1}</td><td colspan="9" style="text-align:left">incomplete</td></tr>`;
        return `<tr><td>${k + 1}</td><td class="num">${esc(s.cell)}</td>${uu ? '' : `<td class="num">${esc(s.back || '0')}</td><td class="num">${f(x.s3e0, 0)}</td><td class="num">${esc(s.B || '—')}</td>`}<td class="num">${x.st0.w !== null ? f(x.st0.w, 1) : '—'}</td><td class="num">${x.st0.rd !== null ? f(x.st0.rd, 2) : '—'}</td><td class="num">${f(x.fail.ea, 1)}</td><td class="num">${f(x.fail.q, 0)}</td>
          ${uu ? `<td class="num">${f(x.fail.cu, 0)}</td>` : `<td class="num">${f(x.fail.s3, 0)}</td><td class="num">${f(x.fail.s1, 0)}</td>${r.type === 'CU' ? `<td class="num">${x.fail.du !== null ? f(x.fail.du, 0) : '—'}</td><td class="num">${x.Af !== null ? f(x.Af, 2) : '—'}</td>` : ''}`}</tr>`; }).join('')}</tbody></table></div>`; }
  if (t.kind === 'sb') return `<div class="tbl-wrap"><table>${thr(['Specimen', 'Normal stress (kPa)', `Peak ${gk("τ")} (kPa)`, 'At (mm)', `Final ${gk("τ")} (kPa)`, 'At (mm)'])}<tbody>${r.specs.map((x, k) => (x.ok ? `<tr><td>${k + 1}</td><td class="num">${x.sigma}</td><td class="num">${f(x.peak.tau, 1)}</td><td class="num">${f(x.peak.dx, 2)}</td><td class="num">${f(x.final.tau, 1)}</td><td class="num">${f(x.final.dx, 2)}</td></tr>` : `<tr><td>${k + 1}</td><td colspan="5" style="text-align:left">incomplete</td></tr>`)).join('')}</tbody></table></div>`;
  return '';
}
function labOut(t, r) {
  const L = labStratum(t), b = S.bh.list[+t.bh];
  const feed = L ? `<p class="sub">Used for design in ${esc(b ? b.id : '')} stratum ${f(L.top, 1)}–${f(L.bottom, 1)} m (${esc(GF.SOILS[L.soil].label)}, analysed as ${esc(GF.KINDS[L.kind].toLowerCase())}), unless a value is entered on the Boreholes tab.</p>`
    : r && r.ok ? '<p class="sub">Enter the borehole and depth to use this result for the borehole strata.</p>' : '';
  return `${labTiles(t, r)}${feed}${labTable(t, r)}${notes((r && r.ok && r.warnings) || [])}`;
}

/* ---------- input sheets ---------- */
const lcell = (P, k) => cell(`${P}.${k}`);
function oedInputs(t, P, r) {
  const k = oedStage(t), st = t.stages[k], rs = r.ok ? r.stages.find((q) => q.i === k) : null;
  const rows = t.stages.map((s, j) => { const q = r.ok ? r.stages.find((x) => x.i === j) : null;
    return `<tr><td>${lcell(`${P}.stages.${j}`, 'p')}</td><td>${lcell(`${P}.stages.${j}`, 'gauge')}</td><td>${lcell(`${P}.stages.${j}`, 'deform')}</td><td>${lcell(`${P}.stages.${j}`, 't90')}</td><td>${lcell(`${P}.stages.${j}`, 't50')}</td>
      <td class="calc" id="le${j}">${q ? f(q.e, 3) : '—'}</td><td class="calc" id="lm${j}">${q && q.mv !== null ? f(q.mv, 3) : '—'}</td><td class="calc" id="lt${j}">${q && q.t90 !== null ? f(q.t90, 1) : '—'}</td><td class="calc" id="lc${j}">${q && q.cv !== null ? f(q.cv, 2) : '—'}</td>
      <td><button class="chip" data-act="labst" data-i="${j}" aria-pressed="${j === k}">Times</button></td><td><button class="rowx" data-act="labdelst" data-i="${j}" aria-label="Remove stage">×</button></td></tr>`; }).join('');
  const tr = st ? st.readings.map((x, j) => `<tr><td>${lcell(`${P}.stages.${k}.readings.${j}`, 't')}</td><td class="calc">${nn(x.t) !== null ? f(Math.sqrt(nn(x.t)), 2) : '—'}</td><td>${lcell(`${P}.stages.${k}.readings.${j}`, 'gauge')}</td><td><button class="rowx" data-act="labdelrd" data-i="${j}" aria-label="Remove reading">×</button></td></tr>`).join('') : '';
  return `<div class="sheet"><h2>Specimen</h2><div class="fields">${field('Ring diameter', `${P}.D`, { num: 1, unit: 'mm' })}${field('Initial height', `${P}.H0`, { num: 1, unit: 'mm' })}${field('Particle density Gs', `${P}.Gs`, { num: 1, ph: '2.65 if not measured' })}
      ${field('Initial mass', `${P}.wet0`, { num: 1, unit: 'g' })}${field('Dry mass (after test)', `${P}.dry`, { num: 1, unit: 'g' })}${field('Gauge at start', `${P}.gauge0`, { num: 1, unit: 'mm' })}
      ${sel(`${P}.increases`, { true: 'Rises as the specimen compresses', false: 'Falls as the specimen compresses' }, String(t.increases) !== 'false', 'Gauge reading', true)}</div>
      <p class="sub" id="labSt">${stLine(r.st0 || null)}</p></div>
    <div class="sheet"><h2>Load stages</h2><div class="tbl-wrap"><table>${thr(['Pressure (kPa)', 'Gauge at end (mm)', 'Apparatus deflection (mm)', ` ${gk("t90")} (min)`, ` ${gk("t50")} (min)`, ` ${gk("e")}`, ` ${gk("mv")} (m²/MN)`, ` ${gk("t90")} used`, ` ${gk("cv")} (m²/yr)`, '', ''])}<tbody>${rows}</tbody></table></div>
      <p class="sub">Enter the gauge reading at the end of each stage (24 h, or end of primary consolidation). t90 is found from the time readings by Taylor's root-time method unless you enter it; t50 (Casagrande log-time) may be entered instead. cv = 0.112 H̄²/t90 or 0.026 H̄²/t50 with H̄ the mean specimen height in the stage (two-way drainage).</p>
      <div class="btns"><button class="btn" data-act="labaddst">Add stage</button></div></div>
    <div class="grid2"><div class="sheet"><h2>Time readings, ${esc(st ? st.p : '')} kPa stage</h2><div class="tbl-wrap"><table>${thr(['Time (min)', ` ${gk("√t")}`, 'Gauge (mm)', ''])}<tbody>${tr}</tbody></table></div>
      <div class="btns"><button class="btn" data-act="labaddrd">Add reading</button></div></div>
      <div class="sheet"><h2>Root-time plot</h2><div id="labRoot">${rootTime(rs)}</div></div></div>`;
}
function specChips(t, list, label) {
  const k = Math.min(+S.ui.labsp || 0, list.length - 1);
  return { k, html: `<div class="chips" role="group" aria-label="Specimens">${list.map((s, j) => `<button class="chip" data-act="labsp" data-i="${j}" aria-pressed="${j === k}">Specimen ${j + 1} <span class="num">${esc(label(s))}</span></button>`).join('')}
    <button class="btn" data-act="labaddsp">Add specimen</button>${list.length > 1 ? `<button class="btn" data-act="labdelsp">Remove specimen ${k + 1}</button>` : ''}</div>` };
}
function txInputs(t, P, r) {
  const { k, html } = specChips(t, t.specimens, (s) => `${s.cell || '—'} kPa`), s = t.specimens[k], Q = `${P}.specimens.${k}`, x = r.specs && r.specs[k], cu = t.type === 'CU', cd = t.type === 'CD';
  const rows = s.readings.map((w, j) => { const c = x && x.ok ? x.rows.find((z) => z.d === nn(w.disp) && nn(w.load) !== null) : null;
    return `<tr><td>${lcell(`${Q}.readings.${j}`, 'disp')}</td><td>${lcell(`${Q}.readings.${j}`, 'load')}</td>${cu ? `<td>${lcell(`${Q}.readings.${j}`, 'u')}</td>` : ''}${cd ? `<td>${lcell(`${Q}.readings.${j}`, 'dV')}</td>` : ''}
      <td class="calc" id="lx${j}a">${c ? f(c.ea, 2) : '—'}</td><td class="calc" id="lx${j}q">${c ? f(c.q, 1) : '—'}</td>${cu || cd ? `<td class="calc" id="lx${j}s">${c && c.s3 !== null ? f(c.s3, 0) : '—'}</td><td class="calc" id="lx${j}r">${c && c.ratio !== null ? f(c.ratio, 2) : '—'}</td>` : ''}
      <td><button class="rowx" data-act="labdelrd" data-i="${j}" aria-label="Remove reading">×</button></td></tr>`; }).join('');
  return `<div class="sheet"><h2>Test</h2><div class="fields">${sel(`${P}.type`, GL.TX_TYPES, t.type, 'Test type', true)}${field('Load factor', `${P}.loadFactor`, { num: 1, unit: 'N per reading', ph: '1 if the load is in N' })}${field('Particle density Gs', `${P}.Gs`, { num: 1, ph: 'optional' })}
      ${t.type === 'UU' ? '' : `${sel(`${P}.criterion`, { q: 'Maximum deviator stress', ratio: "Maximum σ'1/σ'3" }, t.criterion, 'Failure criterion', true)}<div class="field"><label class="check"><input type="checkbox" data-act="set" data-key="${P}.forceOrigin" ${t.forceOrigin ? 'checked' : ''}> Envelope through the origin (c' = 0)</label></div>`}</div></div>
    <div class="sheet">${html}<div class="fields">${field('Cell pressure', `${Q}.cell`, { num: 1, unit: 'kPa' })}${t.type === 'UU' ? '' : `${field('Back pressure', `${Q}.back`, { num: 1, unit: 'kPa' })}${field('B value', `${Q}.B`, { num: 1 })}${field('Volume change in consolidation', `${Q}.dVc`, { num: 1, unit: 'ml' })}`}
      ${field('Diameter', `${Q}.D`, { num: 1, unit: 'mm' })}${field('Height', `${Q}.H`, { num: 1, unit: 'mm' })}${field('Initial mass', `${Q}.wet`, { num: 1, unit: 'g' })}${field('Dry mass', `${Q}.dry`, { num: 1, unit: 'g' })}</div>
      <p class="sub" id="labSt">${x && x.st0 ? stLine(x.st0) : ''}</p>
      <div class="tbl-wrap"><table>${thr(['Axial displacement (mm)', 'Load reading', ...(cu ? ['Pore pressure (kPa)'] : []), ...(cd ? ['Volume out (ml)'] : []), ` ${gk("εa")} (%)`, ` ${gk("q")} (kPa)`, ...(cu || cd ? [` ${gk("σ'3")} (kPa)`, ` ${gk("σ'1/σ'3")}`] : []), ''])}<tbody>${rows}</tbody></table></div>
      <p class="sub">The area is corrected for barrelling: A = Ac/(1 − εa)${cd ? ' × (1 − εv)' : ''}, with Ac and the height after consolidation from the consolidation volume change (BS 1377-8). Membrane and drain corrections are not applied.</p>
      <div class="btns"><button class="btn" data-act="labaddrd">Add reading</button></div></div>`;
}
function sbInputs(t, P, r) {
  const { k, html } = specChips(t, t.specimens, (s) => `${s.sigma || '—'} kPa`), s = t.specimens[k], Q = `${P}.specimens.${k}`, x = r.specs && r.specs[k];
  const rows = s.readings.map((w, j) => { const c = x && x.ok ? x.rows.find((z) => z.dx === nn(w.dx) && nn(w.force) !== null) : null;
    return `<tr><td>${lcell(`${Q}.readings.${j}`, 'dx')}</td><td>${lcell(`${Q}.readings.${j}`, 'force')}</td><td>${lcell(`${Q}.readings.${j}`, 'dy')}</td><td class="calc" id="lx${j}q">${c ? f(c.tau, 1) : '—'}</td><td><button class="rowx" data-act="labdelrd" data-i="${j}" aria-label="Remove reading">×</button></td></tr>`; }).join('');
  return `<div class="sheet"><h2>Test</h2><div class="fields">${field('Box size', `${P}.L`, { num: 1, unit: 'mm square' })}${field('Load factor', `${P}.loadFactor`, { num: 1, unit: 'N per reading', ph: '1 if the force is in N' })}
      <div class="field"><label class="check"><input type="checkbox" data-act="set" data-key="${P}.areaCorrection" ${t.areaCorrection ? 'checked' : ''}> Correct the area for displacement</label></div></div></div>
    <div class="sheet">${html}<div class="fields">${field('Normal stress', `${Q}.sigma`, { num: 1, unit: 'kPa' })}</div>
      <div class="tbl-wrap"><table>${thr(['Horizontal displacement (mm)', 'Shear force reading', 'Vertical movement (mm)', ` ${gk("τ")} (kPa)`, ''])}<tbody>${rows}</tbody></table></div>
      <div class="btns"><button class="btn" data-act="labaddrd">Add reading</button></div></div>`;
}
function ucsInputs(t, P, r) {
  const rows = t.readings.map((w, j) => { const c = r.ok ? r.rows.find((z) => z.d === nn(w.disp) && nn(w.load) !== null) : null;
    return `<tr><td>${lcell(`${P}.readings.${j}`, 'disp')}</td><td>${lcell(`${P}.readings.${j}`, 'load')}</td><td class="calc" id="lx${j}a">${c ? f(c.ea, 2) : '—'}</td><td class="calc" id="lx${j}q">${c ? f(c.s, 1) : '—'}</td><td><button class="rowx" data-act="labdelrd" data-i="${j}" aria-label="Remove reading">×</button></td></tr>`; }).join('');
  return `<div class="sheet"><h2>Specimen</h2><div class="fields">${field('Diameter', `${P}.D`, { num: 1, unit: 'mm' })}${field('Height', `${P}.H`, { num: 1, unit: 'mm' })}${field('Initial mass', `${P}.wet`, { num: 1, unit: 'g' })}${field('Dry mass', `${P}.dry`, { num: 1, unit: 'g' })}
      ${field('Particle density Gs', `${P}.Gs`, { num: 1, ph: 'optional' })}${field('Load factor', `${P}.loadFactor`, { num: 1, unit: 'N per reading', ph: '1 if the load is in N' })}${field('Remoulded qu', `${P}.remoulded`, { num: 1, unit: 'kPa', ph: 'for sensitivity' })}</div>
      <p class="sub" id="labSt">${r.st0 ? stLine(r.st0) : ''}</p>
      <div class="tbl-wrap"><table>${thr(['Axial displacement (mm)', 'Load reading', 'Strain (%)', 'Stress (kPa)', ''])}<tbody>${rows}</tbody></table></div>
      <div class="btns"><button class="btn" data-act="labaddrd">Add reading</button></div></div>`;
}
function renderLab() {
  const list = S.lab.list, k = labIdx(), t = list[k];
  const add = `<div class="btns" style="margin:0">${Object.entries(LAB_KINDS).map(([kk, n]) => `<button class="btn" data-act="labadd" data-k="${kk}">Add ${n.toLowerCase()}</button>`).join('')}</div>`;
  if (!t) return `<section class="panel"><div class="sheet"><h2>Laboratory strength and consolidation tests</h2><p class="sub">Oedometer (BS 1377-5), triaxial UU, CU and CD (BS 1377-7 and -8), shear box (BS 1377-7) and unconfined compression (BS 1377-7). Results are used for the borehole strata at the depth of each sample.</p>${add}</div></section>`;
  const r = R.lab[k], P = `lab.list.${k}`;
  const chips = `<div class="chips" role="group" aria-label="Laboratory tests">${list.map((q, j) => `<button class="chip" data-act="labsel" data-i="${j}" aria-pressed="${j === k}">${esc(q.id)} <span class="num">${esc(q.kind === 'tx' ? q.type : LAB_PREFIX[q.kind])}${q.depth ? ` · ${esc(q.depth)} m` : ''}</span></button>`).join('')}</div>${add}`;
  const bhs = Object.fromEntries(S.bh.list.map((b, j) => [j, b.id]));
  const head = `<div class="sheet"><h2>${esc(labName(t))} ${esc(t.id)}</h2><p class="sub">${esc(labStd(t))}.</p>
    <div class="fields">${field('Test no.', `${P}.id`)}${sel(`${P}.bh`, bhs, t.bh, 'Borehole')}${field('Sample depth', `${P}.depth`, { num: 1, unit: 'm' })}${sel(`${P}.sample`, LAB_SAMPLES, t.sample, 'Sample')}
      ${field('Description', `${P}.desc`, { wide: true })}${field('Date tested', `${P}.date`, { ph: 'dd/mm/yyyy' })}${field('Remarks', `${P}.remarks`, { wide: true })}</div>
    <div class="btns"><button class="btn" data-act="labdel">Remove ${esc(t.id)}</button></div></div>`;
  const inputs = { oed: oedInputs, tx: txInputs, sb: sbInputs, ucs: ucsInputs }[t.kind](t, P, r);
  return `<section class="panel"><div class="sheet">${chips}</div>${head}<div class="sheet"><h2>Results</h2><div id="labOut">${labOut(t, r)}</div><div id="labCharts">${labCharts(t, r)}</div></div>${inputs}</section>`;
}
function refreshLab() {
  const k = labIdx(), t = S.lab.list[k]; if (!t) return;
  const r = R.lab[k], set = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
  set('labOut', labOut(t, r)); set('labCharts', labCharts(t, r));
  if (t.kind === 'oed') {
    t.stages.forEach((_, j) => { const q = r.ok ? r.stages.find((x) => x.i === j) : null; set('le' + j, q ? f(q.e, 3) : '—'); set('lm' + j, q && q.mv !== null ? f(q.mv, 3) : '—'); set('lt' + j, q && q.t90 !== null ? f(q.t90, 1) : '—'); set('lc' + j, q && q.cv !== null ? f(q.cv, 2) : '—'); });
    set('labRoot', rootTime(r.ok ? r.stages.find((q) => q.i === oedStage(t)) : null)); set('labSt', stLine(r.st0 || null));
  } else if (t.kind === 'ucs') {
    t.readings.forEach((w, j) => { const c = r.ok ? r.rows.find((z) => z.d === nn(w.disp) && nn(w.load) !== null) : null; set(`lx${j}a`, c ? f(c.ea, 2) : '—'); set(`lx${j}q`, c ? f(c.s, 1) : '—'); });
    set('labSt', r.st0 ? stLine(r.st0) : '');
  } else {
    const sk = Math.min(+S.ui.labsp || 0, t.specimens.length - 1), x = r.specs && r.specs[sk];
    t.specimens[sk].readings.forEach((w, j) => {
      if (t.kind === 'sb') { const c = x && x.ok ? x.rows.find((z) => z.dx === nn(w.dx) && nn(w.force) !== null) : null; set(`lx${j}q`, c ? f(c.tau, 1) : '—'); return; }
      const c = x && x.ok ? x.rows.find((z) => z.d === nn(w.disp) && nn(w.load) !== null) : null;
      set(`lx${j}a`, c ? f(c.ea, 2) : '—'); set(`lx${j}q`, c ? f(c.q, 1) : '—'); set(`lx${j}s`, c && c.s3 !== null ? f(c.s3, 0) : '—'); set(`lx${j}r`, c && c.ratio !== null ? f(c.ratio, 2) : '—');
    });
    if (t.kind === 'tx') set('labSt', x && x.st0 ? stLine(x.st0) : '');
  }
  document.querySelectorAll('.chip[data-act="labsel"]').forEach((ch) => { const q = S.lab.list[+ch.dataset.i]; ch.firstChild.textContent = q.id + ' '; ch.querySelector('.num').textContent = `${q.kind === 'tx' ? q.type : LAB_PREFIX[q.kind]}${q.depth ? ` · ${q.depth} m` : ''}`; });
}
function labClick(a, btn, i) {
  const t = S.lab.list[labIdx()];
  const rdList = () => (t.kind === 'oed' ? t.stages[oedStage(t)].readings : t.kind === 'ucs' ? t.readings : t.specimens[Math.min(+S.ui.labsp || 0, t.specimens.length - 1)].readings);
  switch (a) {
    case 'labsel': S.ui.labi = i; S.ui.labsp = 0; S.ui.labst = ''; return true;
    case 'labadd': { const kind = btn.dataset.k, n = S.lab.list.filter((q) => q.kind === kind).length + 1; S.lab.list.push(blankLab(kind, n)); S.ui.labi = S.lab.list.length - 1; S.ui.labsp = 0; S.ui.labst = ''; return true; }
    case 'labdel': S.lab.list.splice(labIdx(), 1); S.ui.labi = Math.max(0, labIdx() - 1); return true;
    case 'labsp': S.ui.labsp = i; return true;
    case 'labst': S.ui.labst = i; return true;
    case 'labaddsp': { const L = t.specimens, last = L[L.length - 1];
      L.push(t.kind === 'sb' ? blankSbSpec(String((nn(last && last.sigma) || 50) * 2)) : Object.assign(blankTxSpec((nn(last && last.cell) || 100) * 2, last ? last.back : ''), { D: last ? last.D : '38', H: last ? last.H : '76' })); S.ui.labsp = L.length - 1; return true; }
    case 'labdelsp': t.specimens.splice(Math.min(+S.ui.labsp || 0, t.specimens.length - 1), 1); S.ui.labsp = 0; return true;
    case 'labaddst': t.stages.push(blankOedStage('')); return true;
    case 'labdelst': t.stages.splice(i, 1); S.ui.labst = ''; return true;
    case 'labaddrd': { const L = rdList(); L.push(t.kind === 'oed' ? { t: '', gauge: '' } : t.kind === 'sb' ? { dx: '', force: '', dy: '' } : t.kind === 'ucs' ? { disp: '', load: '' } : { disp: '', load: '', u: '', dV: '' }); return true; }
    case 'labdelrd': rdList().splice(i, 1); return true;
    default: return false;
  }
}

/* ---------- certificate, report ---------- */
function labCert(k) {
  const t = S.lab.list[Math.min(k || 0, S.lab.list.length - 1)]; if (!t) return null;
  const r = R.lab[S.lab.list.indexOf(t)], b = S.bh.list[+t.bh];
  return { title: `${labName(t)} test certificate`, std: labStd(t), items: `${t.id}: ${b ? b.id : ''}${t.depth ? ` at ${t.depth} m` : ''}, ${LAB_SAMPLES[t.sample] || t.sample}`,
    extra: [['Description', t.desc], ['Date tested', t.date], ['Specimen', stLine(labState(t, r))]],
    body: `${labTiles(t, r)}${labTable(t, r)}${labCharts(t, r, true)}`, verdict: r && r.ok ? `${labName(t)} ${t.id}: ${labResult(t, r)}.` : 'The test is incomplete.' };
}
function labMethods(meth) {
  if (!labHas()) return;
  const kinds = [...new Set(S.lab.list.filter((t, j) => R.lab[j] && R.lab[j].ok).map((t) => (t.kind === 'tx' ? `Triaxial ${t.type}: ${labStd(t)}` : `${LAB_KINDS[t.kind]}: ${labStd(t)}`)))];
  kinds.forEach((x) => meth.add(x));
  meth.add("Lab parameters for design: cu and c', φ' as characteristic values of the tests in each stratum; mv over σ'v0 to σ'v0 + 100 kPa at the sample depth");
}
function labReport(add) {
  if (!labHas()) return;
  const done = S.lab.list.map((t, j) => ({ t, r: R.lab[j] })).filter((x) => x.r && x.r.ok);
  const sum = `<div class="tbl-wrap"><table>${thr(['<Test', '<Borehole', 'Depth (m)', '<Sample', '<Description', ` ${gk("w")} (%)`, ` ${gk("ρd")} (Mg/m³)`, '<Result'])}<tbody>
    ${done.map(({ t, r }) => { const st = labState(t, r), b = S.bh.list[+t.bh]; return `<tr><td style="text-align:left">${esc(t.id)} ${esc(t.kind === 'tx' ? t.type : '')}</td><td style="text-align:left">${esc(b ? b.id : '')}</td><td class="num">${esc(t.depth || '—')}</td><td style="text-align:left">${esc(t.sample)}</td><td style="text-align:left;white-space:normal">${esc(t.desc)}</td><td class="num">${st && st.w !== null ? f(st.w, 1) : '—'}</td><td class="num">${st && st.rd !== null ? f(st.rd, 2) : '—'}</td><td style="text-align:left;white-space:normal">${labResult(t, r)}</td></tr>`; }).join('')}</tbody></table></div>`;
  add('Laboratory strength and consolidation tests', sum + done.map(({ t, r }) => `<h4>${esc(labName(t))} ${esc(t.id)}${t.depth ? `, ${esc(t.depth)} m` : ''}</h4>${labTable(t, r)}${labCharts(t, r, true)}`).join(''));
}
function labText(H, L) {
  if (!labHas()) return;
  H('Laboratory strength and consolidation tests');
  S.lab.list.forEach((t, j) => { const r = R.lab[j]; if (r && r.ok) L.push(`${t.id} ${labName(t)}, ${S.bh.list[+t.bh] ? S.bh.list[+t.bh].id : ''} ${t.depth} m: ${labResult(t, r, true)}`); });
}
