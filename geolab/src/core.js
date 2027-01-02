/* GeoLab core calculations — compaction (BS 1377-4 / ASTM D698, D1557)
   and CBR (BS 1377-4 / ASTM D1883), plus specification compliance.
   Pure functions only: no DOM. Shared by the page and the test script. */
(function (root) {
  'use strict';

  const RHO_W = 1.0; // Mg/m3

  // ---------- Method definitions ----------
  const COMPACTION_METHODS = {
    'BS-2.5': { label: 'BS 1377-4 — 2.5 kg rammer (light)', std: 'BS', mouldVol: 1000, layers: 3, blows: 27 },
    'BS-4.5': { label: 'BS 1377-4 — 4.5 kg rammer (heavy)', std: 'BS', mouldVol: 1000, layers: 5, blows: 27 },
    'ASTM-D698': { label: 'ASTM D698 — standard effort', std: 'ASTM', mouldVol: 943.9, layers: 3, blows: 25 },
    'ASTM-D1557': { label: 'ASTM D1557 — modified effort', std: 'ASTM', mouldVol: 943.9, layers: 5, blows: 25 },
    // GHA Standard Specification 2007, cl. 2.4.2(a): GHA S1 uses the 4.5 kg rammer, equivalent to AASHTO T 180.
    // Cl. 2.4.1(b): material retained on 19 mm is discarded and not replaced.
    'GHA-S1': { label: 'GHA S1 — 4.5 kg rammer (≡ AASHTO T 180)', std: 'GHA', mouldVol: 2124, layers: 5, blows: 56,
      note: 'GHA cl. 2.4.1(b): sieve over 19 mm, discard the retained fraction and do not replace it. Check the mould volume against your equipment.' },
    // GHA S4 (draft 1996): cohesionless soil finer than 37.5 mm; the height of each specimen is measured (cl. 3.4.3, 4.2)
    'GHA-S4': { label: 'GHA S4 — vibrating hammer (sands, fine gravels, crushed stone)', std: 'GHA', mouldVol: 2124, layers: 3, hammer: true, maxSize: 37.5,
      note: 'GHA S4: soil finer than 37.5 mm in three layers, each vibrated for 60 seconds under 300 to 400 N. For clean sands and gravels and graded crushed stone that drain freely. Specimens must be 117 to 123 mm high.' },
  };
  /* Cross-sectional area factor of the S4 mould, g / (kg/m3 x mm): mass of water that fills it / (water density x height) (cl. 5.3).
     Without a calibration, the area of a true 152.4 mm mould. S4 cl. 4.2 prints 0.01815 for it, but pi/4 x 0.1524^2 = 0.01824. */
  const CSA_TRUE = (Math.PI / 4) * 0.1524 * 0.1524;
  const WATER_DENSITY = [999.13, 998.97, 998.80, 998.62, 998.43, 998.23, 998.02, 997.80, 997.56, 997.32, 997.07, 996.81, 996.54, 996.26, 995.97, 995.67]; // kg/m3, 15 to 30 C, Table 5.3
  function csaFactor(c) {
    const given = num(c.csa), m = num(c.csaWater), h = num(c.csaHeight), T = num(c.csaTemp) ?? 25;
    if (given) return { value: given, from: 'entered' };
    if (m > 0 && h > 0) { const t = Math.min(30, Math.max(15, T)) - 15, i = Math.min(14, Math.floor(t)), rho = WATER_DENSITY[i] + (t - i) * (WATER_DENSITY[i + 1] - WATER_DENSITY[i]); return { value: m / (rho * h), from: 'calibration' }; }
    return { value: CSA_TRUE, from: 'true 152.4 mm mould' };
  }

  const CBR_METHODS = {
    BS: {
      label: 'BS 1377-4 (clause 7)',
      pen: [2.5, 5.0],
      stdForce: [13.2, 20.0], // kN
      specimenHeight: 127, // mm
      mouldVol: 2305, // cm3
    },
    ASTM: {
      label: 'ASTM D1883',
      pen: [2.54, 5.08],
      // 6.9 MPa and 10.3 MPa on a 1935 mm2 (3 in2) piston
      stdForce: [13.35, 19.93],
      specimenHeight: 116.4,
      mouldVol: 2124,
    },
    // GHA S2 (draft 1996): the value at 2.54 mm is the result (cl. 4.3.2); three specimens at MDD and OMC are averaged (cl. 5.1). Standard forces from Form S2/2.
    GHA: {
      label: 'GHA S2 (value at 2.54 mm)',
      pen: [2.54, 5.08],
      stdForce: [13.344, 20.016],
      specimenHeight: 116.4,
      mouldVol: 2124,
      firstOnly: true,
    },
  };

  const num = (v) => (v === '' || v === null || v === undefined || isNaN(+v) ? null : +v);

  // ---------- Moisture & density ----------
  function moistureFromTin(tin, tinWet, tinDry) {
    tin = num(tin); tinWet = num(tinWet); tinDry = num(tinDry);
    if (tin === null || tinWet === null || tinDry === null) return null;
    const dry = tinDry - tin;
    if (dry <= 0 || tinWet < tinDry) return null;
    return ((tinWet - tinDry) / dry) * 100;
  }

  function bulkDensity(mouldPlusSoil, mouldMass, vol) {
    mouldPlusSoil = num(mouldPlusSoil); mouldMass = num(mouldMass); vol = num(vol);
    if (mouldPlusSoil === null || mouldMass === null || !vol) return null;
    const m = mouldPlusSoil - mouldMass;
    if (m <= 0) return null;
    return m / vol; // g/cm3 == Mg/m3
  }

  function dryDensity(bulk, w) {
    if (bulk === null || w === null) return null;
    return bulk / (1 + w / 100);
  }

  // Dry density at a given air-voids content (fraction), Mg/m3
  function airVoidsDensity(w, Gs, Va) {
    return (RHO_W * (1 - Va)) / (1 / Gs + w / 100);
  }

  // ---------- Least-squares polynomial ----------
  function polyfit(xs, ys, order) {
    const n = order + 1;
    const A = Array.from({ length: n }, () => new Array(n + 1).fill(0));
    for (let k = 0; k < xs.length; k++) {
      const pw = [];
      for (let i = 0; i <= 2 * order; i++) pw.push(Math.pow(xs[k], i));
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) A[r][c] += pw[r + c];
        A[r][n] += ys[k] * pw[r];
      }
    }
    // Gaussian elimination with partial pivoting
    for (let i = 0; i < n; i++) {
      let p = i;
      for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
      [A[i], A[p]] = [A[p], A[i]];
      if (Math.abs(A[i][i]) < 1e-12) return null;
      for (let r = 0; r < n; r++) {
        if (r === i) continue;
        const f = A[r][i] / A[i][i];
        for (let c = i; c <= n; c++) A[r][c] -= f * A[i][c];
      }
    }
    return A.map((row, i) => row[n] / row[i]); // coefficients c0..cn
  }

  const polyval = (c, x) => c.reduce((s, ci, i) => s + ci * Math.pow(x, i), 0);

  // ---------- Compaction ----------
  /* input: { method, mouldMass, mouldVol, Gs, fitOrder, points:[{mouldSoil, tinNo, tin (tin mass), tinWet, tinDry}] } */
  function analyseCompaction(input) {
    const warnings = [];
    const vol = num(input.mouldVol), hammer = !!(COMPACTION_METHODS[input.method] || {}).hammer, csa = hammer ? csaFactor(input) : null;
    const Gs = num(input.Gs) || 2.65;
    const pts = (input.points || []).map((p, i) => {
      const w = moistureFromTin(p.tin, p.tinWet, p.tinDry);
      const h = hammer ? num(p.h) : null;
      const rb = bulkDensity(p.mouldSoil, input.mouldMass, hammer ? (h ? csa.value * h * 1000 : null) : vol);
      const rd = dryDensity(rb, w);
      const reject = h !== null && (h < 117 || h > 123);
      if (reject) warnings.push(`Point ${i + 1}: the specimen is ${h} mm high. GHA S4 (cl. 3.4.3) rejects specimens outside 117 to 123 mm, so it is left out of the curve. Compact a new one.`);
      return { i: i + 1, w, bulk: rb, dry: rd, reject };
    });
    if (hammer) {
      if (csa.value < 0.0175 || csa.value > 0.019) warnings.push(`The mould area factor is ${csa.value.toFixed(5)}. It should be close to 0.0182. Check the calibration.`);
      const air = (input.points || []).map((p, i) => (num(p.added) !== null && pts[i].w !== null ? pts[i].w - num(p.added) : null)).filter((v) => v !== null);
      if (air.length > 1 && Math.max(...air) - Math.min(...air) >= 0.4) warnings.push(`The air-dry moisture worked back from the points varies by ${(Math.max(...air) - Math.min(...air)).toFixed(1)}%. GHA S4 (cl. 4.1) expects less than 0.4%: check the weighings, the mixing and the sample splitting.`);
    }
    const valid = pts.filter((p) => p.w !== null && p.dry !== null && !p.reject);
    const out = { points: pts, valid, Gs, csa, maxSize: (COMPACTION_METHODS[input.method] || {}).maxSize || 19, warnings, mdd: null, omc: null, coeffs: null };

    if (valid.length < 3) {
      warnings.push('Enter at least 3 complete points to fit the compaction curve. BS 1377-4 and ASTM both call for at least 5.');
      return out;
    }
    if (valid.length < 5) warnings.push('Fewer than 5 points. BS 1377-4 and ASTM D698/D1557 recommend at least 5.');

    // Points above the zero air voids line indicate a data or Gs error
    valid.forEach((p) => {
      const zav = airVoidsDensity(p.w, Gs, 0);
      if (p.dry > zav + 0.005) warnings.push(`Point ${p.i} plots above the zero air voids line. Check the masses, moisture content or the particle density (Gs = ${Gs}).`);
    });

    let order = num(input.fitOrder) || 2;
    if (order >= valid.length) order = valid.length - 1;
    const xs = valid.map((p) => p.w), ys = valid.map((p) => p.dry);
    const c = polyfit(xs, ys, order);
    if (!c) { warnings.push('The curve could not be fitted to these points.'); return out; }
    out.coeffs = c; out.order = order;

    const wMin = Math.min(...xs), wMax = Math.max(...xs);
    out.wMin = wMin; out.wMax = wMax;
    // dense search for the maximum within the tested range
    let best = { w: wMin, d: polyval(c, wMin) };
    const N = 2000;
    for (let k = 0; k <= N; k++) {
      const w = wMin + ((wMax - wMin) * k) / N;
      const d = polyval(c, w);
      if (d > best.d) best = { w, d };
    }
    const span = wMax - wMin;
    if (best.w <= wMin + span * 0.01 || best.w >= wMax - span * 0.01) {
      warnings.push('The peak is at the edge of the tested moisture range. Add points on the dry and wet sides so the peak is bracketed.');
      out.peakBracketed = false;
    } else out.peakBracketed = true;

    // R² of the fit
    const mean = ys.reduce((a, b) => a + b, 0) / ys.length;
    const ssTot = ys.reduce((s, y) => s + (y - mean) ** 2, 0);
    const ssRes = ys.reduce((s, y, k) => s + (y - polyval(c, xs[k])) ** 2, 0);
    out.r2 = ssTot > 0 ? 1 - ssRes / ssTot : 1;

    out.mdd = best.d;
    out.omc = best.w;
    out.airVoidsAtPeak = 1 - best.d * (1 / Gs + best.w / 100) / RHO_W;
    return out;
  }

  /* Reference density for the field where the soil holds stone too large for the compaction mould (GHA S1 cl. 1.3, 3.4; as ASTM D4718).
     mdd, omc: of the fraction finer than 19 mm; pct: dry mass retained on 19 mm, % of the whole sample; Gb: bulk specific gravity (oven-dry) of
     the stone; abs: its water absorption, %; rhoW: density of water, Mg/m3.
     cD = 100 D G W / (D Pc + G W Pf). Up to 5% needs no correction. Above 30% S1 says the method does not suit the soil. */
  function oversizeCorrection(o) {
    const D = num(o.mdd), w = num(o.omc), pct = num(o.pct), G = num(o.Gb), abs = num(o.abs), rw = num(o.rhoW) || 0.9971, size = num(o.size) || 19; // size: the largest the mould takes
    const out = { pct, size, Gb: G, abs, applied: false, mdd: D, omc: w, warnings: [] };
    if (D === null || pct === null || pct <= 5) return out;
    if (pct >= 100) { out.warnings.push(`The stone over ${size} mm must be less than 100%. Check the entry.`); return out; }
    if (G === null) { out.warnings.push(`${pct.toFixed(0)}% of the sample is retained on ${size} mm. Field densities will read high against the uncorrected MDD: enter the bulk specific gravity of the stone so that the MDD can be corrected (GHA S1 cl. 3.4).`); return out; }
    if (G < 1.5 || G > 3.5) { out.warnings.push('The bulk specific gravity of the stone should be between 1.5 and 3.5 (usually 2.5 to 2.8). The MDD is not corrected until it is checked.'); return out; }
    const Pf = 100 - pct;
    out.mdd = (100 * D * G * rw) / (D * pct + G * rw * Pf);
    out.omc = w === null ? null : (w * Pf + (abs || 0) * pct) / 100;
    out.applied = true;
    if (abs === null) out.warnings.push('No water absorption entered for the stone: the corrected OMC takes it as zero.');
    if (pct > 30) out.warnings.push(`${pct.toFixed(0)}% is retained on ${size} mm. GHA S1 (cl. 1.3) says this way of controlling compaction does not suit soil with more than 30%. Treat the corrected MDD as a guide and agree the control method with the engineer.`);
    return out;
  }

  // ---------- CBR ----------
  function interp(xs, ys, x) {
    if (x < xs[0] || x > xs[xs.length - 1]) return null;
    for (let i = 0; i < xs.length - 1; i++) {
      if (x >= xs[i] && x <= xs[i + 1]) {
        const t = (x - xs[i]) / (xs[i + 1] - xs[i] || 1);
        return ys[i] + t * (ys[i + 1] - ys[i]);
      }
    }
    return null;
  }

  /* Origin correction for a curve that is concave upward at the start
     (BS 1377-4 7.4.4 / ASTM D1883 fig.): the tangent at the steepest part of
     the early curve is extended to the penetration axis and that intercept
     becomes the corrected zero. */
  function originCorrection(pen, force, limitPen) {
    let sMax = 0, iMax = -1;
    for (let i = 0; i < pen.length - 1; i++) {
      if (pen[i] > limitPen) break;
      const s = (force[i + 1] - force[i]) / (pen[i + 1] - pen[i]);
      if (s > sMax) { sMax = s; iMax = i; }
    }
    if (iMax <= 0 || sMax <= 0) return { shift: 0, slope: sMax, iMax };
    const s0 = (force[1] - force[0]) / (pen[1] - pen[0]);
    if (s0 >= 0.8 * sMax) return { shift: 0, slope: sMax, iMax }; // not concave up
    const x0 = pen[iMax] - force[iMax] / sMax;
    return { shift: Math.max(0, x0), slope: sMax, iMax, anchor: { p: pen[iMax], f: force[iMax] } };
  }

  /* one face (top or bottom): readings [{pen, force}] in mm, kN */
  function analyseCbrFace(readings, methodKey, applyCorrection) {
    const m = CBR_METHODS[methodKey];
    const rows = readings
      .map((r) => ({ pen: num(r.pen), force: num(r.force) }))
      .filter((r) => r.pen !== null && r.force !== null)
      .sort((a, b) => a.pen - b.pen);
    if (rows.length < 3) return null;
    if (rows[0].pen !== 0) rows.unshift({ pen: 0, force: 0 });
    const pen = rows.map((r) => r.pen), force = rows.map((r) => r.force);
    const corr = applyCorrection ? originCorrection(pen, force, m.pen[1]) : { shift: 0 };
    const vals = m.pen.map((p, k) => {
      const f = interp(pen, force, p + corr.shift);
      return f === null ? null : { pen: p, force: f, cbr: (f / m.stdForce[k]) * 100 };
    });
    if (vals.some((v) => v === null)) return { rows, corr, vals, cbr: null, error: `Readings must reach ${(m.pen[1] + corr.shift).toFixed(2)} mm penetration.` };
    const governing = !m.firstOnly && vals[1].cbr > vals[0].cbr ? 1 : 0;
    return { rows, corr, vals, governing, cbr: vals[governing].cbr };
  }

  /* specimen: { label, blows, mouldMass, mouldSoil, mouldVol, w, swellInitial, swellFinal, height, correction,
                 readings:[{pen, top, bottom}] } */
  function analyseCbrSpecimen(sp, methodKey, mdd) {
    const m = CBR_METHODS[methodKey];
    const warnings = [];
    const rb = bulkDensity(sp.mouldSoil, sp.mouldMass, num(sp.mouldVol) || m.mouldVol);
    const rd = dryDensity(rb, num(sp.w));
    const rel = rd !== null && mdd ? (rd / mdd) * 100 : null;
    const corr = sp.correction !== false;
    const top = analyseCbrFace((sp.readings || []).map((r) => ({ pen: r.pen, force: r.top })), methodKey, corr);
    const bottom = analyseCbrFace((sp.readings || []).map((r) => ({ pen: r.pen, force: r.bottom })), methodKey, corr);
    const faces = [top, bottom].filter((f) => f && f.cbr !== null);
    let cbr = null;
    if (faces.length) cbr = faces.reduce((s, f) => s + f.cbr, 0) / faces.length;
    if (faces.length === 2) {
      const diff = Math.abs(top.cbr - bottom.cbr) / cbr;
      if (diff > 0.1) warnings.push(`Top and bottom differ by ${(diff * 100).toFixed(0)}% of their mean. Check the specimen before reporting the mean.`);
    }
    [top, bottom].forEach((f, k) => { if (f && f.error) warnings.push(`${k ? 'Bottom' : 'Top'}: ${f.error}`); });
    if ((top && top.governing === 1) || (bottom && bottom.governing === 1)) {
      warnings.push(methodKey === 'ASTM'
        ? 'The 5.08 mm value governs. ASTM D1883 asks for a repeat test; use the 5.08 mm value if the repeat agrees.'
        : 'The 5.0 mm value governs and is reported (BS 1377-4).');
    }
    const replicate = !!m.firstOnly; // GHA S2 specimens are repeats of one another, not a density series
    if (m.firstOnly) {
      if ([top, bottom].some((f) => f && f.cbr !== null && f.vals[1].cbr > f.vals[0].cbr)) warnings.push('The 5.08 mm value is higher, but GHA S2 (cl. 4.3.2) reports the 2.54 mm value.');
      if (corr && [top, bottom].some((f) => f && f.corr.anchor && f.corr.shift > 0 && f.corr.anchor.p > 2.54)) warnings.push('The curve is still bending upwards beyond 2.54 mm. GHA S2 (cl. 4.3.1) makes no zero correction for such collapsing materials: untick the origin correction.');
    }
    const si = num(sp.swellInitial), sf = num(sp.swellFinal), h = num(sp.height) || m.specimenHeight;
    const swell = si !== null && sf !== null ? ((sf - si) / h) * 100 : null;
    return { label: sp.label, blows: sp.blows, bulk: rb, dry: rd, rel, top, bottom, cbr, swell, replicate, warnings };
  }

  /* Two or more specimens compacted to the same density (within 2% of MDD), as GHA S2 asks: their mean is the result at that density.
     They say nothing about the CBR at a lower density. */
  function cbrReplicates(specimens) {
    const p = specimens.filter((s) => s.rel !== null && s.cbr !== null); if (p.length < 2 || !p.every((s) => s.replicate)) return null;
    const r = p.map((s) => s.rel); if (Math.max(...r) - Math.min(...r) >= 2) return null;
    const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length, sw = p.map((s) => s.swell).filter((v) => v !== null && v !== undefined);
    return { n: p.length, rel: mean(r), cbr: mean(p.map((s) => s.cbr)), dry: mean(p.map((s) => s.dry)), swell: sw.length ? mean(sw) : null };
  }
  /* CBR at a target % of MDD, interpolated from the specimens (linear CBR vs dry density) */
  function cbrAtCompaction(specimens, targetPct) {
    const pts = specimens.filter((s) => s.rel !== null && s.cbr !== null).map((s) => ({ x: s.rel, y: s.cbr, swell: s.swell }))
      .sort((a, b) => a.x - b.x);
    if (!pts.length) return null;
    if (pts.length === 1) {
      const p = pts[0];
      return { cbr: p.y, swell: p.swell, extrapolated: Math.abs(p.x - targetPct) > 0.5, single: true };
    }
    const rep = cbrReplicates(specimens);
    if (rep) return Math.abs(rep.rel - targetPct) <= 1 ? { cbr: rep.cbr, swell: rep.swell, extrapolated: false, replicates: rep.n } : null;
    let i = pts.findIndex((p) => p.x >= targetPct);
    let extrapolated = false;
    if (i === -1) { i = pts.length - 1; extrapolated = true; }
    else if (i === 0) { i = 1; extrapolated = pts[0].x > targetPct; }
    const a = pts[i - 1], b = pts[i];
    const t = (targetPct - a.x) / (b.x - a.x || 1);
    const cbr = Math.max(0, a.y + t * (b.y - a.y));
    const swell = a.swell !== null && b.swell !== null ? a.swell + t * (b.swell - a.swell) : (a.swell ?? b.swell);
    return { cbr, swell, extrapolated };
  }


  // ---------- Grading (BS 1377-2 cl. 9 / ASTM D6913) ----------
  const SIEVE_SETS = {
    BS: { label: 'BS 1377-2 / BS ISO 3310 sieves', sizes: [75, 63, 50, 37.5, 28, 20, 14, 10, 6.3, 5, 3.35, 2, 1.18, 0.6, 0.425, 0.3, 0.212, 0.15, 0.063],
      bounds: { cobble: 63, gravel: 2, fines: 0.063 } },
    ASTM: { label: 'ASTM D6913 / E11 sieves', sizes: [75, 50, 37.5, 25, 19, 12.5, 9.5, 4.75, 2, 0.85, 0.425, 0.25, 0.15, 0.106, 0.075],
      bounds: { cobble: 75, gravel: 4.75, fines: 0.075 } },
    // GHA S7 (draft 1996) cl. 2.2; gravel, sand and fines as in GHA S10 (AASHTO M 145)
    GHA: { label: 'GHA S7 sieves', sizes: [75, 53, 37.5, 26.5, 19, 13.2, 9.5, 6.7, 4.75, 2, 1, 0.425, 0.3, 0.15, 0.075],
      bounds: { cobble: 75, gravel: 2, fines: 0.075 }, split: true },
  };

  /* Sieving in two parts (GHA S7 cl. 5): everything coarser than the split sieve (19 mm) is weighed air-dry; only a part of the finer soil is
     washed and sieved. airFine: air-dry mass of all the soil passing the split sieve; wCoarse, wFine: air-dry moisture contents, %;
     subMass: air-dry mass of the part that is washed. Masses retained: air-dry above the split, oven-dry below it. */
  function splitMasses(g) {
    const size = num(g.splitSize) || 19, A = num(g.airFine), wc = num(g.wCoarse) ?? 0, wf = num(g.wFine) ?? 0, B = num(g.subMass), warnings = [];
    if (!A || A <= 0) warnings.push(`Enter the air-dry mass of all the soil passing ${size} mm.`);
    if (!B || B <= 0) warnings.push('Enter the air-dry mass of the part that was washed and sieved.');
    if (A && B && B > A) warnings.push('The part sieved cannot be heavier than all the soil passing the split sieve. Check the masses.');
    if (num(g.wCoarse) === null || num(g.wFine) === null) warnings.push('Moisture contents of the air-dry soil are taken as zero until they are entered.');
    const coarse = (g.rows || []).reduce((s, r) => s + (num(r.size) >= size ? num(r.retained) || 0 : 0), 0) / (1 + wc / 100);
    const fine = A > 0 ? A / (1 + wf / 100) : null, subDry = B > 0 ? B / (1 + wf / 100) : null, ok = fine !== null && subDry !== null && B <= A;
    return { size, wc, wf, coarse, fine, subDry, total: ok ? coarse + fine : null, pass: ok ? (100 * fine) / (coarse + fine) : null, warnings };
  }
  /* Dry mass retained on 19 mm (or the size given), % of the whole sample */
  function oversizePct(gr, size) { const p = gr && gr.ok ? passingAt(gr.rows, size || 19) : null; return p === null ? null : 100 - p; }

  /* input: { set, totalDry, rows:[{size, retained}] } -> % passing by log-linear interpolation helpers */
  function analyseGrading(input) {
    const warnings = [];
    const split = input.split ? splitMasses(input) : null;
    const M = split ? split.total : num(input.totalDry);
    const rows = (input.rows || []).map((r) => ({ size: num(r.size), retained: num(r.retained) }))
      .filter((r) => r.size !== null && r.size > 0).sort((a, b) => b.size - a.size);
    const out = { rows: [], warnings, ok: false };
    if (split) { out.split = split; warnings.push(...split.warnings); if (!split.total) return out; }
    if (!M || M <= 0) { warnings.push('Enter the total dry mass of the sample.'); return out; }
    let cum = 0;
    if (split) rows.forEach((r) => { // the two parts are sieved separately: see splitMasses
      if (r.size >= split.size) { cum += r.retained || 0; out.rows.push({ size: r.size, retained: r.retained, cumRetained: cum, passing: 100 - (100 * cum) / (1 + split.wc / 100) / M }); return; }
      split.cumFine = (split.cumFine || 0) + (r.retained || 0);
      out.rows.push({ size: r.size, retained: r.retained, cumRetained: split.cumFine, passing: Math.max(0, split.pass * (1 - split.cumFine / split.subDry)) });
    });
    else rows.forEach((r) => {
      cum += r.retained || 0;
      out.rows.push({ size: r.size, retained: r.retained, cumRetained: cum, passing: Math.max(0, ((M - cum) / M) * 100) });
    });
    // hydrometer points below the smallest sieve extend the curve (input.fine = [{size, passing}])
    const last = out.rows.length ? out.rows[out.rows.length - 1] : null;
    if (last && Array.isArray(input.fine)) {
      input.fine.filter((p) => p.size > 0 && p.size < last.size && p.passing !== null).sort((a, b) => b.size - a.size)
        .forEach((p) => out.rows.push({ size: p.size, retained: null, cumRetained: null, passing: Math.max(0, Math.min(last.passing, p.passing)), hydro: true }));
      out.hasFine = out.rows.some((r) => r.hydro);
    }
    if (split && split.cumFine > split.subDry + 0.5) warnings.push(`Masses retained below ${split.size} mm add up to ${split.cumFine.toFixed(1)} g, more than the dry mass of the part sieved (${split.subDry.toFixed(1)} g). Check the entries.`);
    if (!split && cum > M + 0.5) warnings.push(`Masses retained add up to ${cum.toFixed(1)} g, more than the total dry mass (${M} g). Check the entries.`);
    for (let i = 1; i < out.rows.length; i++) if (!out.rows[i].hydro && out.rows[i].passing > out.rows[i - 1].passing + 1e-9) warnings.push('Percentage passing increases at a smaller sieve. Check the masses.');
    out.ok = out.rows.length >= 2;
    out.passingAt = (d) => passingAt(out.rows, d);
    out.sizeAt = (p) => sizeAtPassing(out.rows, p);
    const set = SIEVE_SETS[input.set] || SIEVE_SETS.BS;
    const P = (d) => passingAt(out.rows, d);
    const pc = P(set.bounds.cobble), pg = P(set.bounds.gravel), pf = P(set.bounds.fines);
    out.fractions = {
      cobbles: pc === null ? null : 100 - pc,
      gravel: pc !== null && pg !== null ? pc - pg : null,
      sand: pg !== null && pf !== null ? pg - pf : null,
      fines: pf,
    };
    if (out.hasFine) {
      const pclay = P(num(input.claySize) || 0.002);
      out.fractions.clay = pclay;
      out.fractions.silt = pf !== null && pclay !== null ? pf - pclay : null;
    }
    out.claySize = num(input.claySize) || 0.002;
    const D10 = sizeAtPassing(out.rows, 10), D30 = sizeAtPassing(out.rows, 30), D60 = sizeAtPassing(out.rows, 60);
    out.D = { D10, D30, D60 };
    out.Cu = D10 && D60 ? D60 / D10 : null;
    out.Cc = D10 && D30 && D60 ? (D30 * D30) / (D10 * D60) : null;
    const p2 = P(2), p425 = P(0.425), p075 = P(0.075);
    out.key = { p2, p425, p075, p475: P(4.75) };
    out.GM = p2 !== null && p425 !== null && p075 !== null ? (300 - (p2 + p425 + p075)) / 100 : null;
    // Gravel wearing course grading coefficient, GHA Table 10.1: Gc = (P26.5 - P2) x P4.75 / 100,
    // with the grading normalised to 100 % passing 37.5 mm.
    const p375 = P(37.5), p265 = P(26.5), p475 = P(4.75);
    if (p375 && p265 !== null && p2 !== null && p475 !== null) {
      const n = (v) => (v / p375) * 100;
      out.Gc = ((n(p265) - n(p2)) * n(p475)) / 100;
      out.p425norm = p425 !== null ? n(p425) : null;
    } else out.Gc = null;
    if (input.set === 'BS' && p075 !== null) out.p075Interpolated = true;
    return out;
  }

  // log-linear interpolation of % passing at size d
  function passingAt(rows, d) {
    if (!rows.length) return null;
    if (d >= rows[0].size) return rows[0].passing >= 99.999 || d === rows[0].size ? rows[0].passing : null;
    for (let i = 0; i < rows.length - 1; i++) {
      const a = rows[i], b = rows[i + 1];
      if (d <= a.size && d >= b.size) {
        const t = (Math.log10(d) - Math.log10(b.size)) / (Math.log10(a.size) - Math.log10(b.size));
        return b.passing + t * (a.passing - b.passing);
      }
    }
    return null; // finer than the smallest sieve
  }
  /* For a limit of 100% passing. Where the specified size was not sieved, the line between two sieves always shows a little retained, which
     would fail every sample. If the next sieve up is within 10% of the size (53 mm for 50 mm) and passes everything, that result is used. */
  function passingAll(rows, d) {
    const up = rows.filter((r) => r.size >= d).pop();
    return up && up.size !== d && up.size <= d * 1.1 && up.passing >= 99.999 ? { passing: up.passing, sieve: up.size } : { passing: passingAt(rows, d), sieve: null };
  }
  function sizeAtPassing(rows, p) {
    for (let i = 0; i < rows.length - 1; i++) {
      const a = rows[i], b = rows[i + 1];
      if (a.passing >= p && b.passing <= p && a.passing !== b.passing) {
        const t = (p - b.passing) / (a.passing - b.passing);
        return Math.pow(10, Math.log10(b.size) + t * (Math.log10(a.size) - Math.log10(b.size)));
      }
    }
    return null;
  }

  // ---------- Atterberg limits (BS 1377-2 cl. 4 & 5 / ASTM D4318) ----------
  const LIMIT_METHODS = {
    cone: { label: 'BS 1377-2 cone penetrometer (clause 4.3)', x: 'Cone penetration (mm)' },
    ghacone: { label: 'GHA S6 cone penetrometer (three points)', x: 'Cone penetration (mm)' },
    casagrande: { label: 'ASTM D4318 / BS 1377-2 4.5 / GHA S6 Casagrande, multipoint', x: 'Number of blows' },
  };

  /* input: { method, llPoints:[{x, tin, tinWet, tinDry}], plPoints:[{tin, tinWet, tinDry}], nonPlastic, lsInitial, lsFinal } */
  function analyseLimits(input) {
    const warnings = [];
    const method = input.method === 'casagrande' ? 'casagrande' : 'cone', gha = input.method === 'ghacone', plTol = gha ? 2 : 1;
    const ll = (input.llPoints || []).map((p, i) => ({ i: i + 1, x: num(p.x), w: moistureFromTin(p.tin, p.tinWet, p.tinDry) }));
    const llv = ll.filter((p) => p.x !== null && p.w !== null && p.x > 0);
    const pl = (input.plPoints || []).map((p, i) => ({ i: i + 1, w: moistureFromTin(p.tin, p.tinWet, p.tinDry) }));
    const plv = pl.filter((p) => p.w !== null);
    const out = { method, ll, pl, warnings, LL: null, PL: null, PI: null, nonPlastic: !!input.nonPlastic };

    if (llv.length >= 2) {
      const tx = (x) => (method === 'cone' ? x : Math.log10(x));
      const c = polyfit(llv.map((p) => tx(p.x)), llv.map((p) => p.w), 1);
      if (c) {
        out.line = c;
        out.LLraw = polyval(c, tx(method === 'cone' ? 20 : 25));
        out.LL = Math.round(out.LLraw);
        if (method === 'casagrande' && c[1] > 0) warnings.push('Moisture content should fall as the number of blows rises. Check the points.');
        if (method === 'cone' && c[1] < 0) warnings.push('Moisture content should rise with cone penetration. Check the points.');
      }
    }
    if (llv.length < (method === 'cone' && !gha ? 4 : 3)) warnings.push(gha ? 'GHA S6 asks for three cone points: 15–18, 18–22 and 22–25 mm.' : method === 'cone' ? 'BS 1377-2 asks for at least four cone points.' : 'ASTM D4318 multipoint asks for at least three points.');
    if (method === 'cone' && llv.some((p) => p.x < 15 || p.x > 25)) warnings.push('Cone penetrations should lie between 15 mm and 25 mm.');
    if (method === 'casagrande' && llv.some((p) => p.x < 15 || p.x > 35)) warnings.push('Blow counts should lie between 15 and 35.');

    if (!out.nonPlastic && plv.length) {
      out.PLraw = plv.reduce((s, p) => s + p.w, 0) / plv.length;
      out.PL = Math.round(out.PLraw);
      const ws = plv.map((p) => p.w);
      if (plv.length >= 2 && Math.max(...ws) - Math.min(...ws) > plTol) warnings.push(gha ? 'Plastic limit determinations differ by more than 2 percentage points. GHA S6 (cl. 7.3.1) asks for a repeat.' : 'Plastic limit determinations differ by more than 1 percentage point. Consider repeating them.');
    }
    if (out.LL !== null && out.PL !== null) {
      if (out.PL >= out.LL) { out.nonPlastic = true; warnings.push('Plastic limit is equal to or above the liquid limit, so the soil is reported as non-plastic.'); }
      else out.PI = out.LL - out.PL;
    }
    if (out.nonPlastic) { out.PI = 0; out.PL = null; }
    const li = num(input.lsInitial), byGap = input.lsBy === 'gap', gap = num(input.lsGap), lf = !byGap ? num(input.lsFinal) : gap !== null && li ? li - gap : null; // GHA S6 measures the gap itself
    if (li && lf !== null && lf > li) warnings.push(`The dried length (${lf} mm) is more than the initial length (${li} mm). Check the trough: BS 1377 uses 140 mm, GHA S6 uses 150 mm.`);
    out.LS = li && lf !== null && lf <= li ? (byGap ? Math.round((1 - lf / li) * 200) / 2 : Math.round((1 - lf / li) * 1000) / 10) : null; // to 0.1%; GHA S6 (cl. 6.2.1) to the nearest 0.5%
    return out;
  }

  // ---------- Classification ----------
  const aLine = (LL) => 0.73 * (LL - 20);

  // fine-grained group per ASTM D2487 plasticity chart (inorganic)
  function fineGroup(LL, PI) {
    if (LL === null || PI === null) return null;
    if (LL < 50) {
      if (PI > 7 && PI >= aLine(LL)) return 'CL';
      if (PI >= 4 && PI <= 7 && PI >= aLine(LL)) return 'CL-ML';
      return 'ML';
    }
    return PI >= aLine(LL) ? 'CH' : 'MH';
  }

  /* ASTM D2487 USCS symbol and group name (inorganic soils; no organic or peat check) */
  function classifyUSCS(gr, lim) {
    if (!gr || !gr.ok) return null;
    const F = gr.key.p075, P4 = gr.key.p475;
    if (F === null || P4 === null) return { symbol: null, note: 'Sieves must cover 4.75 mm and 0.075 mm.' };
    const LL = lim && lim.LL !== null ? lim.LL : null;
    const PI = lim ? (lim.nonPlastic ? 0 : lim.PI) : null;
    const fines = lim && lim.nonPlastic ? 'ML' : fineGroup(LL, PI);
    const NAMES = { GW: 'Well-graded gravel', GP: 'Poorly graded gravel', GM: 'Silty gravel', GC: 'Clayey gravel', 'GC-GM': 'Silty, clayey gravel',
      SW: 'Well-graded sand', SP: 'Poorly graded sand', SM: 'Silty sand', SC: 'Clayey sand', 'SC-SM': 'Silty, clayey sand',
      'GW-GM': 'Well-graded gravel with silt', 'GW-GC': 'Well-graded gravel with clay', 'GP-GM': 'Poorly graded gravel with silt', 'GP-GC': 'Poorly graded gravel with clay',
      'SW-SM': 'Well-graded sand with silt', 'SW-SC': 'Well-graded sand with clay', 'SP-SM': 'Poorly graded sand with silt', 'SP-SC': 'Poorly graded sand with clay',
      CL: 'Lean clay', 'CL-ML': 'Silty clay', ML: 'Silt', CH: 'Fat clay', MH: 'Elastic silt' };
    if (F >= 50) {
      if (!fines) return { symbol: null, note: 'Atterberg limits are needed to classify this fine-grained soil.' };
      return { symbol: fines, name: NAMES[fines] };
    }
    const G = 100 - P4, Sd = P4 - F;
    const pre = G > Sd ? 'G' : 'S';
    const well = pre === 'G' ? gr.Cu !== null && gr.Cu >= 4 && gr.Cc >= 1 && gr.Cc <= 3 : gr.Cu !== null && gr.Cu >= 6 && gr.Cc >= 1 && gr.Cc <= 3;
    const grading = pre + (well ? 'W' : 'P');
    const gradNote = gr.Cu === null ? 'D10 could not be found from the sieves, so the material is taken as poorly graded.' : '';
    const fineLetter = (fg) => (fg === 'CL' || fg === 'CH' ? 'C' : fg === 'CL-ML' ? 'CM' : 'M');
    let sym;
    if (F < 5) sym = grading;
    else {
      if (!fines) return { symbol: null, note: 'Atterberg limits are needed to classify the fines.' };
      const fl = fineLetter(fines);
      if (F <= 12) sym = `${grading}-${pre}${fl === 'M' ? 'M' : 'C'}`;
      else sym = fl === 'CM' ? `${pre}C-${pre}M` : pre + fl;
    }
    return { symbol: sym, name: NAMES[sym] || sym, note: F < 12 ? gradNote : '' };
  }

  /* AASHTO M 145 group and group index */
  function classifyAASHTO(gr, lim) {
    if (!gr || !gr.ok) return null;
    const p10 = gr.key.p2, p40 = gr.key.p425, p200 = gr.key.p075;
    if (p10 === null || p40 === null || p200 === null) return { group: null, note: 'Sieves must cover 2.0 mm, 0.425 mm and 0.075 mm.' };
    const np = lim && lim.nonPlastic;
    const LL = lim && lim.LL !== null ? lim.LL : (np ? 0 : null);
    const PI = np ? 0 : lim ? lim.PI : null;
    if (LL === null || PI === null) return { group: null, note: 'Atterberg limits are needed.' };
    let g;
    if (p200 <= 35) {
      if (p10 <= 50 && p40 <= 30 && p200 <= 15 && PI <= 6) g = 'A-1-a';
      else if (p40 <= 50 && p200 <= 25 && PI <= 6) g = 'A-1-b';
      else if (p40 >= 51 && p200 <= 10 && np) g = 'A-3';
      else if (LL <= 40 && PI <= 10) g = 'A-2-4';
      else if (LL > 40 && PI <= 10) g = 'A-2-5';
      else if (LL <= 40) g = 'A-2-6';
      else g = 'A-2-7';
    } else {
      if (LL <= 40 && PI <= 10) g = 'A-4';
      else if (LL > 40 && PI <= 10) g = 'A-5';
      else if (LL <= 40) g = 'A-6';
      else g = PI <= LL - 30 ? 'A-7-5' : 'A-7-6';
    }
    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    const F = p200;
    let GI = 0;
    if (g === 'A-2-6' || g === 'A-2-7') GI = 0.01 * clamp(F - 15, 0, 40) * clamp(PI - 10, 0, 20);
    else if (!/^A-1|^A-3|^A-2-4|^A-2-5/.test(g)) GI = clamp(F - 35, 0, 40) * (0.2 + 0.005 * clamp(LL - 40, 0, 20)) + 0.01 * clamp(F - 15, 0, 40) * clamp(PI - 10, 0, 20);
    return { group: g, GI: Math.max(0, Math.round(GI)) };
  }

  /* BS 5930 plasticity class from the plasticity chart, e.g. CI */
  function bsPlasticity(lim) {
    if (!lim || lim.LL === null) return null;
    if (lim.nonPlastic) return { symbol: 'NP', name: 'Non-plastic' };
    if (lim.PI === null) return null;
    const LL = lim.LL;
    const p = LL < 35 ? ['L', 'low'] : LL < 50 ? ['I', 'intermediate'] : LL < 70 ? ['H', 'high'] : LL < 90 ? ['V', 'very high'] : ['E', 'extremely high'];
    const c = lim.PI >= aLine(LL) ? ['C', 'Clay'] : ['M', 'Silt'];
    return { symbol: c[0] + p[0], name: `${c[1]} of ${p[1]} plasticity` };
  }

  /* envelope: [{size, min, max}] */
  function checkEnvelope(gr, envelope) {
    const rows = (envelope || []).filter((e) => num(e.size) !== null).map((e) => {
      const size = num(e.size), lo = num(e.min) ?? 0, hi = num(e.max) ?? 100;
      const P = !gr || !gr.ok ? null : lo >= 100 ? passingAll(gr.rows, size).passing : passingAt(gr.rows, size);
      return { size, min: lo, max: hi, passing: P, pass: P === null ? null : P >= lo - 1e-9 && P <= hi + 1e-9 };
    });
    return rows;
  }



  // ---------- Hydrometer (sedimentation) ----------
  // dynamic viscosity of water, mPa·s (Vogel equation; 1.002 at 20 °C)
  const waterViscosity = (T) => 0.02939 * Math.exp(507.88 / (T + 273.15 - 149.3));
  const HYDROMETER_TYPES = {
    BS: { label: 'BS 1377-2 cl. 9.5 (density hydrometer, reading = (ρ − 1) × 1000)' },
    ASTM: { label: 'ASTM D7928 / D422 (152H hydrometer, reading in g/L)' },
    GHA: { label: 'GHA S9 (Bouyoucos hydrometer, three readings)' },
  };
  /* h: { type, mass (g dry), Gs, sievePassing (% of the whole sample finer than the sieve the specimen came from),
          cm (meniscus correction), zero (dispersant/control reading), cal: {r1,h1,r2,h2} effective depth (mm) at two readings (BS),
          readings: [{t (min), R, T (°C), zero (optional, at that temperature)}] } */
  /* GHA S9 (draft 1996): 100 g (or 50 g) of the soil passing 0.425 mm, read at 18 s (0.075 mm), 40 s (0.05 mm) and 1 hour (0.005 mm).
     h.gha = { s18, s40, h1, T }; h.sievePassing: % of the whole sample passing 0.425 mm. */
  const S9_TEMP = [[18.4, -0.6], [18.7, -0.5], [19.0, -0.4], [19.3, -0.3], [19.5, -0.2], [19.8, -0.1], [20.1, 0], [20.4, 0.1], [20.6, 0.2], [20.9, 0.3], [21.2, 0.4], [21.5, 0.5], [21.8, 0.6]]; // Table 4.2: upper end of each range
  function analyseGhaHydrometer(h) {
    const warnings = [], out = { type: 'GHA', points: [], warnings, ok: false, claySize: 0.005 }, g = h.gha || {}, m = num(h.mass), p = num(h.sievePassing), T = num(g.T);
    if (!m || m <= 0) { warnings.push('Enter the dry mass of soil fines used: 100 g, or 50 g for silts and clays.'); return out; }
    if (m !== 100 && m !== 50) warnings.push('GHA S9 uses 100 g, or 50 g for silts and clays. The readings are scaled to the mass entered.');
    const R = { s18: num(g.s18), s40: num(g.s40), h1: num(g.h1) };
    if (R.s40 === null) { warnings.push('Enter at least the 40-second reading.'); return out; }
    if (T === null) { warnings.push('Enter the temperature of the suspension, taken with the 1-hour reading.'); return out; }
    const t = Math.round(T * 10) / 10;
    if (t < 18.2 || t > 21.8) { warnings.push(`The temperature is ${T} °C. GHA S9 corrects readings only between 18.2 and 21.8 °C. Bring the cylinder to 20 °C in the water bath and repeat, or use the BS 1377 or ASTM hydrometer method, which allow for other temperatures.`); return out; }
    out.corr = S9_TEMP.find((x) => t <= x[0])[1];
    const v = (r) => (r === null ? null : ((r + out.corr) * 100) / m), total = (x) => (x === null || p === null ? null : (x * p) / 100);
    const F18 = v(R.s18), F = v(R.s40), cl = v(R.h1);
    Object.assign(out, { F18, F, C: cl, fineSand: 100 - F, silt: cl === null ? null : F - cl, clay: cl, p425: p, total075: total(F18), total05: total(F) });
    if (cl === null) warnings.push('No 1-hour reading: silt and clay cannot be separated. S9 (cl. 5.9) leaves it out when the suspension flocculates.');
    if ([F18, F, cl].some((x) => x !== null && (x > 100.5 || x < 0)) || (F18 !== null && F18 < F) || (cl !== null && cl > F)) { warnings.push('The readings must fall with time and stay between 0 and 100%. Check the readings and the mass used.'); return out; }
    if (p === null) { warnings.push('Enter the sieve grading, or the % of the whole sample passing 0.425 mm, to put these results on the grading curve.'); return out; }
    [[0.075, F18], [0.05, F], [0.005, cl]].forEach(([size, x], i) => { if (x !== null) out.points.push({ i: i + 1, size, passingSpec: x, passing: total(x) }); });
    out.ok = true;
    return out;
  }
  function analyseHydrometer(h) {
    if (h.type === 'GHA') return analyseGhaHydrometer(h);
    const warnings = [], out = { points: [], warnings, ok: false };
    const m = num(h.mass), Gs = num(h.Gs), p = num(h.sievePassing) ?? 100, cm = num(h.cm) ?? 0, z0 = num(h.zero) ?? 0;
    if (!m || m <= 0) { warnings.push('Enter the dry mass of the hydrometer specimen.'); return out; }
    if (!Gs || Gs <= 1) { warnings.push('Enter the particle density (Gs).'); return out; }
    const astm = h.type === 'ASTM';
    let depth;
    if (astm) depth = (R) => 10 * (16.29 - 0.1641 * R); // mm, 152H standard dimensions (D422 Table 2)
    else {
      const c = h.cal || {}, r1 = num(c.r1), h1 = num(c.h1), r2 = num(c.r2), h2 = num(c.h2);
      if ([r1, h1, r2, h2].some((v) => v === null) || r1 === r2) { warnings.push('Enter the hydrometer calibration: effective depth at two readings.'); return out; }
      depth = (R) => h1 + ((R - r1) * (h2 - h1)) / (r2 - r1);
    }
    (h.readings || []).forEach((r, i) => {
      const t = num(r.t), R = num(r.R);
      if (t === null || R === null || t <= 0) return;
      const T = num(r.T) ?? 20, z = num(r.zero) ?? z0, eta = waterViscosity(T);
      const Hr = depth(R + cm); // effective depth uses the reading corrected for the meniscus
      if (!(Hr > 0)) { warnings.push(`Reading at ${t} min gives a negative effective depth. Check the calibration.`); return; }
      let size, passing;
      if (astm) {
        size = Math.sqrt((30 * (eta / 100) * (Hr / 10)) / (980 * (Gs - 1) * t)); // mm
        const a = (1.65 * Gs) / ((Gs - 1) * 2.65);
        passing = ((R - z) * a * 100) / m;
      } else {
        size = 0.005531 * Math.sqrt((eta * Hr) / ((Gs - 1) * t)); // BS 1377-2 eq. 22, mm
        passing = ((100 * Gs) / (m * (Gs - 1))) * (R - z);
      }
      const total = (passing * p) / 100;
      out.points.push({ i: i + 1, t, R, T, eta, Hr, size, passingSpec: passing, passing: total });
    });
    out.points.sort((a, b) => b.size - a.size);
    for (let i = 1; i < out.points.length; i++) if (out.points[i].passing > out.points[i - 1].passing + 0.5) { warnings.push(`Percentage finer rises at ${out.points[i].t} min. Check that reading and its temperature.`); break; }
    if (out.points.some((q) => q.passingSpec > 100.5)) warnings.push('Percentage finer exceeds 100% of the specimen. Check the mass, zero reading or calibration.');
    out.ok = out.points.length >= 2;
    return out;
  }

  // ---------- DCP (TRL 8 kg / 575 mm, 60° cone; ASTM D6951) ----------
  /* In-situ CBR from penetration rate DN (mm/blow). Empirical correlations, 60° cone. */
  const DCP_CORRELATIONS = {
    TRL: { label: 'TRL (ORN 8): log CBR = 2.48 − 1.057 log DN', f: (dn) => Math.pow(10, 2.48 - 1.057 * Math.log10(dn)) },
    ASTM: { label: 'ASTM D6951: CBR = 292 / DN^1.12 (all soils except CL < CBR 10 and CH)', f: (dn) => 292 / Math.pow(dn, 1.12) },
    ASTM_CL: { label: 'ASTM D6951, CL soils with CBR < 10: CBR = 1 / (0.017019 DN)²', f: (dn) => 1 / Math.pow(0.017019 * dn, 2) },
    ASTM_CH: { label: 'ASTM D6951, CH soils: CBR = 1 / (0.002871 DN)', f: (dn) => 1 / (0.002871 * dn) },
    KLEYN: { label: 'Kleyn & Van Heerden: log CBR = 2.632 − 1.28 log DN', f: (dn) => Math.pow(10, 2.632 - 1.28 * Math.log10(dn)) },
  };
  const dcpCbr = (dn, key) => (dn && dn > 0 ? (DCP_CORRELATIONS[key] || DCP_CORRELATIONS.TRL).f(dn) : null);

  /* point: { zero, readings:[{blows (cumulative), reading (mm on the scale)}] } -> [{blows, pen}] from 0,0 */
  function dcpProfile(point) {
    const z = num(point.zero) ?? 0;
    const rows = (point.readings || []).map((r) => ({ blows: num(r.blows), pen: num(r.reading) === null ? null : num(r.reading) - z }))
      .filter((r) => r.blows !== null && r.pen !== null).sort((a, b) => a.blows - b.blows || a.pen - b.pen);
    if (!rows.length || rows[0].blows !== 0) rows.unshift({ blows: 0, pen: 0 });
    return rows;
  }
  // blows needed to reach depth d (linear between readings); null if the test stopped short
  function blowsAtDepth(rows, d) {
    if (d <= 0) return 0;
    for (let i = 0; i < rows.length - 1; i++) {
      const a = rows[i], b = rows[i + 1];
      if (d >= a.pen && d <= b.pen && b.pen > a.pen) return a.blows + ((d - a.pen) / (b.pen - a.pen)) * (b.blows - a.blows);
    }
    return null;
  }
  // Ramer–Douglas–Peucker on (blows, depth): straight runs of the curve are layers of uniform strength
  function dcpLayers(rows, tol, key) {
    if (rows.length < 2) return [];
    const keep = new Array(rows.length).fill(false); keep[0] = keep[rows.length - 1] = true;
    const rdp = (i, j) => {
      const a = rows[i], b = rows[j]; let dmax = 0, k = -1;
      for (let m = i + 1; m < j; m++) {
        const t = (rows[m].blows - a.blows) / (b.blows - a.blows || 1);
        const d = Math.abs(rows[m].pen - (a.pen + t * (b.pen - a.pen))); // vertical (depth) deviation, mm
        if (d > dmax) { dmax = d; k = m; }
      }
      if (k > 0 && dmax > tol) { keep[k] = true; rdp(i, k); rdp(k, j); }
    };
    rdp(0, rows.length - 1);
    const pts = rows.filter((_, i) => keep[i]);
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], nb = b.blows - a.blows;
      if (nb <= 0) continue;
      const dn = (b.pen - a.pen) / nb;
      out.push({ top: a.pen, bottom: b.pen, blows: nb, dn, cbr: dcpCbr(dn, key) });
    }
    return out;
  }
  /* bands: [{name, to (depth of bottom, mm)}] top-down; returns DN and CBR per band */
  function analyseDcp(point, opts) {
    opts = opts || {};
    const key = opts.correlation || 'TRL';
    const rows = dcpProfile(point);
    const maxPen = rows.length ? Math.max(...rows.map((r) => r.pen)) : 0;
    const warnings = [];
    for (let i = 1; i < rows.length; i++) if (rows[i].pen < rows[i - 1].pen - 0.5) { warnings.push(`Depth decreases at ${rows[i].blows} blows. Check the readings.`); break; }
    let top = 0;
    const bands = (opts.bands || []).map((b) => {
      const to = num(b.to), from = top; top = to ?? top;
      if (to === null || to <= from) return { name: b.name, from, to, dn: null, cbr: null };
      const bottom = Math.min(to, maxPen);
      const b0 = blowsAtDepth(rows, from), b1 = blowsAtDepth(rows, bottom);
      const partial = bottom < to;
      if (b0 === null || b1 === null || bottom - from < 10 || b1 <= b0) return { name: b.name, from, to, dn: null, cbr: null, partial, short: true };
      const dn = (bottom - from) / (b1 - b0);
      return { name: b.name, from, to, dn, cbr: dcpCbr(dn, key), partial, tested: bottom - from };
    });
    const b800 = blowsAtDepth(rows, 800);
    return { rows, maxPen, bands, layers: dcpLayers(rows, num(opts.tolerance) || 10, key), dsn800: b800, warnings };
  }

  // p-th percentile (0–100) with linear interpolation
  function percentile(vals, p) {
    const v = vals.filter((x) => x !== null && !isNaN(x)).sort((a, b) => a - b);
    if (!v.length) return null;
    const r = (p / 100) * (v.length - 1), lo = Math.floor(r), hi = Math.ceil(r);
    return v[lo] + (r - lo) * (v[hi] - v[lo]);
  }
  /* Uniform sections by the cumulative difference method (AASHTO 1993, App. J).
     series: [{x (chainage, m), v}] -> sections [{from, to, n, mean, p10}] split where the cumulative sum turns. */
  function uniformSections(series, minPoints) {
    const s = series.filter((p) => p.v !== null && p.x !== null).sort((a, b) => a.x - b.x);
    minPoints = minPoints || 3;
    if (s.length < 2) return { z: [], sections: s.length ? [{ from: s[0].x, to: s[0].x, n: 1, mean: s[0].v, p10: s[0].v }] : [] };
    const mean = s.reduce((a, p) => a + p.v, 0) / s.length;
    let acc = 0; const z = s.map((p) => ({ x: p.x, z: (acc += p.v - mean) }));
    // turning points of z = where the series crosses the overall mean
    let cuts = [];
    for (let i = 1; i < s.length; i++) if ((s[i].v - mean) * (s[i - 1].v - mean) < 0) cuts.push(i);
    // drop cuts that would leave a section shorter than minPoints
    const bounds = [0];
    cuts.forEach((c) => { if (c - bounds[bounds.length - 1] >= minPoints) bounds.push(c); });
    if (s.length - bounds[bounds.length - 1] < minPoints && bounds.length > 1) bounds.pop();
    bounds.push(s.length);
    const sections = [];
    for (let k = 0; k < bounds.length - 1; k++) {
      const part = s.slice(bounds[k], bounds[k + 1]), v = part.map((p) => p.v);
      sections.push({ from: part[0].x, to: part[part.length - 1].x, n: part.length, mean: v.reduce((a, b) => a + b, 0) / v.length, p10: percentile(v, 10), min: Math.min(...v) });
    }
    return { z, sections, mean };
  }
  // "6+450" or "6450" -> metres
  function parseChainage(c) {
    if (c === null || c === undefined || c === '') return null;
    const m = String(c).trim().match(/^(\d+)\s*\+\s*(\d+(?:\.\d+)?)$/);
    if (m) return +m[1] * 1000 + +m[2];
    return num(c);
  }
  const fmtChainage = (x) => (x === null || x === undefined ? '' : `${Math.floor(x / 1000)}+${String(Math.round(x % 1000)).padStart(3, '0')}`);

  // ---------- Compliance ----------
  /* layer row: { layer, atPct (required relative compaction, %), minCbr, maxSwell, maxLL, maxPI, note }
     Blank limits are not checked. A required RC with no CBR limit is reported for information.
     Status: FAIL > INCOMPLETE (test data missing) > NOLIMIT (limits not entered) > PASS */
  /* props: { LL, PI, nonPlastic, PM, LS, grading } — from the limits and grading modules */
  function checkCompliance(layers, cbrSpecimens, props) {
    props = props || {};
    const LL = num(props.LL), PI = props.nonPlastic ? 0 : num(props.PI), PM = num(props.PM), LS = num(props.LS);
    return layers.map((c) => {
      const checks = [];
      const atPct = num(c.cbrPct) ?? num(c.atPct); // density for the CBR test; falls back to the field RC
      const min = num(c.minCbr);
      // CBR is checked when a minimum is given, or when the user sets a CBR density without a limit yet (shown as "not set")
      if (min !== null || num(c.cbrPct) !== null) {
        const r = atPct !== null ? cbrAtCompaction(cbrSpecimens, atPct) : null;
        checks.push({
          name: atPct !== null ? `CBR at ${atPct}% MDD` : 'CBR', kind: 'cbr', value: r ? r.cbr : null,
          limit: min === null ? 'not set' : `≥ ${min}`, nolimit: min === null,
          pass: r && min !== null ? r.cbr >= min - 1e-9 : null,
          note: atPct === null ? 'set the density for the CBR' : !r && cbrReplicates(cbrSpecimens) ? `the specimens are all at about ${cbrReplicates(cbrSpecimens).rel.toFixed(0)}% MDD: test some at lower compaction` : r && r.extrapolated ? 'extrapolated' : '',
        });
      }
      if (num(c.maxSwell) !== null) {
        const r = atPct !== null ? cbrAtCompaction(cbrSpecimens, atPct) : null;
        const sw = r ? r.swell : null;
        checks.push({ name: atPct !== null ? `Swell at ${atPct}% MDD (%)` : 'Swell (%)', kind: 'swell', value: sw ?? null, limit: `≤ ${c.maxSwell}`, pass: sw === null || sw === undefined ? null : sw <= num(c.maxSwell) + 1e-9 });
      }
      const lim = (name, v, max) => { if (num(max) !== null) checks.push({ name, kind: 'index', value: v, limit: `≤ ${max}`, pass: v === null ? null : v <= num(max) + 1e-9 }); };
      lim('Liquid limit (%)', props.nonPlastic && LL === null ? 0 : LL, c.maxLL);
      lim('Plasticity index (%)', PI, c.maxPI);
      lim('Plasticity modulus', PM, c.maxPM);
      lim('Linear shrinkage (%)', LS, c.maxLS);
      const gr = props.grading && props.grading.ok ? props.grading : null;
      const atLeast = (name, v, min, kind) => { if (num(min) !== null) checks.push({ name, kind: kind || 'index', value: v, limit: `≥ ${min}`, pass: v === null || v === undefined ? null : v >= num(min) - 1e-9 }); };
      const range = (name, v, lo, hi, kind) => { if (num(lo) !== null || num(hi) !== null) {
        const a = num(lo), b = num(hi);
        checks.push({ name, kind, value: v ?? null, limit: a !== null && b !== null ? `${a} – ${b}` : a !== null ? `≥ ${a}` : `≤ ${b}`,
          pass: v === null || v === undefined ? null : (a === null || v >= a - 1e-9) && (b === null || v <= b + 1e-9) }); } };
      lim('Passing 0.075 mm (%)', gr ? gr.key.p075 : null, c.maxFines);
      atLeast('Plasticity index, minimum (%)', PI, c.minPI);
      atLeast('Grading modulus', gr ? gr.GM : null, c.minGM, 'ratio');
      atLeast('Uniformity coefficient', gr ? gr.Cu : null, c.minCu, 'ratio');
      if (num(c.maxSize) !== null) {
        const a = gr ? passingAll(gr.rows, num(c.maxSize)) : { passing: null, sieve: null }, P = a.passing;
        checks.push({ name: `Passing ${c.maxSize} mm (max size)${a.sieve ? `, from the ${a.sieve} mm sieve` : ''}`, kind: 'index', value: P, limit: '100', pass: P === null ? null : P >= 99.5 });
      }
      range('Grading coefficient Gc', gr ? gr.Gc : null, c.gcMin, c.gcMax, 'index');
      range('Shrinkage product Sp', props.Sp ?? null, c.spMin, c.spMax, 'index');
      const env = (c.envelope || []).filter((e) => num(e.size) !== null);
      if (env.length) {
        const rows = checkEnvelope(props.grading, env);
        const decided = rows.filter((r) => r.pass !== null);
        const fails = rows.filter((r) => r.pass === false);
        checks.push({ name: 'Grading envelope', kind: 'envelope', rows,
          value: decided.length ? `${decided.length - fails.length} of ${rows.length} sieves` : null,
          limit: 'all within', pass: fails.length ? false : decided.length === rows.length ? true : null,
          note: fails.length ? 'outside at ' + fails.map((r) => r.size + ' mm').join(', ') : '' });
      }
      let status;
      if (checks.some((k) => k.pass === false)) status = 'FAIL';
      else if (!checks.length || checks.some((k) => k.pass === null && !k.nolimit)) status = 'INCOMPLETE';
      else if (checks.some((k) => k.nolimit)) status = 'NOLIMIT';
      else status = 'PASS';
      return { layer: c.layer, checks, status };
    });
  }

  /* The laboratory tests a check needs, from its kind and name: grading, limits, cbr */
  function checkNeeds(k) {
    if (k.kind === 'cbr' || k.kind === 'swell') return ['cbr'];
    if (/^Plasticity modulus|^Shrinkage product/.test(k.name)) return ['grading', 'limits'];
    return /^Liquid limit|^Plasticity index|^Linear shrinkage/.test(k.name) ? ['limits'] : ['grading'];
  }
  /* Compliance for a report that covers only some tests. on: { grading, limits, cbr } (true when the test is covered).
     A check that needs a test which is not covered is taken out and listed in 'uncovered', and the status follows the rest:
       FAIL when a covered check fails; INCOMPLETE when a covered check has no data; NOLIMIT as before; PASS only when every
       check of the layer is covered; PARTIAL when the covered checks are met but others are not covered; NOTCOVERED when none is. */
  function scopeCompliance(rows, on) {
    return rows.map((r) => {
      const out = (k) => checkNeeds(k).some((t) => !on[t]), checks = r.checks.filter((k) => !out(k)), uncovered = r.checks.filter(out);
      if (!uncovered.length) return { ...r, uncovered };
      const status = !checks.length ? 'NOTCOVERED' : checks.some((k) => k.pass === false) ? 'FAIL' : checks.some((k) => k.pass === null && !k.nolimit) ? 'INCOMPLETE' : checks.some((k) => k.nolimit) ? 'NOLIMIT' : 'PARTIAL';
      return { ...r, checks, uncovered, status };
    });
  }

  /* Field compaction: relative compaction = field dry density / laboratory MDD.
     Layer: atPct = required average RC; minRc = lowest individual result allowed (e.g. GHA Table 12.2).
     A layer built in lifts (L.lifts, each L.liftMm thick, e.g. the top 300 mm to formation level in two 150 mm layers)
     is accepted lift by lift: test.lift = 1 for the lowest. Each lift is its own lot.
     test: { id, location, layer (index into layers), lift, bulk (Mg/m3), w (%) } */
  function liftName(L, lift) {
    const n = L ? num(L.lifts) : null, j = num(lift);
    if (!n || n < 2 || !j || j > n) return '';
    const mm = num(L.liftMm), t = mm ? ` ${mm} mm` : '';
    return n === 2 ? `${j === 1 ? 'lower' : 'upper'}${t} layer` : `layer ${j} of ${n}${mm ? ` (${mm} mm)` : ''}${j === 1 ? ', lowest' : j === n ? ', top' : ''}`;
  }
  function fieldCompaction(tests, mdd, layers) {
    return tests.map((t) => {
      const bulk = num(t.bulk), w = num(t.w);
      const dry = bulk !== null && w !== null ? bulk / (1 + w / 100) : null;
      const rc = dry !== null && mdd ? (dry / mdd) * 100 : null;
      const L = layers[num(t.layer)];
      const req = L ? num(L.atPct) : null, min = L ? num(L.minRc) : null;
      const bar = min ?? req;
      const lift = liftName(L, t.lift);
      return { id: t.id, location: t.location, layerIdx: num(t.layer), lift: lift ? num(t.lift) : null, liftName: lift,
        baseLayer: L ? L.layer : '', layer: L ? L.layer + (lift ? `, ${lift}` : '') : '', dry, rc, required: req, minRc: min,
        pass: rc === null || bar === null ? null : rc >= bar };
    });
  }
  /* Lot check per layer: mean RC against the required average, lowest result against the individual minimum */
  function fieldLots(results, layers) {
    const by = {};
    results.forEach((r) => { if (r.rc !== null && r.layerIdx !== null && layers[r.layerIdx]) {
      const k = `${r.layerIdx}|${r.lift || 0}`; (by[k] = by[k] || { idx: r.layerIdx, label: r.layer, v: [] }).v.push(r.rc); } });
    return Object.keys(by).sort((a, b) => by[a].idx - by[b].idx || a.localeCompare(b)).map((k) => {
      const L = layers[by[k].idx], v = by[k].v, mean = v.reduce((a, b) => a + b, 0) / v.length, low = Math.min(...v);
      const req = num(L.atPct), min = num(L.minRc);
      const passMean = req === null ? null : mean >= req, passMin = min === null ? null : low >= min;
      return { layer: by[k].label, n: v.length, mean, low, required: req, minRc: min, passMean, passMin,
        pass: passMean === false || passMin === false ? false : passMean === null && passMin === null ? null : true };
    });
  }

  const api = {
    COMPACTION_METHODS, CBR_METHODS, moistureFromTin, bulkDensity, dryDensity, airVoidsDensity,
    polyfit, polyval, analyseCompaction, originCorrection, analyseCbrFace, analyseCbrSpecimen,
    cbrAtCompaction, checkCompliance, checkNeeds, scopeCompliance, csaFactor, oversizeCorrection, oversizePct, cbrReplicates, fieldCompaction, fieldLots, liftName, interp,
    waterViscosity, HYDROMETER_TYPES, analyseHydrometer,
    DCP_CORRELATIONS, dcpCbr, dcpProfile, blowsAtDepth, dcpLayers, analyseDcp, percentile, uniformSections, parseChainage, fmtChainage,
    SIEVE_SETS, LIMIT_METHODS, analyseGrading, passingAt, sizeAtPassing, analyseLimits, aLine, fineGroup, classifyUSCS, classifyAASHTO, bsPlasticity, checkEnvelope,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GeoCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
