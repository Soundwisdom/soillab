// Boreholes and foundation design: checks against hand-worked values and published tables
const assert = require('assert');
const F = require('../src/found.js');
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

// SPT N (BS EN ISO 22476-3)
assert.strictEqual(F.sptN({ s1: 1, s2: 2, b1: 2, b2: 3, b3: 3, b4: 4 }).N, 12);
const ref = F.sptN({ b1: 10, b2: 15, b3: 25 }); // 50 blows in 225 mm
near(ref.extrap, 50 * 300 / 225, 1e-9, 'refusal extrapolated'); assert.strictEqual(ref.N, 50); assert.strictEqual(ref.reported, '50/225'); assert.ok(ref.refusal);
near(F.sptN({ n: 50, pen: 150 }).extrap, 100, 1e-9, 'direct with drive'); assert.strictEqual(F.sptN({ n: 50, pen: 150 }).N, 50);
near(F.sptN({ n: 20, pen: 200 }).N, 30, 1e-9, 'short drive below 50');
assert.strictEqual(F.sptN({}).N, null);

// Corrections: rod length (Annex A), hole diameter (Skempton 1986), energy
assert.strictEqual(F.rodFactor(2.5), 0.75); assert.strictEqual(F.rodFactor(5), 0.85); assert.strictEqual(F.rodFactor(8), 0.95); assert.strictEqual(F.rodFactor(12), 1.0);
near(F.n60(12, 3.0, { er: 70, diameter: 150, stickup: 1 }), 12 * 70 / 60 * 0.75 * 1.05, 1e-9, 'N60');
near(F.cn(50), Math.sqrt(2), 1e-9, 'CN'); assert.strictEqual(F.cn(10), 1.7);
near(F.drSand(15), 50, 1e-9, 'Dr'); // sqrt(15/60) = 0.5
near(F.phiSand(20, 'pht'), 27.1 + 6 - 0.216, 1e-9, 'phi PHT');
near(F.phiSand(20, 'hu'), 40, 1e-9, 'phi H&U'); // sqrt(400) + 20
near(F.f1(15), 6.5, 1e-9, 'f1'); near(F.f1(35), 4.55, 1e-9, 'f1 interp'); assert.strictEqual(F.f1(null), 5.0);
near(F.phiCrit(20), 42 - 12.5 * Math.log10(20), 1e-9, 'phi crit');

// Characteristic value: mean − 0.5 s
const cv = F.charValue([10, 12, 14]); near(cv.mean, 12, 1e-9, 'mean'); near(cv.sd, 2, 1e-9, 'sd'); near(cv.k, 11, 1e-9, 'char');
assert.strictEqual(F.charValue([10, 14]).k, 10); // fewer than 3: the lowest

// Stresses with a water table
const bh = { er: 60, diameter: 100, waterStanding: 2, strata: [{ bottom: 3, soil: 'clay', gamma: 18, gsat: 19.5 }, { bottom: 10, soil: 'sand', gamma: 18, gsat: 20 }] };
const st = F.strata(bh);
const s5 = F.stress(st, 5, 2); near(s5.sv, 36 + 19.5 + 40, 1e-9, 'sv'); near(s5.u, 9.81 * 3, 1e-9, 'u'); near(s5.se, 95.5 - 29.43, 1e-9, "s'v");

// EC7 Annex D bearing factors, phi' = 30°: Nq 18.40, Nc 30.14, Ngamma 20.09
const N30 = F.factorsN(30); near(N30.Nq, 18.401, 0.001, 'Nq'); near(N30.Nc, 30.140, 0.001, 'Nc'); near(N30.Ng, 20.093, 0.001, 'Ng');
// Undrained, square: (π+2) cu × 1.2 + q
const ur = F.undrainedR({ Bp: 2, Lp: 2, circle: false, H: 0, Ap: 4 }, 50, 27); near(ur.q, (Math.PI + 2) * 50 * 1.2 + 27, 1e-9, 'undrained');

// Boussinesq: Fadum corner factor m = n = 1 is 0.1752; centre of a square at z = B is 0.336; strip centre at z = B is 0.550
near(F.cornerI(1, 1), 0.1752, 0.0001, 'corner'); near(F.dSigma({ B: 2, L: 2 }, 1, 2), 0.336, 0.001, 'square centre');
near(F.dSigma({ B: 2, strip: true }, 1, 2), 0.5498, 0.0005, 'strip centre');
near(F.dSigma({ B: 2, circle: true }, 1, 1), 1 - 0.5 ** 1.5, 1e-9, 'circle centre');

// Burland & Burbidge: square B = 2 m, N = 20, q' = 150 kPa, 30 years static: s = q' B^0.7 (1.71/N^1.4) × 1.5
{
  const A = { tests: [{ depth: 2, N: 20, stratum: 0 }, { depth: 3, N: 20, stratum: 0 }], strata: [{ i: 0, top: 0, bottom: 20, kind: 'granular', soil: 'sand' }], zw: null, depth: 20 };
  const b = F.burland({ B: 2, L: 2, Df: 1 }, 150, 18, A, { years: 30 });
  near(b.Ic, 1.71 / 20 ** 1.4, 1e-12, 'Ic'); near(b.ft, 1.5, 1e-12, 'ft'); near(b.s, 150 * 2 ** 0.7 * (1.71 / 20 ** 1.4) * 1.5, 1e-9, 'B&B s');
  near(b.qLim, 25 / (2 ** 0.7 * b.Ic * 1.5), 1e-9, 'q for 25 mm');
  // a clay stratum 0.5 m below the base: thickness factor
  const A2 = { ...A, strata: [{ i: 0, top: 0, bottom: 1.5, kind: 'granular', soil: 'sand' }, { i: 1, top: 1.5, bottom: 20, kind: 'cohesive', soil: 'clay' }] };
  const b2 = F.burland({ B: 2, L: 2, Df: 1 }, 150, 18, A2, { years: 30 }); const z1 = 2 ** 0.763;
  near(b2.fl, (0.5 / z1) * (2 - 0.5 / z1), 1e-9, 'fl');
}

