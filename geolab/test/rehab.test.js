// Pavement rehabilitation: TRL ORN 18 (1999) deflection beam, homogeneous sections, deflection approach (eq. 3),
// structural number (eqs 1, 2) and the cause flow charts of Figures 8.1–8.8 with Tables 10 and 11
const assert = require('assert');
const H = require('../src/rehab.js');
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

// chainage
assert.strictEqual(H.chp('6+050'), 6050); assert.strictEqual(H.chp('7000'), 7000); assert.strictEqual(H.chp(''), null);
// Table C1 repeatability of duplicate tests
assert.deepStrictEqual([0.05, 0.2, 0.45, 0.8, 1.5].map(H.repeatLimit), [0.02, 0.03, 0.04, 0.05, 0.06]);
// Student t
near(H.tval(H.T90, Infinity), 1.282, 1e-9, 't90 inf'); near(H.tval(H.T90, 10), 1.372, 1e-9, 't90 10'); near(H.tval(H.T975, 5), 2.571, 1e-9, 't975 5');
near(H.tval(H.T975, 11), 2.228 + ((1 / 11 - 1 / 10) / (1 / 12 - 1 / 10)) * (2.179 - 2.228), 1e-9, 't975 11 interpolated');

// deflection beam: transient = mean of loading and recovery, ratio 2; scaled to 62.3 kN; temperature to 35 °C
{ const b = H.beam({ ch: '6+000', r0: '0.02', rmax: '0.30', rf: '0.04' }, { ratio: '2' });
  near(b.raw, (0.56 + 0.52) / 2, 1e-12, 'transient deflection'); near(b.d, 0.54, 1e-12, 'at the standard axle');
  const c = H.beam({ ch: '6000', r0: '0.02', rmax: '0.30', rf: '0.04', T: '45' }, { ratio: '2', load: '80', tcoef: '0.01' });
  near(c.dn, 0.54 * 62.3 / 80, 1e-12, 'normalised to 62.3 kN'); near(c.d, 0.54 * 62.3 / 80 * 0.9, 1e-12, 'corrected to 35 °C');
  const r = H.beam({ ch: '1', r0: '0', rmax: '0.30', rf: '0', r0b: '0', rmaxb: '0.25', rfb: '0' }, { ratio: '2' });
  assert.strictEqual(r.rep.ok, false); assert.strictEqual(r.rep.lim, 0.05); near(r.d, 0.55, 1e-12, 'mean of two tests');
  const pf = H.beam({ ch: '1', r0: '0.05', rmax: '0.30', rf: '-0.10' }, { ratio: '2' }); assert.ok(pf.plastic, 'plastic flow');
  near(H.beam({ ch: '1', rmax: '0.62' }, { entry: 'defl' }).d, 0.62, 1e-12, 'deflections entered'); }

// homogeneous sections: a step from 0.4 to 0.8 mm splits in two; Dr = mean + 1.3 s
{ const s = []; for (let k = 0; k < 20; k++) s.push({ x: 50 * k, v: (k < 10 ? 0.4 : 0.8) + (k % 2 ? 0.02 : -0.02) });
  const q = H.sections(s, [], 3);
  assert.strictEqual(q.list.length, 2); assert.strictEqual(q.list[1].from, 500); near(q.list[0].mean, 0.4, 1e-12, 'section mean');
  const sd = Math.sqrt((10 * 0.0004) / 9); near(q.list[0].sd, sd, 1e-12, 'sd'); near(q.list[0].Dr, 0.4 + 1.3 * sd, 1e-12, 'representative deflection'); assert.strictEqual(q.list[0].homog, 'good');
  const m = H.sections(s, [300, 700], 3); assert.deepStrictEqual(m.list.map((x) => x.from), [0, 300, 700]);
  const e = H.sections(s.map((p, k) => ({ ...p, excl: k === 15 })), [], 3); assert.strictEqual(e.list[1].n, 9); assert.strictEqual(e.list[1].excluded, 1);
  const flat = H.sections(s.map((p) => ({ ...p, v: 0.5 + (p.x % 100 ? 0.01 : -0.01) })), [], 3); assert.strictEqual(flat.list.length, 1, 'uniform road stays one section'); }

