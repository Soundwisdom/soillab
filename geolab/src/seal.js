/* GeoLab surface dressing design: GHA / Ministry of Road Transport Surface Dressing Manual (May 2005), Section 6 (design).
   Pure functions, no DOM. Exposed as module.exports (Node) or window.GeoSeal (browser). */
(function (root) {
  'use strict';
  const num = (v) => (v === '' || v === null || v === undefined || isNaN(+v) ? null : +v);
  const interp = (pts, x) => {
    if (x <= pts[0][0]) return pts[0][1];
    for (let i = 0; i < pts.length - 1; i++) if (x <= pts[i + 1][0]) { const [a, ya] = pts[i], [b, yb] = pts[i + 1]; return ya + ((x - a) / (b - a)) * (yb - ya); }
    return pts[pts.length - 1][1];
  };
  const r2 = (v) => Math.round(v * 100) / 100;

  // Figures 5.1a and 5.1b, read from the manual: basic voids factor Vf (L/m²/mm) against traffic (vehicles/lane/day).
  const VF_MID = [[10, 0.284], [25, 0.255], [50, 0.233], [75, 0.220], [100, 0.212], [150, 0.202], [200, 0.195], [250, 0.191], [300, 0.187], [350, 0.184], [400, 0.180], [450, 0.177], [500, 0.174],
    [1000, 0.160], [1500, 0.150], [2500, 0.142], [3500, 0.136], [4500, 0.132], [5500, 0.128], [6500, 0.125], [7500, 0.123], [8500, 0.121], [9500, 0.119], [10000, 0.118]];
  const VF_BLEED = [[10, 0.300], [25, 0.275], [50, 0.258], [100, 0.235], [150, 0.224], [200, 0.217], [300, 0.207], [400, 0.199], [500, 0.193],
    [1000, 0.175], [1500, 0.165], [2500, 0.158], [3500, 0.151], [4500, 0.145], [5500, 0.141], [6500, 0.138], [7500, 0.135], [8500, 0.133], [9500, 0.131], [10000, 0.130]];
  const VF_STRIP = [[10, 0.265], [25, 0.235], [50, 0.213], [100, 0.193], [150, 0.180], [200, 0.172], [300, 0.163], [400, 0.157], [500, 0.150],
    [1000, 0.132], [1500, 0.124], [2500, 0.115], [3500, 0.108], [4500, 0.103], [5500, 0.100], [6500, 0.098], [7500, 0.096], [8500, 0.094], [9500, 0.091], [10000, 0.090]];
  const voidsFactor = (vld) => ({ mid: interp(VF_MID, vld), bleed: interp(VF_BLEED, vld), strip: interp(VF_STRIP, vld) });

  // Table 5.7 chipping shape adjustment Va
  const SHAPES = {
    flaky: { label: 'Flaky (FI 26–35%)', va: -0.01 },
    angAvg: { label: 'Angular average (FI 15–25%)', va: 0 },
    angGood: { label: 'Angular good', va: 0.005 },
    cubic: { label: 'Cubic (FI < 15%)', va: 0.01 },
  };
  // Table 5.8 traffic adjustment Vt
  function trafficAdjust(hv, climbing, overtaking) {
    let vt = hv > 30 ? (climbing ? -0.03 : -0.02) : hv > 15 ? (climbing ? -0.02 : -0.01) : 0;
    if (overtaking && !climbing) vt += 0.01;
    return vt;
  }
  // Table 5.10 Vm for the first layer of a double seal
  const doubleVm = (vld) => (vld < 500 ? 0.75 : vld <= 1000 ? 0.8 : vld <= 2000 ? 0.85 : 0.9);

  // Table 5.9 surface texture allowance. Rows: existing size -> conditions [name, texture depth mm, {5,7,10,14}]; 'A' specialised treatment, 'NR' consider alternatives.
  const T59 = {
    5: [['Bleeding', null, ['A', -0.2, -0.2, -0.2]], ['Flushed', 0.7, ['A', -0.1, 0, 0]], ['Smooth', 0.9, [0, 0, 0, 0]], ['Matt', 1.0, [0, 0.1, 0.1, 0.1]], ['Hungry', 1.4, [0.2, 0.2, 0.2, 0.2]], ['Very hungry', 1.8, [0.3, 0.3, 0.3, 0.3]]],
    7: [['Bleeding', null, ['A', -0.2, -0.2, -0.2]], ['Flushed', 0.7, [-0.1, -0.1, -0.1, 0]], ['Smooth', 1.0, [0, 0, 0, 0]], ['Matt', 1.2, [0, 0.1, 0.15, 0.2]], ['Hungry', 1.7, [0.2, 0.2, 0.25, 0.3]], ['Very hungry', 2.0, [0.3, 0.3, 0.35, 0.4]]],
    10: [['Bleeding', null, [-0.3, -0.2, -0.2, -0.2]], ['Flushed', 0.7, [-0.1, -0.1, -0.1, 0]], ['Smooth', 1.0, [0, 0, 0.1, 0.1]], ['Matt', 1.4, [0.1, 0.2, 0.3, 0.3]], ['Hungry', 1.9, [0.2, 0.3, 0.35, 0.4]], ['Very hungry', 2.2, [0.3, 0.4, 0.4, 'NR']]],
    14: [['Bleeding', null, ['A', -0.3, -0.3, -0.3]], ['Flushed', 0.7, [-0.2, -0.1, -0.1, -0.1]], ['Smooth', 1.0, [0, 0, 0.1, 0.1]], ['Matt', 1.6, [0.1, 0.15, 0.2, 0.25]], ['Hungry', 2.4, [0.2, 0.25, 0.3, 0.35]], ['Very hungry', 3.2, [0.3, 0.35, 0.4, 0.4]]],
    20: [['Bleeding', null, ['A', -0.3, -0.3, -0.3]], ['Flushed', 0.7, ['A', -0.1, -0.1, -0.1]], ['Smooth', 1.0, [0, 0, 0.1, 0.2]], ['Matt', 1.8, [0.1, 0.15, 0.2, 0.35]], ['Hungry', 2.9, [0.2, 0.25, 0.3, 0.4]], ['Very hungry', 3.5, [0.3, 0.35, 0.4, 'NR']]],
  };
  const PROPOSED = [5, 7, 10, 14];
  // condition from texture depth: below 0.7 flushed; above the very-hungry depth very hungry; otherwise the nearest tabulated depth
  function textureCondition(existing, T) {
    const rows = T59[existing]; if (!rows || T === null) return null;
    if (T < 0.7) return 'Flushed';
    if (T >= rows[5][1]) return 'Very hungry';
    let best = rows[2], d = Infinity;
    rows.slice(2, 5).forEach((r) => { if (Math.abs(T - r[1]) < d) { d = Math.abs(T - r[1]); best = r; } });
    return best[0];
  }
  function textureAllowance(existing, condition, proposed) {
    const rows = T59[existing], k = PROPOSED.indexOf(+proposed);
    if (!rows || k < 0 || !condition) return null;
    const row = rows.find((r) => r[0] === condition);
    return row ? row[2][k] : null;
  }

  // Figure 5.2 embedment allowance: boundary traffic (v/l/d) at each ball penetration (mm) for -0.1, -0.2, -0.3, -0.4 L/m².
  const AE_BOUNDS = [
    [[1, 1280], [1.5, 1010], [2, 780], [2.5, 560], [3, 410], [4, 275], [5, 230], [6, 200], [8, 180]],
    [[1, 2520], [1.5, 2120], [2, 1800], [3, 1325], [4, 965], [5, 725], [6, 610], [8, 565]],
    [[1.9, 5000], [2, 4400], [2.2, 3600], [2.5, 2900], [3, 2380], [3.5, 2080], [4, 1870], [5, 1545], [6, 1360], [8, 1260]],
    [[4.15, 5000], [4.2, 4260], [4.3, 3830], [4.5, 3390], [5, 2920], [6, 2540], [8, 2450]],
  ];
  function embedmentAllowance(ballPen, vld) {
    if (ballPen === null || vld === null) return null;
    let n = 0;
    AE_BOUNDS.forEach((curve) => { if (ballPen < curve[0][0]) return; if (vld >= interp(curve, Math.min(ballPen, 8))) n++; });
    return -0.1 * n;
  }

  // Table 5.15 ALD from counts in 2 mm classes (0–2 ... 18–20), class mid-points 1, 3, ... 19
  function aldFromCounts(counts) {
    let n = 0, s = 0;
    (counts || []).forEach((c, k) => { const v = num(c) || 0; n += v; s += v * (2 * k + 1); });
    return n ? { n, ald: Math.round((s / n) * 10) / 10 } : { n: 0, ald: null };
  }
  // Sand patch: T = 1273 V / D², V in cm³, D mean diameter in mm
  function sandTexture(V, diameters) {
    const d = (diameters || []).map(num).filter((x) => x > 0), v = num(V);
    if (!d.length || !v) return null;
    const D = d.reduce((a, b) => a + b, 0) / d.length;
    return { D, T: (1273 * v) / (D * D) };
  }
  // Table 2.4: hot bitumen volume from volume at 15 °C (linear fit to the table, 1.0922 at 150 °C)
  const bitumenHotFactor = (T) => 1 + 0.000683 * (T - 15);
  // Table 3.2 minimum ALD for one-sized chippings
  const MIN_ALD = { 14: 7.0, 10: 5.0, 7: 3.5, 5: 2.5 };

  // ---------- Prime (Tables 5.1, 5.2) ----------
  const PRIME = {
    tight: { label: 'Tightly bonded: hard and dense, rings when struck', grade: 'Light primer AMC00 (56% cutter), or field mix 50%', dry: [0.6, 1.1], damp: [0.5, 0.8] },
    fine: { label: 'Fine: firm but does not ring, not tight and resilient', grade: 'Medium primer AMC0 (44% cutter), or field mix 40%', dry: [0.8, 1.1], damp: [0.5, 0.8] },
    coarse: { label: 'Coarse: very porous, open grained, little binding material', grade: 'Heavy primer AMC1 (34% cutter), or field mix 30%', dry: [0.9, 1.3], damp: [0.5, 0.8] },
  };
  function designPrime(surface, condition) {
    const p = PRIME[surface] || PRIME.fine, range = condition === 'damp' ? p.damp : p.dry;
    return { grade: p.grade, range, notes: ['Prime is designed to penetrate 5–10 mm. Confirm the rate on a trial area: the result should be a hard, dry, black surface.',
      'Normal rates are 0.8–1.3 L/m². Below 0.8 L/m² the surface is not adequately primed. Above 1.5 L/m² the pavement is unsuitable for priming: use a primerseal.',
      'Dampen the swept surface slightly (not wet) just before priming. Use 1% adhesion agent.'] };
  }

  // ---------- Primerseal (Tables 5.4, 5.5, 5.14) ----------
  const PS_CUTBACK = { 7: [1.3, 1.2, 1.1], 10: [1.4, 1.3, 1.2], 14: [1.5, 1.4, 1.3] };
  const PS_EMULSION = { 7: [1.55, 1.45, 1.30], 10: [1.70, 1.55, 1.45], 14: [1.80, 1.70, 1.55] };
  const PS_CHIP = { 7: [150, 190], 10: [120, 150], 14: [90, 110] };
  const PS_SURFACE = {
    tight: { label: 'Tightly bonded surface', range: [0, 0.1], def: 0.05 },
    fine: { label: 'Fine surface', range: [0.1, 0.1], def: 0.1 },
    coarse: { label: 'Coarse surface', range: [0.2, 0.2], def: 0.2 },
    crushed: { label: 'Crushed rock, no surface finishing', range: [0.2, 0.4], def: 0.3 },
  };
  function designPrimerseal(o) {
    const size = +o.size || 10, vld = num(o.vld), k = vld === null ? 1 : vld < 300 ? 0 : vld <= 2000 ? 1 : 2;
    const emulsion = o.binder === 'emulsion';
    const basic = (emulsion ? PS_EMULSION : PS_CUTBACK)[size][k];
    const allow = num(o.allowance) ?? PS_SURFACE[o.surface || 'fine'].def;
    const design = basic + allow;
    const residual = emulsion ? (design * (num(o.bitumenPct) || 70)) / 100 : (design * (100 - 16)) / 100;
    return { basic, allow, design, residual, chip: PS_CHIP[size], trafficBand: ['< 300', '300–2000', '> 2000'][k],
      binderLabel: emulsion ? `Cationic rapid-setting emulsion (${num(o.bitumenPct) || 70}% bitumen)` : 'Cutback bitumen AMC4 (16% cutter)' };
  }

  // ---------- Seals (cl. 6.4, 6.5) ----------
  /* o: { kind: 'single'|'double'|'delayed', binder: 'AC10'|'emulsion'|'PMB', ef, bitumenPct, vld, hv, climbing, overtaking, channelled,
          surface: 'primerseal'|'seal'|'prime'|'asphalt'|'concrete', existingSize, texture (mm), condition (optional override), primeAllowance,
          embed (true for seals on new surfaces; reseals false), ballPen, aba, layers: [{size, shape, ald}], vfOverride, atOverride, aeOverride } */
  function designSeal(o) {
    const vld = num(o.vld), warnings = [];
    if (vld === null || vld <= 0) return { ok: false, warnings: ['Enter the traffic volume.'], layers: [] };
    const emulsion = o.binder === 'emulsion', ef = emulsion ? num(o.ef) ?? 1.1 : 1, B = num(o.bitumenPct) || 70;
    const vfC = voidsFactor(vld), vfAuto = r2(vfC.mid), vf = num(o.vfOverride) ?? vfAuto;
    const vt = trafficAdjust(num(o.hv) || 0, !!o.climbing, !!o.overtaking) + (o.channelled ? -0.01 : 0);
    const nLayers = o.kind === 'single' ? 1 : 2;
    const layers = (o.layers || []).slice(0, nLayers).map((L, i) => {
      const size = +L.size, ald = num(L.ald), sh = SHAPES[L.shape] || SHAPES.angAvg;
      const r = { i, size, ald, shape: sh.label, vf, va: sh.va, vt, rows: [] };
      if (ald === null) { r.missing = true; return r; }
      if (MIN_ALD[size] && ald < MIN_ALD[size]) warnings.push(`Layer ${i + 1}: ALD ${ald} mm is below the ${MIN_ALD[size]} mm minimum for ${size} mm chippings (Table 3.2).`);
      let VF = vf + sh.va + vt;
      r.VFraw = VF;
      if (VF > vfC.bleed + 1e-9) { VF = r2(vfC.bleed); r.limited = 'bleeding'; } else if (VF < vfC.strip - 1e-9) { VF = r2(vfC.strip); r.limited = 'stripping'; }
      r.VF = VF;
      r.vm = o.kind === 'double' && i === 0 ? doubleVm(vld) : 1;
      r.A = ald * VF * r.vm * ef;
      const first = i === 0;
      // allowances: first (or only) layer only; the second layer of a double seal gets ABA only
      let at = 0, atNote = 'not applied to the second layer';
      if (first) {
        const ov = num(o.atOverride);
        if (ov !== null) { at = ov; atNote = 'entered'; }
        else if (['primerseal', 'seal'].includes(o.surface)) {
          const cond = o.condition || textureCondition(+o.existingSize, num(o.texture));
          const v = textureAllowance(+o.existingSize, cond, size);
          r.condition = cond;
          if (v === 'A') { warnings.push(`Table 5.9: a ${size} mm seal over a ${cond.toLowerCase()} ${o.existingSize} mm surface needs specialised treatment.`); at = null; }
          else if (v === 'NR') { warnings.push(`Table 5.9: ${size} mm chippings over a very hungry ${o.existingSize} mm surface is not recommended. Consider another treatment or smaller chippings.`); at = null; }
          else { at = v; atNote = cond ? `${o.existingSize} mm ${cond.toLowerCase()}${num(o.texture) !== null && !o.condition ? `, T = ${num(o.texture).toFixed(2)} mm` : ''}` : 'enter texture depth'; }
        } else {
          const def = { prime: 0.1, asphalt: 0.15, concrete: 0.25 }[o.surface] ?? 0;
          at = num(o.primeAllowance) ?? def; atNote = { prime: 'prime: 0.0 to +0.2', asphalt: 'asphalt: 0.0 to +0.3', concrete: 'concrete: +0.2 to +0.3' }[o.surface] || '';
        }
      }
      r.at = at; r.atNote = atNote;
      r.aba = num(o.aba) ?? 0;
      let ae = 0, aeNote = first ? 'reseal: not applied' : 'not applied to the second layer';
      if (first && o.embed) {
        const ov = num(o.aeOverride);
        if (ov !== null) { ae = ov; aeNote = 'entered'; }
        else { ae = embedmentAllowance(num(o.ballPen), vld); aeNote = ae === null ? 'enter ball penetration' : `ball penetration ${num(o.ballPen)} mm`; ae = ae ?? 0; }
        if (ae <= -0.4 + 1e-9) warnings.push('Ball penetration and traffic are both high. The manual advises considering alternative treatments.');
      }
      r.ae = ae; r.aeNote = aeNote;
      if (o.kind === 'delayed' && i === 1) { r.at = 0; r.ae = 0; r.aba = 0; r.atNote = r.aeNote = 'delayed second layer: basic rate only'; }
      r.BD = r.at === null ? null : r.A + r.at + r.aba + r.ae;
      if (o.kind === 'double' && first && r.BD !== null && r.BD < 0.1 * ald - 1e-9) warnings.push(`First layer rate ${r2(r.BD)} L/m² is less than 0.1 × ALD (${r2(0.1 * ald)}). Check the design.`);
      // chippings: Table 5.11 basic spread rate, Table 5.12 factor
      const k = o.binder === 'PMB' ? (vld <= 750 ? 750 : 800) : emulsion ? 800 : 900;
      r.I = o.kind === 'double' && first ? 1.1 : o.kind === 'delayed' && !first ? 1.3 : 1;
      r.F = (k / ald) * r.I; r.Fk = k;
      if (emulsion && r.BD !== null) {
        r.emulsionRate = (r.BD * 100) / B;
        const max = B < 65 ? 1.7 : 2.5;
        if (r.emulsionRate > max + 1e-9) warnings.push(`Layer ${i + 1}: emulsion rate ${r2(r.emulsionRate)} L/m² exceeds ${max} L/m². Run-off is likely; consider another treatment.`);
      }
      return r;
    });
    if (layers.some((L) => L.limited)) warnings.push('The design voids factor was outside the bleeding/stripping limits of Figure 5.1 and has been set to the nearest limit.');
    if (o.kind !== 'single' && layers[1] && layers[0] && layers[1].size > layers[0].size / 2 + 3) warnings.push('Second-layer chippings are usually about half the size of the first (10 mm allowed where 7 mm is not available).');
    return { ok: layers.length && layers.every((L) => !L.missing), vld, vfC, vfAuto, vf, vt, ef, B, layers, warnings };
  }

  const api = { voidsFactor, VF_MID, VF_BLEED, VF_STRIP, SHAPES, trafficAdjust, doubleVm, T59, textureCondition, textureAllowance, embedmentAllowance,
    aldFromCounts, sandTexture, bitumenHotFactor, MIN_ALD, PRIME, designPrime, PS_SURFACE, PS_CHIP, designPrimerseal, designSeal };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GeoSeal = api;
})(typeof window !== 'undefined' ? window : globalThis);
