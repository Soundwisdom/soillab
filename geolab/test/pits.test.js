// Borrow pits: pit names, statistics, grouping, suitability, volumes
const assert = require('assert');
const P = require('../src/pits.js');
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

assert.strictEqual(P.pitKey('BP-3 / S-12', ''), 'BP-3'); assert.strictEqual(P.pitKey('S-20', 'Borrow pit BP 5, ch. 8+100'), 'BP-5'); assert.strictEqual(P.pitKey('S1', 'Borrow pit 7 near Ejisu'), 'BP-7'); assert.strictEqual(P.pitKey('TP1', 'km 3+200'), null);
{ const s = P.stats([10, 20, null, 30]); assert.strictEqual(s.n, 3); near(s.mean, 20, 1e-12, 'mean'); near(s.sd, 10, 1e-12, 'sd'); assert.strictEqual(P.stats([null]), null); }
const row = (id, location, cbr, pi, st) => ({ id, location, props: { cbr95: cbr, PI: pi }, comply: [{ layer: 'Subbase G60', status: st[0] }, { layer: 'Fill', status: st[1] }], uscs: 'GC' });
const rows = [row('BP-3 / S-1', '', 60, 8, ['PASS', 'PASS']), row('BP-3 / S-2', '', 45, 11, ['FAIL', 'PASS']), row('S-9', 'Borrow pit BP-5', 20, 18, ['FAIL', 'PASS']), row('TP-1', 'km 2', 12, 25, ['FAIL', 'FAIL'])];
{ const g = P.group(rows, {}, { 'BP-3': { area: '5000', depth: '1.5', over: '0.3' } });
  assert.deepStrictEqual(g.map((x) => x.key), ['BP-3', 'BP-5', 'Unassigned']);
  const b3 = g[0]; assert.strictEqual(b3.n, 2); near(b3.st.cbr95.mean, 52.5, 1e-12, 'mean CBR'); assert.strictEqual(b3.st.PI.max, 11);
  assert.strictEqual(b3.suit.find((s) => s.layer === 'Subbase G60').verdict, 'variable'); assert.strictEqual(b3.suit.find((s) => s.layer === 'Fill').verdict, 'suitable'); assert.deepStrictEqual(P.best(b3), ['Fill']);
  near(b3.vol.usable, 7500, 1e-9, 'usable volume'); near(b3.vol.over, 1500, 1e-9, 'overburden'); near(b3.vol.loose, 7500 * 1.25, 1e-9, 'loose'); near(b3.vol.ratio, 0.2, 1e-12, 'stripping ratio');
  assert.strictEqual(g[1].suit.find((s) => s.layer === 'Subbase G60').verdict, 'not suitable'); assert.strictEqual(g[1].vol, null); }
// assignment overrides the name; a lookup function can supply the pit data
{ const g = P.group(rows, { 'TP-1': 'BP-5' }, (k) => (k === 'BP-5' ? { area: '100', depth: '2' } : {})); assert.deepStrictEqual(g.map((x) => x.key), ['BP-3', 'BP-5']); assert.strictEqual(g[1].n, 2); near(g[1].vol.usable, 200, 1e-12, 'lookup'); }

// a layer with no failure but missing tests is incomplete, not "not suitable"
{ const r = (id, status) => ({ id, location: '', props: {}, comply: [{ layer: 'Subgrade', status }] }), v = (...st) => P.group(st.map((x, k) => r(`S${k}`, x)), Object.fromEntries(st.map((_, k) => [`S${k}`, 'BP-1'])), {})[0].suit[0].verdict;
  require('assert').deepStrictEqual([v('INCOMPLETE'), v('PARTIAL', 'PARTIAL'), v('PASS', 'INCOMPLETE'), v('FAIL', 'INCOMPLETE'), v('PASS', 'PASS'), v('PASS', 'FAIL')], ['incomplete', 'incomplete', 'incomplete', 'not suitable', 'suitable', 'variable']); }
console.log('PITS TESTS PASSED');