// critical deflection: exact line rut = 2 + 10 D gives Dc = 0.8 at 10 mm
{ const pts = [0.3, 0.5, 0.7, 0.9, 1.1].map((d) => ({ d, rut: 2 + 10 * d }));
  const c = H.calibrate(pts, 10); near(c.Dc, 0.8, 1e-6, 'Dc'); assert.ok(c.sig); near(c.r, 1, 1e-12, 'r');
  assert.strictEqual(H.calibrate(pts.slice(0, 2), 10).ok, false); }
// criterion and eq. 3
near(H.critD(0.7, 1, -0.2438, 4), 0.7 * 4 ** -0.2438, 1e-12, 'design deflection'); near(H.capacity(0.7, 1, -0.2438, 0.7 * 4 ** -0.2438), 4, 1e-9, 'capacity');
near(H.overlayT(1.0, 0.5), (0.036 + 0.818 - 0.5) / 0.0027, 1e-9, 'eq. 3'); near(H.overlayT(1.0, 0.5), 131.1, 0.05, 'eq. 3 value');
near(H.overlayT(0.5, 0.036 + 0.818 * 0.5), 0, 1e-9, 'eq. 3 zero');
// structural number eqs 1 and 2
{ const SN = H.snOf([{ D: 50, a: 0.3 }, { D: 150, a: 0.13 }, { D: 200, a: 0.11, m: 0.9 }]); near(SN, 0.0394 * (15 + 19.5 + 19.8), 1e-12, 'SN');
  near(H.snc(SN, 10), SN + 3.51 - 0.85 - 1.43, 1e-12, 'SNC at CBR 10'); }

// condition survey: extents by Table 3 mid-points, localised treatments by Table 7
{ const s = H.surveySummary([{ ch: '0', ci: '3', ctype: 'C', pos: 'V', cx: '2', rut: '12', fret: '1' }, { ch: '100', ci: '0', rut: '4' }], { block: '100', surf: 'asphalt' });
  near(s.crack, 15, 1e-9, 'cracked area'); near(s.crack3, 15, 1e-9, 'intensity 3+'); assert.strictEqual(s.ctype, 'C'); assert.strictEqual(s.rut.over, 1);
  const fr = s.local.find((l) => l.k === 'fret'); near(fr.pct, 2.5, 1e-9, 'fretting extent'); assert.ok(/^Local patching/.test(fr.treat));
  const s2 = H.surveySummary([{ ch: '0', fret: '3' }], { surf: 'seal' }); assert.strictEqual(s2.local[0].treat, 'Surface dressing or slurry seal'); }

