// Road materials checks against hand-worked values.
const assert = require('assert');
const RM = require('../src/road.js');
const near = (a, b, tol, msg) => assert.ok(a !== null && a !== undefined && Math.abs(a - b) <= tol, `${msg}: got ${a}, expected ${b}`);

// Sand replacement (BS 1377-9 cl. 2.1): calibration 1250 g of sand fills 1000 cm³ -> 1.25 Mg/m³
near(RM.sandDensity({ before: 15000, after: 13300, cone: 450, volume: 1000 }), 1.25, 1e-9, 'sand density');
const sr = RM.fieldDensity({ method: 'sand', sand: { cal: { before: 15000, after: 13300, cone: 450, volume: 1000 }, before: 15000, after: 11700, wetSoil: 4950 },
  tins: [{ tin: 50, wet: 250, dry: 234 }] });
near(sr.sandInHole, 2850, 1e-9, 'sand in hole'); near(sr.volume, 2280, 1e-9, 'hole volume');
near(sr.bulk, 4950 / 2280, 1e-9, 'bulk'); near(sr.w, 16 / 184 * 100, 1e-9, 'moisture'); near(sr.dry, (4950 / 2280) / (1 + 16 / 184), 1e-9, 'dry density');
near(RM.relativeCompaction(sr.dry, 2.05, sr.w, 9).rc, sr.dry / 2.05 * 100, 1e-9, 'RC');
// sand density entered directly gives the same result
near(RM.fieldDensity({ method: 'cone', sand: { sandDensity: 1.25, cone: 450, before: 15000, after: 11700, wetSoil: 4950 }, tins: [{ tin: 50, wet: 250, dry: 234 }] }).dry, sr.dry, 1e-9, 'sand cone');
// Core cutter (cl. 2.4): 100 mm x 130 mm -> 1021.0 cm³
const cc = RM.fieldDensity({ method: 'core', core: { diameter: 100, length: 130, cutterMass: 1000, cutterSoil: 3100 }, tins: [{ tin: 0, wet: 110, dry: 100 }] });
near(cc.volume, Math.PI * 100 * 100 * 130 / 4 / 1000, 1e-9, 'cutter volume'); near(cc.bulk, 2100 / cc.volume, 1e-9, 'core bulk'); near(cc.w, 10, 1e-9, 'core w');
// Nuclear gauge with offsets; oven-dry tins override the gauge moisture
const nu = RM.fieldDensity({ method: 'nuclear', nuc: { wetDensity: 2.2, moisture: 8, densityOffset: -0.02, moistureOffset: 0.5 } });
near(nu.bulk, 2.18, 1e-9, 'nuclear bulk'); near(nu.w, 8.5, 1e-9, 'nuclear w'); near(nu.dry, 2.18 / 1.085, 1e-9, 'nuclear dry');
near(RM.fieldDensity({ method: 'nuclear', nuc: { wetDensity: 2.2, moisture: 8 }, tins: [{ tin: 0, wet: 109, dry: 100 }] }).w, 9, 1e-9, 'nuclear oven w');
// Direct entry matches the existing field table
near(RM.fieldDensity({ bulk: '2.17', w: '8.5' }).dry, 2.17 / 1.085, 1e-9, 'direct');

// ACV (BS 812-110): 20.0 and 21.0 -> 21 (mean 20.5, to the nearest whole number)
assert.strictEqual(RM.acv([{ total: 3000, passing: 600 }, { total: 3000, passing: 630 }]).value, 21);
// 10% fines (BS 812-111): 14F/(m+4): 200 kN at 10% -> 200; 150 kN at 8% -> 175; mean 187.5 -> 190 (nearest 10 kN)
const tf = RM.tenPercentFines([{ force: 200, total: 2000, passing: 200 }, { force: 150, total: 2000, passing: 160 }]);
near(tf.raw, 187.5, 1e-9, 'TFV raw'); assert.strictEqual(tf.value, 190); assert.strictEqual(tf.warnings.length, 0);
assert.strictEqual(RM.tenPercentFines([{ force: 8, total: 2000, passing: 200 }]).value, 8, 'TFV below 10 kN to 1 kN');
assert.strictEqual(RM.tenPercentFines([{ force: 100, total: 2000, passing: 300 }]).warnings.length, 1, 'fines out of range');
near(RM.wetDryRatio(200, 150), 75, 1e-9, 'wet/dry');
// LAA (ASTM C131): 5000 g, 3600 g retained on 1.70 mm -> 28%
assert.strictEqual(RM.laa({ grading: 'B', before: 5000, after: 3600 }).value, 28);
assert.strictEqual(RM.laa({ grading: '1', before: 5000, after: 3600 }).warnings.length, 1, 'C535 charge warning');
// Flakiness index (BS EN 933-3): 350 / 1500 -> 23
assert.strictEqual(RM.flakiness([{ retained: 1000, passing: 200 }, { retained: 500, passing: 150 }, { retained: '', passing: '' }]).value, 23);
// Particle density, ASTM C127: A 2000, B 2030, C 1270
const pd = RM.particleDensity({ method: 'ASTM', dry: 2000, ssd: 2030, water: 1270 });
near(pd.rhoRD, 2000 / 760, 1e-9, 'Gsb'); near(pd.rhoSSD, 2030 / 760, 1e-9, 'Gssd'); near(pd.rhoA, 2000 / 730, 1e-9, 'Ga'); near(pd.WA, 1.5, 1e-9, 'absorption');
near(RM.waterDensity(4), 0.99997, 2e-5, 'water 4 C'); near(RM.waterDensity(25), 0.99705, 2e-5, 'water 25 C');
near(RM.particleDensity({ method: 'EN', temp: 25, dry: 2000, ssd: 2030, water: 1270 }).rhoRD, RM.waterDensity(25) * 2000 / 760, 1e-9, 'EN 1097-6 density');
// Soundness (ASTM C88): 50% at 10% loss + 50% at 4% loss -> 7%
near(RM.soundness([{ grading: 50, before: 1000, after: 900 }, { grading: 50, before: 1000, after: 960 }]).value, 7, 1e-9, 'soundness');

