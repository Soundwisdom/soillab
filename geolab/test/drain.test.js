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

// Side drains (Manning; flow collected along the drain)
{
  const rect = D.openSection(1, 0, 0);
  near(D.manning(rect(0.5), 0.015, 0.01), 1.3228, 1e-4, 'Manning rectangle'); near(D.chNormal(rect, 1.3228, 0.015, 0.01, 5), 0.5, 1e-4, 'normal depth');
  near(D.openSection(0.5, 2, 2)(0.3).A, 0.33, 1e-12, 'trapezoid area');
  // rectangle 0.6 × 0.5 m, 0.1 m freeboard, concrete, 1%: capacity at 0.4 m = 0.24 × 0.1714^(2/3) × 0.1 / 0.015 = 0.4938 m³/s
  const a = D.sideDrain({ shape: 'rect', b: 0.6, depth: 0.5, minDepth: 0.5, freeboard: 0.1, slope: 1, lining: 'concrete', Q: 0.3 }, {});
  near(a.capacity, 0.4938, 1e-3, 'U-drain capacity'); assert.ok(a.pass, 'U-drain passes');
  assert.ok(!D.sideDrain({ shape: 'rect', b: 0.6, depth: 0.5, freeboard: 0.1, slope: 1, lining: 'concrete', Q: 0.6 }, {}).depthOk, 'U-drain overtops');
  // collected flow: Q = C I W L / 3.6e6 with I at inlet time + travel time from the Appendix C table (Kumasi, Table 13.2 side ditch class D = 5 years)
  const b = D.sideDrain({ shape: 'trap', b: 0.5, z1: 2, z2: 2, depth: 0.6, slope: 1, lining: 'clay', length: 300, width: 15, C: 0.7 }, { station: 'Kumasi', cls: 'D' });
  assert.strictEqual(b.Tr, 5); near(b.Q, 0.7 * b.I * 15 * 300 / 3.6e6, 1e-12, 'collected Q'); near(b.t, 10 + 300 / b.V / 60, 1e-4, 'travel time');
  near(b.I, D.intensity('Kumasi', 5, b.t / 60), 1e-6, 'intensity at t');
  // earth drain too fast: stable gradient gives vmax; scour checks at h / (S − S stable)
  const c = D.sideDrain({ shape: 'trap', b: 0.5, z1: 2, z2: 2, depth: 0.6, slope: 4, lining: 'sandy', Q: 0.3 }, {});
  assert.ok(!c.vOk); const sec = D.openSection(0.5, 2, 2), y = D.chNormal(sec, 0.3, 0.025, c.sStable, 5);
  near(0.3 / sec(y).A, 0.5, 1e-3, 'stable gradient velocity'); near(c.checkSpacing, 0.2 / (0.04 - c.sStable), 1e-9, 'scour check spacing');
  assert.deepStrictEqual([1, 2, 3, 5].map(D.turnoutSpacing), [200, 200, 150, 100]);
  // U-drain minimum depth and standard sections
  const u = D.sideDrain({ shape: 'rect', b: 0.45, depth: 0.45, freeboard: 0.15, slope: 0.5, lining: 'concrete', Q: 2.5 }, {});
  assert.ok(u.warnings.some((x) => /0.6 m minimum/.test(x)), 'minimum depth'); assert.ok(u.sizes.every((x) => x.depth >= 0.6));
  assert.deepStrictEqual([u.best.b, u.best.depth], [1.2, 1.2], 'smallest section for 2.5 m³/s at 0.5%');
  assert.ok(u.sizes.slice(0, u.sizes.indexOf(u.best)).every((x) => !x.ok), 'no smaller section passes');
}

