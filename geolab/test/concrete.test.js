// Concrete: GHA Section 18 and cl. 2.10 (Tables 2.4, 2.5, 2.10, 18.3, 18.5), BS EN 12390-3 strength, DoE mix design
const assert = require('assert');
const C = require('../src/concrete.js');
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

// specimens: 150 mm cube, 900 kN -> 40 N/mm²; density from mass / volume; cylinder area
{ const s = C.specimen({ load: '900', mass: '8100' }); near(s.f, 40, 1e-12, 'cube strength'); near(s.density, 8.1 / (0.15 ** 3), 1e-9, 'density');
  const c = C.specimen({ load: '530', mass: '' }, { shape: 'cyl', a: 150 }); near(c.f, 530000 / (Math.PI * 75 * 75), 1e-9, 'cylinder'); near(C.specimen({ load: '900', l: '149', w: '151' }).f, 900000 / (149 * 151), 1e-9, 'measured faces'); }
// sample: mean to 0.5 N/mm², range over 15% flagged
{ const s = C.sample({ specimens: [{ age: '28', load: '850' }, { age: '28', load: '862' }, { age: '7', load: '600' }] }); assert.strictEqual(s.f28, 38); near(s.ages[0].fRaw, 600000 / 22500, 1e-9, '7-day'); assert.strictEqual(s.wide28, false);
  const w = C.sample({ specimens: [{ age: '28', load: '850' }, { age: '28', load: '700' }] }); assert.strictEqual(w.wide28, true); assert.ok(w.warnings.length); }
// Table 2.4 initial production, fck 30: mean of 3 ≥ 34, individual ≥ 26
{ const c = C.conformity([38, 37, 39, 31.5, 38.5, 37.5].map((f, i) => ({ id: `S${i}`, f })), 30); assert.ok(c.pass); assert.strictEqual(c.mode, 'initial'); assert.strictEqual(c.meanReq, 34); assert.strictEqual(c.indReq, 26); }
// cl. 2.10.3: one low result with a good mean condemns that batch only; a low mean condemns the group
{ const c = C.conformity([40, 41, 25, 40, 40].map((f, i) => ({ id: `S${i}`, f })), 30); assert.deepStrictEqual(c.bad, ['S2']);
  const d = C.conformity([33, 33, 33].map((f, i) => ({ id: `S${i}`, f })), 30); assert.deepStrictEqual(d.bad.sort(), ['S0', 'S1', 'S2']);
  const e = C.conformity([40, 25, 25, 40].map((f, i) => ({ id: `S${i}`, f })), 30); assert.ok(e.bad.includes('S0') && e.bad.includes('S1') && e.bad.includes('S2')); }
// continuous production: more than 15 results, mean of 3 ≥ fck + 1.48 σ
{ const fs = [38, 36, 40, 37, 39, 35, 41, 38, 37, 36, 39, 40, 38, 37, 36, 39]; const c = C.conformity(fs.map((f, i) => ({ id: `S${i}`, f })), 30);
  assert.strictEqual(c.mode, 'continuous'); const m = fs.reduce((a, b) => a + b) / 16, sd = Math.sqrt(fs.reduce((a, x) => a + (x - m) ** 2, 0) / 15); near(c.meanReq, 30 + 1.48 * sd, 1e-9, 'continuous mean requirement'); }
// trial mixes, cl. 18.5.3
{ const t = C.trialMix([35, 34, 36, 33, 35, 34, 36, 35, 34], 30); assert.ok(t.ok && t.enough); assert.strictEqual(C.trialMix([35, 34, 25], 30).ok, false); }
// tables
assert.strictEqual(C.CLASSES['C30/37'].cube, 37); assert.strictEqual(C.CLASSES['C25/30'].wcB, 0.55); assert.strictEqual(C.CLASSES['C40/50'].cmin, 340);
assert.deepStrictEqual([30, 75, 120].map(C.slumpTol), [10, 20, 30]); assert.deepStrictEqual([20, 75, 120, 180, 230].map(C.slumpClass), ['S1', 'S2', 'S3', 'S4', 'S5']);
assert.strictEqual(C.currentMargin(25, 20), 7.5); assert.strictEqual(C.currentMargin(15, 60), 2.5); assert.strictEqual(C.currentMargin(25, 5), null);
assert.deepStrictEqual([15, 21, 70, 100, 150, 400].map(C.lotSamples), [4, 6, 9, 12, 14, 16]);
// DoE mix design: C25/30, crushed coarse, uncrushed sand, 20 mm, slump 75 -> W = 2/3 × 195 + 1/3 × 225 = 205
{ const d = C.mixDesign({ cls: 'C25/30', exposure: 'A', margin: 'gha', cement: 'opc', coarse: 'crushed', fine: 'uncrushed', size: '20', slump: '75', fines: '38', rd: '2.65', air: '1' });
  assert.strictEqual(d.target, 42); near(d.W, 205, 1e-9, 'free water'); near(d.wcEst, 0.5 + Math.log(49 / 42) / 2.6, 1e-12, 'w/c estimate'); near(d.Cm, 205 / d.wc, 1e-9, 'cement');
  near(d.A, (1000 - 205 - d.Cm / 3.15 - 10) * 2.65, 1e-9, 'aggregate'); near(d.fine, 0.38 * d.A, 1e-9, 'fine'); near(d.split[1].mass, (2 / 3) * (d.A - d.fine), 1e-9, '10-20 mm'); near(d.D, d.W + d.Cm + d.A, 1e-9, 'density');
  // w/c limited by Table 18.3 and cement raised to the minimum
  const l = C.mixDesign({ cls: 'C25/30', exposure: 'B', wc: '0.7', size: '40', slump: '20', coarse: 'uncrushed', fine: 'uncrushed' }); assert.ok(l.limited); assert.strictEqual(l.Cm, 280); near(l.W, 140, 1e-9, 'water 40 mm uncrushed'); near(l.wc, 0.5, 1e-9, 'w/c after the cement minimum');
  const k = C.mixDesign({ cls: 'C30/37', margin: 'ks', sd: '5', k: '1.64' }); near(k.margin, 8.2, 1e-9, 'k s margin'); }
// strength–w/c approximation is anchored at Table 2
near(C.strengthAt(0.5, 42), 42, 1e-12, 'Table 2 anchor'); near(C.wcFor(C.strengthAt(0.62, 49), 49), 0.62, 1e-12, 'inverse');
// trial batch with moisture: sand 4% moisture, 1% absorption
{ const d = C.mixDesign({ cls: 'C25/30', fines: '38' }), b = C.batch(d, '0.1', { fineMc: '4', fineAbs: '1' }); const dry = (d.fine * 0.1) / 1.01;
  near(b.fine, dry * 1.04, 1e-9, 'sand to weigh'); near(b.water, d.W * 0.1 - dry * 0.03, 1e-9, 'water reduced'); }
// example
{ const e = C.example(), S = e.samples.map((s) => C.sample(s)); const c = C.conformity(S.map((s) => ({ id: s.id, f: s.f28 })), 30); assert.ok(c.pass); assert.strictEqual(c.n, 6); }

console.log('CONCRETE TESTS PASSED');
