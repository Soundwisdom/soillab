// Slopes and embankments: Bishop / Fellenius against Taylor's charts and the infinite slope, Osterberg, consolidation, staged construction, RDG Table 6.9
const assert = require('assert');
const S = require('../src/slope.js');
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
const und = (n, depth, cuBase) => S.analyse({ H: '10', n: String(n), depth: String(depth), zw: '', layers: [{ top: '10', gamma: '20', undrained: true, cu: '20' }, ...(cuBase ? [{ top: String(-depth), gamma: '20', undrained: true, cu: String(cuBase) }] : [])] });

// Taylor (1948), φ = 0, firm base at the toe: β = 60°, Ns = 0.191 -> F = c / (Ns γ H)
near(und(1 / Math.tan(Math.PI / 3), 0, 5000).cases[0].r.F, 20 / (0.191 * 200), 0.01, 'Taylor 60°');
near(und(1, 0, 5000).cases[0].r.F, 20 / (0.17 * 200), 0.025, 'Taylor 45°');
// deep clay: base failure, Ns -> 0.181
near(und(2, 30, 5000).cases[0].r.F, 20 / (0.181 * 200), 0.015, 'Taylor deep');
// φ = 0: Bishop = Fellenius
{ const r = und(2, 0, 5000).cases[0].r; near(r.F, r.Ff, 1e-6, 'phi 0 Bishop = Fellenius'); }
// dry sand: shallow slips tend to the infinite slope tan φ / tan β
near(S.analyse({ H: '10', n: '2', depth: '0', zw: '', layers: [{ top: '10', gamma: '20', c: '0', phi: '35' }, { top: '0', gamma: '20', c: '500', phi: '45' }] }).cases[0].r.F, Math.tan(35 * Math.PI / 180) / 0.5, 0.01, 'infinite slope');

// one circle by hand: rigid block check of the column weights and pore pressure
{ const M = S.model({ H: '4', n: '1', zw: '1', layers: [{ top: '4', gamma: '18', gsat: '20' }] }); const c = M.column(0, 4); near(c.w, 20 * 1 + 18 * 3, 1e-12, 'column weight'); near(c.yg, (20 * 0.5 + 18 * 3 * 2.5) / 74, 1e-12, 'centroid'); }
// water lowers the drained factor of safety; surcharge and earthquake lower it too
{ const base = { H: '6', n: '2', depth: '4', layers: [{ top: '6', gamma: '19', gsat: '20', c: '8', phi: '28' }] };
  const dry = S.analyse({ ...base, zw: '' }).cases[0].r.F, wet = S.analyse({ ...base, zw: '3' }).cases[0].r.F, q = S.analyse({ ...base, zw: '', q: '20' }).cases[0].r.F, eq = S.analyse({ ...base, zw: '', kh: '0.1' }).cases[0].r.F;
  assert.ok(wet < dry && q < dry && eq < dry, 'water, surcharge and kh reduce F');
  const e7 = S.analyse({ ...base, zw: '', criteria: 'ec7' }); assert.strictEqual(e7.req.long, 1.0); assert.ok(e7.cases[0].r.F < dry / 1.2 && e7.cases[0].r.F > dry / 1.3, 'EC7 factored strengths'); }
// the example: short and long term cases
{ const a = S.analyse(S.example()); assert.ok(a.ok); assert.deepStrictEqual(a.cases.map((c) => c.cs), ['short', 'long']); near(a.cases[0].r.F, 1.35, 0.03, 'example short'); near(a.cases[1].r.F, 1.45, 0.03, 'example long'); }
assert.ok(S.analyse({ H: '6', n: '2', layers: [{ top: '6', gamma: '19' }] }).warnings.some((w) => /no strength/.test(w)));

// Osterberg: under a very wide embankment Δσ -> q; at depth it falls
near(S.osterberg(100, 5, 1000, 3), 100, 0.5, 'wide embankment'); assert.ok(S.osterberg(100, 10, 5, 20) < 60); near(S.osterberg(100, 10, 5, 0), 100, 1e-12, 'surface');
// consolidation: Tv and U
near(S.Tv(0.5), Math.PI / 16, 1e-12, 'Tv 50'); near(S.Tv(0.9), 0.848, 0.001, 'Tv 90'); near(S.Uof(S.Tv(0.9)), 0.9, 1e-6, 'U from Tv'); near(S.Uof(S.Tv(0.3)), 0.3, 1e-9, 'U low');
// settlement by mv: wide load, 4 m clay, mv 0.5, Δσ = 20 × 3 = 60 kPa -> 0.5/1000 × 60 × 4 = 0.12 m; t90 = 0.848 × 2² / 2
{ const s = S.settlement({ H: '3', n: '2', topWidth: '400', gFill: '20', zwDepth: '0', comp: [{ name: 'clay', top: '0', bottom: '4', gamma: '17', mv: '0.5', cv: '2', drain: 'two' }] });
  near(s.total, 0.12, 0.002, 'mv settlement'); near(s.t90, (0.848 * 4) / 2, 0.002, 't90'); near(s.at(s.t90), 0.9 * s.total, 0.002, '90% at t90'); }
// by Cc: σ'0 = 6.2 kPa mid, NC
{ const s = S.settlement({ H: '2', n: '2', topWidth: '400', gFill: '20', zwDepth: '0', comp: [{ top: '0', bottom: '2', gamma: '16', Cc: '0.5', e0: '1.2', cv: '1' }] });
  let ex = 0; for (let k = 0; k < 4; k++) { const z = 0.25 + k * 0.5, s0 = Math.max(1, (16 - 9.81) * z); ex += (0.5 * 0.5 * Math.log10((s0 + 40) / s0)) / 2.2; } near(s.total, ex, 0.002, 'Cc settlement'); }
// staged construction
{ const st = S.staged({ cu: '20', H: '6', gFill: '20', F: '1.3', U: '90', tU: '2' }); near(st.Hsafe, 5.14 * 20 / 26, 1e-9, 'safe height'); assert.ok(st.stages.length >= 2 && st.ok); near(st.stages[1].cu, 20 + 0.22 * 0.9 * 20 * st.stages[0].to, 1e-9, 'strength gain'); }
// Road Design Guide Table 6.9
assert.strictEqual(S.batter('fill', null, 0.8).n, 4); assert.strictEqual(S.batter('fill', null, 6).n, 2); assert.strictEqual(S.batter('cut', 'earth', 2).n, 2); assert.strictEqual(S.batter('cut', 'medium', 4).n, 1); assert.ok(S.batter('cut', 'earth', 6).bench);
// steepest batter search
{ const r = S.steepest(S.example()); assert.ok(r && r.n === 2.25); }

console.log('SLOPE TESTS PASSED');