// Appendix C station positions and the nearest station
{ assert.strictEqual(Object.keys(D.STATION_LL).length, Object.keys(D.STATIONS).length, 'a position for every station');
  for (const [k, [la, lo]] of Object.entries(D.STATION_LL)) assert.ok(la > 4.5 && la < 11.3 && lo > -3.4 && lo < 1.3, `${k} inside Ghana`);
  near(D.STATION_LL.Abetifi[0], 6 + 40 / 60 + 16.57 / 3600, 1e-4, 'Abetifi latitude (C-1)'); near(D.STATION_LL.Abetifi[1], -(44 / 60 + 46.15 / 3600), 1e-4, 'Abetifi longitude, west');
  const n = D.nearestStations(6.6990, -1.6007, 3); assert.strictEqual(n[0].name, 'Kumasi'); assert.ok(n[0].km < 10 && n[1].km >= n[0].km);
  assert.strictEqual(D.nearestStations(5.60, -0.19, 1)[0].name, 'Accra'); assert.deepStrictEqual(D.nearestStations('', '', 1), []); }
// NRCS curve number method: the Guide's Example 13.1 (6.1 km², CN 78, P 150 mm, tc 0.8 h, type II) gives 96 m³/s
{ const r = D.nrcsPeak({ A: 6.1, CN: 78, P: 150, tc: 0.8, pond: 0 }); near(r.S, 72, 0.5, 'S (Example 13.1: 72 mm)'); near(r.Q, 89, 0.5, 'runoff depth (89 mm)'); near(r.qu, 0.176, 0.002, 'unit peak (0.176)'); near(r.Qp, 96, 1.0, 'peak (96 m³/s)');
  near(D.arcAdjust(78, 'III'), 23 * 78 / (10 + 0.13 * 78), 1e-12, 'ARC III'); assert.strictEqual(D.CN_COVERS.commercial[1][2], 94, 'commercial on soil C (eq. 13.28 example)');
  near(D.nrcsPeak({ A: 1, CN: 80, P: 100, tc: 1, pond: 1.0 }).Fp, 0.87, 1e-12, 'Fp Table 13.18'); }
// log-Pearson type III: the Guide's Example 13.2 (24 annual peaks, Han-Lawra road): Q2 61.76, Q10 140.61, Q50 260.05, Q100 330.42 m³/s
{ const pk = [64.8, 41.6, 62.9, 84.1, 85.5, 34.3, 70.5, 89.8, 91.2, 49.8, 249.2, 234.5, 37.1, 70.8, 55.5, 60.6, 122.9, 86.6, 50.4, 39.1, 27.8, 29.4, 44.7, 102.8];
  const l = D.lp3(pk); near(l.sd, 0.24561057, 1e-6, 'standard deviation'); near(l.Cs, 0.73085919, 1e-6, 'skew');
  near(l.Q(2), 61.76, 0.1, 'Q2'); near(l.Q(10), 140.61, 0.1, 'Q10'); near(l.Q(50), 260.05, 0.1, 'Q50'); near(l.Q(100), 330.42, 0.2, 'Q100');
  near(D.lp3K(0, 100), 2.32635, 1e-5, 'K normal at 1%'); near(D.lp3K(1.0, 100), 3.02256, 1e-5, 'K skew 1.0 at 1%');
  // choice of method by size, and the gauge record when long enough
  const big = { station: 'Kumasi', cls: 'D', kind: 'major', unit: 'km2', L: '7200', S: '0.86', areas: [{ A: '17', type: 'residential' }], soil: 'B' };
  const m = D.floodMethods(big); assert.strictEqual(m.pick, 'nrcs'); assert.ok(m.rows.length === 2 && m.Q === m.rows[1].Q);
  assert.strictEqual(D.floodMethods({ ...big, areas: [{ A: '0.8', type: 'farm' }] }).pick, 'rational');
  const g = D.floodMethods({ ...big, peaks: pk.join(' '), gaugeA: '17' }); assert.strictEqual(g.pick, 'gauge'); near(g.Q, l.Q(g.base.Tr), 1e-9, 'gauge at the site');
  const tr = D.floodMethods({ ...big, peaks: pk.join(' '), gaugeA: '20' }); near(tr.Q, l.Q(tr.base.Tr) * Math.sqrt(17 / 20), 1e-9, 'transposition (eq. 13.44)');
  assert.strictEqual(D.floodMethods({ ...big, method: 'rational' }).pick, 'rational'); }
console.log('DRAIN TESTS PASSED');
