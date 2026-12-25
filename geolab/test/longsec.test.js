// Road long section helpers: chainages, label rows, profile
const assert = require('assert');
const L = require('../src/longsec.js');
assert.strictEqual(L.parseCh('km 2+350, stream crossing'), 2350); assert.strictEqual(L.parseCh('2+350.5'), 2350.5); assert.strictEqual(L.parseCh('4120'), 4120); assert.strictEqual(L.parseCh('3 km'), 3000);
assert.strictEqual(L.parseCh('Bridge over the river'), null); assert.strictEqual(L.parseCh(''), null);
assert.deepStrictEqual(L.parseChs('Town section km 2+100 to 2+500, RHS'), [2100, 2500]);
assert.strictEqual(L.sideOf('km 2+100 to 2+500, RHS'), 'R'); assert.strictEqual(L.sideOf('LHS'), 'L'); assert.strictEqual(L.sideOf('both sides'), 'both'); assert.strictEqual(L.sideOf('ditch'), '');
assert.strictEqual(L.fmtCh(2350), '2+350'); assert.strictEqual(L.fmtCh(45), '0+045'); assert.strictEqual(L.fmtCh(12005.4, 1), '12+005.4');
assert.strictEqual(L.tickStep(5000), 500); assert.strictEqual(L.tickStep(1200), 100);
// labels: overlapping ones go to new rows, separate ones share row 0
{ const r = L.labelRows([{ x: 100, w: 80 }, { x: 130, w: 80 }, { x: 400, w: 80 }, { x: 160, w: 40 }]); assert.strictEqual(r[0], 0); assert.strictEqual(r[2], 0); assert.ok(r[1] > 0 && r[3] > 0 && r[1] !== r[3]); }
// profile
{ const p = L.profile(L.parseProfile('2+000, 250.1, 251.0\n2+500 247.5 249.0\n2+250;248;')); assert.deepStrictEqual(p.map((x) => x.ch), [2000, 2250, 2500]);
  assert.strictEqual(L.levelAt(p, 'road', 2250), 250); assert.strictEqual(L.levelAt(p, 'ground', 2250), 248); assert.strictEqual(L.levelAt(p, 'road', 1000), 251); }
console.log('longsec tests passed');
