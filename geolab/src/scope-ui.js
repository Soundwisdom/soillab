/* ---------- what the Summary and the Report include ----------
   Inlined into the page script by build.js (at the SCOPEUI marker in app.html).
   S.report.parts holds only the user's own choices: parts[key] = true or false. A part with no entry follows its data: it is
   included as soon as something is entered on its tab. rp(key) says whether a part is printed.
   A laboratory test that is left out is also taken out of the calculations of the report (rpMask), so that the
   classification and the specification check rest only on the tests that the reader can see. */
const RP_PARTS = [
  ['Laboratory tests', [['grading', 'Grading', 'grading'], ['limits', 'Atterberg limits', 'limits'], ['compaction', 'Compaction', 'compaction'], ['cbr', 'CBR', 'cbr'], ['lab', 'Lab strength and consolidation', 'lab']]],
  ['Assessment', [['spec', 'Specification check', 'spec'], ['pits', 'Borrow pits', 'pits']]],
  ['Site and materials', [['field', 'Field density', 'road'], ['dcp', 'DCP survey', 'dcp'], ['agg', 'Aggregate tests', 'road'], ['stab', 'Stabilisation', 'road'], ['bh', 'Boreholes', 'bh'], ['photos', 'Photographs', 'project']]],
  ['Design', [['seal', 'Surface dressing', 'seal'], ['mix', 'Asphalt mix', 'mix'], ['pave', 'Pavement design', 'pave'], ['rehab', 'Rehabilitation', 'rehab'], ['gravel', 'Gravel roads', 'gravel'], ['drain', 'Drainage', 'drain'], ['fdn', 'Foundations', 'fdn'], ['slope', 'Slopes', 'slope'], ['wall', 'Retaining walls', 'wall'], ['conc', 'Concrete', 'conc']]],
];
const RP_LAB = ['grading', 'limits', 'compaction', 'cbr'], RP_SUMMARY = ['grading', 'limits', 'compaction', 'cbr', 'spec', 'field', 'dcp', 'seal'];
const RP_TEST = { grading: 'grading', limits: 'Atterberg limits', compaction: 'compaction', cbr: 'CBR' };
var RP = null; // { avail, auto, on } of the page being drawn
const rpParts = () => (S.report.parts = S.report.parts || {});
const rp = (key) => !RP || !!RP.on[key];
/* which laboratory tests of a sample have results */
const rpLabHas = (r) => ({ grading: !!r.gr.ok, limits: r.lim.LL != null || r.lim.PL != null || r.lim.LS != null || !!r.lim.nonPlastic, compaction: r.comp.mdd != null, cbr: r.specs.some((q) => q.cbr != null) });
function rpMask(data, keepMdd) {
  const P = rpParts(), d = { ...data }, off = (k) => P[k] === false;
  if (off('grading')) { d.grading = blankGrading(d.grading.set); d.hyd = blankHyd(); }
  if (off('limits')) d.limits = { ...blankLimits(), method: d.limits.method };
  if (off('compaction') && off('cbr') && !keepMdd) d.compaction = { ...d.compaction, points: [] }; // the CBR and the field density need the MDD
  if (off('cbr')) d.cbr = { ...d.cbr, specimens: [] };
  return d;
}
/* lab: union of rpLabHas over the samples; pits: whether any sample belongs to a pit */
function rpScope(lab, pits) {
  const P = rpParts(), anyLab = RP_LAB.some((k) => lab[k]);
  const avail = { ...lab, lab: labHas(), spec: anyLab, pits: !!pits, field: R.field.length > 0, dcp: !!R.dcpHas, agg: rmReportAgg().length > 0, stab: rmReportStab().length > 0, bh: !!R.bhHas, photos: phShown().length > 0, seal: !!S.sd.include,
    mix: !!R.mix.ok, pave: !!R.paveHas, rehab: !!R.rehabHas, gravel: !!R.gravelHas, drain: !!R.drainHas, fdn: !!(R.shalHas || R.pileHas), slope: !!R.slopeHas, wall: !!R.wallHas, conc: !!R.concHas };
  // the concrete tab opens with a complete mix, so it counts as used only when something on it has been changed
  const auto = { ...avail, conc: avail.conc && JSON.stringify({ ...S.conc, sub: '' }) !== JSON.stringify({ ...blankConc(), sub: '' }) };
  const on = {}; Object.keys(avail).forEach((k) => { on[k] = avail[k] && (P[k] === undefined ? auto[k] : !!P[k]); });
  if (!RP_LAB.some((k) => on[k])) { on.spec = false; on.pits = false; } // nothing left to assess
  return { avail, auto, on };
}
const rpAnyLab = () => RP_LAB.some(rp);
const rpCovers = () => ({ grading: rp('grading'), limits: rp('limits'), cbr: rp('cbr') });
const rpList = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
/* the names of the checks that are not covered, each once: "CBR at 95% MDD" and "CBR at 98% MDD" are both CBR */
const rpUncovered = (rows) => [...new Set(rows.flatMap((c) => (c.uncovered || []).map((k) => (k.kind === 'cbr' ? 'CBR' : k.kind === 'swell' ? 'swell' : k.name.replace(/ \(%\)$/, '').replace(/^./, (x) => x.toLowerCase())))))];
const rpUncovNote = (rows) => { const u = rpUncovered(rows); return u.length ? `Not covered here, so not assessed: ${u.join(', ')}. A layer shown as partly checked meets the checks listed, but full compliance is not confirmed.` : ''; };
/* the specification result in words, for a set of scoped rows */
function rpVerdict(rows) {
  const by = (st) => rows.filter((r) => r.status === st).map((r) => r.layer), pass = by('PASS'), part = by('PARTIAL'), out = [];
  if (pass.length) out.push(`Meets the requirements for ${rpList(pass)}.`);
  if (part.length) out.push(`Meets the checks made for ${rpList(part)}, but ${rpList(rpUncovered(rows.filter((r) => r.status === 'PARTIAL')))} ${rpUncovered(rows.filter((r) => r.status === 'PARTIAL')).length > 1 ? 'are' : 'is'} not covered by this report, so compliance is not confirmed.`);
  if (!pass.length && !part.length) out.push(rows.length && rows.every((r) => r.status === 'FAIL') ? 'Does not meet the requirements for any layer on this job.' : by('FAIL').length ? `Does not meet the requirements for ${rpList(by('FAIL'))}.` : 'More test data are needed before the material can be assessed.');
  return out.join(' ');
}

