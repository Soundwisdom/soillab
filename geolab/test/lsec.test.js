// Road long section: chainages, profile levels, cover, duplicates, quantities and drawing sheets
const assert = require('assert');
const L = require('../src/lsec.js');
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

// chainages
assert.strictEqual(L.parseChainage('2+350'), 2350); assert.strictEqual(L.parseChainage('km 12+005.5'), 12005.5); assert.strictEqual(L.parseChainage('2350'), 2350);
assert.strictEqual(L.parseChainage(''), null); assert.strictEqual(L.parseChainage('near the school'), null);
assert.deepStrictEqual(L.findChainages('Town section km 2+100 to 2+500, RHS'), [2100, 2500]); assert.deepStrictEqual(L.findChainages('Bridge over the Ofin tributary at km 4+120 (example)'), [4120]);
assert.deepStrictEqual(L.findChainages('no chainage here'), []);
assert.strictEqual(L.findSide('Town section km 2+100 to 2+500, RHS'), 'RHS'); assert.strictEqual(L.findSide('LHS and RHS'), 'both'); assert.strictEqual(L.findSide('left side'), 'LHS'); assert.strictEqual(L.findSide('kerb'), '');
assert.strictEqual(L.fmtChainage(4120), '4+120'); assert.strictEqual(L.fmtChainage(999.6), '1+000'); assert.strictEqual(L.fmtChainage(50), '0+050');

// profile and levels
const P = L.profile([{ ch: '1+100', ground: '101', road: '102' }, { ch: '1+000', ground: '100', road: '101.5' }, { ch: 'x', ground: '1' }, { ch: '1+200', ground: '99', road: '' }]);
assert.deepStrictEqual(P.map((r) => r.ch), [1000, 1100, 1200]);
near(L.levelAt(P, 1050, 'ground'), 100.5, 1e-9, 'ground interpolated'); near(L.levelAt(P, 1050, 'road'), 101.75, 1e-9, 'road interpolated');
assert.strictEqual(L.levelAt(P, 1100, 'road'), 102, 'road surveyed to 1+100'); assert.strictEqual(L.levelAt(P, 1150, 'road'), null, 'road only where surveyed'); assert.strictEqual(L.levelAt(P, 900, 'ground'), null);
near(L.lowestGround(P, 1050, 1250), 99, 1e-9, 'lowest ground in a window');
assert.deepStrictEqual(L.parseProfile('2+000, 112.4, 113.0\n2+100\t111.8\t112.6\nheader line\n2+200; 111.0'), [{ ch: '2+000', ground: '112.4', road: '113.0' }, { ch: '2+100', ground: '111.8', road: '112.6' }, { ch: '2+200', ground: '111.0', road: '' }]);

// a road with a culvert sheet design, a traced site at the same crossing, another site, a bridge and two drains
const ex = L.example();
const inp = { profile: ex.profile, minCover: '0.6',
  culverts: [{ ref: 'CUL-1', ch: 2350, shape: 'pipe', cells: 2, D: 0.9, L: 12, end: 'None', Q: 2.1, pass: true, source: 'sheet' },
    { ref: 'C-01', ch: 2350, shape: 'pipe', cells: 1, D: 1.2, L: 12, end: 'None', pass: true, source: 'site' },
    { ref: 'C-02', ch: 3900, shape: 'box', cells: 1, B: 1.5, D: 1.5, L: 14, end: 'CE-1 Class I riprap', pass: true, source: 'site' },
    { ref: 'C-03', ch: 4110, shape: 'pipe', cells: 1, D: 0.9, L: 12, pass: true, source: 'site' },
    { ref: 'C-04', ch: null, shape: 'pipe', cells: 1, D: 0.9, L: 12, source: 'site' }],
  bridges: [{ ref: 'BR-1', ch: 4120, length: 60, piers: 2, spans: 3, soffit: 106.0, road: 107.2, pass: true }],
  drains: [{ ref: 'SD-01', from: 2100, to: 2500, side: 'RHS', shape: 'rect', b: 0.6, depth: 0.6, lining: 'concrete', liningLabel: 'Concrete lined or U-drain', turnout: 200, pass: true, slope: 0.5 },
    { ref: 'SD-02', from: 3000, to: 3300, side: 'both', shape: 'trap', b: 0.5, depth: 0.6, z1: 2, z2: 2, lining: 'clay', liningLabel: 'unlined, stiff clay', turnout: 150, checkSpacing: 40, checkHeight: 0.2, pass: true, slope: 1.0 }] };
