/* ---------- Slopes and embankments tab ----------
   Inlined into the page script by build.js (at the SLOPEUI marker in app.html). Uses the page's state and helpers like found-ui.js.
   Calculations are in slope.js (window.GeoSlope). Layers can be imported from a borehole (with its design parameters and lab
   results). The circle search is cached on its inputs, as compute runs on every keystroke. */
const GSL = window.GeoSlope;
const SL_SUBS = [['stab', 'Slope stability'], ['soft', 'Embankment on soft ground']];
function slLayer(x) { return Object.assign({ name: '', top: '', gamma: '', gsat: '', undrained: false, cu: '', c: '', phi: '' }, x || {}); }
function slComp(x) { return Object.assign({ name: '', top: '', bottom: '', gamma: '', gsat: '', mv: '', Cc: '', Cr: '', e0: '', sp: '', cv: '', drain: 'two' }, x || {}); }
function blankSlope() {
  return { sub: 'stab', title: '', kind: 'fill', mat: 'earth', H: '', n: '2', topWidth: '', criteria: 'fos', Fshort: '1.3', Flong: '1.5', zw: '', q: '10', qFrom: '0', qWidth: '', kh: '0', depth: '', bh: '0', steep: null,
    layers: [slLayer({ name: 'Embankment fill', gamma: '20', gsat: '21', c: '0', phi: '32' }), slLayer({ name: 'Foundation soil', top: '0' })], comp: [], zwDepth: '0', U: '90' };
}
function normaliseSlope(o) {
  const b = blankSlope();
  if (!o.slope) { o.slope = b; if (o.isExample) Object.assign(o.slope, window.GeoSlope.example(), { sub: 'stab', title: 'Approach embankment on soft clay (example)' }); }
  o.slope = Object.assign(b, o.slope); o.slope.layers = (o.slope.layers || []).map(slLayer); o.slope.comp = (o.slope.comp || []).map(slComp);
}

/* ---------- computation (cached) ---------- */
let SL_CACHE = { key: null, a: null };
function computeSlope() {
  const P = S.slope, key = JSON.stringify([P.H, P.n, P.criteria, P.Fshort, P.Flong, P.zw, P.q, P.qFrom, P.qWidth, P.kh, P.depth, P.kind, P.mat, P.layers]);
  if (SL_CACHE.key !== key) SL_CACHE = { key, a: GSL.analyse(P) };
  R.slope = SL_CACHE.a; R.slopeHas = R.slope.ok;
  const fill = P.layers.find((L) => nn(L.top) !== null && nn(L.top) > 0), gFill = fill ? nn(fill.gamma) ?? 20 : 20;
  R.slSet = P.kind === 'fill' && P.comp.length ? GSL.settlement({ ...P, gFill }) : null;
  const und = P.layers.filter((L) => (L.undrained === true || L.undrained === 'true') && nn(L.cu) !== null && nn(L.top) !== null && nn(L.top) <= 0);
  const cu = und.length ? Math.min(...und.map((L) => nn(L.cu))) : null;
  R.slStage = P.kind === 'fill' && cu !== null ? GSL.staged({ cu, H: P.H, gFill, F: P.criteria === 'ec7' ? 1.4 : nn(P.Fshort) ?? 1.3, U: P.U, tU: R.slSet && R.slSet.ok ? R.slSet.t90 : null }) : null;
}
const slCase = (cs) => (cs === 'short' ? 'Short term (end of construction, undrained)' : 'Long term (drained, effective stress)');