/* the tick boxes, on the Summary (the parts it can show) and on the Report */
function rpPicker(only) {
  const box = ([k, name]) => { const need = RP.avail[k] && ['spec', 'pits'].includes(k) && !rpAnyLab(), has = RP.avail[k] && !need; return `<label class="check rp-i${has ? '' : ' off'}"><input type="checkbox" data-act="rppart" data-k="${k}" ${RP.on[k] ? 'checked' : ''} ${has ? '' : 'disabled'}> <span>${name}${has ? '' : ` <span class="unit">${need ? 'tick a test first' : 'no data'}</span>`}</span></label>`; };
  const groups = RP_PARTS.map(([g, list]) => [g, list.filter(([k]) => !only || only.includes(k))]).filter(([, l]) => l.length);
  const left = groups.flatMap(([, l]) => l).filter(([k]) => RP.avail[k] && !RP.on[k]).map(([, n]) => n);
  return `<div class="sheet noprint rp-pick"><h2>What to include</h2><p class="sub">Tick the results you need. A tab with no data is left out by itself. Your choice applies to both the Summary and the Report, and nothing entered on the other tabs is deleted.</p>
    <div class="rp-g">${groups.map(([g, l]) => `<fieldset><legend>${g}</legend>${l.map(box).join('')}</fieldset>`).join('')}</div>
    <div class="btns"><button class="btn" data-act="rpall" data-scope="${only ? 'summary' : ''}">Include everything with data</button><button class="btn" data-act="rpnone" data-scope="${only ? 'summary' : ''}">Untick all</button></div>
    ${left.length ? `<p class="sub" style="margin:8px 0 0">Entered but left out: ${left.map(esc).join(', ')}.</p>` : ''}</div>`;
}
/* a tick that agrees with the automatic choice is not stored, so the part keeps following its data */
function rpSet(key, yes) { const P = rpParts(); if (RP && RP.auto[key] === yes) delete P[key]; else P[key] = yes; }
/* only: the parts shown on the page that was clicked, so that the Summary never changes a part that it does not show */
function rpClick(a, only) {
  if (!RP) return;
  Object.keys(RP.avail).filter((k) => RP.avail[k] && (!only || only.includes(k))).forEach((k) => rpSet(k, a === 'rpall'));
}