const r = L.build(inp);
assert.ok(r.ok);
assert.deepStrictEqual(r.culverts.map((c) => c.ref), ['CUL-1', 'C-02'], 'C-01 is the culvert sheet crossing, C-03 is inside the bridge, C-04 has no chainage');
assert.ok(r.dropped.some((t) => /C-01.*CUL-1/.test(t)) && r.dropped.some((t) => /C-03.*BR-1/.test(t)));
assert.ok(r.warnings.some((t) => /No chainage for C-04/.test(t)));
// levels at 2+350: invert at the stream bed 109.2, top 110.1, road 111.5 -> cover 1.4
const c1 = r.culverts[0]; near(c1.invert, 109.2, 1e-9, 'invert'); near(c1.road, 111.5, 1e-9, 'road'); near(c1.cover, 1.4, 1e-9, 'cover'); assert.strictEqual(c1.coverOk, true);
// 1.5 m box at 3+900: invert 107.9, top 109.4, road 109.8 -> cover 0.4 < 0.6
const c2 = r.culverts[1]; near(c2.cover, 0.4, 1e-9, 'box cover'); assert.strictEqual(c2.coverOk, false); assert.ok(r.warnings.some((t) => /C-02 at 3\+900: cover 0\.40/.test(t)));
// an entered invert wins over the profile
near(L.build({ ...inp, culverts: [{ ...inp.culverts[0], invert: '109.5' }] }).culverts[0].cover, 1.1, 1e-9, 'entered invert');
// bridge: span and bed level from the profile
const b = r.bridges[0]; assert.strictEqual(b.a, 4090); assert.strictEqual(b.z, 4150); near(b.bed, 99.0, 1e-9, 'bed level');
// drains: turn-outs and scour checks
const d1 = r.drains[0], d2 = r.drains[1]; assert.strictEqual(d1.length, 400); assert.strictEqual(d1.turnouts, 2); assert.strictEqual(d2.turnouts, 2); assert.strictEqual(d2.checks, 7);
assert.ok(!r.warnings.some((t) => /SD-01: designed/.test(t)), 'SD-01 gradient agrees with the profile');
// extent: the profile, which covers every structure
assert.deepStrictEqual(r.range, [2000, 4400]);

// quantities
const q = (re) => r.bill.find((x) => re.test(x.item));
assert.strictEqual(q(/^Pipe culvert barrel 900 mm/).qty, 24, '2 barrels × 12 m');
assert.strictEqual(q(/^Box culvert barrel 1.5 m span/).qty, 14);
assert.strictEqual(q(/^Headwall.*2-barrel 900 mm/).qty, 2); assert.strictEqual(q(/^Headwall.*single-barrel 1.5 × 1.5 m box/).qty, 2);
assert.strictEqual(q(/^Outlet protection: CE-1 Class I riprap/).qty, 1);
assert.strictEqual(q(/^U-drain 0.6 m wide × 0.6 m deep/).qty, 400);
assert.strictEqual(q(/^Trapezoidal drain/).qty, 600, 'both sides count twice');
assert.strictEqual(q(/^Turn-out/).qty, 2 + 4); assert.strictEqual(q(/^Scour check/).qty, 14);
assert.ok(q(/^Bridge, 60 m opening in 3 spans \(2 piers\), soffit not below 106.00/));

// failures and overlaps are reported
const f = L.build({ culverts: [{ ref: 'A', ch: 100, shape: 'pipe', cells: 1, D: 0.6, L: 10, pass: false, source: 'sheet' }],
  drains: [{ ref: 'D1', from: 0, to: 300, side: 'LHS', shape: 'rect', b: 0.6, depth: 0.6, pass: true }, { ref: 'D2', from: 250, to: 400, side: 'both', shape: 'rect', b: 0.6, depth: 0.6, pass: false }] });
assert.ok(f.warnings.some((t) => /A at 0\+100 .* not adequate/.test(t)));
assert.ok(f.warnings.some((t) => /D1 and D2 overlap on the LHS between 0\+250 and 0\+300/.test(t)));
assert.ok(f.warnings.some((t) => /D2 .* does not carry/.test(t)));
assert.strictEqual(f.culverts[0].cover, null, 'no profile: no cover');
assert.deepStrictEqual(f.range, [0, 450], 'no profile: padded to 50 m');
// an unsized site is placed but not measured
const u = L.build({ culverts: [{ ref: 'C-09', ch: 500, shape: 'pipe', cells: null, D: null, L: 12, source: 'site', pending: 'not sized yet: trace the catchment' }] });
assert.strictEqual(u.culverts[0].size, 'not sized yet: trace the catchment'); assert.strictEqual(u.bill.length, 0);
// nothing entered
const e = L.build({}); assert.ok(!e.ok); assert.strictEqual(e.range, null);

// drawing sheets
assert.deepStrictEqual(L.sheets([2000, 4400], [], { maxLen: 2000 }), [[2000, 4400]]);
assert.deepStrictEqual(L.sheets([0, 7300], [], { maxLen: 2000 }), [[0, 2000], [2000, 4000], [4000, 6000], [6000, 7300]]);
assert.deepStrictEqual(L.sheets([0, 6300], [], { maxLen: 2000 }), [[0, 2000], [2000, 4000], [4000, 6300]], 'short last sheet folded in');
assert.strictEqual(L.tickStep(2400, 800), 250);

console.log('LSEC TESTS PASSED');