/* ---------- drawing ---------- */
function slSection(small) {
  const a = R.slope; if (!a.ok) return `<p class="sub">${esc((a.warnings || [])[0] || 'Enter the slope.')}</p>`;
  const M = a.M, H = M.H, L = M.n * H, cases = a.cases.filter((c) => c.r);
  const xs = [-Math.max(0.6 * H, 4), L + Math.max(H, 4), ...cases.flatMap((c) => [c.r.xa - 1, c.r.xb + 1])], ys = [Math.min(-M.depth, ...M.layers.map((x) => x.top), ...cases.map((c) => c.r.yc - c.r.R)) - 0.5, H + 1, ...cases.map((c) => Math.min(c.r.yc, H * 2.2))];
  const y0 = Math.min(...ys), y1 = Math.max(...ys) + 0.5, W = small ? 560 : 640;
  let x0 = Math.min(...xs), x1 = Math.max(...xs);
  const sc = Math.min((W - 74) / (x1 - x0), (460 - 56) / (y1 - y0)), Hh = Math.max(220, (y1 - y0) * sc + 56);
  const xw = (W - 74) / sc; x0 -= (xw - (x1 - x0)) / 2; x1 = x0 + xw; // equal scales
  const F = frame({ x: [x0, x1], y: [y0, y0 + (Hh - 56) / sc], xl: 'Distance (m)', yl: 'Level (m)', w: W, h: Hh, xd: 0, yd: 0 });
  let s = F.open('Cross-section with the critical slip circles');
  const gr = [[x0, H], [0, H], [L, 0], [x1, 0]];
  const cols = ['var(--s3)', 'var(--s2)', 'var(--accent)', 'var(--s1)'];
  M.layers.forEach((Ly, i) => { const top = i === 0 ? H : Ly.top, bot = i + 1 < M.layers.length ? M.layers[i + 1].top : F.m && y0;
    const poly = []; for (let k = 0; k <= 60; k++) { const x = x0 + ((x1 - x0) * k) / 60; poly.push([x, Math.min(top, M.ground(x))]); }
    const pts = poly.filter((p) => p[1] > bot).map((p) => [F.X(p[0]), F.Y(p[1])]);
    if (pts.length) s += `<path d="${path([[F.X(x0), F.Y(bot)], ...poly.map((p) => [F.X(p[0]), F.Y(Math.max(bot, p[1]))]), [F.X(x1), F.Y(bot)]])}Z" fill="${cols[i % 4]}" fill-opacity="0.13" stroke="none"/><text x="${F.X(x0) + 6}" y="${Math.min(F.Y(bot) - 4, F.Y(Math.min(top, M.ground(x0))) + 13)}" style="font-size:10px">${esc(Ly.name || `Layer ${i + 1}`)}</text>`; });
  s += `<path d="${path(gr.map(([x, y]) => [F.X(x), F.Y(y)]))}" fill="none" stroke="var(--ink)" stroke-width="1.75"/>`;
  if (M.zw !== null) s += `<line x1="${F.X(x0)}" x2="${F.X(x1)}" y1="${F.Y(M.zw)}" y2="${F.Y(M.zw)}" stroke="var(--s1)" stroke-dasharray="6 3"/><text x="${F.X(x1) - 4}" y="${F.Y(M.zw) + 12}" text-anchor="end" style="font-size:10px;fill:var(--s1)">▽ water table</text>`;
  if (M.q > 0) { const qa = Math.max(x0, -M.qFrom - Math.min(M.qW, 50)), qb = -M.qFrom; if (qb > qa) for (let k = 0; k <= 5; k++) { const x = F.X(qa + ((qb - qa) * k) / 5); s += `<line x1="${x}" x2="${x}" y1="${F.Y(H) - 16}" y2="${F.Y(H) - 2}" stroke="var(--crit)" marker-end=""/><path d="M${x - 3} ${F.Y(H) - 7}L${x} ${F.Y(H) - 2}L${x + 3} ${F.Y(H) - 7}" fill="none" stroke="var(--crit)"/>`; } s += `<text x="${F.X(qb) - 2}" y="${F.Y(H) - 19}" text-anchor="end" style="font-size:10px;fill:var(--crit)">q = ${M.q} kPa</text>`; }
  cases.forEach((c, k) => { const r = c.r, arc = []; for (let j = 0; j <= 60; j++) { const x = r.xa + ((r.xb - r.xa) * j) / 60; arc.push([F.X(x), F.Y(r.yc - Math.sqrt(Math.max(0, r.R * r.R - (x - r.xc) ** 2)))]); }
    const col = c.cs === 'short' ? 'var(--crit)' : 'var(--good)';
    s += `<path d="${path(arc)}" fill="none" stroke="${col}" stroke-width="2.25"/><line x1="${F.X(r.xc)}" y1="${F.Y(r.yc)}" x2="${arc[0][0]}" y2="${arc[0][1]}" stroke="${col}" stroke-opacity="0.35" stroke-dasharray="2 3"/><line x1="${F.X(r.xc)}" y1="${F.Y(r.yc)}" x2="${arc[60][0]}" y2="${arc[60][1]}" stroke="${col}" stroke-opacity="0.35" stroke-dasharray="2 3"/>${dot(F.X(r.xc), F.Y(r.yc), col, `${slCase(c.cs)}: F = <b>${f(r.F, 2)}</b> (Bishop), centre (${f(r.xc, 1)}, ${f(r.yc, 1)}), R ${f(r.R, 1)} m`, 3.5)}<text x="${F.X(r.xc) + 6}" y="${F.Y(r.yc) - 6 + k * 12}" style="font-size:10px;fill:${col}">F = ${f(r.F, 2)}</text>`; });
  return `<div class="legend">${cases.map((c) => `<span><i style="border-color:${c.cs === 'short' ? 'var(--crit)' : 'var(--good)'}"></i>${slCase(c.cs).split(' (')[0]}</span>`).join('')}${M.zw !== null ? '<span><i class="dash" style="border-color:var(--s1)"></i>Water table</span>' : ''}</div>${s}${F.close}`;
}

