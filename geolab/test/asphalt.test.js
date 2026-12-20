// Asphalt mix design: MS-2 (7th ed.) worked volumetrics, GHA 2007 Section 17 tables and the Marshall analysis
const assert = require('assert');
const A = require('../src/asphalt.js');
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

// Table 17.6 / MS-2 Table 7.3 minimum VMA, with interpolation in size and air voids
near(A.vmaMin(12.5, 4), 14.0, 1e-9, 'VMA 12.5 mm 4%'); near(A.vmaMin(19, 3), 12.0, 1e-9, 'VMA 19 mm 3%'); near(A.vmaMin(19, 4.5), 13.5, 1e-9, 'VMA 19 mm 4.5%');
near(A.vmaMin(14, 4), 14.0 - (1.5 / 6.5) * 1.0, 1e-9, 'VMA 14 mm interpolated');
// MS-2 Table 7.1 correlation ratios; Table 7.4 for 152.4 mm moulds
assert.strictEqual(A.corrRatio(515), 1.0); assert.strictEqual(A.corrRatio(480), 1.14); assert.strictEqual(A.corrRatio(625), 0.76); assert.strictEqual(A.corrRatio(150), null);
assert.strictEqual(A.corrRatio(1740, '6'), 1.0); assert.strictEqual(A.corrRatio(1850, '6'), 0.9);
// specimen: Gmb = A / (B − C), ring factor and ratio
{ const s = A.specimen({ A: '1200', B: '1205', C: '690', stab: '500', flow: '3' }, '0.02'); near(s.gmb, 1200 / 515, 1e-12, 'Gmb'); near(s.stab, 10, 1e-9, 'stability 500 × 0.02 × 1.00'); near(s.abs, 100 * 5 / 515, 1e-12, 'water absorbed'); }

// MS-2 chapter 5 worked example (Table 5.1): Gsb 2.700, Gb 1.030, Pb 5.3, Gmb 2.442, Gmm 2.535
// → Gse 2.761, Gmm at 5.8% 2.516, Pa 3.7, VMA 14.3, VFA 74.1, Pba 0.8, Pbe 4.5
{
  const pile = { name: 'blend', pct: '100', gsb: '2.700', gsa: '2.800', pass: { 20: '100', 14: '95', 10: '80', 6.3: '65', 4: '54', 2: '40', 1: '30', 0.425: '19', 0.3: '16', 0.15: '11', 0.075: '7' } };
  const sp = (gmb) => { const Am = 1222; return { A: String(Am), B: '1224', C: String(1224 - Am / gmb), stab: '10', flow: '3' }; };
  const d = A.design({ mix: 'I-WC14', gb: '1.030', piles: [pile], sets: [{ pb: '4.8', specimens: [sp(2.425)] }, { pb: '5.3', gmm: '2.535', specimens: [sp(2.442), sp(2.442), sp(2.442)] }, { pb: '5.8', specimens: [sp(2.450)] }] });
  assert.ok(d.ok, d.warnings.join());
  near(d.gse, 2.761, 0.0005, 'Gse (Eq. 5.12)'); near(d.pba, 0.843, 0.005, 'Pba (Eq. 5.28: 0.843, printed as 0.8)');
  const s = d.sets.find((x) => x.pb === 5.3), s2 = d.sets.find((x) => x.pb === 5.8);
  near(s.gmm, 2.535, 0.0005, 'Gmm 5.3%'); near(s2.gmm, 2.516, 0.0005, 'Gmm 5.8% (Eq. 5.15b)');
  near(s.va, 3.7, 0.05, 'Pa (Eq. 5.18)'); near(s.vma, 14.3, 0.05, 'VMA (Eq. 5.21)'); near(s.vfa, 74.1, 0.4, 'VFA (Eq. 5.25, from rounded VMA 14.3 and Pa 3.7)'); near(s.pbe, 4.5, 0.03, 'Pbe (Eq. 5.31)');
}

