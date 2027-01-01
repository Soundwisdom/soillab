/* ---------- Pavement design tab ----------
   Inlined into the page script by build.js (at the PAVEUI marker in app.html). Uses the page's state and helpers like found-ui.js.
   Calculations are in pave.js (window.GeoPave). The design CBR can come from the DCP survey or the CBR tab. */
const GP = window.GeoPave;
const PAVE_SUBS = [['traffic', 'Traffic'], ['design', 'Pavement structure']];
const PAVE_SOURCES = { dcp: 'DCP survey: 10th percentile of a band', lab: 'CBR tab: soaked CBR at a relative compaction', manual: 'Entered', t32: 'Estimated from soil type and water table (ORN 31 Table 3.2)' };
const PAVE_ROLES = { surface: 'Surfacing', base: 'Base', subbase: 'Subbase', capping: 'Capping' };
const PAVE_BASIS = { orn31: 'TRL Road Note 31 (1993) catalogue, AASHTO 1993 as a check', aashto: 'AASHTO 1993 structural design' };
function blankPave() {
  return { sub: 'traffic',
    traffic: { growth: '5', life: '15', toOpen: '0', dir: '0.5', lane: '1.0', exponent: '4.5', survey: [],
      classes: ['Cars and taxis', 'Pick-ups and light goods', 'Small buses (mini-bus)', 'Large buses', 'Medium goods (2 axles)', 'Heavy goods (3 axles)', 'Articulated (4+ axles)'].map((name) => ({ name, aadt: '', ef: '', growth: '' })) },
    design: { basis: 'orn31', chart: '1', ornSub: false, soil: 'sc10', method: 'layered', cbrSource: 'manual', cbr: '', rc: '95', band: '', mrMethod: 'aashto', MR: '', R: '90', S0: '0.45', p0: '4.2', pt: '2.0', W18: '', cw: '7.3', sh: '2.5', len: '1', wt: '',
      layers: [{ type: 'ac', a: '', m: '', E: '', D: '', width: '7.3', lift: '', mat: '' }, { type: 'g80', a: '', m: '1.0', E: '', D: '', width: '12.3', lift: '', mat: '' }, { type: 'g60', a: '', m: '1.0', E: '', D: '', width: '12.3', lift: '', mat: '' }] } };
}
function normalisePave(o) {
  const b = blankPave();
  if (!o.pave) { o.pave = b; if (o.isExample) { const ex = window.GeoPave.example(); Object.assign(o.pave.traffic, ex.traffic); Object.assign(o.pave.design, ex.design); } }
  o.pave = Object.assign(b, o.pave, { traffic: Object.assign(b.traffic, o.pave.traffic || {}), design: Object.assign(b.design, o.pave.design || {}) });
  o.pave.design.layers = (o.pave.design.layers || []).map((L) => Object.assign({ type: 'g80', a: '', m: '', E: '', D: '', width: '', lift: '', mat: '' }, L));
}

