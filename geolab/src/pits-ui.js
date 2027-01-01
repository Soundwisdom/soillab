/* ---------- Borrow pits tab ----------
   Inlined into the page script by build.js (at the PITSUI marker in app.html). Calculations in pits.js (window.GeoPits).
   Saved samples are read at render time with withSample (which runs compute), never from compute itself. */
const GPT = window.GeoPits;
function blankPits() { return { assign: {}, pits: {} }; }
function normalisePits(o) {
  if (!o.pitsTab) { o.pitsTab = blankPits(); if (o.isExample) o.pitsTab.pits = { 'BP-3': { area: '6000', depth: '1.5', over: '0.3', bulk: '1.25', access: '0.6', notes: 'Lateritic gravel under 0.3 m topsoil; water table not met at 2.0 m' }, 'BP-5': { area: '4500', depth: '1.2', over: '0.5', bulk: '1.25', access: '2.4', notes: 'Clayey gravel; wet in the rains' } }; }
  o.pitsTab = Object.assign(blankPits(), o.pitsTab, { assign: Object.assign({}, (o.pitsTab || {}).assign || {}), pits: Object.assign({}, (o.pitsTab || {}).pits || {}) });
}
const ptKey = (id) => String(id).replace(/\./g, '_');
/* a sample row from a report sample (buildReport's M.samples) or from withSample */
function ptRow(x) {
  const k = x.gr && x.gr.ok ? x.gr.key : {}, c95 = G.cbrAtCompaction(x.specs || [], 95), c98 = G.cbrAtCompaction(x.specs || [], 98), sw = (x.specs || []).map((q) => q.swell).filter((v) => v != null);
  return { id: x.id, location: (x.p || {}).location || '', depth: (x.p || {}).depth || '',
    props: { fines: k.p075 ?? null, p2: k.p2 ?? null, GM: x.gr && x.gr.ok ? x.gr.GM : null, LL: x.lim ? x.lim.LL : null, PI: x.lim ? (x.lim.nonPlastic ? 0 : x.lim.PI) : null, LS: x.lim ? x.lim.LS : null, PM: x.PM ?? null,
      mdd: x.comp ? x.comp.mdd : null, omc: x.comp ? x.comp.omc : null, cbr95: c95 ? c95.cbr : null, cbr98: c98 ? c98.cbr : null, swell: sw.length ? Math.max(...sw) : null },
    comply: (x.comply || []).map((c) => ({ layer: c.layer, status: c.status })), uscs: x.uscs && x.uscs.symbol ? x.uscs.symbol : null };
}
function ptCollect() {
  return reportSamples().map((x) => withSample(x.data, (r) => ptRow({ id: sampleIdOf(x.data) || 'Unnamed sample', p: x.data.project, gr: r.gr, lim: r.lim, PM: r.PM, comp: r.comp, specs: r.specs, comply: r.comply, uscs: r.uscs })));
}
function ptGroups(rows) {
  const T = S.pitsTab, assign = Object.fromEntries(rows.map((r) => [r.id, T.assign[ptKey(r.id)] || '']));
  return GPT.group(rows, assign, (k) => { const key = ptKey(k); if (k !== 'Unassigned' && !T.pits[key]) T.pits[key] = { area: '', depth: '', over: '', bulk: '', access: '', notes: '' }; return T.pits[key]; });
}
const PT_VERDICT = { suitable: 'PASS', 'not suitable': 'FAIL', variable: 'FAIL', incomplete: 'INCOMPLETE' };
function ptPitCard(g, editable) {
  const P = `pitsTab.pits.${ptKey(g.key)}`, D = g.P || {};
  const statRows = GPT.PROPS.map(([k, lbl, d]) => { const s = g.st[k]; return s ? `<tr><td style="text-align:left">${lbl}</td><td class="num">${s.n}</td><td class="num">${f(s.min, d)}</td><td class="num">${f(s.mean, d)}</td><td class="num">${f(s.max, d)}</td></tr>` : ''; }).join('');
  const suit = g.suit.length ? `<div class="tbl-wrap"><table>${thr(['<Layer', 'Samples', 'Pass', 'Fail', '<Pit'])}<tbody>${g.suit.map((s) => `<tr><td style="text-align:left;white-space:normal">${esc(s.layer)}</td><td class="num">${s.n}</td><td class="num">${s.pass}</td><td class="num">${s.fail}</td><td style="text-align:left">${s.verdict ? `<span class="pill ${PT_VERDICT[s.verdict]}">${s.verdict}</span>` : '—'}</td></tr>`).join('')}</tbody></table></div>` : '<p class="sub">Choose the layers to check on the Specification tab.</p>';
  const fields = editable && g.key !== 'Unassigned' ? `<div class="fields">${field('Area', `${P}.area`, { num: 1, unit: 'm²' })}${field('Usable depth', `${P}.depth`, { num: 1, unit: 'm' })}${field('Overburden', `${P}.over`, { num: 1, unit: 'm' })}${field('Bulking factor', `${P}.bulk`, { num: 1, ph: '1.25' })}${field('Haul to site', `${P}.access`, { num: 1, unit: 'km' })}${field('Notes', `${P}.notes`, { wide: true })}</div>` : D.notes ? `<p class="sub">${esc(D.notes)}</p>` : '';
  const vol = g.vol ? `<p>Usable material about <b>${f(g.vol.usable, 0)} m³</b> in place (${f(g.vol.loose, 0)} m³ loose at ${D.bulk || 1.25}×)${g.vol.over !== null ? `, with ${f(g.vol.over, 0)} m³ of overburden to strip (ratio ${f(g.vol.ratio, 2)})` : ''}${D.access ? `; haul ${esc(D.access)} km to site` : ''}.</p>` : '';
  const res = `${vol}<div class="grid2"><div><h4>Properties</h4><div class="tbl-wrap"><table>${thr(['<Property', 'n', 'Lowest', 'Mean', 'Highest'])}<tbody>${statRows}</tbody></table></div></div><div><h4>Suitability</h4>${suit}</div></div>`;
  if (editable === 'res') return res;
  return `<div class="sheet"><h2>${esc(g.key)} <span class="unit">(${g.n} sample${g.n > 1 ? 's' : ''}: ${g.rows.map((r) => esc(r.id)).join(', ')}${g.classes.length ? `; ${g.classes.join(', ')}` : ''})</span></h2>${fields}<div id="ptr-${esc(ptKey(g.key)).replace(/[^\w-]/g, '_')}">${res}</div></div>`;
}
function ptChart(groups, small) {
  const rows = groups.flatMap((g, gi) => g.rows.filter((r) => r.props.cbr95 !== null).map((r) => ({ g: g.key, gi, id: r.id, v: r.props.cbr95 })));
  if (rows.length < 2) return '';
  const max = Math.max(...rows.map((r) => r.v)) * 1.15, F = frame({ x: [0, rows.length], y: [0, Math.ceil(max / 10) * 10], xl: 'Sample', yl: 'Soaked CBR at 95% MDD (%)', w: small ? 520 : 600, h: small ? 260 : 300, xTicks: rows.map((r, k) => [k + 0.5, esc(String(r.id).split(/[\s/]/)[0])]), yd: 0 });
  const cols = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--accent)'];
  let s = F.open('Soaked CBR at 95% MDD by sample and pit');
  rows.forEach((r, k) => { const x0 = F.X(k + 0.15), x1 = F.X(k + 0.85), y = F.Y(r.v); s += `<rect x="${x0}" y="${y}" width="${x1 - x0}" height="${F.Y(0) - y}" fill="${cols[r.gi % 4]}" fill-opacity="0.8"/><rect x="${x0}" y="${F.m.t}" width="${x1 - x0}" height="${F.ph}" fill="transparent" data-tip="${esc(`${r.id} (${r.g}): CBR <b>${f(r.v, 0)}</b>%`)}" tabindex="0"/>`; });
  [15, 30, 60, 80].filter((v) => v < max).forEach((v) => { s += `<line x1="${F.m.l}" x2="${F.m.l + F.pw}" y1="${F.Y(v)}" y2="${F.Y(v)}" stroke="var(--ink)" stroke-opacity="0.35" stroke-dasharray="3 3"/><text x="${F.m.l + F.pw - 4}" y="${F.Y(v) - 3}" text-anchor="end" style="font-size:9px">${v}</text>`; });
  return `<div class="legend">${groups.filter((g) => g.rows.some((r) => r.props.cbr95 !== null)).map((g, k) => `<span><i class="dot" style="background:${cols[groups.indexOf(g) % 4]}"></i>${esc(g.key)}</span>`).join('')}</div>${s}${F.close}<p class="sub">Dashed lines: CBR 15, 30, 60 and 80, the usual minimums for capping, sub-base and base materials.</p>`;
}
function ptVerdict(groups) {
  return groups.filter((g) => g.key !== 'Unassigned').map((g) => { const b = GPT.best(g); return `${g.key} (${g.n} sample${g.n > 1 ? 's' : ''}${g.vol ? `, about ${f(g.vol.usable, 0)} m³ usable` : ''}): ${b.length ? `suitable for ${b.join('; ').toLowerCase()}` : g.suit.some((s) => s.verdict === 'incomplete') ? `not fully checked for ${g.suit.filter((s) => s.verdict === 'incomplete').map((s) => s.layer).join('; ').toLowerCase()}` : 'not suitable for any of the layers checked'}${g.suit.some((s) => s.verdict === 'variable') ? `; variable for ${g.suit.filter((s) => s.verdict === 'variable').map((s) => s.layer).join('; ').toLowerCase()}` : ''}.`; });
}
function renderPits() {
  const rows = ptCollect(), groups = ptGroups(rows);
  const assign = rows.length ? `<div class="tbl-wrap"><table>${thr(['<Sample', '<Location', '<Pit (auto)', '<Assign to pit'])}<tbody>${rows.map((r) => `<tr><td style="text-align:left">${esc(r.id)}</td><td style="text-align:left;white-space:normal">${esc(r.location)}</td><td style="text-align:left">${esc(GPT.pitKey(r.id, r.location) || '—')}</td><td><input class="tag" data-act="set" data-key="pitsTab.assign.${esc(ptKey(r.id))}" value="${esc(S.pitsTab.assign[ptKey(r.id)] || '')}" placeholder="${esc(GPT.pitKey(r.id, r.location) || 'pit name')}" aria-label="Pit for ${esc(r.id)}"></td></tr>`).join('')}</tbody></table></div>` : '<p class="sub">No samples yet: save samples on the Sample tab (one per test pit or location).</p>';
  return `<section class="panel"><div class="sheet"><h2>Borrow pits</h2><p class="sub">The saved samples grouped by borrow pit, with the range of each property, the suitability of each pit for the layers chosen on the Specification tab (all samples must pass) and the quantity of usable material. A pit is read from a "BP-3" style name in the sample id or location; type a pit name to override it (it applies when you leave the box).</p>${assign}</div>
    <div id="ptGroups">${groups.map((g) => ptPitCard(g, true)).join('')}</div>
    <div class="sheet"><h2>CBR by sample</h2><div id="ptSum">${ptSum(groups)}</div></div></section>`;
}
/* the tab is re-rendered fully on change; typing in the pit fields updates the cards */
const ptSum = (groups) => `${ptChart(groups)}${groups.length ? `<div class="verdict">${ptVerdict(groups).map(esc).join(' ')}</div>` : ''}`;
function refreshPits() { const g = ptGroups(ptCollect()), b = document.getElementById('ptSum'); g.forEach((x) => { const el = document.getElementById(`ptr-${ptKey(x.key).replace(/[^\w-]/g, '_')}`); if (el) el.innerHTML = ptPitCard(x, 'res'); }); if (b) b.innerHTML = ptSum(g); }
function pitsReport(add, M) {
  const rows = M.samples.map(ptRow), groups = ptGroups(rows).filter((g) => g.key !== 'Unassigned' || ptGroups(rows).length === 1);
  if (!groups.length || (groups.length === 1 && groups[0].key === 'Unassigned')) return;
  add('Borrow pit assessment', `${groups.map((g) => ptPitCard(g, false)).join('')}${ptChart(groups, true)}<p>${ptVerdict(groups).map(esc).join(' ')}</p>`);
}