// blending: combined grading and harmonic Gsb
{
  const b = A.blend([{ pct: '60', gsb: '2.70', pass: { 10: '100', 4: '20', 0.075: '1' } }, { pct: '40', gsb: '2.60', pass: { 10: '100', 4: '90', 0.075: '10' } }]);
  near(b.pass[4], 0.6 * 20 + 0.4 * 90, 1e-9, 'combined 4 mm'); near(b.pass[0.075], 0.6 + 4, 1e-9, 'combined 0.075'); near(b.gsb, 100 / (60 / 2.7 + 40 / 2.6), 1e-12, 'combined Gsb');
  assert.strictEqual(b.pass[20], 100, 'sieves above the top pass 100%');
  assert.strictEqual(A.nmpsOf({ 20: 100, 14: 95, 10: 80, 6.3: 60 }), 14, 'NMPS one size above the first sieve retaining > 10%');
  const w = A.blend([{ pct: '98', gsb: '2.7', pass: { 4: '50' } }, { pct: '2', active: true, gsb: '2.3', pass: { 0.075: '85' } }]).warnings; assert.ok(w.some((x) => /17\.3\.2/.test(x)), 'active filler over 1%');
}

// GHA tables present and consistent
assert.deepStrictEqual(A.MIXES['I-WC14'].env[0.075], [5, 10]); assert.deepStrictEqual(A.MIXES['I-BC20'].env[28], [100, 100]); assert.deepStrictEqual(A.MIXES['DBM40'].env[37.5], [90, 100]);
assert.deepStrictEqual(A.MIXES['II-WC10'].crit.flow, [3, 5]); assert.deepStrictEqual(A.MIXES['I-WC10'].crit.stab, [9, 18]); assert.deepStrictEqual(A.MIXES['DBM30'].crit.va, [4, 8]);
Object.values(A.MIXES).forEach((m) => Object.values(m.env).forEach(([lo, hi]) => assert.ok(lo <= hi, m.name)));

// example: full design
{
  const ex = A.example(), d = A.design(ex);
  assert.ok(d.ok && d.opt !== null, d.warnings.join()); assert.ok(d.env.ok, 'example grading within Table 17.3');
  near(d.res.va, 4.0, 1e-6, 'optimum at 4% air voids'); assert.ok(d.opt > 5 && d.opt < 5.5, 'optimum ' + d.opt); assert.ok(d.pass, 'example meets GHA');
  assert.ok(d.okRange[0] <= d.opt && d.okRange[1] >= d.opt, 'optimum within the acceptable range');
  near(d.targets.byGmm, 0.93 * d.res.gmm, 1e-12, 'field target (97 − 4)% of Gmm');
  const avg = A.design({ ...ex, method: 'avg' }); near(avg.opt, (avg.pbVa + avg.pbStab + avg.pbGmb) / 3, 1e-12, 'average method');
  // MS-2 heavy-traffic criteria: stability has no upper limit, flow 2–3.5 mm
  const h = A.design({ ...ex, criteria: 'ms2H' }); assert.strictEqual(h.crit.stab[1], Infinity); assert.ok(h.checks.find((c) => c.k === 'flow').lim === '2–3.5 mm');
  // 6-inch moulds scale stability and flow
  const six = A.design({ ...ex, mould: '6' }); near(six.crit.stab[0], 9 * 2.25, 1e-9, 'stability × 2.25'); near(six.crit.flow[1], 6, 1e-9, 'flow × 1.5');
  // auto blend keeps the active filler at ≤ 1% and sums to 100
  const p = A.autoBlend(ex.piles, d.mix.env); near(p.reduce((s, x) => s + x, 0), 100, 1e-9, 'auto blend sums to 100'); assert.ok(p[3] <= 1, 'filler fixed');
  // fewer than three binder contents
  assert.ok(!A.design({ ...ex, sets: ex.sets.slice(0, 2) }).ok);
}
console.log('ASPHALT TESTS PASSED');
