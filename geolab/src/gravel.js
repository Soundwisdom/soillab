/* GeoLab gravel (unpaved) road design. No DOM; used by the page and the tests.
     Material: GHA Standard Specification for Road and Bridge Works (2007) Section 10, gravel wearing course:
               Table 10.1 gradings (Class 1, Class 2; the "0.75" sieve is 0.075 mm), grading coefficient
               Gc = (P26.5 − P2) × P4.75 / 100 and shrinkage product Sp = LS × P0.425 on the grading normalised to 100%
               passing 37.5 mm, max. 5% over 37.5 mm, soaked CBR ≥ 20 at 95% MDD (cl. 10.4); Figure 10.1 zones:
               A erodible (Gc < 16), B corrugates and ravels (Sp < 100), C ravels (Gc > 34), D slippery (Sp > 365), E good.
     Gravel loss: TRRL equation (TRRL LR 1111, Jones 1984, eqn 4.1, from the earlier TRRL Kenya study):
               GLA = f · TA² / (TA² + 50) · (4.2 + 0.092 TA + 3.50 RL² + 1.88 VC), mm per year, with TA the annual traffic
               in both directions (thousands of vehicles), RL the annual rainfall (m), VC the gradient (%), f the material
               constant: original values, or as raised in LR 1111 to fit the 1979–81 measurements (37.5% higher losses).
     Thickness: the minimum thickness to remain at re-gravelling plus the gravel lost over the re-gravelling interval;
               compacted layers 100–200 mm, at 95% MDD and 80–105% of OMC (cl. 10.7).
     Drainage: crossfall 4% for gravel and 4–6% for gravel shoulders (Ghana Road Design Guide 2023, Tables 6.4, 6.5);
               maximum spacing of turnouts (mitre drains) by side drain gradient, Table 13.34.
     Testing:  frequencies of GHA cl. 2.x(e) for gravel wearing course. */
