// Pavement design: AASHTO 1993 worked values and hand-worked traffic
const assert = require('assert');
const P = require('../src/pave.js');
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

// AASHTO 1993 Figure 3.1 worked example: W18 = 5 × 10^6, R = 95% (ZR −1.645), S0 = 0.35, MR = 5000 psi, ΔPSI = 1.9 → SN ≈ 5.0
near(P.solveSN(5e6, 5000, -1.645, 0.35, 1.9), 4.98, 0.05, 'AASHTO Fig 3.1 SN');
// and the equation is satisfied at the solution
{ const sn = P.solveSN(2e6, 9000, -1.282, 0.45, 2.2); near(P.log10W18(sn, 9000, -1.282, 0.45, 2.2), Math.log10(2e6), 1e-6, 'eq 3.1 inverse'); }
// layer moduli from coefficients: a2 = 0.14 → about 30,000 psi; a3 = 0.11 → about 15,000 psi (AASHTO Figs 2.6, 2.7)
near(P.baseModulus(0.14), 30000, 1500, 'E base'); near(P.subbaseModulus(0.11), 15000, 800, 'E subbase');
near(P.mrFromCbr(5), 7500, 1e-9, 'MR 1500 CBR'); near(P.mrFromCbr(5, 'mepdg'), 2555 * 5 ** 0.64, 1e-9, 'MR MEPDG');

// Equivalence factors: one 8.16 t axle = 1; 10 t axle = (10/8.16)^4.5
near(P.axleEsa([8.16]), 1, 1e-12, 'standard axle'); near(P.axleEsa(['10', '5']), (10 / 8.16) ** 4.5 + (5 / 8.16) ** 4.5, 1e-12, 'two axles');
// Traffic: 100 vehicles/day, EF 2, 5% growth, 2 years to opening, 10-year life, D 0.5, L 1
{
  const t = P.cumulativeEsa({ growth: '5', life: '10', toOpen: '2', dir: '0.5', lane: '1', classes: [{ name: 'HGV', aadt: '100', ef: '2' }] });
  const open = 100 * 1.05 ** 2, cum = 365 * open * 2 * ((1.05 ** 10 - 1) / 0.05) * 0.5;
  near(t.total, cum, 1e-6, 'cumulative ESA'); assert.strictEqual(t.cls, 'T2');
  const z = P.cumulativeEsa({ growth: '0', life: '10', classes: [{ name: 'x', aadt: '10', ef: '1' }] }); near(z.total, 365 * 10 * 10 * 0.5, 1e-9, 'no growth');
}
// survey factors fill classes with no entered factor
{
  const t = P.cumulativeEsa({ growth: '0', life: '1', dir: '1', classes: [{ name: 'a', aadt: '1', ef: '' }], survey: [{ cls: '0', axles: '8.16' }, { cls: '0', axles: '8.16, 8.16' }] });
  near(t.rows[0].ef, 1.5, 1e-12, 'mean survey EF'); near(t.total, 365 * 1.5, 1e-9, 'survey traffic');
}
// Classes
assert.strictEqual(P.roadClass(1100), 'B'); assert.strictEqual(P.roadClass(400), 'C'); assert.strictEqual(P.roadClass(10), 'F'); assert.strictEqual(P.roadClass(20000), 'above A');
assert.ok(P.design({ W18: '1e6', cbr: '8', wt: '0.8', layers: [{ type: 'ac' }, { type: 'g80' }] }).warnings.some((w) => /13\.9\.2/.test(w)));
assert.strictEqual(P.trafficClass(0.2), 'T1'); assert.strictEqual(P.trafficClass(1.5), 'T3'); assert.strictEqual(P.trafficClass(12), 'T7');
assert.strictEqual(P.subgradeClass(2), 'S1'); assert.strictEqual(P.subgradeClass(4), 'S2'); assert.strictEqual(P.subgradeClass(15), 'S5'); assert.strictEqual(P.subgradeClass(35), 'S6');