/* ---------- stability page ---------- */
function slLayerTable() {
  const P = 'slope.layers';
  return `<div class="tbl-wrap"><table>${thr(['<Layer', 'Top level (m)', 'γ (kN/m³)', 'γsat (kN/m³)', 'Undrained (short term)', 'cu (kPa)', "c' (kPa)", "φ' (°)", ''])}<tbody>${S.slope.layers.map((L, j) => `<tr><td style="min-width:200px">${cell(`${P}.${j}.name`, 'tag wide')}</td><td>${cell(`${P}.${j}.top`)}</td><td>${cell(`${P}.${j}.gamma`)}</td><td>${cell(`${P}.${j}.gsat`)}</td>
    <td style="text-align:center"><input type="checkbox" data-act="set" data-key="${P}.${j}.undrained" ${L.undrained === true || L.undrained === 'true' ? 'checked' : ''} aria-label="Undrained"></td><td>${cell(`${P}.${j}.cu`)}</td><td>${cell(`${P}.${j}.c`)}</td><td>${cell(`${P}.${j}.phi`)}</td><td><button class="rowx" data-act="sldellay" data-i="${j}" aria-label="Remove layer">×</button></td></tr>`).join('')}</tbody></table></div>
    <p class="sub">Levels are relative to the toe (0); the slope crest is at H. Each layer extends down to the top of the next. Tick "undrained" for clays: the short-term (end of construction) case then uses cu with φ = 0 (total stress); the long-term case uses c′ and φ′ with the pore pressures from the water table.</p>`;
}
function slVerdict() {
  const a = R.slope; if (!a.ok) return '';
  const P = S.slope;
  return `${P.title || (a.kind === 'cut' ? 'The cutting' : 'The embankment')}, ${f(a.M.H, 1)} m high at 1:${f(a.M.n, 2).replace(/\.?0+$/, '')}: ${a.cases.map((c) => `${c.cs === 'short' ? 'short term' : 'long term'} F = ${f(c.r.F, 2)} (${a.ec7 ? 'Eurocode 7 DA1-C2, ' : ''}required ${f(c.req, 2)})`).join(', ')}. ${a.pass ? 'The slope is stable with the required margin.' : 'The slope does not have the required factor of safety: flatten it, add a berm, improve the drainage or the foundation, or build in stages.'}`;
}
function slResults() {
  const a = R.slope; if (!a.ok) return notes(a.warnings || []);
  const tiles = `<div class="results">${a.cases.map((c) => tile(c.cs === 'short' ? 'Short term F' : 'Long term F', f(c.r.F, 2), '', `Bishop; Fellenius ${f(c.r.Ff, 2)}; required ${f(c.req, 2)}`, true)).join('')}${a.batter ? tile('Typical batter', a.batter.note.length < 12 ? a.batter.note : `1:${a.batter.n}`, '', `RDG Table 6.9, ${a.kind}`) : ''}</div>`;
  const tbl = `<div class="tbl-wrap"><table>${thr(['<Case', 'Bishop F', 'Fellenius F', 'Required', '', 'Centre x, y (m)', 'Radius (m)', 'Slip from – to (m)'])}<tbody>${a.cases.map((c) => `<tr><td style="text-align:left">${slCase(c.cs)}</td><td class="num"><b>${f(c.r.F, 3)}</b></td><td class="num">${f(c.r.Ff, 3)}</td><td class="num">${f(c.req, 2)}</td><td>${c.ok ? '<span class="pill PASS">PASS</span>' : '<span class="pill FAIL">FAIL</span>'}</td><td class="num">${f(c.r.xc, 1)}, ${f(c.r.yc, 1)}</td><td class="num">${f(c.r.R, 1)}</td><td class="num">${f(c.r.xa, 1)} – ${f(c.r.xb, 1)}</td></tr>`).join('')}</tbody></table></div>`;
  const steep = S.slope.steep;
  return `${tiles}<div class="verdict" style="margin:10px 0">${esc(slVerdict())}</div>${tbl}${a.batter && a.batter.bench && a.M.H > 5 ? notes([a.batter.benchNote]) : ''}${notes(a.warnings)}
    ${steep ? `<p class="note info">${steep.n ? `The steepest batter that meets the required factors is 1:${steep.n} (tried 1:1 to 1:5 in steps of 0.25).` : 'No batter between 1:1 and 1:5 meets the required factors: improve the foundation, add berms or reinforce.'}</p>` : ''}`;
}
function renderSlStab() {
  const P = 'slope', V = S.slope, bhs = S.bh.list.map((b, k) => [k, b.id]);
  return `<div class="sheet"><h2>Slope</h2><p class="sub">Circular slip analysis by the method of slices (Bishop simplified, checked by Fellenius), with an automatic search for the critical circle. Typical batters and benches from the Ghana Road Design Guide (2023) Table 6.9 and cl. 6.7.1.</p>
      <div class="fields">${field('Title', `${P}.title`, { wide: true })}${sel(`${P}.kind`, { fill: 'Embankment (fill)', cut: 'Cutting' }, V.kind, 'Slope type')}${V.kind === 'cut' ? sel(`${P}.mat`, GSL.MATERIALS, V.mat, 'Cut material') : ''}
        ${field('Height H', `${P}.H`, { num: 1, unit: 'm' })}${field('Side slope 1 :', `${P}.n`, { num: 1, ph: '2 (V:H 1:2)' })}${V.kind === 'fill' ? field('Top width', `${P}.topWidth`, { num: 1, unit: 'm', ph: 'for settlement' }) : ''}${field('Search depth below toe', `${P}.depth`, { num: 1, unit: 'm', ph: `${V.H || 'H'}` })}</div>
      <div class="fields">${sel(`${P}.criteria`, { fos: 'Global factor of safety', ec7: 'Eurocode 7, DA1 Combination 2 (factored strengths, F ≥ 1.0)' }, V.criteria, 'Criteria', true)}${V.criteria === 'ec7' ? '' : `${field('Required F, short term', `${P}.Fshort`, { num: 1, ph: '1.3' })}${field('Required F, long term', `${P}.Flong`, { num: 1, ph: '1.5' })}`}
        ${field('Water table level', `${P}.zw`, { num: 1, unit: 'm', ph: 'blank = dry' })}${field('Surcharge on the crest', `${P}.q`, { num: 1, unit: 'kPa', ph: '10 (traffic)' })}${field('Set back from the edge', `${P}.qFrom`, { num: 1, unit: 'm' })}${field('Loaded width', `${P}.qWidth`, { num: 1, unit: 'm', ph: 'whole crest' })}${field('Earthquake kh', `${P}.kh`, { num: 1, ph: '0' })}</div></div>
    <div class="sheet"><h2>Soil layers</h2>${slLayerTable()}<div class="btns"><button class="btn" data-act="sladdlay">Add layer</button>${bhs.length ? `${tselSl('slope.bh', Object.fromEntries(bhs), V.bh)}<button class="btn" data-act="slimport">Import strata from borehole</button>` : ''}</div></div>
    <div class="sheet"><h2>Result</h2><div id="slRes">${slResults()}</div><div id="slSec" style="max-width:680px">${slSection()}</div><div class="btns"><button class="btn" data-act="slsteep">Find the steepest safe batter</button></div></div>`;
}
const tselSl = (key, opts, cur) => `<select data-act="set" data-key="${key}" aria-label="Borehole">${Object.entries(opts).map(([v, n]) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`;

