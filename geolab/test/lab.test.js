// Laboratory strength and consolidation tests: hand-worked values and recovery of the parameters used to make the examples
const assert = require('assert');
const L = require('../src/lab.js');
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
const [oedEx, uuEx, cuEx, sbEx, ucsEx] = L.examples();

// Least squares
const fl = L.fitLine([[0, 1], [1, 3], [2, 5]]); near(fl.a, 1, 1e-12, 'a'); near(fl.b, 2, 1e-12, 'b');
near(L.fitLine([[1, 2], [2, 4]], true).b, 2, 1e-12, 'origin');
// Terzaghi: U = 50% at T = 0.197, 90% at T = 0.848
near(L.Uof(0.197), 0.5, 0.002, 'U50'); near(L.Uof(0.848), 0.9, 0.001, 'U90');

// Oedometer: voids ratios back from the gauge readings, mv by hand, cv from root time
{
  const o = L.oedometer(oedEx); assert.ok(o.ok, o.warnings.join());
  const V0 = Math.PI * 75 * 75 / 4 * 19 / 1000, e0 = 2.7 * V0 / 137.4 - 1; near(o.e0, e0, 1e-9, 'e0');
  near(o.stages[2].e, 0.627, 0.0006, 'e at 100 kPa');
  near(o.stages[2].mv, (0.637 - 0.627) / 1.637 / 50 * 1000, 0.005, 'mv 50-100');
  near(o.stages[2].t90, 19, 0.6, 't90 root time'); near(o.stages[2].cv, 0.112 * o.stages[2].Hbar ** 2 / o.stages[2].t90, 1e-9, 'cv');
  near(o.Cc, (0.570 - 0.522) / Math.log10(2), 0.003, 'Cc');
  assert.ok(o.pc > 50 && o.pc < 400, 'pc ' + o.pc);
  near(L.mvRange(o, 50, 100), o.stages[2].mv, 0.003, 'mv range on stages');
  assert.strictEqual(o.unload.length, 2);
  // entered t90 takes precedence; t50 gives cv = 0.026 H²/t50
  const o2 = L.oedometer({ ...oedEx, stages: oedEx.stages.map((s, i) => (i === 2 ? { ...s, readings: [], t50: '5' } : s)) });
  near(o2.stages[2].cv, 0.026 * o2.stages[2].Hbar ** 2 / 5, 1e-9, 'cv t50');
}
// Triaxial UU: cu = q/2 with area correction A = A0/(1 − εa)
{
  const t = L.triaxial(uuEx); assert.ok(t.ok);
  near(t.specs[0].fail.cu, 68, 0.3, 'UU cu 1'); near(t.cu, (136 + 144 + 140) / 6, 0.3, 'UU mean cu');
  const r = t.specs[0].rows[5]; near(r.A, Math.PI * 38 * 38 / 4 / (1 - 2 / 76), 1e-9, 'area correction');
}
// Triaxial CU: c' = 5 kPa, φ' = 26° recovered from the readings
{
  const t = L.triaxial(cuEx); assert.ok(t.ok, t.warnings.join());
  near(t.phi, 26, 0.3, "CU phi'"); near(t.c, 5, 1.5, "CU c'");
  near(t.specs[0].s3e0, 100, 1e-9, "σ'3 consolidation"); near(t.specs[0].fail.s3, 70, 0.6, "σ'3 at failure");
  assert.ok(t.specs[2].Af > 0, 'Skempton A');
}
// Envelope: two circles tangent to c' = 10, φ' = 30°
{
  const N = 3, c = 10, s1 = (s3) => s3 * N + 2 * c * Math.sqrt(N);
  const e = L.envelope([{ s3: 50, s1: s1(50) }, { s3: 150, s1: s1(150) }]); near(e.phi, 30, 1e-9, 'env phi'); near(e.c, 10, 1e-9, 'env c');
}
// Shear box: c' = 3 kPa, φ' = 32°
{
  const b = L.shearBox(sbEx); assert.ok(b.ok); near(b.phi, 32, 0.3, 'SB phi'); near(b.c, 3, 0.8, 'SB c');
  near(b.specs[0].peak.tau, 3 + 50 * Math.tan(32 * Math.PI / 180), 0.2, 'SB peak tau');
}
// UCS: qu = 132 kPa, cu = 66 kPa
{
  const u = L.ucs(ucsEx); assert.ok(u.ok); near(u.qu, 132, 0.3, 'qu'); near(u.cu, 66, 0.2, 'cu');
  const st = L.specimenState(200, 160, 100, 2.7); near(st.w, 25, 1e-9, 'w'); near(st.rho, 2, 1e-9, 'rho'); near(st.rd, 1.6, 1e-9, 'rd'); near(st.e, 2.7 / 1.6 - 1, 1e-9, 'e');
}
// Lab results feed the stratum parameters: entered > lab > SPT correlation
{
  const F = require('../src/found.js');
  const o = L.oedometer(oedEx), cu = L.triaxial(cuEx);
  const bh = { er: '60', diameter: '150', stickup: '1', waterStanding: '4.0', strata: [{ bottom: '1.0', soil: 'topsoil' }, { bottom: '5.0', soil: 'clay', pi: '22' }, { bottom: '8.0', soil: 'sand' }],
    tests: [{ depth: '2.5', type: 'SPT', b1: '3', b2: '3', b3: '3', b4: '3' }] };
  const lab = [{ id: 'OED-1', depth: 2.0, mvAt: (a, b) => L.mvRange(o, a, b), cv: o.stages[2].cv }, { id: 'TX-1', depth: 2.0, cu: 70 }, { id: 'TX-2', depth: 3.0, phi: cu.phi, c: cu.c }];
  const A = F.analyseBorehole(bh, { lab }), C = A.strata[1];
  assert.deepStrictEqual(C.from, { cu: 'lab', phi: 'lab', c: 'lab', mv: 'lab' });
  near(C.design.phi, 26, 0.3, 'lab phi into stratum'); near(C.design.cu, 70, 1e-9, 'lab cu');
  const sv = C.lab.mvTests[0].sv; near(C.design.mv, L.mvRange(o, sv, sv + 100), 1e-12, 'mv over sv0 to sv0+100');
  assert.ok(C.design.cv > 0);
  const B = F.analyseBorehole({ ...bh, strata: [bh.strata[0], { ...bh.strata[1], mv: '0.2' }, bh.strata[2]] }, { lab });
  assert.strictEqual(B.strata[1].from.mv, 'entered'); near(B.strata[1].design.mv, 0.2, 1e-12, 'entered wins');
  assert.strictEqual(F.analyseBorehole(bh).strata[1].from.cu, 'derived');
  assert.notStrictEqual(A.strata[2].from.phi, 'lab'); // no lab test in the sand
}
console.log('LAB TESTS PASSED');