/* ---------- computation ---------- */
function paveBand() {
  const st = R.dcpStats || [], set = S.pave.design.band;
  if (set !== '' && set != null && st[+set]) return +set;
  const k = st.findIndex((b) => /subgrade/i.test(b.name)); return k >= 0 ? k : st.length - 1;
}
/* design CBR and where it came from */
function paveCbr() {
  const D = S.pave.design;
  if (D.cbrSource === 'dcp') {
    const k = paveBand(), b = (R.dcpStats || [])[k];
    if (!b || !b.n) return { cbr: null, note: 'No DCP results for this band.' };
    return { cbr: +b.p10.toFixed(1), note: `DCP survey, ${b.name.toLowerCase()} (${b.from ?? 0}–${b.to} mm): 10th percentile of ${b.n} points (mean ${f(b.mean, 1)}, lowest ${f(b.min, 1)})`, band: k };
  }
  if (D.cbrSource === 'lab') {
    const rc = nn(D.rc) ?? 95, r = G.cbrAtCompaction(R.specs || [], rc);
    if (!r) return { cbr: null, note: 'No CBR results on the CBR tab.' };
    return { cbr: +r.cbr.toFixed(1), note: `CBR tab, sample ${S.project.sampleId || ''}: soaked CBR at ${rc}% of MDD${r.extrapolated ? ' (extrapolated)' : ''}` };
  }
  if (D.cbrSource === 't32') {
    const e = GP.ornTable32(D.soil, D.wt);
    if (!e.ok) return { cbr: null, note: e.warnings[0].replace(/\.$/, '') };
    return { cbr: e.cbr, cls: e.S, note: `Estimated from ORN 31 Table 3.2, ${e.soil.charAt(0).toLowerCase() + e.soil.slice(1)} with the water table ${D.wt} m below formation (row ${e.depth} m): class ${e.S}; the AASHTO check uses the lowest CBR of the class`, warnings: e.warnings };
  }
  return { cbr: nn(D.cbr), note: 'Entered by the engineer' };
}
function computePave() {
  computeMix();
  const T = S.pave.traffic, D = S.pave.design;
  R.paveT = GP.cumulativeEsa(T);
  const W18 = nn(D.W18) ?? (R.paveT.ok ? R.paveT.total : null), c = paveCbr();
  R.paveCbr = c; R.paveW18 = W18;
  R.pave = GP.design({ ...D, W18, cbr: c.cbr });
  // design for each uniform section of the DCP band
  R.paveSec = [];
  if (D.cbrSource === 'dcp' && R.dcpStats && R.dcpStats[paveBand()]) {
    const sec = G.uniformSections(R.dcpStats[paveBand()].vals.filter((p) => p.x !== null), 3).sections;
    if (sec.length > 1) R.paveSec = sec.map((x) => ({ ...x, d: GP.design({ ...D, W18, cbr: +x.p10.toFixed(1), layers: D.layers.map((L) => ({ ...L, D: '' })) }) }));
  }
  // Road Note 31 catalogue for the design traffic and subgrade classes, and its AASHTO structural number
  const cls = { T: W18 ? GP.trafficClass(W18 / 1e6) : null, S: c.cls || GP.subgradeClass(c.cbr) };
  R.orn = GP.orn31(+D.chart || 1, cls.T, cls.S);
  if (R.orn.ok && c.warnings) R.orn.notes = [...c.warnings, ...R.orn.notes];
  R.ornLayers = R.orn.ok ? (D.ornSub && R.orn.layersSub ? R.orn.layersSub : R.orn.layers) : [];
  R.ornChk = R.orn.ok ? GP.orn31Check({ ...R.orn, layers: R.ornLayers }, { ...D, W18, cbr: c.cbr }) : null;
  R.ornAlt = cls.T && cls.S ? GP.ornCharts(cls.T, cls.S).map((k) => { const o = GP.orn31(k, cls.T, cls.S); return { o, chk: GP.orn31Check(o, { ...D, W18, cbr: c.cbr }) }; }) : [];
  R.paveSec.forEach((x) => { const o = GP.orn31(+D.chart || 1, cls.T, GP.subgradeClass(+x.p10.toFixed(1))); x.orn = o; });
  R.paveOrn = D.basis !== 'aashto';
  R.paveHas = R.paveOrn ? R.orn.ok : R.pave.ok;
}
/* compacted density of a bituminous layer: the Marshall density of the designed mix when it is of that kind, else the default */
function paveDensity(type) {
  const T = GP.LAYER_TYPES[type] || {};
  if (R.mixHas && ((type === 'ac' && !R.mix.mix.dbm) || (type === 'bb' && R.mix.mix.dbm))) return +R.mix.res.gmb.toFixed(3);
  return T.density || null;
}
/* the governing structure: [{ label, role, type, D, width, density, lifts }] top down */
function paveGov() {
  const D = S.pave.design, cw = nn(D.cw) ?? 7.3, sh = nn(D.sh) ?? 0;
  if (R.paveOrn) return R.ornLayers.map((L) => ({ ...L, width: L.role === 'surface' ? cw : +(cw + 2 * sh).toFixed(2), density: paveDensity(L.type), lifts: L.code === 'SD' ? null : L.D > 300 ? 2 : 1 }));
  return R.pave.ok ? R.pave.layers.map((L) => ({ ...L, width: nn(D.layers[L.i].width), density: paveDensity(L.type) })) : [];
}
const sgText = () => (R.paveCbr.cls ? `an estimated subgrade class ${R.paveCbr.cls} (ORN 31 Table 3.2)` : `a subgrade of design CBR ${f(R.paveCbr.cbr, 1)}% (${R.orn.S})`);
const ornStr = (Ls) => Ls.map((L) => (L.code === 'SD' ? 'SD' : `${L.code === 'FA' || L.code === 'AC' ? L.code + ' ' : ''}${L.D}${L.star ? '*' : ''}`)).join(' / ');
const layName = (L) => (L.code ? L.label : L.label.replace(/ \(.*\)$/, ''));
const msa = (v) => (v === null || v === undefined ? '—' : v >= 0.1 ? f(v, 2) : f(v, 3));

