/* GeoLab road materials: field density from raw readings, aggregate tests and cement or lime stabilisation design.
   Pure functions, no DOM. Exposed as module.exports (Node) or window.GeoRoad (browser).
   Units: masses in g, densities in Mg/m³ (= g/cm³), lengths in mm unless stated, forces in kN, stresses in MPa (= N/mm²). */
(function (root) {
  'use strict';
  const num = (v) => (v === '' || v === null || v === undefined || isNaN(+v) ? null : +v);
  const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : null);
  const round = (v, step) => (v === null ? null : Math.round(v / step) * step);

  /* ---------- moisture content (BS 1377-2 cl. 3.2, ASTM D2216) ---------- */
  function tinMoisture(t) {
    const tin = num(t && t.tin), wet = num(t && t.wet), dry = num(t && t.dry);
    if (tin === null || wet === null || dry === null || dry - tin <= 0 || wet < dry) return null;
    return ((wet - dry) / (dry - tin)) * 100;
  }
  function moistureOf(tins) {
    const v = (tins || []).map(tinMoisture).filter((w) => w !== null);
    return { values: v, w: mean(v) };
  }

  /* ---------- field density ---------- */
  const FD_METHODS = {
    direct: { label: 'Bulk density and moisture entered', ref: '' },
    sand: { label: 'Sand replacement, small pouring cylinder (BS 1377-9 cl. 2.1)', ref: 'BS 1377-9:1990 cl. 2.1' },
    sandLarge: { label: 'Sand replacement, large pouring cylinder (BS 1377-9 cl. 2.2)', ref: 'BS 1377-9:1990 cl. 2.2' },
    ring: { label: 'Sand replacement, funnel and ring (GHA S5)', ref: 'GHA S5' },
    cone: { label: 'Sand cone (ASTM D1556)', ref: 'ASTM D1556' },
    core: { label: 'Core cutter (BS 1377-9 cl. 2.4)', ref: 'BS 1377-9:1990 cl. 2.4' },
    nuclear: { label: 'Nuclear gauge (BS 1377-9 cl. 2.5, ASTM D6938)', ref: 'BS 1377-9:1990 cl. 2.5; ASTM D6938' },
  };
  /* Bulk density of the calibrated sand: mass of sand that fills the calibrating container, divided by its volume.
     before/after = pouring cylinder (or jar) and sand before and after filling the container and cone; cone = sand left in the cone. */
  function sandDensity(cal) {
    const before = num(cal.before), after = num(cal.after), cone = num(cal.cone), V = num(cal.volume);
    if (before === null || after === null || cone === null || !V) return null;
    const m = before - after - cone;
    return m > 0 ? m / V : null;
  }
  /* Sand replacement or sand cone test: volume of the hole from the mass of sand poured into it. */
  function sandReplacement(r) {
    const warnings = [];
    const rs = num(r.sandDensity) ?? sandDensity(r.cal || {});
    const cone = num(r.cone ?? (r.cal && r.cal.cone));
    const before = num(r.before), after = num(r.after), soil = num(r.wetSoil);
    if (rs === null) warnings.push('Enter the sand bulk density, or the calibration readings.');
    if (cone === null) warnings.push('Enter the mass of sand that fills the cone.');
    const sandInHole = before !== null && after !== null && cone !== null ? before - after - cone : null;
    const volume = sandInHole !== null && rs ? sandInHole / rs : null;
    const bulk = volume && volume > 0 && soil !== null ? soil / volume : null;
    if (sandInHole !== null && sandInHole <= 0) warnings.push('The sand in the hole works out at zero or less. Check the masses before and after pouring and the cone mass.');
    return { sandDensity: rs, cone, sandInHole, volume, bulk, warnings };
  }
  /* GHA S5: sand is first poured on the surface through the funnel and ring (ringBefore, ringAfter), then again over the hole (before, after).
     The first pour takes the place of the cone mass, so the roughness of the surface at each test point is allowed for. */
  function ringReplacement(r) {
    const a = num(r.ringBefore), b = num(r.ringAfter), ring = a !== null && b !== null ? a - b : null;
    const out = sandReplacement({ ...r, cone: ring ?? '' , cal: { ...(r.cal || {}), cone: null }, sandDensity: num(r.sandDensity) ?? sandDensity(r.cal || {}) });
    out.warnings = out.warnings.map((w) => (/fills the cone/.test(w) ? 'Enter the first pour: the small container before and after filling the funnel and ring on the surface.' : w));
    if (ring !== null && ring <= 0) out.warnings.push('The first pour works out at zero or less. Check the small container masses.');
    return { ...out, ring };
  }
  /* Core cutter: cutter volume from its internal diameter and length unless the volume is entered. */
  function coreCutter(r) {
    const d = num(r.diameter), L = num(r.length);
    const volume = num(r.volume) ?? (d && L ? (Math.PI * d * d * L) / 4 / 1000 : null);
    const m = num(r.cutterSoil) !== null && num(r.cutterMass) !== null ? num(r.cutterSoil) - num(r.cutterMass) : null;
    const bulk = volume && m !== null && m > 0 ? m / volume : null;
    return { volume, soilMass: m, bulk, warnings: [] };
  }
  /* Nuclear gauge: wet density and moisture as read, with the offsets found by comparing with sand replacement and oven-dry moisture. */
  function nuclear(r) {
    const wd = num(r.wetDensity), w = num(r.moisture);
    const bulk = wd === null ? null : wd + (num(r.densityOffset) || 0);
    const wc = w === null ? null : w + (num(r.moistureOffset) || 0);
    const warnings = [];
    if (num(r.densityOffset) === null && num(r.moistureOffset) === null) warnings.push('No gauge offsets entered. GHA cl. 2.4.2(c) makes sand replacement the reference: correlate the gauge with sand replacement and oven-dry moisture on this material.');
    return { bulk, w: wc, warnings };
  }
  /* One field density test. Returns bulk density, moisture content, dry density and the worked steps. */
  function fieldDensity(t) {
    const m = (t && t.method) || 'direct';
    let out;
    if (m === 'sand' || m === 'sandLarge' || m === 'cone') out = sandReplacement(t.sand || {});
    else if (m === 'ring') out = ringReplacement(t.sand || {});
    else if (m === 'core') out = coreCutter(t.core || {});
    else if (m === 'nuclear') out = nuclear(t.nuc || {});
    else out = { bulk: num(t.bulk), w: num(t.w), warnings: [] };
    const mo = m === 'direct' || (m === 'nuclear' && !(t.tins || []).some((x) => tinMoisture(x) !== null)) ? { values: [], w: out.w ?? null } : moistureOf(t.tins);
    const w = mo.w;
    const dry = out.bulk !== null && out.bulk !== undefined && w !== null ? out.bulk / (1 + w / 100) : null;
    if (m !== 'direct' && m !== 'nuclear' && !mo.values.length) out.warnings.push('Enter at least one moisture tin.');
    if (mo.values.length > 1 && Math.max(...mo.values) - Math.min(...mo.values) > 1) out.warnings.push('The moisture tins differ by more than 1%. Check the readings.');
    return { method: m, ...out, bulk: out.bulk ?? null, moistures: mo.values, w, dry };
  }
  /* Relative compaction and moisture ratio. */
  function relativeCompaction(dry, mdd, w, omc) {
    return { rc: dry !== null && mdd ? (dry / mdd) * 100 : null, wRatio: w !== null && omc ? (w / omc) * 100 : null };
  }

  /* ---------- aggregate tests ---------- */
  /* Aggregate crushing value, BS 812-110: fines passing 2.36 mm as % of the test specimen; mean of two, to the nearest whole number. */
  function acv(tests) {
    const v = (tests || []).map((t) => { const m1 = num(t.total), m2 = num(t.passing); return m1 && m2 !== null ? (100 * m2) / m1 : null; });
    const ok = v.filter((x) => x !== null);
    return { values: v, value: ok.length ? Math.round(mean(ok)) : null, n: ok.length };
  }
  /* Ten per cent fines value, BS 812-111: force F giving m % fines (7.5 to 12.5) scaled to 10%: 14F / (m + 4).
     Result to the nearest 10 kN when 10 kN or more, otherwise to the nearest 1 kN. */
  function tenPercentFines(tests) {
    const warnings = [];
    const rows = (tests || []).map((t, k) => {
      const F = num(t.force), m1 = num(t.total), m2 = num(t.passing);
      if (F === null || !m1 || m2 === null) return { m: null, value: null };
      const m = (100 * m2) / m1;
      if (m < 7.5 || m > 12.5) warnings.push(`Specimen ${k + 1}: ${m.toFixed(1)}% fines is outside 7.5–12.5%. BS 812-111 needs a retest at an adjusted force.`);
      return { m, value: (14 * F) / (m + 4) };
    });
    const ok = rows.filter((r) => r.value !== null).map((r) => r.value);
    const raw = ok.length ? mean(ok) : null;
    return { rows, raw, value: raw === null ? null : raw >= 10 ? round(raw, 10) : Math.round(raw), warnings };
  }
  const wetDryRatio = (dry, wet) => (num(dry) && num(wet) !== null ? (100 * num(wet)) / num(dry) : null);
  /* Los Angeles abrasion, ASTM C131 (500 revolutions) or C535 (1000): loss through the 1.70 mm sieve as % of the original mass. */
  const LAA_GRADINGS = { A: 'C131 grading A (12 spheres, 500 rev)', B: 'C131 grading B (11 spheres, 500 rev)', C: 'C131 grading C (8 spheres, 500 rev)', D: 'C131 grading D (6 spheres, 500 rev)',
    1: 'C535 grading 1 (12 spheres, 1000 rev)', 2: 'C535 grading 2 (12 spheres, 1000 rev)', 3: 'C535 grading 3 (12 spheres, 1000 rev)' };
  function laa(t) {
    const m1 = num(t.before), m2 = num(t.after);
    const loss = m1 && m2 !== null ? (100 * (m1 - m2)) / m1 : null;
    const warnings = [];
    const charge = ['1', '2', '3'].includes(String(t.grading)) ? 10000 : 5000;
    if (m1 && Math.abs(m1 - charge) > 10) warnings.push(`This grading uses a ${charge.toLocaleString('en')} g test sample (ASTM ${charge === 5000 ? 'C131' : 'C535'}). Check the original mass.`);
    if (num(t.after100) !== null && m1) { const r = (100 * (m1 - num(t.after100))) / m1; if (loss) warnings.push(`Loss after 100 revolutions ${r.toFixed(1)}%; ratio to the full loss ${(r / loss).toFixed(2)} (uniformity, ASTM C131 note).`); }
    return { loss, value: loss === null ? null : Math.round(loss), warnings };
  }
  /* Flakiness index, BS EN 933-3: mass passing the bar sieves as % of the total mass of the size fractions tested. */
  const FI_FRACTIONS = [['4/5', 2.5], ['5/6.3', 3.15], ['6.3/8', 4], ['8/10', 5], ['10/12.5', 6.3], ['12.5/16', 8], ['16/20', 10], ['20/25', 12.5], ['25/31.5', 16], ['31.5/40', 20], ['40/50', 25], ['50/63', 31.5], ['63/80', 40]];
  function flakiness(rows) {
    let M1 = 0, M2 = 0;
    const out = (rows || []).map((r) => { const R = num(r.retained), m = num(r.passing); if (R) { M1 += R; M2 += m || 0; } return { fi: R ? (100 * (m || 0)) / R : null }; });
    return { rows: out, M1, M2, value: M1 ? Math.round((100 * M2) / M1) : null };
  }
  /* Density of water (Mg/m³) at T °C (Tanaka et al. 2001). */
  const waterDensity = (T) => 0.999974950 * (1 - ((T + -3.983035) ** 2 * (T + 301.797)) / (522528.9 * (T + 69.34881)));
  /* Particle density and water absorption. method 'EN' (BS EN 1097-6, densities in Mg/m³ using water density at the test temperature)
     or 'ASTM' (C127, relative densities). dry = oven-dry mass, ssd = saturated surface-dry mass, water = apparent mass in water. */
  function particleDensity(t) {
    const A = num(t.dry), B = num(t.ssd), C = num(t.water);
    if (!A || !B || C === null || B - C <= 0 || A - C <= 0) return null;
    const rw = t.method === 'ASTM' ? 1 : waterDensity(num(t.temp) ?? 22);
    return { rhoA: (rw * A) / (A - C), rhoRD: (rw * A) / (B - C), rhoSSD: (rw * B) / (B - C), WA: (100 * (B - A)) / A, rw };
  }
  /* Sodium or magnesium sulfate soundness, ASTM C88: weighted loss from the loss in each fraction and the fraction's share of the grading. */
  function soundness(rows) {
    let wsum = 0, lsum = 0;
    const out = (rows || []).map((r) => {
      const g = num(r.grading), b = num(r.before), a = num(r.after);
      const loss = b && a !== null ? (100 * (b - a)) / b : null;
      if (loss !== null && g !== null) { wsum += g; lsum += (g * loss) / 100; }
      return { loss, weighted: loss !== null && g !== null ? (g * loss) / 100 : null };
    });
    return { rows: out, value: wsum ? (lsum * 100) / wsum : null, gradingTotal: wsum };
  }

  /* Aggregate requirements. Values from the GHA Standard Specification for Road and Bridge Works (2007) and the
     GHA Surface Dressing Manual (2005); each entry names its table. */
  const A_ = (o) => Object.assign({ laaMax: null, acvMax: null, tfvDryMin: null, tfvWetMin: null, wetDryMin: null, fiMax: null, waMax: null, sssMax: null, note: '' }, o);
  const AGG_SPECS = [
    { group: 'Natural gravel base (GHA Table 12.1)', items: [
      A_({ id: 'g80', name: 'Base G80', tfvDryMin: 80, wetDryMin: 60, note: 'Table 12.1 does not say dry or soaked for the 80 kN; GeoLab checks the dry value. Ratio dry/soaked ≥ 0.6 checked as wet/dry ≥ 60%' }),
      A_({ id: 'g60', name: 'Base or subbase G60', tfvDryMin: 50, wetDryMin: 60, note: 'Table 12.1; 50 kN checked against the dry value' }) ] },
    { group: 'Graded crushed stone (GHA Table 13.1, cl. 13.3)', items: [
      A_({ id: 'csA', name: 'Crushed stone base, class A', laaMax: 30, waMax: 1.5, fiMax: 25, tfvDryMin: 110, wetDryMin: 75, note: 'Table 13.1. FI on −28+20 and −20+14 mm' }),
      A_({ id: 'csB', name: 'Crushed stone base, class B', laaMax: 40, waMax: 2.0, fiMax: 30, tfvDryMin: 110, wetDryMin: 75, note: 'Table 13.1' }),
      A_({ id: 'csC', name: 'Crushed stone base, class C', laaMax: 45, waMax: 2.0, fiMax: 30, tfvDryMin: 110, wetDryMin: 75, note: 'Table 13.1' }),
      A_({ id: 'csAs', name: 'Crushed stone subbase, class A', laaMax: 40, waMax: 2.0, fiMax: 35, tfvWetMin: 50, wetDryMin: 60, note: 'Table 13.1' }),
      A_({ id: 'csBs', name: 'Crushed stone subbase, class B', laaMax: 45, waMax: 2.5, fiMax: 35, tfvWetMin: 50, wetDryMin: 60, note: 'Table 13.1' }),
      A_({ id: 'csCs', name: 'Crushed stone subbase, class C', laaMax: 50, waMax: 2.5, fiMax: 35, tfvWetMin: 50, wetDryMin: 60, note: 'Table 13.1' }),
      A_({ id: 'csD', name: 'Crushed stone base, class D', laaMax: 50, tfvDryMin: 100, wetDryMin: 75, note: 'Cl. 13.3(b)(ii). Also CBR ≥ 80 at 98% MDD and PI ≤ 6' }),
      A_({ id: 'csDs', name: 'Crushed stone subbase, class D', tfvWetMin: 50, note: 'Cl. 13.3(b)(ii). Also CBR ≥ 40 at 95% MDD' }) ] },
    { group: 'Surface dressing chippings (GHA Table 16.6; SD Manual Table 3.1)', items: [
      A_({ id: 'ch1', name: 'Chippings class 1 (300–750 HV/day/direction)', laaMax: 25, sssMax: 12, fiMax: 25, tfvDryMin: 210, wetDryMin: 75, note: 'Table 16.6. Stripping (ASTM D4867) ≤ 5% not checked here' }),
      A_({ id: 'ch2', name: 'Chippings class 2 (150–300 HV/day/direction)', laaMax: 27, sssMax: 12, fiMax: 25, tfvDryMin: 210, wetDryMin: 75, note: 'Table 16.6' }),
      A_({ id: 'ch3', name: 'Chippings class 3 (25–150 HV/day/direction)', laaMax: 30, sssMax: 12, fiMax: 25, tfvDryMin: 210, wetDryMin: 75, note: 'Table 16.6' }),
      A_({ id: 'ch4', name: 'Chippings class 4 (0–25 HV/day/direction)', laaMax: 35, sssMax: 12, fiMax: 25, tfvDryMin: 210, wetDryMin: 75, note: 'Table 16.6. Material failing class 4 is rejected' }),
      A_({ id: 'sdm14', name: 'Chippings 14 mm (SD Manual Table 3.1)', laaMax: 30, acvMax: 25, sssMax: 12, fiMax: 25, tfvDryMin: 210, wetDryMin: 75, note: 'SD Manual Table 3.1. Elongation index ≤ 35 not checked' }),
      A_({ id: 'sdm10', name: 'Chippings 10 and 7 mm (SD Manual Table 3.1)', laaMax: 30, acvMax: 25, sssMax: 12, fiMax: 30, tfvDryMin: 210, wetDryMin: 75, note: 'SD Manual Table 3.1' }) ] },
    { group: 'Asphalt coarse aggregate (GHA Table 17.1)', items: [
      A_({ id: 'acA', name: 'Asphalt concrete coarse aggregate, class A', laaMax: 30, fiMax: 20, tfvDryMin: 160, wetDryMin: 75, waMax: 1.0, note: 'Table 17.1. Retained on 4.75 mm' }),
      A_({ id: 'acB', name: 'Asphalt concrete coarse aggregate, class B', laaMax: 35, fiMax: 20, tfvDryMin: 160, wetDryMin: 75, waMax: 1.0, note: 'Table 17.1' }),
      A_({ id: 'acC', name: 'Asphalt concrete coarse aggregate, class C', laaMax: 40, fiMax: 25, tfvDryMin: 160, wetDryMin: 75, waMax: 1.0, note: 'Table 17.1. Material inferior to class C is rejected' }) ] },
  ];
  const aggSpec = (id) => { for (const g of AGG_SPECS) { const s = g.items.find((x) => x.id === id); if (s) return s; } return null; };
  /* Results of one aggregate sample and its check against a requirement. */
  function analyseAggregate(a, specId) {
    const r = {
      acv: acv(a.acv), tfvDry: tenPercentFines(a.tfvDry), tfvWet: tenPercentFines(a.tfvWet), laa: laa(a.laa || {}),
      fi: flakiness(a.fi), pd: particleDensity({ ...(a.pd || {}) }), sss: soundness(a.sss),
    };
    r.wetDry = r.tfvDry.raw !== null && r.tfvWet.raw !== null ? Math.round(wetDryRatio(r.tfvDry.raw, r.tfvWet.raw)) : null;
    const sp = aggSpec(specId);
    const ck = (name, value, limit, kind, unit, d = 0) => ({ name, value, limit, kind, unit, d, pass: value === null || limit === null ? null : kind === 'max' ? value <= limit : value >= limit });
    r.checks = sp ? [
      ck('Los Angeles abrasion', r.laa.value, sp.laaMax, 'max', '%'),
      ck('Aggregate crushing value', r.acv.value, sp.acvMax, 'max', '%'),
      ck('10% fines value, dry', r.tfvDry.value, sp.tfvDryMin, 'min', 'kN'),
      ck('10% fines value, soaked', r.tfvWet.value, sp.tfvWetMin, 'min', 'kN'),
      ck('Wet/dry 10% fines ratio', r.wetDry, sp.wetDryMin, 'min', '%'),
      ck('Flakiness index', r.fi.value, sp.fiMax, 'max', '%'),
      ck('Water absorption', r.pd ? +r.pd.WA.toFixed(1) : null, sp.waMax, 'max', '%', 1),
      ck('Sulfate soundness loss', r.sss.value === null ? null : +r.sss.value.toFixed(1), sp.sssMax, 'max', '%', 1),
    ].filter((c) => c.limit !== null) : [];
    const p = r.checks.map((c) => c.pass);
    r.status = !r.checks.length ? 'NOLIMIT' : p.includes(false) ? 'FAIL' : p.includes(null) ? 'INCOMPLETE' : 'PASS';
    r.spec = sp;
    return r;
  }

  /* ---------- stabilisation ---------- */
  /* Gravel initial consumption of lime, GHA Specification cl. 2.9.3: the lowest stabiliser content at which the paste pH reaches
     the pH of the 10% lime control (a change of less than 0.02 counts as constant). Recorded to the nearest 0.5%. */
  function icl(points, control) {
    const pts = (points || []).map((p) => ({ pct: num(p.pct), pH: num(p.pH) })).filter((p) => p.pct !== null && p.pH !== null).sort((a, b) => a.pct - b.pct);
    const c = num(control), warnings = [];
    if (!pts.length) return { value: null, pts, warnings };
    let hit = null;
    if (c !== null) hit = pts.find((p) => p.pH >= c - 0.02);
    else { for (let k = 0; k < pts.length - 1; k++) if (Math.abs(pts[k + 1].pH - pts[k].pH) < 0.02) { hit = pts[k]; break; } warnings.push('No 10% lime control entered; the ICL is taken where the pH stops rising.'); }
    if (!hit) warnings.push('The pH did not reach the control value. Test higher stabiliser contents.');
    const maxPH = Math.max(...pts.map((p) => p.pH));
    if (maxPH < 12.3) warnings.push(`Highest pH is ${maxPH.toFixed(2)}. Saturated lime is usually about 12.4 at 25 °C; check the pH meter calibration and the lime.`);
    return { value: hit ? round(hit.pct, 0.5) : null, pts, warnings, control: c };
  }
  /* Unconfined compressive strength, BS 1924-2 cl. 4.1: failure load over the cross-section. Cylinders by diameter, cubes by side. */
  function ucsSpecimen(s, shape) {
    const P = num(s.load), d = num(s.d), h = num(s.h);
    if (P === null || !d) return { ucs: null };
    const area = shape === 'cube' ? d * d : (Math.PI * d * d) / 4;
    const volume = shape === 'cube' ? (d * d * d) / 1000 : h ? (area * h) / 1000 : null;
    const bulk = num(s.mass) && volume ? num(s.mass) / volume : null;
    return { ucs: (P * 1000) / area, area, volume, bulk };
  }
  /* Interpolate the content at which a property reaches a target, from points sorted by content. */
  function contentFor(pts, target) {
    if (target === null || pts.length < 1) return null;
    if (pts[0].v >= target) return pts[0].pct;
    for (let k = 0; k < pts.length - 1; k++) {
      const a = pts[k], b = pts[k + 1];
      if (a.v < target && b.v >= target) return a.pct + ((target - a.v) / (b.v - a.v)) * (b.pct - a.pct);
    }
    return null;
  }
  /* Targets after treatment, GHA Specification cl. 14.3.1, and minimum field density, cl. 14.8.2. */
  const STAB_USES = {
    formation: { label: 'Treated upper formation (cl. 14.3.1(a))', cbrMin: 15, piMax: 15, pmMax: 250, rc: 95, note: 'CBR ≥ 15 after 7 days curing and 4 days soaking at 95% MDD; PI ≤ 15; PM < 250' },
    subbase: { label: 'Cement or lime treated subbase (cl. 14.3.1(b))', cbrMin: 60, piMax: 10, pmMax: 250, rc: 95, note: 'CBR ≥ 60 after 7 days curing and 4 days soaking at 95% MDD; PI ≤ 10; PM < 250. Field density ≥ 95% MDD (cl. 14.8.2)' },
    inverted: { label: 'Stabilised subbase, inverted pavement (cl. 14.3.1(b))', ucsMin: 3, ucsMax: 6, piMax: 10, pmMax: 250, rc: 95, note: 'UCS 3–6 MPa; PI ≤ 10; PM < 250' },
    base: { label: 'Cement stabilised base (cl. 14.3.1(c))', ucsMin: 1.5, ucsMax: 3.0, piMax: 6, pmMax: 250, rc: 97, note: 'UCS 1.5–3.0 MPa after 7 days curing and 4 days soaking at 97% MDD; PI < 6; PM < 250. Field density ≥ 97% MDD (cl. 14.8.2)' },
    custom: { label: 'Project specification', rc: null, note: 'Enter the targets from the project specification' },
  };
  /* Mix design: mean UCS, CBR, PI and PM at each content; lowest content that meets the targets; design content at least ICL + 1% (cl. 14.5). */
  function stabDesign(D) {
    const T = { ...(STAB_USES[D.use] || {}), ...Object.fromEntries(Object.entries(D.targets || {}).filter(([, v]) => num(v) !== null).map(([k, v]) => [k, +v])) };
    const shape = D.shape || 'cyl', mdd = num(D.mdd);
    const rows = (D.rows || []).map((r) => {
      const sp = (r.specimens || []).map((s) => {
        const u = ucsSpecimen(s, shape), w = num(s.w);
        const dry = u.bulk && w !== null ? u.bulk / (1 + w / 100) : null;
        return { ...u, dry, rc: dry && mdd ? (100 * dry) / mdd : null };
      });
      const us = sp.map((s) => s.ucs).filter((v) => v !== null);
      const ucs = us.length ? mean(us) : null;
      const spread = us.length > 1 ? (Math.max(...us) - Math.min(...us)) / ucs : null;
      const soaked = num(r.soakedUcs);
      return { pct: num(r.pct), sp, ucs, n: us.length, spread, cbr: num(r.cbr), pi: num(r.pi), pm: num(r.pm), soakedRatio: soaked !== null && ucs ? (100 * soaked) / ucs : null };
    }).filter((r) => r.pct !== null).sort((a, b) => a.pct - b.pct);
    const warnings = [];
    rows.forEach((r) => { if (r.spread !== null && r.spread > 0.2) warnings.push(`${r.pct}%: the UCS specimens differ by ${(r.spread * 100).toFixed(0)}% of their mean. Check for a faulty specimen.`); });
    const ser = (k) => rows.filter((r) => r[k] !== null).map((r) => ({ pct: r.pct, v: r[k] }));
    const need = [];
    if (T.ucsMin != null) need.push({ name: 'UCS', at: contentFor(ser('ucs'), T.ucsMin) });
    if (T.cbrMin != null) need.push({ name: 'CBR', at: contentFor(ser('cbr'), T.cbrMin) });
    const piPts = ser('pi').map((p) => ({ pct: p.pct, v: -p.v })), pmPts = ser('pm').map((p) => ({ pct: p.pct, v: -p.v }));
    if (T.piMax != null && piPts.length) need.push({ name: 'PI', at: contentFor(piPts, -T.piMax) });
    if (T.pmMax != null && pmPts.length) need.push({ name: 'PM', at: contentFor(pmPts, -T.pmMax) });
    const strength = need.filter((x) => x.name === 'UCS' || x.name === 'CBR');
    const unmet = need.filter((x) => x.at === null);
    unmet.forEach((x) => warnings.push(`${x.name} target not reached at the contents tested. Test higher contents${x.name === 'UCS' || x.name === 'CBR' ? '' : ' or check the treated limits'}.`));
    if (!strength.length) warnings.push('Enter UCS or soaked CBR results for at least two contents.');
    const ucsCap = T.ucsMax != null ? contentFor(ser('ucs'), T.ucsMax) : null;
    const iclV = num(D.icl);
    const fromTests = need.length && !unmet.length ? Math.max(...need.map((x) => x.at)) : null;
    const minimum = iclV !== null ? iclV + 1 : null;
    let design = fromTests === null ? null : Math.ceil(Math.max(fromTests, minimum ?? 0) * 2 - 1e-9) / 2;
    if (design !== null && ucsCap !== null && design > ucsCap) warnings.push(`At ${design}% the UCS may exceed ${T.ucsMax} MPa (reached at about ${ucsCap.toFixed(1)}%). Shrinkage cracking risk: review the content or the material.`);
    if (design !== null && minimum !== null && minimum > fromTests) warnings.push(`Design content set by ICL + 1% (cl. 14.5), not by strength.`);
    return { rows, targets: T, need, fromTests, minimum, design, ucsCap, warnings };
  }
  /* Spreading rate for mix-in-place: stabiliser per m² for a layer at the target density. */
  function spreadRate(pct, mdd, rcPct, thicknessMm, bagKg) {
    const p = num(pct), d = num(mdd), rc = num(rcPct) ?? 100, t = num(thicknessMm), bag = num(bagKg) || 50;
    if (p === null || !d || !t) return null;
    const kgm2 = (p / 100) * d * 1000 * (rc / 100) * (t / 1000);
    return { kgm2, m2PerBag: bag / kgm2, gridM: Math.sqrt(bag / kgm2), bag };
  }

  const api = {
    num, tinMoisture, moistureOf, FD_METHODS, sandDensity, sandReplacement, coreCutter, nuclear, fieldDensity, relativeCompaction,
    acv, tenPercentFines, wetDryRatio, LAA_GRADINGS, laa, FI_FRACTIONS, flakiness, waterDensity, particleDensity, soundness,
    AGG_SPECS, aggSpec, analyseAggregate, icl, ucsSpecimen, contentFor, STAB_USES, stabDesign, spreadRate,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GeoRoad = api;
})(typeof window !== 'undefined' ? window : globalThis);