// Aggregate check against GHA Table 13.1 class A base
const ag = RM.analyseAggregate({ acv: [], tfvDry: [{ force: 200, total: 2000, passing: 200 }], tfvWet: [{ force: 160, total: 2000, passing: 200 }],
  laa: { grading: 'B', before: 5000, after: 3600 }, fi: [{ retained: 1000, passing: 200 }], pd: { method: 'ASTM', dry: 2000, ssd: 2020, water: 1270 }, sss: [] }, 'csA');
assert.strictEqual(ag.wetDry, 80); assert.strictEqual(ag.status, 'PASS', JSON.stringify(ag.checks));
const ag2 = RM.analyseAggregate({ laa: { before: 5000, after: 3300 }, tfvDry: [], tfvWet: [], fi: [], sss: [] }, 'csA');
assert.strictEqual(ag2.status, 'FAIL', 'LAA 34 > 30');

// ICL (GHA cl. 2.9.3): first content reaching the 10% lime control pH within 0.02
const ic = RM.icl([{ pct: 2, pH: 11.8 }, { pct: 3, pH: 12.1 }, { pct: 4, pH: 12.3 }, { pct: 5, pH: 12.38 }, { pct: 6, pH: 12.4 }], 12.4);
assert.strictEqual(ic.value, 5); assert.strictEqual(ic.warnings.length, 0);
assert.strictEqual(RM.icl([{ pct: 2, pH: 11.8 }, { pct: 3, pH: 12.0 }], 12.4).value, null, 'ICL not reached');
// UCS (BS 1924-2 cl. 4.1): 15.7 kN on a 100 mm cylinder -> 1.999 MPa
near(RM.ucsSpecimen({ load: 15.7, d: 100, h: 200 }, 'cyl').ucs, 15700 / (Math.PI * 2500), 1e-9, 'UCS');
near(RM.ucsSpecimen({ load: 45, d: 150 }, 'cube').ucs, 2, 1e-9, 'UCS cube');
// Mix design, cement stabilised base: 1.5 MPa reached at 3.2%, ICL 2 -> min 3; design rounds up to 3.5%
const cyl = (mpa) => ({ load: String(mpa * Math.PI * 2500 / 1000), d: '100', h: '200' });
const ds = RM.stabDesign({ use: 'base', icl: 2, rows: [{ pct: 2, specimens: [cyl(0.9)] }, { pct: 4, specimens: [cyl(1.9)] }, { pct: 6, specimens: [cyl(2.8)] }] });
near(ds.fromTests, 3.2, 1e-9, 'content for 1.5 MPa'); assert.strictEqual(ds.design, 3.5); assert.strictEqual(ds.minimum, 3);
// ICL governs
assert.strictEqual(RM.stabDesign({ use: 'base', icl: 4, rows: [{ pct: 2, specimens: [cyl(0.9)] }, { pct: 4, specimens: [cyl(1.9)] }] }).design, 5);
// Lime treated subbase by CBR and PI
const dl = RM.stabDesign({ use: 'subbase', rows: [{ pct: 2, cbr: 40, pi: 14 }, { pct: 4, cbr: 70, pi: 8 }] });
near(dl.need.find((x) => x.name === 'CBR').at, 2 + 20 / 30 * 2, 1e-9, 'CBR 60'); near(dl.need.find((x) => x.name === 'PI').at, 2 + 4 / 6 * 2, 1e-9, 'PI 10');
assert.strictEqual(dl.design, 3.5);
// Spreading rate: 4% at 2.0 Mg/m³, 97%, 150 mm -> 11.64 kg/m²
const sp = RM.spreadRate(4, 2.0, 97, 150, 50);
near(sp.kgm2, 11.64, 1e-9, 'kg/m2'); near(sp.m2PerBag, 50 / 11.64, 1e-9, 'm2 per bag');
console.log('ROAD TESTS PASSED');