/* ---------- soft ground page ---------- */
function slCompTable() {
  const P = 'slope.comp';
  return `<div class="tbl-wrap"><table>${thr(['<Layer', 'Top (m)', 'Bottom (m)', 'γ (kN/m³)', 'γsat', 'mv (m²/MN)', 'Cc', 'Cr', 'e0', "σ'p (kPa)", 'cv (m²/yr)', 'Drainage', ''])}<tbody>${S.slope.comp.map((c, j) => `<tr><td style="min-width:180px">${cell(`${P}.${j}.name`, 'tag wide')}</td>${['top', 'bottom', 'gamma', 'gsat', 'mv', 'Cc', 'Cr', 'e0', 'sp', 'cv'].map((k) => `<td>${cell(`${P}.${j}.${k}`)}</td>`).join('')}
    <td><select data-act="set" data-key="${P}.${j}.drain" aria-label="Drainage"><option value="two" ${c.drain !== 'one' ? 'selected' : ''}>Two-way</option><option value="one" ${c.drain === 'one' ? 'selected' : ''}>One-way</option></select></td><td><button class="rowx" data-act="sldelcomp" data-i="${j}" aria-label="Remove">×</button></td></tr>`).join('')}</tbody></table></div>
    <p class="sub">Depths below original ground. Settlement from Cc, Cr, e0 and σ′p (oedometer, Lab strength tab) where given, else from mv. Drainage two-way when there is a free-draining layer above and below.</p>`;
}
function slSetChart(small) {
  const s = R.slSet; if (!s || !s.ok || !s.curve.length) return '';
  const pts = s.curve.map(([t, v]) => [t, -v * 1000]);
  return lineChart({ label: 'Settlement against time', x: [0, pts[pts.length - 1][0]], y: [-Math.ceil(s.total * 10) * 100, 0], xl: 'Time (years)', yl: 'Settlement (mm)', xd: 1, yd: 0, small: true,
    series: [{ pts, color: 'var(--s1)', marks: false }],
    extra: (F) => `<line x1="${F.X(s.t90)}" x2="${F.X(s.t90)}" y1="${F.m.t}" y2="${F.m.t + F.ph}" stroke="var(--accent)" stroke-dasharray="4 3"/><text x="${F.X(s.t90) + 4}" y="${F.m.t + 12}" style="font-size:10px;fill:var(--accent)">90%: ${f(s.t90, 1)} years</text>` });
}
function slSoftOut() {
  const P = S.slope;
  if (P.kind !== 'fill') return '<p class="sub">Settlement and staged construction apply to embankments: set the slope type to Embankment.</p>';
  const s = R.slSet, st = R.slStage, out = [];
  if (s && s.ok) {
    out.push(`<div class="results">${tile('Fill load', f(s.q, 0), 'kPa', `γ H at the centre`)}${tile('Settlement', f(s.total * 1000, 0), 'mm', 'primary consolidation', true)}${tile('Time to 90%', s.t90 ? f(s.t90, 1) : '—', 'years', 'slowest layer')}${tile('After 1 year', f(s.at(1) * 1000, 0), 'mm', '')}</div>`);
    out.push(`<div class="tbl-wrap"><table>${thr(['<Layer', 'Depth (m)', "σ'v0 mid (kPa)", 'Δσ mid (kPa)', 'Settlement (mm)', 'Drainage path (m)', 'cv (m²/yr)', 't50 (years)', 't90 (years)'])}<tbody>${s.rows.map((r) => `<tr><td style="text-align:left">${esc(r.name || '')}</td><td class="num">${f(r.top, 1)}–${f(r.bottom, 1)}</td><td class="num">${f(r.s0Mid, 0)}</td><td class="num">${f(r.dsMid, 0)}</td><td class="num">${f(r.s * 1000, 0)}</td><td class="num">${f(r.Hdr, 2)}</td><td class="num">${r.cv ?? '—'}</td><td class="num">${r.t50 !== null ? f(r.t50, 2) : '—'}</td><td class="num">${r.t90 !== null ? f(r.t90, 2) : '—'}</td></tr>`).join('')}</tbody></table></div>
      <p class="sub">Vertical stress under the centre line by Osterberg (1957) for an embankment ${f(P.topWidth, 1)} m wide at the top with 1:${P.n} sides (half-width b = ${f(s.b, 2)} m, side length a = ${f(s.a, 1)} m). Time by Terzaghi one-dimensional consolidation.</p>${slSetChart()}`);
    if (s.t90 && s.t90 > 1) out.push(notes([`Consolidation takes ${f(s.t90, 1)} years to reach 90%: to shorten it, install prefabricated vertical drains, or surcharge (preload) the embankment and remove the surcharge once the target settlement is reached. Delay the pavement until the settlement rate is acceptable.`]));
    out.push(notes(s.warnings));
  } else out.push(notes((s && s.warnings) || ['Enter the compressible layers below the embankment.']));
  if (st) out.push(`<h4>Fill height on the soft clay (undrained bearing)</h4><p>Safe height H = 5.14 cu / (γ F) = 5.14 × ${f(st.cu, 0)} / (${f(nn((S.slope.layers.find((L) => nn(L.top) > 0) || {}).gamma) ?? 20, 1)} × ${f(st.F, 2)}) = <b>${f(st.Hsafe, 2)} m</b> against the design height ${f(nn(P.H), 1)} m.</p>
    ${st.stages.length > 1 || !st.ok ? `<div class="tbl-wrap"><table>${thr(['Stage', 'Fill to (m)', 'cu at start (kPa)', 'Then wait (years)'])}<tbody>${st.stages.map((x) => `<tr><td class="num">${x.k}</td><td class="num">${f(x.to, 2)}</td><td class="num">${f(x.cu, 0)}</td><td class="num">${x.stalled ? 'cannot rise' : x.wait !== null && x.wait !== undefined ? f(x.wait, 1) : '—'}</td></tr>`).join('')}</tbody></table></div>
      <p class="sub">Staged construction: after each stage the clay consolidates to ${P.U || 90}% and gains strength Δcu = 0.22 × U × Δσ′ (cu/σ′v ≈ 0.22, normally consolidated clay). Confirm each stage with the slope analysis using the gained strength, and with piezometers and settlement plates on site.</p>` : '<p class="sub">The embankment can be built in one stage on this clay (check the slope stability as well).</p>'}`);
  return out.join('');
}
function renderSlSoft() {
  const P = 'slope', V = S.slope;
  return `<div class="sheet"><h2>Compressible layers</h2><div class="fields">${field('Groundwater depth', `${P}.zwDepth`, { num: 1, unit: 'm below ground' })}${field('Degree of consolidation per stage', `${P}.U`, { num: 1, unit: '%', ph: '90' })}${field('Top width', `${P}.topWidth`, { num: 1, unit: 'm' })}</div>
      ${slCompTable()}<div class="btns"><button class="btn" data-act="sladdcomp">Add layer</button>${S.bh.list.length ? `${tselSl('slope.bh', Object.fromEntries(S.bh.list.map((b, k) => [k, b.id])), V.bh)}<button class="btn" data-act="slimportc">Import clay layers from borehole</button>` : ''}</div></div>
    <div class="sheet"><h2>Settlement and staged construction</h2><div id="slSoft">${slSoftOut()}</div></div>`;
}