/* ---------- traffic ---------- */
function esaBars(t, small) {
  const rows = t.rows.filter((r) => r.cum > 0); if (!rows.length) return '';
  const W = small ? 520 : 560, rh = 22, H = rows.length * rh + 30, x0 = 190, max = Math.max(...rows.map((r) => r.cum));
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Cumulative ESA by vehicle class">`;
  rows.forEach((r, k) => { const y = 8 + k * rh, w = ((W - x0 - 70) * r.cum) / max;
    s += `<text x="${x0 - 8}" y="${y + 13}" text-anchor="end" style="fill:var(--ink)">${esc(r.name)}</text><rect x="${x0}" y="${y + 2}" width="${Math.max(1, w)}" height="${rh - 8}" fill="var(--s1)" data-tip="${esc(`${r.name}: <b>${msa(r.cum / 1e6)}</b> msa (${f((100 * r.cum) / t.total, 0)}%)`)}"/>
      <text x="${x0 + w + 6}" y="${y + 13}">${f((100 * r.cum) / t.total, 0)}%</text>`; });
  return s + `<text x="${x0}" y="${H - 6}" style="font-size:10px">Share of the cumulative ESA over ${t.N} years</text></svg>`;
}
function trafficOut() {
  const t = R.paveT; if (!t.ok) return notes(t.warnings);
  return `<div class="results">${tile('Cumulative ESA', msa(t.msa), 'msa', `${t.N} years, one lane`, true)}${tile('Traffic class', t.cls, '', 'ORN 31 Table 2.2')}${tile('Heavy vehicles at opening', f(t.heavy, 0), 'per day', 'both directions, EF ≥ 0.1')}${tile('Road class', t.roadClass || '—', '', `ADT ${f(t.adt, 0)} (MRH/SD/4)`)}</div>${esaBars(t)}${notes(t.warnings)}`;
}
function renderTraffic() {
  const T = S.pave.traffic, P = 'pave.traffic', t = R.paveT;
  const rows = T.classes.map((c, j) => { const r = t.rows ? t.rows[j] : null;
    return `<tr><td style="min-width:200px">${cell(`${P}.classes.${j}.name`, 'tag wide')}</td><td>${cell(`${P}.classes.${j}.aadt`)}</td><td>${cell(`${P}.classes.${j}.ef`)}</td><td>${cell(`${P}.classes.${j}.growth`)}</td>
      <td class="calc" id="pe${j}">${r && r.ef != null ? `${f(r.ef, 3)}${r.efFrom && r.efFrom !== 'entered' ? ` <span class="unit">${esc(r.efFrom)}</span>` : ''}` : '—'}</td><td class="calc" id="po${j}">${r && r.open != null ? f(r.open, 0) : '—'}</td><td class="calc" id="pc${j}">${r && r.cum != null ? msa(r.cum / 1e6) : '—'}</td>
      <td><button class="rowx" data-act="pvdelcls" data-i="${j}" aria-label="Remove class">×</button></td></tr>`; }).join('');
  const cls = Object.fromEntries(T.classes.map((c, j) => [j, c.name || `Class ${j + 1}`]));
  const sv = T.survey.map((r, j) => { const e = GP.axleEsa(GP.parseAxles(r.axles), nn(T.exponent) ?? 4.5);
    return `<tr><td><select data-act="set" data-key="${P}.survey.${j}.cls" aria-label="Class">${Object.entries(cls).map(([v, n]) => `<option value="${v}" ${String(v) === String(r.cls) ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></td>
      <td style="min-width:220px">${cell(`${P}.survey.${j}.axles`, 'tag wide')}</td><td class="calc" id="ps${j}">${e === null ? '—' : f(e, 3)}</td><td><button class="rowx" data-act="pvdelsv" data-i="${j}" aria-label="Remove vehicle">×</button></td></tr>`; }).join('');
  return `<div class="sheet"><h2>Design traffic</h2><p class="sub">Cumulative equivalent standard axles (80 kN) in the design lane over the design life, by the method of TRL Overseas Road Note 40. Enter the 7-day (or 24-hour adjusted) average daily traffic for both directions at the year of the count.</p>
      <div class="fields">${field('Traffic growth', `${P}.growth`, { num: 1, unit: '% per year' })}${field('Design life', `${P}.life`, { num: 1, unit: 'years' })}${field('Count to opening', `${P}.toOpen`, { num: 1, unit: 'years' })}
        ${field('Directional factor', `${P}.dir`, { num: 1, ph: '0.5' })}${field('Lane distribution factor', `${P}.lane`, { num: 1, ph: '1.0 for two lanes' })}${field('Damage exponent', `${P}.exponent`, { num: 1, ph: '4.5' })}</div>
      <div class="tbl-wrap"><table>${thr(['<Vehicle class', 'AADT (veh/day)', 'EF entered', 'Growth (%)', 'EF used', 'AADT at opening', 'Cumulative (msa)', ''])}<tbody>${rows}</tbody></table></div>
      <p class="sub">EF = equivalence factor (standard axles per vehicle). Leave EF blank to use the mean of the axle load survey for that class. Growth blank = the growth above. Cumulative ESA = 365 × AADT at opening × EF × ((1 + r)^N − 1)/r × directional factor × lane factor.</p>
      <div class="btns"><button class="btn" data-act="pvaddcls">Add vehicle class</button></div></div>
    <div class="grid2"><div class="sheet"><h2>Axle load survey</h2><p class="sub">Axle loads in tonnes, one vehicle per row, separated by commas. EF = Σ (P / 8.16)^4.5.</p>
        <div class="tbl-wrap"><table>${thr(['<Class', '<Axle loads (t)', 'EF', ''])}<tbody>${sv || '<tr><td colspan="4" style="text-align:left">No vehicles weighed yet.</td></tr>'}</tbody></table></div>
        <div class="btns"><button class="btn" data-act="pvaddsv">Add weighed vehicle</button></div></div>
      <div class="sheet"><h2>Result</h2><div id="pvTraffic">${trafficOut()}</div></div></div>`;
}

/* ---------- structure ---------- */
function xSection(d, small, widths) {
  const Ls = d.layers.filter((L) => L.D > 0); if (!Ls.length) return '';
  const Dl = S.pave.design.layers, W = small ? 620 : 700, top = 20, tot = Ls.reduce((s, L) => s + L.D, 0), k = Math.min(1.1, 240 / tot), xw = W - 300;
  const wids = widths || d.layers.map((L) => nn(Dl[L.i] && Dl[L.i].width) || nn(S.pave.design.cw) || 7.3), wmax = Math.max(...wids), sx = (w) => (xw * w) / wmax;
  const fill = { surface: 'var(--ink)', base: 'var(--s1)', subbase: 'var(--s3)', capping: 'var(--s2)' };
  let y = top, s = `<svg class="chart" style="max-width:${W}px" viewBox="0 0 ${W} ${top + tot * k + 46}" role="img" aria-label="Pavement cross-section">`;
  d.layers.forEach((L, j) => { if (!(L.D > 0)) return; const h = L.D * k, w = sx(wids[j]), x = 10 + (xw - w) / 2;
    s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill[L.role]}" fill-opacity="${L.role === 'surface' ? 0.75 : 0.28}" stroke="var(--line-strong)"/>`;
    s += `<line x1="${x + w + 4}" x2="${xw + 26}" y1="${y + h / 2}" y2="${y + h / 2}" stroke="var(--line)"/><text x="${xw + 30}" y="${y + h / 2 + 4}" style="fill:var(--ink)"><tspan style="font-weight:600">${f(L.D, 0)} mm</tspan> ${esc(layName(L))}</text>`;
    y += h; });
  s += `<rect x="10" y="${y}" width="${xw}" height="22" fill="var(--grid)" stroke="var(--line)"/><text x="${10 + xw / 2}" y="${y + 15}" text-anchor="middle" style="fill:var(--ink)">Subgrade, design CBR ${f(d.cbr, 1)}% (${d.cls.S || '—'})</text>`;
  s += `<text x="${xw + 30}" y="${y + 15}">Total ${f(tot, 0)} mm${d.SNp != null ? `, SN ${f(d.SNp, 2)}` : ''}</text>`;
  return s + '</svg>';
}
function matCheck(L) {
  const D = S.pave.design.layers[L.i]; if (!D || D.mat === '' || D.mat == null) return '';
  const c = (R.comply || []).find((x) => x.idx === +D.mat), nm = (layers()[+D.mat] || {}).layer || '';
  return c ? `${pill(c.status)} <span class="unit">${esc(nm)}</span>` : `<span class="unit">${esc(nm)}: not assessed</span>`;
}
function designOut() {
  const d = R.pave, c = R.paveCbr;
  if (!d.ok) return notes(d.warnings);
  const verdict = aashtoVerdict();
  const rows = d.layers.map((L) => `<tr><td style="text-align:left">${esc(PAVE_ROLES[L.role])}</td><td style="text-align:left;white-space:normal;min-width:220px">${esc(L.label)}</td><td class="num">${f(L.a, 2)}</td><td class="num">${f(L.m, 2)}</td><td class="num">${L.E ? f(L.E * GP.PSI_MPA, 0) : '—'}</td>
    <td class="num">${f(L.reqAbove, 2)}</td><td class="num">${L.Dreq === null ? (L.sized ? '—' : 'min.') : f(L.Dreq, 0)}</td><td class="num">${f(L.min, 0)}</td><td class="num"><b>${f(L.D, 0)}</b>${L.Dset !== null ? '' : ' <span class="unit">prop.</span>'}</td><td class="num">${f(L.sn, 2)}</td><td class="num">${L.lifts ?? '—'}</td><td style="text-align:left">${matCheck(L)}</td></tr>`).join('');
  return `<div class="results">${tile('Design CBR', f(d.cbr, 1), '%', `subgrade class ${d.cls.S || '—'}`)}${tile('Subgrade MR', f(d.MRmpa, 0), 'MPa', `${f(d.MR, 0)} psi`)}${tile('Design traffic', msa(d.W18 / 1e6), 'msa', d.cls.T || '')}
      ${tile('SN required', f(d.SN, 2), '', `R ${d.R}%, S0 ${d.S0}, ΔPSI ${f(d.dPSI, 1)}`)}${tile('SN provided', f(d.SNp, 2), '', d.adequate ? 'adequate' : 'not adequate', true)}</div>
    <div class="verdict" style="margin:12px 0">${esc(verdict)}</div>
    <p class="sub">${esc(c.note)}.</p>
    <div class="tbl-wrap"><table>${thr(['<Layer', '<Material', ` ${gk('a')}`, ` ${gk('m')}`, 'E (MPa)', 'SN needed above the layer below', 'Thickness needed (mm)', 'Minimum (mm)', 'Adopted (mm)', 'SN', 'Layers', '<Material test'])}<tbody>${rows}</tbody></table></div>
    ${xSection(d)}${notes(d.warnings)}`;
}
function ornVerdict() {
  const o = R.orn; if (!o.ok) return '';
  const st = R.ornLayers.map((L) => (L.code === 'SD' ? 'double surface dressing' : `${f(L.D, 0)} mm ${L.label.toLowerCase()}`)).join(' on '), k = R.ornChk;
  return `For ${msa(R.paveW18 / 1e6)} msa (${o.T}) on ${sgText()}, TRL Road Note 31 Chart ${o.chart} (${o.title.toLowerCase()}): ${st}.${S.pave.design.ornSub && o.layersSub ? ' Sub-base partly replaced by selected fill (Note 1).' : ''}${k && k.ok ? ` AASHTO 1993 check: structural number ${f(k.SNp, 2)} against ${f(k.SN, 2)} required (${k.R}% reliability)${k.SNp + 1e-9 >= k.SN ? '' : '; the catalogue governs, but confirm that the materials meet Road Note 31 and the drainage is good'}.` : ''}`;
}
function paveVerdict() { return R.paveOrn ? ornVerdict() : aashtoVerdict(); }
function aashtoVerdict() {
  const d = R.pave; if (!d.ok) return '';
  const st = d.layers.filter((L) => L.D > 0).map((L) => `${f(L.D, 0)} mm ${L.label.replace(/ \(.*\)$/, '').toLowerCase()}`).join(' on ');
  return d.adequate ? `For ${msa(d.W18 / 1e6)} msa (${d.cls.T}) on a subgrade of design CBR ${f(d.cbr, 1)}% (${d.cls.S}): ${st}. Structural number ${f(d.SNp, 2)} against ${f(d.SN, 2)} required (AASHTO 1993, ${d.R}% reliability).`
    : `The structure (${st}) is not adequate for ${msa(d.W18 / 1e6)} msa on design CBR ${f(d.cbr, 1)}%: SN ${f(d.SNp, 2)} against ${f(d.SN, 2)} required, or a layer is below its minimum. Increase the thicknesses or use stronger materials.`;
}
function quantOut() {
  const g = paveGov(); if (!g.length) return '';
  const D = S.pave.design, q = GP.quantities(g, D.len);
  return `<p class="sub">${R.paveOrn ? `Road Note 31 Chart ${R.orn.chart} structure; surfacing over the carriageway, other layers over the carriageway and shoulders.` : 'AASHTO structure with the widths of the layer table.'}</p><div class="tbl-wrap"><table>${thr(['<Layer', 'Width (m)', 'Thickness (mm)', 'Area (m²)', 'Compacted volume (m³)', 'Mass (t)'])}<tbody>${q.map((x) => `<tr><td style="text-align:left">${esc(layName(x))}</td><td class="num">${x.width ?? '—'}</td><td class="num">${f(x.D, 0)}</td><td class="num">${x.area === null ? '—' : kn(x.area)}</td><td class="num">${x.vol === null || x.type === 'sd' ? '—' : kn(x.vol)}</td><td class="num">${x.tonnes === null ? '—' : kn(x.tonnes)}</td></tr>`).join('')}</tbody></table></div>
    <p class="sub">For ${esc(D.len || '1')} km. Compacted quantities; add for wastage, bulking and haul.${R.mixHas ? ` Asphalt mass at the Marshall density of ${esc(S.mix.id)} (${f(R.mix.res.gmb, 3)} Mg/m³).` : ''} Surface dressing quantities are on the Surface dressing tab. MRH/SD/4: structural layers extend to the edge of construction; the prime extends 0.15 m beyond the edge of the surfacing.</p>`;
}
function sectionsOut() {
  if (!R.paveSec.length) return '';
  return `<div class="tbl-wrap"><table>${thr(['<Section', 'From', 'To', 'Points', '10th percentile CBR', 'Class', 'SN required', '<AASHTO proposed (mm)', `<RN31 Chart ${R.orn.chart || S.pave.design.chart}`])}<tbody>${R.paveSec.map((x, k) => `<tr><td style="text-align:left">Section ${k + 1}</td><td class="num">${G.fmtChainage(x.from)}</td><td class="num">${G.fmtChainage(x.to)}</td><td class="num">${x.n}</td><td class="num">${f(x.p10, 1)}</td><td class="num">${x.d.ok ? x.d.cls.S : '—'}</td><td class="num">${x.d.ok ? f(x.d.SN, 2) : '—'}</td><td style="text-align:left">${x.d.ok ? x.d.layers.map((L) => f(L.D, 0)).join(' / ') : '—'}</td><td style="text-align:left">${x.orn && x.orn.ok ? esc(ornStr(x.orn.layers)) : '—'}</td></tr>`).join('')}</tbody></table></div>
    <p class="sub">Uniform sections by the cumulative difference method on the chosen DCP band. Thicknesses are top down (surfacing / roadbase / sub-base / capping); adopted AASHTO thicknesses are not applied here. * = sub-base to fill substitution allowed.</p>`;
}
function ornTable(o, Ls) {
  return `<div class="tbl-wrap"><table>${thr(['<Layer', '<Material', 'Thickness (mm)', '<Requirement (ORN 31)'])}<tbody>${Ls.map((L) => `<tr><td style="text-align:left">${esc(PAVE_ROLES[L.role])}</td><td style="text-align:left;white-space:normal;min-width:180px">${esc(L.label)}${L.star ? ' *' : ''}</td><td class="num"><b>${L.code === 'SD' ? '—' : f(L.D, 0)}</b></td><td style="text-align:left;white-space:normal;min-width:260px">${esc(L.req)}</td></tr>`).join('')}</tbody></table></div>`;
}
function ornOut() {
  const o = R.orn, D = S.pave.design;
  if (!o.ok) return notes(o.warnings) + (o.alt && o.alt.length ? `<div class="btns">${o.alt.map((k) => `<button class="btn" data-act="pvchart" data-k="${k}">Use Chart ${k}</button>`).join('')}</div>` : '');
  const k = R.ornChk, cw = nn(D.cw) ?? 7.3, sh = nn(D.sh) ?? 0;
  const tiles = `<div class="results">${tile('Traffic class', o.T, '', `${msa(R.paveW18 / 1e6)} msa`)}${tile('Subgrade class', o.S, '', R.paveCbr.cls ? 'Table 3.2 estimate' : `design CBR ${f(R.paveCbr.cbr, 1)}%`)}${tile('Chart', o.chart, '', esc(o.title))}${tile('Total thickness', f(R.ornLayers.reduce((s2, L) => s2 + (L.code === 'SD' ? 0 : L.D), 0), 0), 'mm', 'excluding a surface dressing', true)}
    ${k && k.ok ? tile('AASHTO check', f(k.SNp, 2), '', `SN required ${f(k.SN, 2)}${k.SNp + 1e-9 >= k.SN ? ': met' : ': lower than AASHTO'}`) : ''}</div>`;
  const sub = o.subst ? `<div class="btns">${chk('pave.design.ornSub', `Replace ${o.subst.cut} mm of sub-base with selected fill (Note 1): sub-base ${o.subst.gs} mm, selected fill +${f(o.subst.fillExact, 0)} mm, laid as +${o.subst.fill} mm`)}</div>` : '';
  const xs = xSection({ layers: R.ornLayers, cbr: R.paveCbr.cbr, cls: { S: o.S }, SNp: k && k.ok ? k.SNp : null }, false, R.ornLayers.map((L) => (L.role === 'surface' ? cw : cw + 2 * sh)));
  return `${tiles}<div class="verdict" style="margin:12px 0">${esc(ornVerdict())}</div>${ornTable(o, R.ornLayers)}${sub}
    <p class="sub">Surfacing for this chart (Table 10.1): ${esc(o.surfacing)}. Roadbase: ${esc(o.roadbase)}.</p>${xs}${notes(o.notes)}`;
}
function ornOptions() {
  if (!R.ornAlt.length) return '<p class="sub">Enter the traffic and the design CBR to list the catalogue options.</p>';
  const cur = +S.pave.design.chart || 1;
  return `<div class="tbl-wrap"><table>${thr(['Chart', '<Roadbase / surfacing', '<Structure (mm, top down)', 'Total (mm)', 'SN (AASHTO)', ''])}<tbody>${R.ornAlt.map(({ o, chk: c }) => `<tr${o.chart === cur ? ' style="font-weight:600"' : ''}><td class="num">${o.chart}</td><td style="text-align:left;white-space:normal;min-width:200px">${esc(o.title)}</td><td style="text-align:left">${esc(ornStr(o.layers))}</td><td class="num">${f(o.total, 0)}</td><td class="num">${c && c.ok ? `${f(c.SNp, 2)}${c.SNp + 1e-9 >= c.SN ? '' : ` <span class="unit">&lt; ${f(c.SN, 2)}</span>`}` : '—'}</td>
    <td>${o.chart === cur ? '<span class="unit">chosen</span>' : `<button class="btn" data-act="pvchart" data-k="${o.chart}">Use</button>`}</td></tr>`).join('')}</tbody></table></div>
    <p class="sub">Charts with a structure for ${esc(R.orn.T || R.ornAlt[0].o.T)} ${esc(R.ornAlt[0].o.S)}. The choice should rest on the whole-life cost of the feasible options: materials available, maintenance, contractor skill and plant (ORN 31 Section 10). * = sub-base to fill substitution allowed.</p>`;
}
function renderStructure() {
  const D = S.pave.design, P = 'pave.design', t = R.paveT, c = R.paveCbr;
  const typeOpts = (cur) => Object.entries(GP.LAYER_TYPES).map(([k, T]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${esc(`${PAVE_ROLES[T.role]}: ${T.label}`)}</option>`).join('');
  const matOpts = { '': '—', ...Object.fromEntries(layers().map((L, k) => [k, L.layer])) };
  const rows = D.layers.map((L, j) => { const T = GP.LAYER_TYPES[L.type] || {}, E = GP.layerE(L);
    return `<tr><td><select data-act="set" data-key="${P}.layers.${j}.type" aria-label="Layer type">${typeOpts(L.type)}</select></td>
      <td><input id="f-${P}.layers.${j}.a" data-bind="${P}.layers.${j}.a" class="n" inputmode="decimal" value="${esc(L.a)}" placeholder="${T.a ?? ''}" aria-label="a"></td><td>${cell(`${P}.layers.${j}.m`)}</td>
      <td><input id="f-${P}.layers.${j}.E" data-bind="${P}.layers.${j}.E" class="n" inputmode="decimal" value="${esc(L.E)}" placeholder="${E ? f(E * GP.PSI_MPA, 0) : ''}" aria-label="E"></td>
      <td><input id="f-${P}.layers.${j}.D" data-bind="${P}.layers.${j}.D" class="n" inputmode="decimal" value="${esc(L.D)}" placeholder="proposed" aria-label="Thickness"></td>
      <td>${cell(`${P}.layers.${j}.width`)}</td><td><input id="f-${P}.layers.${j}.lift" data-bind="${P}.layers.${j}.lift" class="n" inputmode="decimal" value="${esc(L.lift)}" placeholder="${T.lift ?? ''}" aria-label="Lift"></td>
      <td><select data-act="set" data-key="${P}.layers.${j}.mat" aria-label="Material test">${Object.entries(matOpts).map(([v, n]) => `<option value="${v}" ${String(v) === String(L.mat) ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></td>
      <td><button class="rowx" data-act="pvdellay" data-i="${j}" aria-label="Remove layer">×</button></td></tr>`; }).join('');
  const bands = Object.fromEntries((R.dcpStats || []).map((b, k) => [k, `${b.name} (${b.n} points)`]));
  const charts = Object.fromEntries(Object.entries(GP.ORN31).map(([k2, C]) => [k2, `Chart ${k2}: ${C.title}`]));
  return `<div class="sheet"><h2>Design inputs</h2><p class="sub">Catalogue design by TRL Overseas Road Note 31 (4th edition, 1993), checked by the AASHTO Guide for Design of Pavement Structures (1993); or AASHTO 1993 alone.</p>
      <div class="fields">${sel(`${P}.basis`, PAVE_BASIS, D.basis, 'Design basis', true)}${sel(`${P}.chart`, charts, D.chart, 'Road Note 31 chart', true)}${sel(`${P}.method`, GP.METHODS, D.method, 'AASHTO method', true)}
        ${field('Design ESA', `${P}.W18`, { num: 1, ph: t.ok ? `${Math.round(t.total).toLocaleString('en-GB')} from traffic` : 'from the Traffic page' })}
        ${sel(`${P}.R`, Object.fromEntries(Object.keys(GP.RELIABILITY).sort((a, b) => a - b).map((k) => [k, `${k}%`])), D.R, 'Reliability')}${field('Overall standard deviation S0', `${P}.S0`, { num: 1, ph: '0.45' })}
        ${field('Initial serviceability p0', `${P}.p0`, { num: 1, ph: '4.2' })}${field('Terminal serviceability pt', `${P}.pt`, { num: 1, ph: '2.0; 2.5 for major roads' })}</div>
      <h3 class="lbl" style="margin:16px 0 6px">Subgrade</h3>
      <div class="fields">${sel(`${P}.cbrSource`, PAVE_SOURCES, D.cbrSource, 'Design CBR from', true)}
        ${D.cbrSource === 'dcp' ? sel(`${P}.band`, bands, paveBand(), 'DCP band', true) : D.cbrSource === 'lab' ? field('Relative compaction', `${P}.rc`, { num: 1, unit: '% MDD' }) : D.cbrSource === 't32' ? sel(`${P}.soil`, GP.ORN_T32.soils, D.soil, 'Subgrade soil', true) : field('Design CBR', `${P}.cbr`, { num: 1, unit: '%' })}
        ${sel(`${P}.mrMethod`, { aashto: 'MR = 1500 × CBR (AASHTO 1993)', mepdg: 'MR = 2555 × CBR^0.64 (NCHRP 1-37A)' }, D.mrMethod, 'Resilient modulus', true)}${field('Or enter MR', `${P}.MR`, { num: 1, unit: 'MPa' })}${field('Water table below formation', `${P}.wt`, { num: 1, unit: 'm', ph: D.cbrSource === 't32' ? 'highest seasonal' : 'if known' })}</div>
      ${D.cbrSource === 't32' ? '<p class="sub">Table 3.2 assumes a sealed road and the subgrade compacted to at least 95% BS light MDD. It is not for silts, micaceous, organic or tropically weathered clays: measure the CBR wherever possible (Notes 1 and 2).</p>' : ''}
      <p class="sub" id="pvCbr">${esc(c.note)}${c.cbr !== null ? `: <b>${f(c.cbr, 1)}%</b>` : ''}</p></div>
    <div class="sheet"><h2>Road Note 31 catalogue</h2><div id="pvOrn">${ornOut()}</div></div>
    <div class="sheet"><h2>Catalogue options</h2><div id="pvOrnAlt">${ornOptions()}</div></div>
    <div class="sheet"><h2>AASHTO 1993 layers (top down)</h2>${R.orn.ok ? '<div class="btns"><button class="btn" data-act="pvornuse">Copy the catalogue structure into these layers</button></div>' : ''}<div class="tbl-wrap"><table>${thr(['<Material', ` ${gk('a')}`, ` ${gk('m')} (drainage)`, 'E (MPa)', 'Thickness (mm)', 'Width (m)', 'Compacted lift (mm)', '<Tested as', ''])}<tbody>${rows}</tbody></table></div>
      <p class="sub">a = layer coefficient, m = drainage coefficient (1.0 for good drainage, AASHTO Table 2.4), E = modulus for the layered design (from a for granular layers, AASHTO Figures 2.6 and 2.7). Leave the thickness blank to use the proposed value. "Tested as" shows the current sample against a layer of the specification.</p>
      <div class="btns"><button class="btn" data-act="pvaddlay">Add layer</button></div>
      <div class="fields" style="margin-top:10px">${field('Carriageway width', `${P}.cw`, { num: 1, unit: 'm' })}${field('Shoulder width (each)', `${P}.sh`, { num: 1, unit: 'm' })}${field('Length', `${P}.len`, { num: 1, unit: 'km' })}</div></div>
    <div class="sheet"><h2>${D.basis === 'aashto' ? 'Design' : 'AASHTO 1993 design of these layers'}</h2><div id="pvDesign">${designOut()}</div></div>
    <div class="grid2"><div class="sheet"><h2>Quantities</h2><div id="pvQuant">${quantOut()}</div></div><div class="sheet"><h2>Uniform sections</h2><div id="pvSec">${sectionsOut() || '<p class="sub">With the design CBR from a DCP band, each uniform section is designed here.</p>'}</div></div></div>`;
}
function renderPave() {
  const sub = S.pave.sub || 'traffic';
  const nav = `<div class="chips" role="tablist" aria-label="Pavement design">${PAVE_SUBS.map(([k, n]) => `<button class="chip" data-act="pvsub" data-k="${k}" aria-pressed="${k === sub}">${n}</button>`).join('')}</div>`;
  return `<section class="panel">${nav}${sub === 'design' ? renderStructure() : renderTraffic()}</section>`;
}
function refreshPave() {
  const set = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; }, t = R.paveT, T = S.pave.traffic;
  if ((S.pave.sub || 'traffic') === 'traffic') {
    T.classes.forEach((_, j) => { const r = t.rows ? t.rows[j] : null; set('pe' + j, r && r.ef != null ? `${f(r.ef, 3)}${r.efFrom && r.efFrom !== 'entered' ? ` <span class="unit">${esc(r.efFrom)}</span>` : ''}` : '—'); set('po' + j, r && r.open != null ? f(r.open, 0) : '—'); set('pc' + j, r && r.cum != null ? msa(r.cum / 1e6) : '—'); });
    T.survey.forEach((r, j) => { const e = GP.axleEsa(GP.parseAxles(r.axles), nn(T.exponent) ?? 4.5); set('ps' + j, e === null ? '—' : f(e, 3)); });
    set('pvTraffic', trafficOut());
  } else {
    set('pvDesign', designOut()); set('pvQuant', quantOut()); set('pvOrn', ornOut()); set('pvOrnAlt', ornOptions()); set('pvSec', sectionsOut() || '<p class="sub">With the design CBR from a DCP band, each uniform section is designed here.</p>');
    const c = R.paveCbr; set('pvCbr', `${esc(c.note)}${c.cbr !== null ? `: <b>${f(c.cbr, 1)}%</b>` : ''}`);
    const el = document.getElementById('f-pave.design.W18'); if (el) el.placeholder = t.ok ? `${Math.round(t.total).toLocaleString('en-GB')} from traffic` : 'from the Traffic page';
    S.pave.design.layers.forEach((L, j) => { const e = document.getElementById(`f-pave.design.layers.${j}.E`), E = GP.layerE(L); if (e) e.placeholder = E ? f(E * GP.PSI_MPA, 0) : ''; });
  }
}
function paveClick(a, btn, i) {
  const T = S.pave.traffic, D = S.pave.design;
  switch (a) {
    case 'pvsub': S.pave.sub = btn.dataset.k; return true;
    case 'pvaddcls': T.classes.push({ name: '', aadt: '', ef: '', growth: '' }); return true;
    case 'pvdelcls': T.classes.splice(i, 1); T.survey = T.survey.filter((r) => +r.cls !== i).map((r) => (+r.cls > i ? { ...r, cls: String(+r.cls - 1) } : r)); return true;
    case 'pvaddsv': { const last = T.survey[T.survey.length - 1]; T.survey.push({ cls: last ? last.cls : String(Math.max(0, T.classes.length - 1)), axles: '' }); return true; }
    case 'pvdelsv': T.survey.splice(i, 1); return true;
    case 'pvaddlay': D.layers.push({ type: 'g15', a: '', m: '1.0', E: '', D: '', width: D.layers.length ? D.layers[D.layers.length - 1].width : '', lift: '', mat: '' }); return true;
    case 'pvdellay': D.layers.splice(i, 1); return true;
    case 'pvchart': D.chart = btn.dataset.k; D.ornSub = false; return true;
    case 'pvornuse': { const cw = D.cw || '7.3', w = String(+((nn(D.cw) ?? 7.3) + 2 * (nn(D.sh) ?? 0)).toFixed(2));
      D.layers = R.ornLayers.map((L) => ({ type: L.type, a: '', m: '1.0', E: '', D: L.code === 'SD' ? '' : String(L.D), width: L.role === 'surface' ? cw : w, lift: '', mat: '' })); return true; }
    default: return false;
  }
}

/* ---------- report ---------- */
function paveMethods(meth) {
  if (rp('mix')) mixMethods(meth);
  if (!R.paveHas || !rp('pave')) return;
  meth.add('Design traffic: TRL Overseas Road Note 40, equivalence factors (P/8.16)^4.5 (ORN 31 Table 2.1); traffic classes ORN 31 Table 2.2, subgrade classes Table 3.1');
  if (R.paveOrn) meth.add(`Pavement design: TRL Overseas Road Note 31 (4th edition, 1993), structure catalogue Chart ${R.orn.chart}, Table 10.1 and Chapters 6–8; checked by the AASHTO Guide for Design of Pavement Structures (1993)`);
  else meth.add(`Pavement design: AASHTO Guide for Design of Pavement Structures (1993), ${GP.METHODS[S.pave.design.method].toLowerCase()}`);
}
function paveReport(add) {
  if (rp('mix')) mixReport(add);
  if (!R.paveHas || !rp('pave')) return;
  const t = R.paveT, d = R.pave, c = R.paveCbr;
  const tr = t.ok ? `<div class="tbl-wrap"><table>${thr(['<Vehicle class', 'AADT', 'EF', 'AADT at opening', 'Cumulative (msa)'])}<tbody>${t.rows.filter((r) => r.aadt !== null).map((r) => `<tr><td style="text-align:left">${esc(r.name)}</td><td class="num">${f(r.aadt, 0)}</td><td class="num">${r.ef != null ? f(r.ef, 3) : '—'}</td><td class="num">${f(r.open, 0)}</td><td class="num">${r.cum != null ? msa(r.cum / 1e6) : '—'}</td></tr>`).join('')}
      <tr><td style="text-align:left"><b>Total</b></td><td></td><td></td><td></td><td class="num"><b>${msa(t.msa)}</b></td></tr></tbody></table></div>
      <p>Growth ${esc(S.pave.traffic.growth)}% per year, ${esc(S.pave.traffic.toOpen || '0')} years from the count to opening, design life ${t.N} years, directional factor ${t.D}, lane factor ${t.L}. Design traffic ${msa(t.msa)} million standard axles, class ${t.cls}.</p>` : '';
  add('Pavement design', `<h4>Design traffic</h4>${tr}<h4>Subgrade</h4><p>${esc(c.note)}: design CBR ${f(d.cbr, 1)}% (class ${d.cls.S || GP.subgradeClass(c.cbr)})${d.ok ? `, resilient modulus ${f(d.MRmpa, 0)} MPa` : ''}.</p>
    <h4>Pavement structure</h4>${R.paveOrn ? ornOut() : `<p>${esc(paveVerdict())}</p>${designOut()}`}${sectionsOut()}<h4>Quantities</h4>${quantOut()}`);
}
function paveConclusions(con, recs) {
  if (rp('mix')) mixConclusions(con, recs);
  if (!R.paveHas || !rp('pave')) return;
  con.push(paveVerdict());
  const d = R.pave, g = paveGov();
  recs.push(`Construct the pavement as designed: ${g.filter((L) => L.D > 0).map((L) => (L.code === 'SD' ? 'double surface dressing' : `${f(L.D, 0)} mm ${layName(L).toLowerCase()}${L.lifts > 1 ? ` in ${L.lifts} layers` : ''}`)).join(', ')}. Each material is to meet ${R.paveOrn ? 'Road Note 31 (Table 10.1, Chapters 6–8) and ' : ''}the specification for its layer, compacted to the required relative density.`);
  if (R.paveOrn && R.ornChk && R.ornChk.ok && R.ornChk.SNp + 1e-9 < R.ornChk.SN) recs.push(`The AASHTO 1993 check gives SN ${f(R.ornChk.SNp, 2)} for the catalogue structure against ${f(R.ornChk.SN, 2)} at ${R.ornChk.R}% reliability. Road Note 31 governs, as it rests on full-scale tropical trials with materials to its specification; enforce the material and density requirements of Chapters 6 and 7 and keep the drainage effective.`);
  if (R.paveOrn && R.paveSec.some((x) => x.orn && x.orn.ok && x.orn.total > R.orn.total)) recs.push('Some uniform sections fall in a weaker subgrade class than the design CBR: use the thicker catalogue structure for those sections (see the section table).');
  if (!R.paveOrn && d.ok && R.paveSec.some((x) => x.d.ok && x.d.SN > d.SN + 0.05)) recs.push('Some uniform sections need a stronger pavement than the overall design CBR gives: check the section table and design those sections separately.');
}
function paveText(H, L) {
  if (rp('mix')) mixText(H, L);
  if (!R.paveHas || !rp('pave')) return;
  H('Pavement design');
  if (R.paveT.ok) L.push(`Design traffic ${msa(R.paveT.msa)} msa (${R.paveT.cls}) over ${R.paveT.N} years.`);
  L.push(`${R.paveCbr.note}: design CBR ${f(R.paveCbr.cbr, 1)}%.`, paveVerdict());
}
