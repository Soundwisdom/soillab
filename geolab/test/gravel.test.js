// Gravel roads: GHA 2007 Section 10 (Table 10.1, Figure 10.1), TRRL gravel loss (LR 1111 eqn 4.1), turnouts (RDG Table 13.34)
const assert = require('assert');
const V = require('../src/gravel.js');
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

// Figure 10.1 zones
assert.deepStrictEqual([[20, 50], [20, 400], [10, 200], [40, 200], [25, 200], [16, 100], [34, 365]].map(([g, s]) => V.zoneOf(g, s)), ['B', 'D', 'A', 'C', 'E', 'E', 'E']);
assert.strictEqual(V.zoneOf(null, 200), null);
// Gc and Sp on the grading normalised to 100% passing 37.5 mm
{ const m = V.material({ pass: { 50: 100, 37.5: 95, 26.5: 85.5, 4.75: 57, 2: 38, 0.425: 28.5 }, LS: '6', cbr: '30' });
  near(m.p265, 90, 1e-9, 'normalised P26.5'); near(m.Gc, ((90 - 40) * 60) / 100, 1e-9, 'Gc'); near(m.Sp, 6 * 30, 1e-9, 'Sp'); near(m.over, 5, 1e-9, 'oversize');
  assert.strictEqual(m.zone, 'E'); assert.strictEqual(m.ok, true); }
{ const m = V.material({ p265: '92', p475: '58', p2: '41', p425: '27', LS: '6', cbr: '18' }); near(m.Gc, 29.58, 1e-9, 'Gc entered'); assert.strictEqual(m.ok, false); assert.strictEqual(m.checks.find((c) => c.k === 'cbr').ok, false); }
{ const m = V.material({ p265: '100', p475: '90', p2: '80', p425: '60', LS: '8' }); assert.strictEqual(m.zone, 'D'); assert.ok(/slippery/i.test(m.advice)); }
// log-linear interpolation
near(V.passAt({ 10: 60, 5: 40 }, Math.sqrt(50)), 50, 1e-9, 'log interpolation'); assert.strictEqual(V.passAt({ 10: 60 }, 20), null); assert.strictEqual(V.passAt({ 10: 100 }, 20), 100);
// Table 10.1 envelopes
{ const g = { 37.5: 100, 20: 97, 10: 80, 5: 60, 2: 45, 0.425: 30, 0.075: 20 }, m = V.material({ pass: g, LS: 5 });
  assert.strictEqual(m.env[1].ok, true); assert.strictEqual(m.env[2].ok, true);
  const c = V.material({ pass: { ...g, 20: 90 }, LS: 5 }); assert.strictEqual(c.env[1].ok, false); assert.deepStrictEqual(c.env[1].bad, [20]); assert.strictEqual(c.env[2].ok, true); }

// gravel loss, eqn 4.1: TA 50 thousand, RL 1.25 m, VC 3%, lateritic 0.94
{ const g = V.gravelLoss(50, 1.25, 3, 0.94); near(g, 0.94 * (2500 / 2550) * (4.2 + 4.6 + 3.5 * 1.5625 + 5.64), 1e-12, 'GLA'); near(g, 18.34, 0.01, 'GLA value'); }
near(V.gravelLoss(0, 1, 2, 1), 0, 1e-12, 'no traffic'); assert.strictEqual(V.fOf('quartzitic', 'lr673'), 1.1); assert.strictEqual(V.fOf('quartzitic'), 1.51); assert.strictEqual(V.fOf('sandstone', 'lr673'), 1.38);
// turnouts, Table 13.34 (6% and 8% read as 50 and 40 m)
assert.deepStrictEqual([1, 2, 4, 6, 8, 10, 12, 15].map(V.turnoutSpacing), [200, 200, 100, 50, 40, 25, 20, 20]); near(V.turnoutSpacing(5), 75, 1e-9, 'turnout 5%');

// design: thickness = minimum + loss over the interval, rounded up to 25 mm; life of an adopted thickness
{ const d = V.design({ adt: '100', growth: '0', rain: '1250', interval: '3', type: 'lateritic', fBasis: 'lr673', dmin: '100', width: '6', cf: '1.3', segments: [{ name: 'A', len: '2', grad: '3' }], tAdopt: '150' });
  const TA = 36.5, g = V.gravelLoss(TA, 1.25, 3, 0.94), s = d.sections[0];
  near(s.gl1, g, 1e-12, 'year 1'); near(s.total, 3 * g, 1e-9, 'three years'); assert.strictEqual(s.T, Math.ceil((100 + 3 * g) / 25) * 25); assert.strictEqual(s.layers, 1);
  near(s.life, 50 / g, 1e-9, 'life of 150 mm'); near(s.perKm.vol, (s.T / 1000) * 6000, 1e-9, 'm3 per km'); near(s.perKm.lossVol, (g / 1000) * 6000, 1e-9, 'annual loss per km');
  near(d.crown, 120, 1e-9, 'crown'); assert.strictEqual(d.tests.mdd, Math.ceil(12000 / 350)); assert.strictEqual(d.tests.cbrPi, Math.ceil(s.qty.vol / 150)); }
{ const d = V.design({ adt: '100', growth: '5', rain: '1500', interval: '2', dmin: '100', segments: [{ len: '1', grad: '0' }] }); const s = d.sections[0];
  near(s.gl[1], V.gravelLoss(36.5 * 1.05, 1.5, 0, 1.29), 1e-12, 'year 2 traffic grows'); assert.strictEqual(d.tests, null); }
{ const d = V.design(V.example()); assert.ok(d.ok); assert.deepStrictEqual(d.sections.map((x) => x.T), [225, 250, 275]); assert.ok(d.sections[2].warnings.length, 'steep section warned'); assert.ok(d.rate > 10 && d.rate < 30); }
assert.strictEqual(V.design({ adt: '100', segments: [{ len: '1' }] }).ok, false);

console.log('GRAVEL TESTS PASSED');
