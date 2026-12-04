// Checks against the worked examples in the Surface Dressing Manual (2005), cl. 6.6.
const assert = require('assert');
const SD = require('../src/seal.js');
const near = (a, b, tol, msg) => assert.ok(a !== null && Math.abs(a - b) <= tol, `${msg}: got ${a}, expected ${b}`);

// Figure 5.1 readings used in the manual's examples
near(+SD.voidsFactor(380).mid.toFixed(2), 0.18, 1e-9, 'Vf 380');
near(+SD.voidsFactor(930).mid.toFixed(2), 0.16, 1e-9, 'Vf 930');
near(+SD.voidsFactor(2500).mid.toFixed(2), 0.14, 1e-9, 'Vf 2500');
// Figure 5.2
near(SD.embedmentAllowance(3, 380), 0, 1e-9, 'AE 3mm 380'); near(SD.embedmentAllowance(3, 930), -0.1, 1e-9, 'AE 3mm 930');
near(SD.embedmentAllowance(1, 2500), -0.1, 1e-9, 'AE 1mm 2500'); near(SD.embedmentAllowance(6, 4000), -0.4, 1e-9, 'AE high');
// Table 5.9 and texture
assert.strictEqual(SD.textureCondition(10, 1.4), 'Matt'); assert.strictEqual(SD.textureAllowance(10, 'Matt', 10), 0.3);
assert.strictEqual(SD.textureCondition(10, 1.3), 'Matt'); assert.strictEqual(SD.textureAllowance(10, 'Smooth', 14), 0.1);
assert.strictEqual(SD.textureAllowance(10, 'Very hungry', 14), 'NR');
near(SD.sandTexture(31.8, [200, 200, 200, 200]).T, 1.012, 0.001, 'sand patch 200 mm'); // Table 5.16: 1.0
near(SD.aldFromCounts([0, 12, 40, 38, 10]).ald, 5.9, 1e-9, 'ALD');
near(SD.bitumenHotFactor(150), 1.0922, 0.0005, 'hot factor');

// Example (i), Figure 5.4: AC-10 seal over a 10 mm primerseal, 380 v/l/d, 20% HV, 10 mm ALD 5.9, T 1.4, ball pen 3 -> BD 1.30, F 152
const s1 = SD.designSeal({ kind: 'single', binder: 'AC10', vld: 380, hv: 20, surface: 'primerseal', existingSize: 10, texture: 1.4, embed: true, ballPen: 3, layers: [{ size: 10, shape: 'angAvg', ald: 5.9 }] });
const L1 = s1.layers[0];
near(L1.VF, 0.17, 1e-9, 'VF'); near(L1.A, 1.003, 0.001, 'A'); near(L1.at, 0.3, 1e-9, 'AT'); near(L1.ae, 0, 1e-9, 'AE');
near(L1.BD, 1.30, 0.005, 'BD example i'); near(Math.round(L1.F), 153, 1, 'F example i'); // manual: 152 (900/5.9 = 152.5)

// Example (ii), Figure 5.5: emulsion 70%, EF 1.1, 930 v/l/d, 10% HV, 14 mm ALD 8.2, existing 10 mm T 1.0, ball 3 -> bitumen 1.44, emulsion 2.06, F 97
const s2 = SD.designSeal({ kind: 'single', binder: 'emulsion', ef: 1.1, bitumenPct: 70, vld: 930, hv: 10, surface: 'primerseal', existingSize: 10, texture: 1.0, embed: true, ballPen: 3, layers: [{ size: 14, shape: 'angAvg', ald: 8.2 }] });
const L2 = s2.layers[0];
near(L2.A, 1.443, 0.001, 'A ii'); near(L2.at, 0.1, 1e-9, 'AT ii'); near(L2.ae, -0.1, 1e-9, 'AE ii');
near(L2.BD, 1.44, 0.005, 'BD ii'); near(L2.emulsionRate, 2.06, 0.005, 'emulsion ii'); near(L2.F, 97.6, 0.1, 'F ii');

// Double seal, Figure 5.5a: 2500 v/l/d, 16% HV, 14 mm ALD 8.6 then 10 mm ALD 6.1, T 1.3, ball 1.0 -> first layer 1.21
const s3 = SD.designSeal({ kind: 'double', binder: 'AC10', vld: 2500, hv: 16, surface: 'primerseal', existingSize: 10, texture: 1.3, embed: true, ballPen: 1.0,
  layers: [{ size: 14, shape: 'angAvg', ald: 8.6 }, { size: 10, shape: 'angAvg', ald: 6.1 }] });
near(s3.layers[0].VF, 0.13, 1e-9, 'VF double'); near(s3.layers[0].vm, 0.9, 1e-9, 'Vm'); near(s3.layers[0].BD, 1.21, 0.005, 'BD double 1');
near(s3.layers[1].BD, 6.1 * 0.13, 1e-9, 'BD double 2 (basic only)'); near(s3.layers[0].F, (900 / 8.6) * 1.1, 1e-9, 'F double 1');

// Primerseal example, Figure 5.3: fine gravel, 16% cutter, 10 mm, 1800 v/l/d -> basic 1.3, allowance 0.1, design 1.4
const ps = SD.designPrimerseal({ size: 10, vld: 1800, binder: 'cutback', surface: 'fine' });
near(ps.basic, 1.3, 1e-9, 'PS basic'); near(ps.design, 1.4, 1e-9, 'PS design'); assert.deepStrictEqual(ps.chip, [120, 150]);
console.log('SEAL TESTS PASSED');
