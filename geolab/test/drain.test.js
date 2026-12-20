// Drainage: Ghana Road Design Guide (2023) Appendix C intensities, Table 13.2, Rational / Modified Rational, Kirpich, culvert hydraulics
const assert = require('assert');
const D = require('../src/drain.js');
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

// Appendix C: I(Tc, Tr) = I(0.4, Tr) / (Tc + 0.6)^0.96 reproduces the station tables
near(D.intensity('Accra', 10, 1), 82.12, 0.02, 'Accra 10-year 1 h'); near(D.intensity('Abetifi', 25, 3), 32.43, 0.02, 'Abetifi 25-year 3 h'); near(D.intensity('Accra', 100, 0.4), 250.69, 1e-9, 'tabulated row');
near(D.intensity('Kumasi', 12.247, 1), (D.intensity('Kumasi', 10, 1) + D.intensity('Kumasi', 15, 1)) / 2, 0.05, 'log interpolation between 10 and 15 years');
assert.ok(Object.keys(D.STATIONS).length >= 70); assert.strictEqual(D.STATIONS.Akatsi.length, 8);
// Table 13.2
assert.deepStrictEqual(D.frequency('minor', 'D'), { design: 10, check: 25 }); assert.deepStrictEqual(D.frequency('major', 'A'), { design: 50, check: 100 }); assert.strictEqual(D.frequency('ford', 'A'), null);
// Kirpich (eq. 13.15)
near(D.kirpich(1000, 0.02), 0.0195 * 1000 ** 0.77 / 0.02 ** 0.385, 1e-12, 'Kirpich');
// Figure 13.2 weighted C: 0.495
{ const f = D.flood({ unit: 'm2', tc: '10', I: '100', areas: [{ A: String(5 * 150), C: '0.95' }, { A: String(1 * 150), C: '0.70' }, { A: '1500', C: '0.25' }] }); near(f.Cw, 0.495, 0.003, 'Figure 13.2 (printed 0.495, about 0.50)'); near(f.Q, (f.Cw * 100 * 0.0024) / 3.6, 1e-12, 'Q = CIA/3.6'); }
// Modified Rational above 1 km²
{ const f = D.flood({ unit: 'km2', tc: '60', I: '50', areas: [{ A: '4', C: '0.5' }] }); near(f.ARF, 1 - 0.04 * 1 * 2, 1e-12, 'ARF'); near(f.Q, (0.92 * 0.5 * 50 * 4) / 3.6, 1e-9, 'modified Q'); assert.ok(f.modified); }
// the Guide's worked example (cl. 13.6.14): 900 mm concrete pipe, square edge headwall, Q 1.56 per cell, L 15.6, So 0.0065, TW 0.96
{ const b = D.barrel({ inlet: 'rcpSquare', D: '0.9', L: '15.6', So: '0.65', TW: '0.96', Q: '1.56' });
  near(b.dc, 0.73, 0.02, 'critical depth (Guide 0.73)'); near(b.H, 0.53, 0.04, 'outlet head (Guide 0.53)'); near(b.HWo, 1.39, 0.04, 'outlet control HW (Guide 1.39)'); near(b.hwDi, 1.46, 0.1, 'inlet HW/D (Guide nomograph 1.46)'); }
// critical depth of a box: (q²/g)^(1/3)
near(D.critical('box', 2, 2, 4), Math.cbrt(4 / 9.81), 1e-9, 'box dc');
// circular section geometry: half full
{ const s = D.circ(1, 0.5); near(s.A, Math.PI / 8, 1e-9, 'half area'); near(s.T, 1, 1e-9, 'top width'); }
// culvert checks and sizing
{ const e = D.example(), f = D.flood(e), c = D.culvert({ ...e.culvert, Q: String(f.Q), cls: 'D' }); assert.ok(c.pass); assert.strictEqual(c.end, 'CE-1 Class I riprap');
  const one = D.culvert({ ...e.culvert, cells: '1', Q: String(f.Q), cls: 'D' }); assert.ok(!one.pass && one.warnings.some((w) => /1\.5/.test(w)));
  const s = D.sizeUp({ ...e.culvert, Q: String(f.Q), cls: 'D' }); assert.ok(s && s.r.pass && s.cells === 1 && s.D === 1.2);
  assert.ok(D.culvert({ ...e.culvert, D: '0.6', Q: '0.3', cls: 'B' }).warnings.some((w) => /minimum 1\.2/.test(w))); }
assert.deepStrictEqual([1, 2.5, 4, 5, 7].map(D.endTreatment).map((t) => t.split(' ')[0]), ['None', 'CE-1', 'CE-1', 'CE-1', 'Special']);

console.log('DRAIN TESTS PASSED');