// causes: Figures 8.1–8.8
const D = (q) => H.diagnose(q);
assert.strictEqual(D({ mode: 'rut', dirDiff: 'no', rutDefl: 'yes' }).key, 'overload');
assert.strictEqual(D({ mode: 'rut', dirDiff: 'yes', dirRut: 'no', rutDefl: 'no' }).key, 'secondary');
assert.strictEqual(D({ mode: 'rut', dirDiff: 'yes' }).need, 'dirRut');
assert.strictEqual(D({ mode: 'shove', surf: 'asphalt', rutSurf: 'yes', inSpec: 'no' }).key, 'poor_surf');
assert.strictEqual(D({ mode: 'shove', surf: 'asphalt', rutSurf: 'no', thin: 'no', weak: 'no' }).key, 'wheel_loads');
{ const r = D({ mode: 'shove', surf: 'seal', thin: 'no', weak: 'yes', weakLayer: 'subbase' }); assert.strictEqual(r.key, 'subbase_weak'); assert.ok(r.treat.flags.redesign); }
assert.strictEqual(D({ mode: 'wpc', surf: 'asphalt', overlay: 'orig', ctype: 'C', bond: 'no', flex: 'no' }).key, 'poor_mat');
assert.strictEqual(D({ mode: 'wpc', surf: 'asphalt', overlay: 'overlay', refl: 'yes' }).key, 'reflection');
assert.strictEqual(D({ mode: 'wpc', surf: 'asphalt', overlay: 'orig', ctype: 'P', braking: 'yes' }).key, 'slip_local');
assert.strictEqual(D({ mode: 'wpc', surf: 'asphalt', overlay: 'orig', ctype: 'L', short: 'yes' }).treat.surfacing, 'Double surface dressing (note 3)');
{ const r = D({ mode: 'wpc', surf: 'seal', overlay: 'orig', ctype: 'L', bond: 'no' }); assert.strictEqual(r.key, 'flexure_seal'); assert.ok(/intensity 4 or greater/.test(r.treat.remedial)); }
assert.strictEqual(D({ mode: 'wpc', surf: 'seal', overlay: 'orig', ctype: 'T', sealCause: 'refl' }).key, 'refl_seal');
assert.strictEqual(D({ mode: 'nwpc', surf: 'asphalt', overlay: 'orig', ctype: 'T', stab: 'no', withL: 'no', irregular: 'yes', fullWidth: 'yes' }).key, 'structures');
assert.strictEqual(D({ mode: 'nwpc', surf: 'asphalt', overlay: 'orig', ctype: 'T', stab: 'no', withL: 'no', irregular: 'no' }).key, 'thermal_t');
assert.strictEqual(D({ mode: 'nwpc', surf: 'asphalt', overlay: 'orig', ctype: 'B', stab: 'yes', reflStab: 'yes' }).key, 'refl_b');
assert.strictEqual(D({ mode: 'nwpc', surf: 'asphalt', overlay: 'orig', ctype: 'L', joint: 'no', withT: 'yes', stab: 'no' }).key, 'thermal_b');
assert.strictEqual(D({ mode: 'nwpc', surf: 'asphalt', overlay: 'orig', ctype: 'L', joint: 'no', withT: 'no', short: 'no' }).key, 'subgrade_move');
assert.strictEqual(D({ mode: 'nwpc', surf: 'asphalt', overlay: 'overlay', refl: 'yes', ctype: 'T' }).key, 'refl_t');
assert.strictEqual(D({ mode: 'nwpc', surf: 'asphalt', overlay: 'orig', ctype: 'C' }).treat.remedial, 'Remove surfacing');
assert.strictEqual(D({}).need, 'mode');

// the example road: three sections, calibrated criterion, overlays by eq. 3
{ const d = H.design({ ...H.example(), Nf: '2.53' });
  assert.ok(d.ok); assert.strictEqual(d.basis, 'defl'); assert.deepStrictEqual(d.sections.map((s) => s.from), [6000, 6750, 7400]);
  assert.ok(d.calib.sig); near(d.Dc, 0.689, 0.01, 'example Dc'); near(d.Dd, d.Dc * ((0.8 + 2.53) / 0.8) ** -0.2438, 1e-12, 'example Dd');
  assert.deepStrictEqual(d.sections.map((s) => s.adopt.T), [0, 120, 45]);
  assert.strictEqual(d.sections[1].diag.key, 'overload'); assert.strictEqual(d.sections[2].diag.key, 'fatigue_top');
  assert.ok(d.sections[1].remaining < 0, 'section 2 has used its life');
  const s = H.design({ ...H.example(), Nf: '2.53', cbr: '8', basis: 'struct' }); assert.ok(s.sections.every((q) => q.adopt.basis === 'struct' && q.adopt.T >= 40));
  near(s.sections[0].struct.SNeff, 0.0394 * (15 + 19.5 + 22), 1e-12, 'example SN');
  const n = H.design({ ...H.example(), Nf: '' }); assert.strictEqual(n.hasCrit, false); assert.ok(n.warnings.some((w) => /future design traffic/.test(w))); }
assert.strictEqual(H.design({}).ok, false);

console.log('REHAB TESTS PASSED');