function renderSlope() {
  const sub = S.slope.sub || 'stab';
  const nav = `<div class="chips" role="tablist" aria-label="Slopes">${SL_SUBS.map(([k, n]) => `<button class="chip" data-act="slsub" data-k="${k}" aria-pressed="${k === sub}">${n}</button>`).join('')}</div>`;
  return `<section class="panel">${nav}${sub === 'soft' ? renderSlSoft() : renderSlStab()}</section>`;
}
function refreshSlope() {
  const set = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
  if ((S.slope.sub || 'stab') === 'stab') { set('slRes', slResults()); set('slSec', slSection()); } else set('slSoft', slSoftOut());
}
function slImport(clayOnly) {
  const k = Math.min(+S.slope.bh || 0, S.bh.list.length - 1), A = R.bhA[k], b = S.bh.list[k], V = S.slope;
  if (!A || !A.strata.length) { toast('That borehole has no strata yet.'); return; }
  const H = nn(V.H) ?? 0, base = V.kind === 'cut' ? H : 0, wl = nn(b.waterStanding) ?? nn(b.waterStruck);
  if (clayOnly) {
    const cl = A.strata.filter((L) => L.kind === 'cohesive');
    if (!cl.length) { toast('No cohesive strata in that borehole.'); return; }
    V.comp = cl.map((L) => slComp({ name: (L.desc || GF.SOILS[L.soil].label).replace(/\.$/, ''), top: String(L.top), bottom: String(L.bottom), gamma: L.design.gamma ? String(+L.design.gamma.toFixed(1)) : '', gsat: L.design.gsat ? String(+L.design.gsat.toFixed(1)) : '', mv: L.design.mv ? String(+L.design.mv.toFixed(3)) : '', cv: L.design.cv ? String(+L.design.cv.toFixed(2)) : '' }));
    if (wl !== null) V.zwDepth = String(wl);
    toast(`Imported ${cl.length} cohesive strata from ${b.id}: add Cc, e0 and σ′p from the oedometer where available.`); return;
  }
  const keep = V.kind === 'fill' ? V.layers.filter((L) => nn(L.top) !== null && nn(L.top) > 0) : [];
  // topsoil is stripped before filling (GHA Section 5); below an embankment the strata start at the stripped level
  const strip = V.kind === 'fill' ? A.strata.filter((L) => L.soil === 'topsoil').reduce((m, L) => Math.max(m, L.bottom), 0) : 0;
  const use = A.strata.filter((L) => !(V.kind === 'fill' && L.soil === 'topsoil'));
  V.layers = [...keep, ...use.map((L) => { const d = L.design, coh = L.kind === 'cohesive';
    return slLayer({ name: (L.desc || GF.SOILS[L.soil].label).replace(/\.$/, ''), top: String(+(base - Math.max(0, L.top - strip)).toFixed(2)), gamma: d.gamma ? String(+d.gamma.toFixed(1)) : '', gsat: d.gsat ? String(+d.gsat.toFixed(1)) : '', undrained: coh && d.cu !== null, cu: d.cu !== null && d.cu !== undefined ? String(+d.cu.toFixed(0)) : '', c: d.c !== null && d.c !== undefined ? String(+d.c.toFixed(0)) : '0', phi: d.phi !== null && d.phi !== undefined ? String(+d.phi.toFixed(1)) : '' }); })];
  if (wl !== null) V.zw = String(+(base - (wl - strip)).toFixed(2));
  toast(`${strip ? `Topsoil (${strip} m) taken as stripped. ` : ''}Imported ${use.length} strata from ${b.id} with their design parameters${wl !== null ? ' and water level' : ''}. Check c′ and φ′ for the clays.`);
}
function slopeClick(a, btn, i) {
  const V = S.slope;
  switch (a) {
    case 'slsub': V.sub = btn.dataset.k; return true;
    case 'sladdlay': V.layers.push(slLayer()); return true;
    case 'sldellay': V.layers.splice(i, 1); return true;
    case 'sladdcomp': V.comp.push(slComp()); return true;
    case 'sldelcomp': V.comp.splice(i, 1); return true;
    case 'slimport': slImport(false); return true;
    case 'slimportc': slImport(true); return true;
    case 'slsteep': { const r = GSL.steepest(V); V.steep = { n: r ? r.n : null }; toast(r ? `Steepest safe batter 1:${r.n}.` : 'No batter from 1:1 to 1:5 meets the required factors.'); return true; }
    default: return false;
  }
}

