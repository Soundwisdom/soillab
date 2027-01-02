const G = require('../src/core.js'); const S = require('../src/sample.js');
const assert = require('assert'); const near = (a, b, tol, msg) => assert(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
// 1. moisture & density basics
near(G.moistureFromTin(30, 250, 230), 10, 1e-9, 'moisture');
near(G.dryDensity(G.bulkDensity(6720, 4520, 1000), 10), 2.0, 1e-9, 'dry density');
// 2. ZAV: Gs 2.65, w 10% -> 1/(1/2.65+0.1)=2.0948
near(G.airVoidsDensity(10, 2.65, 0), 2.0948, 1e-4, 'ZAV');
// 3. polyfit recovers exact parabola, peak at w=10, d=2.0
const xs=[6,8,10,12,14], ys=xs.map(x=>2.0-0.002*(x-10)**2);
const c = G.polyfit(xs, ys, 2); near(G.polyval(c,10), 2.0, 1e-9, 'poly');
const comp = G.analyseCompaction({ mouldMass: 0, mouldVol: 1000, Gs: 2.9, fitOrder: 2,
  points: xs.map((w,i)=>({ mouldSoil: ys[i]*(1+w/100)*1000, tin:0, tinWet:100+w, tinDry:100 }))});
near(comp.mdd, 2.0, 1e-4, 'MDD'); near(comp.omc, 10, 0.02, 'OMC');
// 4. CBR: linear curve, no correction, BS: 13.2 kN at 2.5 => 100%
const lin = G.analyseCbrFace([1,2,2.5,3,4,5].map(p=>({pen:p, force:13.2*p/2.5})), 'BS', true);
near(lin.corr.shift, 0, 1e-9, 'no shift'); near(lin.vals[0].cbr, 100, 1e-9, 'CBR2.5'); near(lin.vals[1].cbr, 132, 1e-9, 'CBR5 governs');
// 5. concave-up curve: shift should be 0.5 mm for the sample shape
const sp = S.cbr.specimens[0]; const top = G.analyseCbrFace(sp.readings.map(r=>({pen:r.pen, force:r.top})), 'BS', true);
near(top.corr.shift, 0.5, 1e-6, 'origin shift');
near(top.vals[0].cbr, 11*1.12/13.2*100, 1e-6, 'corrected CBR');
// 6. full sample run
const compS = G.analyseCompaction(S.compaction);
console.log('Sample MDD', compS.mdd.toFixed(3), 'OMC', compS.omc.toFixed(2), 'R2', compS.r2.toFixed(4), compS.warnings);
const specs = S.cbr.specimens.map(s=>G.analyseCbrSpecimen(s,'BS',compS.mdd));
specs.forEach(s=>console.log(s.label, s.dry.toFixed(3), s.rel.toFixed(1)+'%', 'CBR', s.cbr.toFixed(1), 'swell', s.swell.toFixed(2), s.warnings));
console.log('CBR@98', G.cbrAtCompaction(specs, 98));
const crit=[{layer:'Subbase',minCbr:30,atPct:95,maxSwell:1,maxLL:30,maxPI:12},{layer:'Base',minCbr:80,atPct:98,maxSwell:0.5,maxLL:25,maxPI:10}];
console.log(JSON.stringify(G.checkCompliance(crit, specs, {LL:28, PI:10}).map(r=>[r.layer,r.status,r.checks.map(k=>k.name+':'+(k.value==null?'-':k.value.toFixed(1))+(k.pass?'✓':'✗'))])));
// 7. limits not set, and field RC
const gha=[{layer:'Fill',atPct:93,minCbr:''},{layer:'Base',atPct:98,minCbr:80}];
const cg=G.checkCompliance([{layer:'Fill',atPct:93,cbrPct:93,minCbr:''},gha[1]], specs, {LL:28, PI:10}); assert.strictEqual(cg[0].status,'NOLIMIT');
assert.strictEqual(G.checkCompliance([{layer:'Fill',atPct:93,maxLL:65}], specs, {LL:28}).map(r=>r.status)[0],'PASS'); // RC alone does not ask for a CBR assert.strictEqual(cg[1].status,'FAIL');
const fr=G.fieldCompaction([{layer:1,bulk:2.2,w:5}], 2.1, gha); near(fr[0].rc, 2.2/1.05/2.1*100, 1e-9,'RC'); assert.strictEqual(fr[0].pass, true);
// 8. grading
const gr = G.analyseGrading(S.grading);
near(gr.passingAt(2), 44, 1e-6, 'P2'); near(gr.passingAt(0.063), 17, 1e-6, 'P063');
near(gr.passingAt(Math.sqrt(2*1.18)), (44+39)/2, 1e-6, 'log interp midpoint');
near(gr.sizeAt(44), 2, 1e-9, 'sizeAt'); assert.strictEqual(gr.sizeAt(10), null);
console.log('grading', gr.fractions, 'D60', gr.D.D60.toFixed(2), 'GM', gr.GM.toFixed(2), 'P075', gr.key.p075.toFixed(1));
// 9. limits
const lm = G.analyseLimits(S.limits);
assert.strictEqual(lm.LL, 28); assert.strictEqual(lm.PL, 21); assert.strictEqual(lm.PI, 7); near(lm.LS, 5, 1e-9, 'LS');
const cas = G.analyseLimits({ method:'casagrande', llPoints:[[18,42],[25,40],[33,38.4]].map(([x,w])=>({x, tin:0, tinWet:100+w, tinDry:100})), plPoints:[{tin:0,tinWet:122,tinDry:100}] });
assert.strictEqual(cas.LL, 40); assert.strictEqual(cas.PI, 18);
// 10. classification
assert.strictEqual(G.classifyUSCS(gr, lm).symbol, 'GC-GM'); // PI 7 on the CL-ML band
assert.strictEqual(G.classifyUSCS(gr, {LL:28, PI:10}).symbol, 'GC');
const aa = G.classifyAASHTO(gr, lm); assert.strictEqual(aa.group, 'A-2-4'); assert.strictEqual(aa.GI, 0);
assert.strictEqual(G.bsPlasticity(lm).symbol, 'CL');
assert.strictEqual(G.fineGroup(60, 40), 'CH'); assert.strictEqual(G.fineGroup(60, 20), 'MH'); assert.strictEqual(G.fineGroup(25, 5), 'CL-ML');
// AASHTO textbook check (Das): F=58, LL=30, PI=10 -> A-4, GI = (58-35)(0.2+0)+0.01(58-15)(0) = 4.6 -> 5
const mk = (p10,p40,p200)=>({ok:true,key:{p2:p10,p425:p40,p075:p200}});
const a4 = G.classifyAASHTO(mk(100,90,58), {LL:30, PI:10}); assert.strictEqual(a4.group,'A-4'); assert.strictEqual(a4.GI,5);
// A-7-6: F=86, LL=70, PI=45 (> LL-30) -> GI = 40*(0.2+0.005*20) + 0.01*40*20 = 12 + 8 = 20
const a7 = G.classifyAASHTO(mk(100,95,86), {LL:70, PI:45}); assert.strictEqual(a7.group,'A-7-6'); assert.strictEqual(a7.GI,20);
// USCS: clean well-graded sand
const sw = G.classifyUSCS({ok:true, key:{p075:3, p475:90}, Cu:8, Cc:1.5}, null); assert.strictEqual(sw.symbol,'SW');
const gpgm = G.classifyUSCS({ok:true, key:{p075:8, p475:30}, Cu:2, Cc:0.8}, {LL:20, PI:0, nonPlastic:true}); assert.strictEqual(gpgm.symbol,'GP-GM');
// 11. envelope in compliance
const env = [{size:0.425,min:10,max:30},{size:2,min:20,max:45}];
const ce = G.checkCompliance([{layer:'Base', envelope: env}], specs, {LL:28, PI:10, grading: gr});
assert.strictEqual(ce[0].status,'FAIL'); assert.strictEqual(ce[0].checks[0].rows[1].pass, true);
// 12. GHA additions: separate CBR density, GM, max size, fines, field lots
const g80 = { layer:'G80', atPct:98, minRc:97, minCbr:80, maxSwell:0.25, maxLL:25, maxPI:10, maxLS:5, maxPM:200, minGM:2.15, maxSize:53, maxFines:'' };
const cb = { layer:'Backfill', atPct:93, cbrPct:95, minCbr:10 };
const r12 = G.checkCompliance([g80, cb], specs, {LL:28, PI:10, LS:5, PM:310, grading: gr});
const nm = (r, n) => r.checks.find(k => k.name.startsWith(n));
assert.strictEqual(nm(r12[0],'Grading modulus').pass, false); // 2.07 < 2.15
assert.strictEqual(nm(r12[0],'Passing 53').pass, true);
assert.strictEqual(nm(r12[1],'CBR at 95%').pass, true);      // CBR density 95, not field RC 93
const fr2 = G.fieldCompaction([{layer:0,bulk:2.20,w:5},{layer:0,bulk:2.16,w:5}], 2.1, [g80]);
assert.strictEqual(fr2[1].pass, true);                      // 97.96% >= individual min 97
const lots = G.fieldLots(fr2, [g80]); assert.strictEqual(lots[0].passMean, true); assert.strictEqual(lots[0].passMin, true); // mean 98.87
const lots2 = G.fieldLots(G.fieldCompaction([{layer:0,bulk:2.16,w:5},{layer:0,bulk:2.16,w:5}], 2.1, [g80]), [g80]);
assert.strictEqual(lots2[0].passMean, false); assert.strictEqual(lots2[0].passMin, true); // 97.96 each: below 98 average, above 97 minimum
console.log('lot', lots[0].mean.toFixed(2), lots[0].low.toFixed(2));
// Gc: normalised grading, sample has 100% passing 37.5
const gcExp = ((G.passingAt(gr.rows,26.5) - 44) * G.passingAt(gr.rows,4.75)) / 100; near(gr.Gc, gcExp, 1e-9, 'Gc');
assert.strictEqual(G.checkCompliance([{layer:'x',maxLS:5}], specs, {LS: lm.LS})[0].status, 'PASS'); // LS exactly at the limit passes
// 13. DCP
near(G.dcpCbr(10, 'TRL'), Math.pow(10, 2.48 - 1.057), 1e-9, 'TRL at DN 10'); // ≈ 26.1
near(G.dcpCbr(1, 'TRL'), 302, 0.5, 'TRL at DN 1');
near(G.dcpCbr(10, 'ASTM'), 292 / Math.pow(10, 1.12), 1e-9, 'ASTM'); // ≈ 22.2
// two-layer profile: 150 mm at 3 mm/blow (50 blows), then 10 mm/blow
const pt = { zero: 100, readings: [] };
for (let n = 0; n <= 80; n += 5) pt.readings.push({ blows: n, reading: 100 + (n <= 50 ? 3 * n : 150 + 10 * (n - 50)) });
const dc = G.analyseDcp(pt, { bands: [{ name: 'Base', to: 150 }, { name: 'Sub', to: 300 }, { name: 'Deep', to: 800 }], tolerance: 5 });
near(dc.bands[0].dn, 3, 1e-9, 'band DN base'); near(dc.bands[1].dn, 10, 1e-9, 'band DN sub');
assert.strictEqual(dc.bands[2].partial, true); near(dc.maxPen, 450, 1e-9, 'max pen');
assert.strictEqual(dc.layers.length, 2); near(dc.layers[0].bottom, 150, 1e-9, 'auto layer boundary');
assert.strictEqual(dc.dsn800, null);
near(G.blowsAtDepth(dc.rows, 300), 65, 1e-9, 'blows at 300');
// uniform sections: strong then weak
const ser = [40,42,38,41,39,15,14,16,13,15].map((v, i) => ({ x: 6000 + i * 100, v }));
const us = G.uniformSections(ser, 3); assert.strictEqual(us.sections.length, 2); assert.strictEqual(us.sections[1].from, 6500);
near(G.percentile([1,2,3,4,5], 10), 1.4, 1e-9, 'p10');
assert.strictEqual(G.parseChainage('6+450'), 6450); assert.strictEqual(G.fmtChainage(6450), '6+450');
// 14. Hydrometer
near(G.waterViscosity(20), 1.002, 0.003, 'viscosity 20C'); near(G.waterViscosity(25), 0.890, 0.003, 'viscosity 25C');
// BS: Gs 2.65, 50 g, Hr from calibration; D = 0.005531 sqrt(eta Hr / (1.65 t))
const hb = G.analyseHydrometer({ type: 'BS', mass: 50, Gs: 2.65, sievePassing: 100, cm: 0.5, zero: 2, cal: { r1: 0, h1: 175, r2: 30, h2: 70 },
  readings: [{ t: 1, R: 22, T: 20 }, { t: 60, R: 12, T: 20 }] });
const hr1 = 175 - (22.5 * 105) / 30;
near(hb.points[0].size, 0.005531 * Math.sqrt((G.waterViscosity(20) * hr1) / 1.65), 1e-9, 'BS D');
near(hb.points[0].passing, ((100 * 2.65) / (50 * 1.65)) * 20, 1e-9, 'BS K'); // 64.2 %
// ASTM 152H at 20 C, Gs 2.65: K constant ≈ 0.01365 (D422 table)
const ha = G.analyseHydrometer({ type: 'ASTM', mass: 50, Gs: 2.65, cm: 1, zero: 6, readings: [{ t: 2, R: 46, T: 20 }, { t: 30, R: 30, T: 20 }] });
near(ha.points[0].size, 0.0136 * Math.sqrt((16.29 - 0.1641 * 47) / 2), 0.0001, '152H D');
near(ha.points[0].passing, 80, 1e-9, '152H P'); // (46-6)*1*100/50
// combined curve: D10 and clay fraction now available
const grf = G.analyseGrading({ set: 'BS', totalDry: 1000, rows: [{ size: 2, retained: 0 }, { size: 0.063, retained: 600 }], fine: [{ size: 0.02, passing: 30 }, { size: 0.002, passing: 12 }, { size: 0.001, passing: 8 }] });
near(grf.fractions.clay, 12, 1e-9, 'clay'); near(grf.fractions.silt, 28, 1e-9, 'silt'); assert.ok(grf.D.D10 > 0.001 && grf.D.D10 < 0.002);
// Top 300 mm to formation level, placed as two 150 mm layers: each layer is its own lot
{
  const top = { layer: 'Top 300 mm', atPct: 95, minRc: '', lifts: 2, liftMm: 150 };
  const fr = G.fieldCompaction([{ layer: 0, lift: 1, bulk: 2.10, w: 5 }, { layer: 0, lift: 1, bulk: 2.12, w: 5 }, { layer: 0, lift: 2, bulk: 2.05, w: 5 }, { layer: 0, lift: '', bulk: 2.10, w: 5 }], 2.1, [top]);
  assert.strictEqual(fr[0].layer, 'Top 300 mm, lower 150 mm layer');
  assert.strictEqual(fr[2].layer, 'Top 300 mm, upper 150 mm layer');
  assert.strictEqual(fr[3].layer, 'Top 300 mm'); // layer not chosen
  const lots = G.fieldLots(fr, [top]);
  assert.strictEqual(lots.length, 3);
  const lower = lots.find((l) => /lower/.test(l.layer)), upper = lots.find((l) => /upper/.test(l.layer));
  assert.strictEqual(lower.n, 2); assert.strictEqual(lower.pass, true);   // 95.2 and 96.1
  assert.strictEqual(upper.n, 1); assert.strictEqual(upper.pass, false);  // 93.0 < 95
  assert.strictEqual(G.liftName({ lifts: 3, liftMm: 150 }, 2), 'layer 2 of 3 (150 mm)');
  assert.strictEqual(G.liftName({ lifts: '' }, 1), '');                  // single layer: no name
}
// compliance for a report that covers only some of the tests
{ const assert = require('assert'), K = (name, kind, pass) => ({ name, kind, pass, value: 1, limit: '' });
  const rows = [
    { layer: 'Fill', status: 'PASS', checks: [K('Liquid limit (%)', 'index', true), K('Passing 0.075 mm (%)', 'index', true)] },
    { layer: 'Subgrade', status: 'INCOMPLETE', checks: [K('CBR at 95% MDD', 'cbr', null), K('Swell at 95% MDD (%)', 'swell', null), K('Plasticity index (%)', 'index', true)] },
    { layer: 'Subbase', status: 'FAIL', checks: [K('CBR at 95% MDD', 'cbr', null), K('Plasticity modulus', 'index', false)] },
    { layer: 'CBR only', status: 'FAIL', checks: [K('CBR at 95% MDD', 'cbr', false)] }];
  const st = (on) => G.scopeCompliance(rows, on).map((r) => r.status);
  assert.deepStrictEqual(st({ grading: true, limits: true, cbr: false }), ['PASS', 'PARTIAL', 'FAIL', 'NOTCOVERED'], 'grading and limits only: never PASS with CBR unchecked');
  assert.deepStrictEqual(st({ grading: false, limits: true, cbr: false }), ['PARTIAL', 'PARTIAL', 'NOTCOVERED', 'NOTCOVERED'], 'plasticity modulus needs the grading too');
  assert.deepStrictEqual(st({ grading: true, limits: true, cbr: true }), ['PASS', 'INCOMPLETE', 'FAIL', 'FAIL'], 'everything covered: unchanged');
  assert.deepStrictEqual(G.scopeCompliance(rows, { grading: true, limits: true })[1].uncovered.map((k) => k.kind), ['cbr', 'swell']); }
// ---------- GHA test methods (draft 1996) ----------
{ const assert = require('assert'), near = (a, b, t, m) => assert.ok(a !== null && Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`);
  // S1 cl. 3.4.3: two-phase check by volumes: 20 t of stone at 2.65 and 80 t of soil at 2.00
  const o = G.oversizeCorrection({ mdd: 2.0, omc: 10, pct: 20, Gb: 2.65, abs: 1.5, rhoW: 1 });
  near(o.mdd, 100 / (20 / 2.65 + 80 / 2.0), 1e-9, 'S1 corrected MDD'); near(o.omc, 8.3, 1e-9, 'S1 corrected OMC'); assert.ok(o.applied);
  for (const [pct, applied, warn] of [[5, false, 0], [5.1, true, 1], [31, true, 2]]) { const x = G.oversizeCorrection({ mdd: 2, omc: 10, pct, Gb: 2.65 }); assert.strictEqual(x.applied, applied, `over ${pct}%`); assert.strictEqual(x.warnings.length, warn, `warnings ${pct}%`); }
  const noG = G.oversizeCorrection({ mdd: 2, omc: 10, pct: 12 }); assert.ok(!noG.applied && noG.mdd === 2 && noG.warnings.length === 1, 'no stone density: MDD unchanged and a warning');
  assert.ok(!G.oversizeCorrection({ mdd: 2, omc: 10, pct: 12, Gb: 26.5 }).applied, 'mistyped stone density is not used');
  // S2: the 2.54 mm value is reported even when the 5.08 mm value is higher
  const rd = [0, 0.508, 1.016, 1.524, 2.032, 2.54, 3.048, 4.064, 5.08, 6.604].map((p) => ({ pen: p, top: p * 13.344 * 0.4 / 2.54 })), sp = (blows, mould) => ({ label: 'x', blows, mouldMass: 0, mouldSoil: mould, mouldVol: 2124, w: 0, swellInitial: 1, swellFinal: 1.5, height: 116.4, readings: rd });
  const a = G.analyseCbrSpecimen(sp(56, 4248), 'GHA', 2.0), b = G.analyseCbrSpecimen(sp(56, 4248), 'ASTM', 2.0);
  near(a.cbr, 40, 1e-6, 'S2 CBR at 2.54 mm'); assert.ok(b.cbr > 50, 'ASTM takes the higher value'); near(a.swell, 0.5 / 1.164, 1e-6, 'S2 swell'); near(a.rel, 100, 1e-6, 'S2 density');
  const q = (rel, cbr) => ({ rel, cbr, dry: rel / 50, swell: 0.2, replicate: true }), reps = [q(99.8, 50), q(100, 60), q(100.3, 55)];
  near(G.cbrAtCompaction(reps, 100).cbr, 55, 1e-9, 'S2 mean of three'); assert.strictEqual(G.cbrAtCompaction(reps, 95), null, 'no CBR at 95% from specimens at 100%');
  const c = G.checkCompliance([{ layer: 'Subbase', atPct: 95, minCbr: 60 }], reps, {})[0]; assert.strictEqual(c.status, 'INCOMPLETE'); assert.ok(/100% MDD/.test(c.checks[0].note));
  near(G.cbrAtCompaction([q(90, 20), q(95, 40), q(100, 60)], 95).cbr, 40, 1e-9, 'three efforts still interpolate');
  near(G.cbrAtCompaction([q(99, 20), q(100, 40)].map((s) => ({ ...s, replicate: false })), 99).cbr, 20, 1e-9, 'BS and ASTM specimens always interpolate');
  // S7: coarse part air-dry at 2%, fine part at 4%; a tenth of the fine part is sieved
  const g = G.analyseGrading({ set: 'GHA', split: true, airFine: 41600, wFine: 4, wCoarse: 2, subMass: 2080, rows: [{ size: 37.5, retained: 2040 }, { size: 19, retained: 8160 }, { size: 4.75, retained: 800 }, { size: 0.075, retained: 800 }] });
  near(g.passingAt(37.5), 96, 1e-9, 'S7 37.5'); near(g.passingAt(19), 80, 1e-9, 'S7 19'); near(g.passingAt(4.75), 48, 1e-9, 'S7 4.75'); near(g.passingAt(0.075), 16, 1e-9, 'S7 0.075'); near(G.oversizePct(g), 20, 1e-9, 'stone over 19 mm');
  assert.ok(!G.analyseGrading({ split: true, rows: [{ size: 19, retained: 5 }, { size: 2, retained: 5 }] }).ok, 'S7 without masses');
  const mx = (p53) => G.checkCompliance([{ layer: 'x', maxSize: 50, envelope: [{ size: 50, min: 100, max: 100 }] }], [], { grading: G.analyseGrading({ set: 'GHA', totalDry: 100, rows: [{ size: 53, retained: 100 - p53 }, { size: 37.5, retained: 4 }, { size: 2, retained: 50 }] }) })[0].checks.map((k) => k.pass);
  assert.deepStrictEqual(mx(100), [true, true], 'maximum size 50 mm from the 53 mm sieve'); assert.deepStrictEqual(mx(98), [false, false], 'stone over 53 mm still fails');
  // S6: 150 mm trough, gap measured; wrong trough is caught
  near(G.analyseLimits({ method: 'ghacone', lsInitial: 150, lsBy: 'gap', lsGap: 9 }).LS, 6, 1e-9, 'S6 shrinkage'); const bad = G.analyseLimits({ method: 'cone', lsInitial: 140, lsFinal: 141 }); assert.ok(bad.LS === null && bad.warnings.some((w) => /150 mm/.test(w)), 'trough length check');
  // S4: height of each specimen; a 125 mm specimen is rejected; mould calibration; stone is that over 37.5 mm
  const s4 = (hs, extra) => G.analyseCompaction({ method: 'GHA-S4', mouldMass: 0, mouldVol: 2124, Gs: 2.65, csa: 0.01815, points: [[3, 1.98], [4, 2.03], [5, 2.05], [6, 2.03], [7, 1.98]].map(([w, d], i) => ({ h: hs[i], added: w - 1, mouldSoil: d * (1 + w / 100) * 18.15 * hs[i], tin: 0, tinWet: 100 + w, tinDry: 100 })), ...extra });
  const v = s4([118, 119, 120, 121, 122]); near(v.points[2].dry, 2.05, 1e-9, 'S4 density'); near(v.omc, 5, 0.02, 'S4 OMC'); near(v.mdd, 2.05, 0.005, 'S4 MDD'); assert.strictEqual(v.maxSize, 37.5); assert.strictEqual(v.warnings.length, 0, v.warnings.join());
  const rj = s4([125, 119, 120, 121, 122]); assert.ok(rj.valid.length === 4 && /125 mm/.test(rj.warnings[0]), 'S4 rejects wrong heights'); assert.strictEqual(s4(['', '', '', '', '']).mdd, null, 'S4 needs heights');
  near(G.csaFactor({ csaWater: 2120, csaHeight: 116.4, csaTemp: 25 }).value, 2120 / (997.07 * 116.4), 1e-9, 'S4 mould calibration'); near(G.csaFactor({}).value, 0.018241, 1e-6, 'S4 true mould');
  assert.strictEqual(G.oversizeCorrection({ mdd: 2, omc: 5, pct: 10, size: 37.5, Gb: 2.65 }).size, 37.5);
  // S9: 50 g doubled after the temperature correction; results on the soil fines and on the whole sample
  const s9 = (gha, mass = 50, p = 60) => G.analyseHydrometer({ type: 'GHA', mass, sievePassing: p, gha }), y = s9({ s18: 34.6, s40: 29.6, h1: 14.6, T: 21.1 });
  near(y.corr, 0.4, 1e-9, 'S9 temperature'); near(y.F18, 70, 1e-9, 'S9 18 s'); near(y.fineSand, 40, 1e-9, 'S9 fine sand'); near(y.silt, 30, 1e-9, 'S9 silt'); near(y.clay, 30, 1e-9, 'S9 clay'); near(y.total075, 42, 1e-9, 'S9 whole sample');
  for (const [T, c] of [[18.2, -0.6], [19.4, -0.2], [19.6, -0.1], [20, 0], [20.5, 0.2], [20.7, 0.3], [21.8, 0.6]]) near(s9({ s40: 20, T }).corr, c, 1e-9, `S9 table ${T}`);
  assert.ok(!s9({ s40: 20, h1: 10, T: 27 }).ok, 'S9 outside the temperature table'); assert.ok(s9({ s40: 20, T: 20 }).ok && s9({ s40: 20, T: 20 }).silt === null, 'S9 flocculated: 40 s only'); assert.ok(!s9({ s18: 20, s40: 25, h1: 10, T: 20 }).ok, 'S9 rising readings');
  const gh = G.analyseGrading({ set: 'GHA', totalDry: 100, rows: [{ size: 2, retained: 20 }, { size: 0.425, retained: 20 }, { size: 0.075, retained: 18 }], fine: y.points, claySize: 0.005 });
  near(gh.fractions.clay, 18, 1e-9, 'S9 clay on the whole sample'); near(gh.fractions.silt, 24, 1e-9, 'S9 silt and clay make up the fines');
  // S5: two pours
  const RM = require('../src/road.js'), fd = RM.fieldDensity({ method: 'ring', sand: { ringBefore: 2000, ringAfter: 1100, before: 6000, after: 1500, wetSoil: 5400, cal: { before: 6000, after: 1380, cone: 820, volume: 2758 } }, tins: [{ tin: 30, wet: 138, dry: 130 }] });
  const dens = 3800 / 2758; near(fd.bulk, 5400 / (3600 / dens), 1e-9, 'S5 wet density'); near(fd.dry, fd.bulk / 1.08, 1e-9, 'S5 dry density');
}
console.log('ALL TESTS PASSED');