// Bored pile in clay, cu = 60 kPa: shaft α = 0.55 from 1.5 m to toe − D; base 9 cu (FHWA 1999)
{
  const clay = { strata: [{ bottom: 20, soil: 'clay', gamma: 18, gsat: 19, cu: 60, mv: 0.1 }], tests: [] };
  const A = F.analyseBorehole(clay);
  assert.strictEqual(A.strata[0].design.cu, 60);
  const p = F.pile({ type: 'bored', D: 0.6, head: 0, toe: 10, F: 2.5 }, A);
  near(p.Qs, 0.55 * 60 * Math.PI * 0.6 * (10 - 0.6 - 1.5), 1e-6, 'bored shaft');
  near(p.Qb, 9 * 60 * Math.PI * 0.36 / 4, 1e-6, 'bored base');
  near(p.Qa, Math.min(p.Qu / 2.5, p.Qs / 1.5 + p.Qb / 3), 1e-9, 'Qa');
  // driven: API alpha = 0.5 psi^-0.5 (psi <= 1), psi = cu / s'v
  const d = F.pile({ type: 'driven', D: 0.4, shape: 'square', head: 0, toe: 10 }, A);
  assert.ok(d.Qs > 0 && d.Qb > 0); near(d.Qb, 9 * 60 * 0.16, 1e-6, 'driven base');
  const curve = F.pileCurve({ type: 'bored', D: 0.6, head: 0, toe: 10 }, A); assert.ok(curve.length > 5 && curve[curve.length - 1].Qu > curve[0].Qu);
}
// Bored pile in sand: beta = 1.5 − 0.245 √z, base 57.5 N60
{
  const sand = { er: 60, diameter: 100, strata: [{ bottom: 20, soil: 'sand', gamma: 20, gsat: 20 }], tests: [{ depth: 5, n: 30 }, { depth: 8, n: 30 }, { depth: 11, n: 30 }] };
  const A = F.analyseBorehole(sand, { zw: null });
  // rods 6 m, 9 m, 12 m: λ = 0.85, 0.95, 1.0 -> N60 25.5, 28.5, 30; characteristic = mean − 0.5 s
  const v = [25.5, 28.5, 30], m = 28, sd = Math.sqrt(v.reduce((a, x) => a + (x - m) ** 2, 0) / 2);
  near(A.strata[0].design.N60, m - 0.5 * sd, 1e-9, 'N60 char');
  const p = F.pile({ type: 'bored', D: 0.6, head: 0, toe: 10 }, A);
  const exp = (() => { let q = 0; for (let z = 0.05; z < 10; z += 0.1) q += Math.min(200, Math.min(1.2, Math.max(0.25, 1.5 - 0.245 * Math.sqrt(z))) * 20 * z) * Math.PI * 0.6 * 0.1; return q; })();
  near(p.Qs, exp, 1, 'bored sand shaft'); near(p.qb, 57.5 * (m - 0.5 * sd), 1e-9, 'bored sand base');
}

// Shallow foundation: square pad on clay, global factor and EC7 DA1
{
  const B = { er: 60, waterStanding: '', strata: [{ bottom: 15, soil: 'clay', gamma: 18, gsat: 19, cu: 80, phi: 25, c: 0, mv: 0.15 }], tests: [] };
  const A = F.analyseBorehole(B);
  const r = F.shallow({ shape: 'square', B: 2, Df: 1, G: 400, Q: 150, method: 'global', F: 3, selfWeight: false }, A);
  assert.ok(r.ok); assert.deepStrictEqual(r.cases, ['undrained', 'drained']);
  const u = r.checks[0]; near(u.r.q, (Math.PI + 2) * 80 * 1.2 + 18, 1e-9, 'qult undrained');
  near(u.allow, (u.r.q - 18) / 3 + 18, 1e-9, 'allowable'); near(r.applied, 550 / 4, 1e-9, 'applied');
  const e = F.shallow({ shape: 'square', B: 2, Df: 1, G: 400, Q: 150, method: 'ec7', selfWeight: false }, A);
  assert.strictEqual(e.checks.length, 4);
  const c2u = e.checks.find((k) => /Combination 2, undrained/.test(k.name));
  near(c2u.Vd, 400 + 1.3 * 150, 1e-9, 'C2 Vd'); near(c2u.Rd, ((Math.PI + 2) * (80 / 1.4) * 1.2 + 18) * 4, 1e-9, 'C2 Rd');
  const set = F.settlement(r, A, { mu: 1 });
  assert.ok(set.ok && set.s > 0); near(set.qn, 550 / 4 - 18, 1e-9, 'net pressure');
  // strip: per metre run
  const sp = F.shallow({ shape: 'strip', B: 1, Df: 1, G: 150, Q: 50, method: 'global', selfWeight: false }, A); assert.ok(sp.ok); near(sp.applied, 200, 1e-9, 'strip applied');
  // eccentric load: B' = B − 2e
  const ec = F.shallow({ shape: 'square', B: 2, Df: 1, G: 400, Q: 0, eB: 0.2, method: 'global', selfWeight: false }, A); near(ec.geom.Ap, 1.6 * 2, 1e-9, "A'");
}
console.log('FOUNDATION TESTS PASSED');