/* ---------- report ---------- */
function slopeMethods(meth) {
  if (!R.slopeHas) return;
  meth.add(`Slope stability: circular slips by the method of slices, Bishop simplified with Fellenius as a check, automatic search; ${R.slope.ec7 ? 'BS EN 1997-1 Design Approach 1 Combination 2' : 'global factors of safety'}; batters to the Ghana Road Design Guide (2023) Table 6.9${R.slSet && R.slSet.ok ? '; settlement by one-dimensional consolidation under the Osterberg (1957) embankment stress' : ''}`);
}
function slopeReport(add) {
  if (!R.slopeHas) return;
  add('Slopes and embankments', `<p>${esc(slVerdict())}</p>${slLayerTable().replace(/<input[^>]*type="checkbox"[^>]*checked[^>]*>/g, 'yes').replace(/<input[^>]*type="checkbox"[^>]*>/g, '').replace(/<input[^>]*value="([^"]*)"[^>]*>/g, '$1').replace(/<button[^>]*>[^<]*<\/button>/g, '')}${slResults()}${slSection(true)}${S.slope.kind === 'fill' && (R.slSet || R.slStage) ? `<h4>Embankment on soft ground</h4>${slSoftOut()}` : ''}`);
}
function slopeConclusions(con, recs) {
  if (!R.slopeHas) return;
  con.push(slVerdict());
  const a = R.slope, s = R.slSet, st = R.slStage;
  if (!a.pass) recs.push(`Redesign the ${a.kind === 'cut' ? 'cutting' : 'embankment'} slope: ${S.slope.steep && S.slope.steep.n ? `a batter of 1:${S.slope.steep.n} meets the required factors` : 'flatten the batter, add a toe berm or improve the foundation'}.`);
  if (a.batter && a.M.H > 5) recs.push('Provide benches at least 2 m wide on the batter (Road Design Guide cl. 6.7.1), with the crest and bench drains needed to keep water off the face; establish vegetation on the slope quickly to control erosion.');
  if (s && s.ok && s.total > 0.05) recs.push(`Allow for about ${f(s.total * 1000, 0)} mm of settlement under the embankment${s.t90 ? `, 90% complete in about ${f(s.t90, 1)} years` : ''}: monitor with settlement plates and place the pavement once the settlement rate is acceptable${s.t90 && s.t90 > 1 ? '; consider vertical drains or a surcharge to shorten the time' : ''}.`);
  if (st && !st.ok) recs.push('The soft clay cannot carry the full embankment height even with staged construction: consider ground improvement, a lighter fill, or a structure.');
  else if (st && st.stages.length > 1) recs.push(`Build the embankment in ${st.stages.length} stages (first stage to ${f(st.stages[0].to, 1)} m), with piezometers to control the rate of filling.`);
}
function slopeText(H, L) {
  if (!R.slopeHas) return;
  H('Slopes and embankments'); L.push(slVerdict());
  if (R.slSet && R.slSet.ok) L.push(`Settlement ${f(R.slSet.total * 1000, 0)} mm${R.slSet.t90 ? `, t90 ${f(R.slSet.t90, 1)} years` : ''}.`);
}
