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
// checks: duplicates, cover, gradient, overlaps, missing chainages, quantities, sheets
{ const pts = L.profile([{ ch: '2+000', ground: '110', road: '111' }, { ch: '2+340', ground: '106.0', road: '108.0' }, { ch: '2+350', ground: '105.6', road: '107.9' }, { ch: '2+360', ground: '106.1', road: '108.0' }, { ch: '3+000', ground: '110', road: '112' }]);
  const items = [
    { kind: 'culvert', id: 'Culvert', ch: 2350, D: 0.9, cells: 2, L: '12', end: 'Riprap apron', pass: true },
    { kind: 'site', id: 'C-01', ch: 2355, D: 1.5, cells: 1, L: '12', pass: true },
    { kind: 'site', id: 'C-02', ch: 2700, D: 1.5, cells: 1, L: '10', invert: '109.0', pass: true },
    { kind: 'site', id: 'C-03', ch: null },
    { kind: 'drain', id: 'SD-01', ch: 2000, ch2: 2500, side: 'both', section: 'U-drain 0.6 m wide × 0.6 m deep', lining: 'concrete', slope: 0.5, turnout: 100, checkSpacing: 0, pass: true },
    { kind: 'drain', id: 'SD-02', ch: 2400, ch2: 2600, side: 'R', section: 'U-drain 0.9 m wide × 0.9 m deep', lining: 'concrete', slope: 1.0, pass: false, better: '1.2 × 1.2 m U-drain' },
    { kind: 'bridge', id: 'Bridge', ch: 2900, len: 40, piers: 1, soffit: 109.5, roadLevel: 111.0, pass: true }];
  const c = L.check(items, pts, { minCover: 0.6 });
  assert.deepStrictEqual(c.dropped.map((d) => d.id), ['C-01'], 'the traced site at the culvert sheet crossing is shown once');
  const cul = c.culverts.find((x) => x.id === 'Culvert'); assert.strictEqual(cul.invert, 105.6, 'invert from the lowest ground within 15 m'); assert.ok(Math.abs(cul.cover - (107.9 - 106.5)) < 1e-9); assert.strictEqual(cul.status, 'OK');
  const c2 = c.culverts.find((x) => x.id === 'C-02'); assert.strictEqual(c2.invert, 109); assert.strictEqual(c2.coverOk, false); assert.strictEqual(c2.status, 'COVER');
  assert.deepStrictEqual(c.lacking, ['C-03']);
  const sd1 = c.drains.find((d) => d.id === 'SD-01'); assert.strictEqual(sd1.length, 500); assert.strictEqual(sd1.turnouts, 5);
  assert.ok(c.warnings.some((w) => /SD-01 and SD-02 overlap on the RHS/.test(w)), 'overlap'); assert.ok(c.warnings.some((w) => /SD-02.*use 1.2 × 1.2 m U-drain/.test(w)), 'failing drain and the section that works');
  assert.ok(c.warnings.some((w) => /Bridge: the road level on the bridge sheet/.test(w)), 'bridge datum check');
  const q = (t) => c.bill.find((r) => r.item.startsWith(t));
  assert.strictEqual(q('Culvert barrel, 900').qty, 24, '2 barrels × 12 m'); assert.strictEqual(q('Headwall with wingwalls and apron, 2-barrel').qty, 2); assert.strictEqual(q('Outlet protection').qty, 1);
  assert.strictEqual(q('U-drain 0.6').qty, 1000, 'both sides count twice'); assert.strictEqual(q('Turn-out').qty, 10); assert.ok(q('Bridge, 40.0 m opening in 2 spans'));
  assert.deepStrictEqual(L.sheets(2000, 3000), [[2000, 3000]]); const sh = L.sheets(0, 7300); assert.strictEqual(sh[0][1], 2000); assert.strictEqual(sh[sh.length - 1][1], 7300); assert.ok(sh.length === 4);
  // gradient check
  const g = L.check([{ kind: 'drain', id: 'SD-09', ch: 2000, ch2: 3000, side: 'L', slope: 3.0, pass: true }], pts, {}); assert.ok(g.warnings.some((w) => /SD-09: designed at 3.00%/.test(w))); }
console.log('longsec tests passed');