// Layered design: each interface protected, provided SN ≥ required, thicknesses at least the minimums
{
  const d = P.design({ W18: '2e6', cbr: '6', R: '90', S0: '0.45', p0: '4.2', pt: '2.0', layers: [{ type: 'ac' }, { type: 'g80' }, { type: 'g60' }] });
  assert.ok(d.ok && d.adequate, d.warnings.join());
  near(d.SN, P.solveSN(2e6, 9000, -1.282, 0.45, 2.2), 1e-9, 'total SN');
  assert.ok(d.SNp >= d.SN); d.layers.forEach((L) => { assert.ok(L.D >= L.min); assert.ok(L.snTop + 1e-9 >= L.reqAbove); });
  assert.strictEqual(d.layers[0].D % 5, 0); assert.strictEqual(d.layers[1].D % 25, 0);
  // the AC must carry SN1 over the base modulus; with D at the proposal minus one step it would not (unless minimum governs)
  const ac = d.layers[0]; if (ac.D > ac.min) assert.ok(((ac.D - 5) / 25.4) * 0.44 < ac.reqAbove);
  // an adopted thickness that is too thin is reported
  const thin = P.design({ W18: '2e6', cbr: '6', layers: [{ type: 'ac', D: '40' }, { type: 'g80', D: '150' }, { type: 'g60', D: '100' }] });
  assert.ok(!thin.adequate); assert.ok(thin.warnings.some((w) => /below the minimum/.test(w)));
  // surface dressing: non-structural, base carries the load
  const sd = P.design({ W18: '3e5', cbr: '8', layers: [{ type: 'sd' }, { type: 'g80' }, { type: 'g60' }] });
  assert.strictEqual(sd.layers[0].sn, 0); assert.ok(sd.warnings.some((w) => /surface dressing/i.test(w)));
}
// Example data runs
{
  const ex = P.example(), t = P.cumulativeEsa(ex.traffic); assert.ok(t.ok); assert.ok(t.msa > 0.3 && t.msa < 6, 'example msa ' + t.msa);
  const d = P.design({ ...ex.design, W18: t.total, cbr: '8' }); assert.ok(d.ok && d.adequate, d.warnings.join());
  const q = P.quantities(d.layers.map((L, k) => ({ ...L, width: ex.design.layers[k].width })), '1');
  near(q[1].vol, 12.3 * d.layers[1].D / 1000 * 1000, 1e-9, 'base volume per km'); near(q[0].tonnes, q[0].vol * 2.35, 1e-9, 'AC tonnes');
}
// TRL Road Note 31 (1993) catalogue: cells read from Charts 1–8
{
  const ts = (o) => o.layers.map((L) => L.code + (L.code === 'SD' ? '' : L.D) + (L.star ? '*' : '')).join(' ');
  assert.strictEqual(ts(P.orn31(1, 'T4', 'S4')), 'SD GB200 GS200', 'Chart 1 T4 S4');
  assert.strictEqual(ts(P.orn31(1, 'T1', 'S1')), 'SD GB150 GS175 GC300', 'Chart 1 T1 S1');
  assert.strictEqual(ts(P.orn31(1, 'T6', 'S3')), 'SD GB225 GS350*', 'Chart 1 T6 S3');
  assert.strictEqual(ts(P.orn31(2, 'T7', 'S1')), 'SD GB150 CB1125 CB2175 GC300', 'Chart 2 T7 S1');
  assert.strictEqual(ts(P.orn31(3, 'T5', 'S2')), 'FA50 GB175 GS275* GC200', 'Chart 3 T5 S2');
  assert.strictEqual(ts(P.orn31(4, 'T8', 'S6')), 'FA50 GB150 CB1150', 'Chart 4 T8 S6');
  assert.strictEqual(ts(P.orn31(5, 'T8', 'S3')), 'AC150 GB250 GS275', 'Chart 5 T8 S3');
  assert.strictEqual(ts(P.orn31(6, 'T6', 'S6')), 'AC100 GB100 CB2150', 'Chart 6 T6 S6');
  assert.strictEqual(ts(P.orn31(7, 'T4', 'S1')), 'SD RB150 GS200 GC350', 'Chart 7 T4 S1');
  assert.strictEqual(ts(P.orn31(8, 'T4', 'S4')), 'SD CM200 CS100 GC100', 'Chart 8 T4 S4');
  // coverage of each chart (columns)
  const cov = (c) => ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8'].filter((T) => ['S1', 'S2', 'S3', 'S4', 'S5', 'S6'].every((S) => P.orn31(c, T, S).ok)).join(' ');
  assert.deepStrictEqual([1, 2, 3, 4, 5, 6, 7, 8].map(cov), ['T1 T2 T3 T4 T5 T6', 'T1 T2 T3 T4 T5 T6 T7', 'T3 T4 T5 T6', 'T3 T4 T5 T6 T7 T8', 'T6 T7 T8', 'T6 T7 T8', 'T4 T5 T6 T7 T8', 'T1 T2 T3 T4 T5 T6']);
  assert.deepStrictEqual(P.ornCharts('T4', 'S4'), [1, 2, 3, 4, 7, 8]);
  // outside a chart, above T8, below S1
  const o5 = P.orn31(5, 'T2', 'S3'); assert.ok(!o5.ok && /Charts for T2 S3: 1, 2, 8/.test(o5.warnings[0]), o5.warnings[0]);
  assert.ok(/above 30 msa/.test(P.orn31(1, 'above T8', 'S3').warnings[0]));
  assert.ok(/below 2%/.test(P.orn31(1, 'T3', 'below S1').warnings[0]));
  // Table 10.1 roadbase by traffic
  assert.strictEqual(P.orn31(1, 'T5', 'S4').roadbase, 'GB1,A or GB1,B'); assert.strictEqual(P.orn31(1, 'T6', 'S4').roadbase, 'GB1,A'); assert.strictEqual(P.orn31(3, 'T4', 'S4').roadbase, 'GB1 or GB2');
  // Note 1 substitution: up to 100 mm, keep max(roadbase, 200), 25 : 32
  const s1 = P.orn31(1, 'T5', 'S1').subst; assert.deepStrictEqual([s1.cut, s1.gs, s1.fillExact, s1.fill], [100, 200, 128, 150]);
  const s2 = P.orn31(1, 'T4', 'S3').subst; assert.deepStrictEqual([s2.cut, s2.gs], [75, 200]);
  const s3 = P.orn31(5, 'T6', 'S1').subst; assert.deepStrictEqual([s3.cut, s3.gs, s3.fillExact], [25, 200, 32]);
  assert.strictEqual(P.orn31(2, 'T4', 'S1').subst, null, 'Chart 2 does not allow substitution');
  const o = P.orn31(1, 'T5', 'S1'); assert.strictEqual(o.layersSub.find((L) => L.code === 'GC').D, 300 + 150, 'fill added to the capping');
  const o3 = P.orn31(1, 'T4', 'S3'); assert.strictEqual(o3.layersSub.find((L) => L.code === 'GC').D, 100, 'selected fill added under the sub-base');
  // AASHTO check of a catalogue structure
  const k = P.orn31Check(P.orn31(3, 'T4', 'S4'), { W18: 2.5e6, cbr: 10, R: '90' });
  assert.ok(k.ok); near(k.SNp, 0.44 * 50 / 25.4 + 0.14 * 175 / 25.4 + 0.11 * 200 / 25.4, 1e-9, 'SN of Chart 3 T4 S4');
}
// ORN 31 Table 3.2: class from soil and water table depth (row at or above the depth)
{
  assert.strictEqual(P.ornTable32('sc20', '1.5').S, 'S3'); assert.strictEqual(P.ornTable32('sc20', '2').S, 'S4'); assert.strictEqual(P.ornTable32('heavy40', '5').S, 'S2');
  assert.strictEqual(P.ornTable32('sand', '0.5').cbr, 8); const sh = P.ornTable32('sand', '0.3'); assert.ok(sh.ok && sh.S === 'S4' && /shallower/.test(sh.warnings[0]));
  assert.ok(!P.ornTable32('sand', '').ok); assert.ok(!P.ornTable32('', '1').ok);
}
console.log('PAVEMENT TESTS PASSED');