(function (root) {
  'use strict';
  const num = (v) => { if (v === '' || v === null || v === undefined) return null; const x = +v; return Number.isFinite(x) ? x : null; };

  /* ---------- material ---------- */
  const ENVELOPES = {
    1: { name: 'Class 1', env: { 20: [95, 100], 10: [65, 100], 5: [45, 85], 2: [30, 68], 0.425: [18, 44], 0.075: [12, 32] } },
    2: { name: 'Class 2', env: { 37.5: [100, 100], 20: [85, 100], 10: [55, 100], 5: [35, 92], 2: [23, 77], 0.425: [14, 50], 0.075: [10, 40] } },
  };
  const ZONES = { A: 'Erodible', B: 'Corrugates and ravels', C: 'Ravels', D: 'Slippery', E: 'Good' };
  const zoneOf = (Gc, Sp) => (Gc === null || Sp === null ? null : Sp < 100 ? 'B' : Sp > 365 ? 'D' : Gc < 16 ? 'A' : Gc > 34 ? 'C' : 'E');
  /* what to do about a material outside zone E (the usual remedies in mechanical stabilisation, cl. 10.8) */
  const ZONE_ADVICE = {
    A: 'Too fine and erodible: blend with a coarser gravel or crushed stone to raise the grading coefficient.',
    B: 'Too little cohesion (low shrinkage product): corrugates and ravels; blend with a plastic (clayey) gravel or fines.',
    C: 'Too coarse or gap-graded: ravels; blend with a finer gravel or add fines to bring Gc below 34.',
    D: 'Too plastic: slippery when wet; blend with non-plastic fines or a sandy gravel to lower the shrinkage product (cl. 10.8).',
    E: 'Good: within the GHA Figure 10.1 zone E.',
  };
  /* log-linear % passing at size d from {size: pass} */
  function passAt(pass, d) {
    const pts = Object.entries(pass || {}).map(([k, v]) => [+k, num(v)]).filter(([, v]) => v !== null).sort((a, b) => a[0] - b[0]);
    if (!pts.length) return null;
    const hit = pts.find((p) => Math.abs(p[0] - d) < 1e-9); if (hit) return hit[1];
    if (d > pts[pts.length - 1][0]) return pts[pts.length - 1][1] >= 100 - 1e-9 ? 100 : null;
    if (d < pts[0][0]) return null;
    for (let i = 1; i < pts.length; i++) if (pts[i][0] > d) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return y0 + ((Math.log10(d) - Math.log10(x0)) / (Math.log10(x1) - Math.log10(x0))) * (y1 - y0); }
    return null;
  }
  /* m: { name, pass: {size: %}, or P26.5/P4.75/P2/P0.425 entered; LS (%), cbr (soaked at 95% MDD), PI, type } */
  function material(m) {
    m = m || {}; const pass = m.pass || {}, w = [];
    const p375 = num(m.p375) ?? passAt(pass, 37.5) ?? 100, nrm = (v) => (v === null ? null : (v / p375) * 100);
    const P = (d, key) => nrm(num(m[key]) ?? passAt(pass, d));
    const p265 = P(26.5, 'p265'), p475 = P(4.75, 'p475'), p2 = P(2, 'p2'), p425 = P(0.425, 'p425');
    const Gc = num(m.Gc) ?? (p265 !== null && p475 !== null && p2 !== null ? ((p265 - p2) * p475) / 100 : null);
    const LS = num(m.LS), Sp = num(m.Sp) ?? (LS !== null && p425 !== null ? LS * p425 : null);
    const zone = zoneOf(Gc, Sp), cbr = num(m.cbr), over = p375 < 100 ? 100 - p375 : 0;
    const envChk = (cls) => { const E = ENVELOPES[cls].env, rows = Object.entries(E).map(([d, [lo, hi]]) => { const v = nrm(passAt(pass, +d)); return { size: +d, v, lo, hi, ok: v === null ? null : v >= lo - 0.05 && v <= hi + 0.05 }; });
      const known = rows.filter((r) => r.ok !== null); return { cls, rows, ok: known.length < 3 ? null : known.every((r) => r.ok), bad: known.filter((r) => !r.ok).map((r) => r.size) }; };
    const env = { 1: envChk(1), 2: envChk(2) };
    if (Gc === null) w.push('Grading coefficient needs the percentages passing 26.5, 4.75 and 2 mm.');
    if (Sp === null) w.push('Shrinkage product needs the linear shrinkage (GHA S6) and the percentage passing 0.425 mm.');
    const checks = [
      { k: 'zone', lbl: 'Figure 10.1 zone', v: zone ? `${zone} ${ZONES[zone].toLowerCase()}` : null, ok: zone === null ? null : zone === 'E', lim: 'E (Gc 16–34, Sp 100–365)' },
      { k: 'cbr', lbl: 'Soaked CBR at 95% MDD', v: cbr, ok: cbr === null ? null : cbr >= 20 - 1e-9, lim: '≥ 20' },
      { k: 'over', lbl: 'Oversize (> 37.5 mm)', v: over, ok: over <= 5 + 1e-9, lim: '≤ 5%' },
    ];
    const pass1 = checks.every((c) => c.ok !== false);
    return { name: m.name || '', type: m.type || 'lateritic', p265, p475, p2, p425, p375, Gc, LS, Sp, zone, zoneName: zone ? ZONES[zone] : null, advice: zone ? ZONE_ADVICE[zone] : null, cbr, PI: num(m.PI), over, env, checks,
      ok: zone === 'E' && (cbr === null || cbr >= 20 - 1e-9) && over <= 5, complete: zone !== null && cbr !== null, pass: pass1, warnings: w };
  }

  /* ---------- gravel loss (TRRL LR 1111 eqn 4.1) ---------- */
  const F_TYPES = {
    lateritic: { label: 'Lateritic gravel', lr673: 0.94, lr1111: 1.29 },
    quartzitic: { label: 'Quartzitic gravel', lr673: 1.1, lr1111: 1.51 },
    volcanic: { label: 'Volcanic gravel', lr673: 0.7, lr1111: 0.96 },
    sandstone: { label: 'Sandstone gravel', lr673: 1.38, lr1111: 1.38 },
    coral: { label: 'Coral gravel', lr673: 1.5, lr1111: 1.5 },
  };
  const F_BASIS = { lr1111: 'Constants raised in LR 1111 (1979–81 measurements)', lr673: 'Original TRRL constants' };
  const fOf = (type, basis) => (F_TYPES[type] || F_TYPES.lateritic)[basis === 'lr673' ? 'lr673' : 'lr1111'];
  function gravelLoss(TA, RL, VC, f) { if (!(TA >= 0) || RL === null || VC === null) return null; return f * (TA * TA / (TA * TA + 50)) * (4.2 + 0.092 * TA + 3.5 * RL * RL + 1.88 * VC); }

  /* ---------- drainage ---------- */
  /* Ghana Road Design Guide (2023) Table 13.34; the printed 500 m (6%) and 400 m (8%) are taken as 50 m and 40 m, as the spacing must fall as the gradient rises */
  const TURNOUTS = [[2, 200], [4, 100], [6, 50], [8, 40], [10, 25], [12, 20]];
  function turnoutSpacing(S) {
    if (S === null || S < 0) return null;
    if (S <= 2) return 200;
    if (S >= 12) return 20;
    for (let i = 1; i < TURNOUTS.length; i++) if (S <= TURNOUTS[i][0]) { const [a, A] = TURNOUTS[i - 1], [b, B] = TURNOUTS[i]; return A + ((S - a) / (b - a)) * (B - A); }
    return 20;
  }

  /* ---------- design ---------- */
  function design(inp) {
    inp = inp || {}; const w = [];
    const adt = num(inp.adt), r = (num(inp.growth) ?? 0) / 100, RL = num(inp.rain) !== null ? num(inp.rain) / 1000 : null, n = Math.round(num(inp.interval) ?? 5);
    const type = inp.type || 'lateritic', f = num(inp.f) ?? fOf(type, inp.fBasis), dmin = num(inp.dmin) ?? 100, width = num(inp.width), cf = num(inp.cf) ?? 1.3, cross = num(inp.cross) ?? 4;
    if (adt === null) w.push('Enter the average daily traffic (both directions), or the traffic on the Pavement design tab.');
    if (RL === null) w.push('Enter the mean annual rainfall.');
    const segs = (inp.segments || []).filter((s) => num(s.len) > 0);
    if (!segs.length) w.push('Enter the road sections with their lengths and gradients.');
    if (adt === null || RL === null || !segs.length) return { ok: false, warnings: w };
    if (!(n >= 1)) return { ok: false, warnings: ['Enter the re-gravelling interval (years).'] };
    const tAd = num(inp.tAdopt);
    if (tAd !== null && tAd <= dmin) w.push('The adopted thickness must be more than the minimum thickness to remain.');
    const years = Array.from({ length: n }, (_, k) => adt * (1 + r) ** k);
    const out = segs.map((s, i) => {
      const VC = num(s.grad) ?? 0, gl = years.map((a) => gravelLoss((365 * a) / 1000, RL, VC, f)), total = gl.reduce((x, y) => x + y, 0);
      const T = Math.ceil((dmin + total) / 25) * 25, layers = Math.max(1, Math.ceil(T / 200)), each = T / layers;
      const len = num(s.len), vol = width ? (T / 1000) * width * 1000 : null, lossVol = width ? (gl[0] / 1000) * width * 1000 : null, regravel = width ? (total / 1000) * width * 1000 : null;
      // life of an adopted thickness: years until the thickness falls to the minimum
      let life = null;
      if (tAd !== null) { let acc = 0, k = 0; while (k < 50) { const g = gravelLoss((365 * adt * (1 + r) ** k) / 1000, RL, VC, f); if (acc + g > tAd - dmin) { life = k + (tAd - dmin - acc) / g; break; } acc += g; k++; } if (life === null) life = 50; }
      const sw = []; if (VC > 6) sw.push(`Gradient ${VC}%: gravel loss is high and gullies form on gradients over about 5% in wet areas (LR 1111 para 4.1.3); consider spot improvement (sealing or paving) of this section.`);
      if (each < 100 - 1e-9) sw.push('Layer below 100 mm: increase the thickness (cl. 10.7).');
      return { i, name: s.name || `Section ${i + 1}`, len, grad: VC, gl, life, gl1: gl[0], glAvg: total / n, total, T, layers, each, perKm: { vol, loose: vol !== null ? vol * cf : null, lossVol, regravel, regravelLoose: regravel !== null ? regravel * cf : null },
        qty: width ? { vol: vol * len, loose: vol * cf * len, regravel: regravel * len, regravelLoose: regravel * cf * len, area: width * len * 1000 } : null, turnout: turnoutSpacing(VC), warnings: sw };
    });
    const L = out.reduce((s, x) => s + x.len, 0);
    // LR 1111 para 4.1.7: 10–30 mm per year per 100 vehicles a day
    const rate = (out.reduce((s, x) => s + x.gl1 * x.len, 0) / L) / (adt / 100);
    if (rate < 10 || rate > 30) w.push(`Predicted loss ${rate.toFixed(0)} mm a year per 100 vehicles a day is outside the 10–30 mm range found in practice (LR 1111 para 4.1.7): check the traffic, rainfall and material constant.`);
    if (n > 7) w.push('Losses over long intervals are uncertain: the rates hold for the first two or three years of the deterioration cycle (LR 1111 para 4.1.8). Monitor and re-gravel when the minimum thickness is reached.');
    // testing frequency, GHA cl. 2.x(e)
    let tests = null;
    if (width) {
      const area = width * L * 1000, maxLayers = Math.max(...out.map((x) => x.layers)), vol = out.reduce((s, x) => s + x.qty.vol, 0);
      tests = { area, vol, mdd: Math.ceil(area / 350) * maxLayers, fdd: Math.max(3, Math.ceil(area / 350)) * maxLayers, cbrPi: Math.ceil(vol / 150), grading: Math.ceil(vol / 300) };
    }
    const crown = width ? (cross / 100) * (width / 2) * 1000 : null;
    return { ok: true, tAdopt: tAd, adt, r, RL, n, f, type, dmin, width, cf, cross, crown, sections: out, length: L, rate, tests, warnings: w,
      totals: width ? { vol: out.reduce((s, x) => s + x.qty.vol, 0), loose: out.reduce((s, x) => s + x.qty.loose, 0), regravel: out.reduce((s, x) => s + x.qty.regravel, 0), regravelLoose: out.reduce((s, x) => s + x.qty.regravelLoose, 0), annual: out.reduce((s, x) => s + (x.perKm.lossVol || 0) * x.len, 0) } : null };
  }

  /* ---------- example (made up) ---------- */
  function example() {
    return { adt: '150', growth: '5', rain: '1500', interval: '4', tAdopt: '200', type: 'lateritic', fBasis: 'lr1111', f: '', dmin: '100', width: '6.0', cf: '1.3', cross: '4', sh: '1.0', mat: '0',
      segments: [{ name: 'km 0+000–3+000 (flat)', len: '3.0', grad: '2' }, { name: 'km 3+000–4+500 (rolling)', len: '1.5', grad: '5' }, { name: 'km 4+500–6+000 (hilly)', len: '1.5', grad: '8' }],
      manual: [{ name: 'BP-7 quartzitic gravel (km 2+500)', p265: '92', p475: '58', p2: '41', p425: '27', LS: '6', cbr: '38', PI: '11', type: 'quartzitic' }] };
  }

  const api = { ENVELOPES, ZONES, zoneOf, ZONE_ADVICE, passAt, material, F_TYPES, F_BASIS, fOf, gravelLoss, TURNOUTS, turnoutSpacing, design, example };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GeoGravel = api;
})(typeof window !== 'undefined' ? window : globalThis);
