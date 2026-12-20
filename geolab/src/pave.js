/* GeoLab flexible pavement design. No DOM; used by the page and the tests.
     Traffic:  cumulative equivalent standard axles (80 kN) over the design life, TRL Overseas Road Note 40 (2004):
               equivalence factor per axle (P / 8.16 t)^4.5, traffic growing at r per year from the count to opening and
               over the life; directional and lane distribution factors.
     Classes:  traffic T1–T8 and subgrade S1–S6 as TRL Overseas Road Note 31 (4th edition, 1993), Tables 2.2 and 3.1;
               subgrade class estimated from soil type and water table, Table 3.2.
     Catalogue: ORN 31 structure catalogue, Charts 1–8, Table 10.1 and the material requirements of Chapters 6 and 7.
     Design:   AASHTO Guide for Design of Pavement Structures (1993), Part II ch. 3: flexible pavement equation (3.1),
               layered design (Figure 3.2), layer coefficients and drainage coefficients, minimum thicknesses
               (Table 3.26 / 3.27 of the Guide, here in mm). MR from CBR: 1500 × CBR psi (Heukelom & Klomp, as the
               Guide, valid for fine-grained soils up to about CBR 10) or 2555 × CBR^0.64 psi (NCHRP 1-37A). */
(function (root) {
  'use strict';
  const num = (v) => { if (v === '' || v === null || v === undefined) return null; const x = +v; return Number.isFinite(x) ? x : null; };
  const PSI_MPA = 0.00689476;

  /* ---------- traffic ---------- */
  const TRAFFIC_CLASSES = [['T1', 0, 0.3], ['T2', 0.3, 0.7], ['T3', 0.7, 1.5], ['T4', 1.5, 3.0], ['T5', 3.0, 6.0], ['T6', 6.0, 10], ['T7', 10, 17], ['T8', 17, 30]];
  const SUBGRADE_CLASSES = [['S1', 0, 3, '2'], ['S2', 3, 5, '3–4'], ['S3', 5, 8, '5–7'], ['S4', 8, 15, '8–14'], ['S5', 15, 30, '15–29'], ['S6', 30, Infinity, '30+']];
  /* road classes by average daily traffic, MRH Standard Details (1991) drawing MRH/SD/4 */
  const ROAD_CLASSES = [['A', 5000, 15000], ['B', 1000, 5000], ['C', 400, 1000], ['D', 100, 400], ['E', 20, 100], ['F', 0, 20]];
  const roadClass = (adt) => (adt === null ? null : adt > 15000 ? 'above A' : ROAD_CLASSES.find((c) => adt >= c[1]) [0]);
  const trafficClass = (msa) => (msa === null ? null : msa > 30 ? 'above T8' : (TRAFFIC_CLASSES.find((c) => msa < c[2] + 1e-12) || TRAFFIC_CLASSES[7])[0]);
  const subgradeClass = (cbr) => (cbr === null ? null : cbr < 2 ? 'below S1' : SUBGRADE_CLASSES.find((c) => cbr < c[2])[0]);
  /* equivalence factor of one vehicle from its axle loads (tonnes) */
  function axleEsa(axles, n = 4.5) { const a = (axles || []).map(num).filter((x) => x !== null && x > 0); return a.length ? a.reduce((s, P) => s + (P / 8.16) ** n, 0) : null; }
  const parseAxles = (t) => String(t || '').split(/[,;\s]+/).map(num).filter((x) => x !== null && x > 0);
  /* mean equivalence factor per class from an axle load survey: rows [{ cls, axles: '4.5, 9.8' }] */
  function surveyFactors(rows, n) {
    const by = {};
    (rows || []).forEach((r) => { const e = axleEsa(parseAxles(r.axles), n); if (e === null || r.cls === '' || r.cls === undefined) return; (by[r.cls] = by[r.cls] || []).push(e); });
    return Object.fromEntries(Object.entries(by).map(([k, v]) => [k, { ef: v.reduce((a, b) => a + b, 0) / v.length, n: v.length }]));
  }
  /* sum of a growing series: years 1..N at rate r (fraction) */
  const growthSum = (r, N) => (Math.abs(r) < 1e-12 ? N : ((1 + r) ** N - 1) / r);
  /* inp: { classes: [{ name, aadt (both directions), ef, growth (%; blank = default) }], growth (%), life (years), toOpen (years from count to opening),
            dir (directional factor), lane (lane distribution factor), survey, exponent } */
  function cumulativeEsa(inp) {
    const r0 = (num(inp.growth) ?? 0) / 100, N = num(inp.life), g = num(inp.toOpen) ?? 0, D = num(inp.dir) ?? 0.5, L = num(inp.lane) ?? 1, w = [];
    if (!N || N <= 0) return { ok: false, warnings: ['Enter the design life.'] };
    const sv = surveyFactors(inp.survey, num(inp.exponent) ?? 4.5);
    const rows = (inp.classes || []).map((c, i) => {
      const aadt = num(c.aadt), r = (num(c.growth) ?? num(inp.growth) ?? 0) / 100, fromSurvey = sv[i] && num(c.ef) === null;
      const ef = num(c.ef) ?? (sv[i] ? sv[i].ef : null);
      if (aadt === null) return { i, name: c.name, aadt: null };
      const open = aadt * (1 + r) ** g, cum = ef === null ? null : 365 * open * ef * growthSum(r, N) * D * L;
      return { i, name: c.name, aadt, r: 100 * r, open, ef, efFrom: num(c.ef) !== null ? 'entered' : fromSurvey ? `survey (${sv[i].n})` : null, firstYear: ef === null ? null : 365 * open * ef * D * L, cum };
    });
    const valid = rows.filter((x) => x.cum !== null && x.cum !== undefined);
    if (!valid.length) return { ok: false, rows, warnings: ['Enter the traffic counts and the equivalence factors (or an axle load survey).'] };
    rows.filter((x) => x.aadt !== null && x.ef === null).forEach((x) => w.push(`${x.name}: no equivalence factor; the class is left out.`));
    const total = valid.reduce((s, x) => s + x.cum, 0), heavy = rows.filter((x) => x.ef !== null && x.ef >= 0.1 && x.aadt !== null).reduce((s, x) => s + x.open, 0);
    const adt = rows.filter((x) => x.aadt !== null).reduce((s, x) => s + x.aadt, 0);
    return { ok: true, rows, total, msa: total / 1e6, cls: trafficClass(total / 1e6), heavy, adt, roadClass: roadClass(adt), N, D, L, survey: sv, warnings: w };
  }

  /* ---------- AASHTO 1993 ---------- */
  const RELIABILITY = { 50: 0, 60: -0.253, 70: -0.524, 75: -0.674, 80: -0.841, 85: -1.037, 90: -1.282, 92: -1.405, 95: -1.645, 97: -1.881, 99: -2.327, 99.9: -3.09 };
  /* log10 W18 the structure carries, eq. 3.1 */
  function log10W18(SN, MRpsi, ZR, S0, dPSI) {
    return ZR * S0 + 9.36 * Math.log10(SN + 1) - 0.2 + Math.log10(dPSI / (4.2 - 1.5)) / (0.4 + 1094 / (SN + 1) ** 5.19) + 2.32 * Math.log10(MRpsi) - 8.07;
  }
  /* structural number needed for W18 on a layer of modulus MR (psi) */
  function solveSN(W18, MRpsi, ZR, S0, dPSI) {
    if (!(W18 > 0) || !(MRpsi > 0)) return null;
    const t = Math.log10(W18), g = (sn) => log10W18(sn, MRpsi, ZR, S0, dPSI) - t;
    if (g(0) >= 0) return 0;
    let lo = 0, hi = 25; if (g(hi) < 0) return null;
    for (let k = 0; k < 100; k++) { const m = (lo + hi) / 2; if (g(m) >= 0) hi = m; else lo = m; }
    return hi;
  }
  const mrFromCbr = (cbr, method) => (cbr === null || cbr <= 0 ? null : method === 'mepdg' ? 2555 * cbr ** 0.64 : 1500 * cbr);
  /* layer moduli from layer coefficients, AASHTO Figures 2.6 (granular base) and 2.7 (granular subbase) */
  const baseModulus = (a2) => 10 ** ((a2 + 0.977) / 0.249); // psi
  const subbaseModulus = (a3) => 10 ** ((a3 + 0.839) / 0.227); // psi
  /* minimum thicknesses (mm) for asphalt surfacing and aggregate base, AASHTO 1993 (Part II, 3.6.2) */
  function minThickness(W18) {
    const T = [[50e3, 25, 100], [150e3, 50, 100], [500e3, 65, 100], [2e6, 75, 150], [7e6, 90, 150], [Infinity, 100, 150]];
    const r = T.find((x) => W18 <= x[0]); return { ac: r[1], base: r[2], sdAllowed: W18 <= 50e3 };
  }
  /* Layer types and default values (layer coefficient a, drainage m, modulus E in MPa, compacted lift in mm) */
  const LAYER_TYPES = {
    ac: { role: 'surface', label: 'Asphalt concrete wearing course', a: 0.44, E: 3100, lift: 50, density: 2.35 },
    sd: { role: 'surface', label: 'Double surface dressing (non-structural)', a: 0, E: null, lift: null, D: 20 },
    g80: { role: 'base', label: 'Crushed stone or natural gravel base (CBR ≥ 80)', a: 0.14, lift: 150 },
    cb: { role: 'base', label: 'Cement-stabilised base', a: 0.20, E: 4000, lift: 150 },
    bb: { role: 'base', label: 'Bituminous base (dense bitumen macadam)', a: 0.30, E: 2400, lift: 75, density: 2.30 },
    g60: { role: 'subbase', label: 'Natural gravel subbase (CBR ≥ 60)', a: 0.12, lift: 150 },
    g30: { role: 'subbase', label: 'Natural gravel subbase (CBR ≥ 30)', a: 0.11, lift: 150 },
    cs: { role: 'subbase', label: 'Cement- or lime-stabilised subbase', a: 0.15, E: 1000, lift: 150 },
    g15: { role: 'capping', label: 'Improved subgrade / capping (CBR ≥ 15)', a: 0.08, lift: 150 },
  };
  /* E of a layer (psi): entered, else from the type, else from its coefficient */
  function layerE(L) {
    const T = LAYER_TYPES[L.type] || {}, e = num(L.E);
    if (e !== null) return e / PSI_MPA;
    if (T.E) return T.E / PSI_MPA;
    const a = num(L.a) ?? T.a; if (!a) return null;
    return T.role === 'base' ? baseModulus(a) : subbaseModulus(a);
  }
  /* inp: { W18, cbr, mrMethod, MR (MPa, optional), R (%), S0, p0, pt, layers: [{ type, a, m, E (MPa), D (mm, adopted; blank = proposed) }] top down } */
  function design(inp) {
    const w = [], W18 = num(inp.W18), cbr = num(inp.cbr);
    const MRin = num(inp.MR), MR = MRin !== null ? MRin / PSI_MPA : mrFromCbr(cbr, inp.mrMethod);
    const Rel = String(inp.R ?? '90'), ZR = RELIABILITY[Rel] ?? num(inp.ZR) ?? -1.282, S0 = num(inp.S0) ?? 0.45, p0 = num(inp.p0) ?? 4.2, pt = num(inp.pt) ?? 2.0, dPSI = p0 - pt;
    if (!W18) return { ok: false, warnings: ['Enter the traffic (or the design ESA).'] };
    if (!MR) return { ok: false, warnings: ['Enter the design CBR of the subgrade (or its resilient modulus).'] };
    if (!(dPSI > 0)) return { ok: false, warnings: ['The terminal serviceability must be below the initial serviceability.'] };
    const SN = solveSN(W18, MR, ZR, S0, dPSI);
    if (SN === null) return { ok: false, warnings: ['The structural number is out of range: check the traffic and the subgrade.'] };
    const mins = minThickness(W18);
    const Ls = (inp.layers || []).filter((L) => L && LAYER_TYPES[L.type]).map((L, i) => {
      const T = LAYER_TYPES[L.type];
      return { i, type: L.type, role: T.role, label: T.label, a: num(L.a) ?? T.a, m: num(L.m) ?? 1, E: layerE(L), Dset: num(L.D), lift: num(L.lift) ?? T.lift, density: T.density || null };
    });
    if (!Ls.length) return { ok: false, SN, MR, warnings: ['Add the pavement layers.'] };
    // layered design: the layers above each interface must give the SN that the material below needs
    let above = 0; const out = [];
    Ls.forEach((L, k) => {
      const below = Ls[k + 1], Ebelow = below ? below.E : MR;
      const req = below && Ebelow ? Math.min(solveSN(W18, Ebelow, ZR, S0, dPSI) ?? SN, SN) : SN; // SN needed over the layer below
      const min = L.role === 'surface' ? (L.type === 'sd' ? 0 : mins.ac) : L.role === 'base' ? mins.base : 100;
      const coef = L.a * L.m;
      let Dreq = null;
      // 'minsurf': the surfacing is the minimum (or adopted) thickness and is not sized on SN over the base (it is checked for the total only)
      const sized = !(inp.method === 'minsurf' && L.role === 'surface');
      if (coef > 0 && sized) Dreq = Math.max(0, ((req - above) / coef) * 25.4);
      const step = L.role === 'surface' || L.type === 'bb' ? 5 : 25;
      const prop = L.type === 'sd' ? (LAYER_TYPES.sd.D) : Math.max(min, Dreq === null ? 0 : Math.ceil((Dreq - 1e-9) / step) * step);
      const D = L.Dset ?? prop;
      const sn = coef * (D / 25.4);
      above += sn;
      out.push({ ...L, reqAbove: req, Dreq, min, prop, D, sn, snTop: above, sized, lifts: L.lift ? Math.max(1, Math.ceil(D / L.lift - 1e-9)) : null, ok: !sized || above + 1e-9 >= req });
    });
    const SNp = above, ok = SNp + 1e-9 >= SN && out.every((x) => x.ok) && out.every((x) => x.D + 1e-9 >= x.min);
    out.forEach((x) => { if (x.D + 1e-9 < x.min) w.push(`${x.label}: ${x.D} mm is below the minimum of ${x.min} mm (AASHTO 1993) for this traffic.`);
      if (!x.ok) w.push(`${x.label}: the layers down to this one give SN ${x.snTop.toFixed(2)}, below the ${x.reqAbove.toFixed(2)} needed to protect the layer beneath.`);
      if (x.lift && x.D > x.lift) w.push(`${x.label}: ${x.D} mm is laid in ${x.lifts} layers (compacted lifts of up to ${x.lift} mm).`); });
    const unsz = out.find((x) => !x.sized && x.a > 0 && x.snTop + 1e-9 < x.reqAbove);
    if (unsz) w.push(`Surfacing at the minimum thickness: it gives SN ${unsz.snTop.toFixed(2)} against ${unsz.reqAbove.toFixed(2)} for full protection of the base by the layered method. The base is relied on to make up the total; check the base material (CBR ≥ 80, durable, well compacted).`);
    const sd = out.find((x) => x.type === 'sd');
    if (sd && !mins.sdAllowed) w.push(`A surface dressing is used for ${(W18 / 1e6).toFixed(2)} msa. AASHTO 1993 calls for asphalt concrete above 50,000 ESA; tropical manuals (ORN 31, GHA) allow surface dressings on granular bases for lighter traffic classes: confirm with the governing manual.`);
    if (cbr !== null && MRin === null && inp.mrMethod !== 'mepdg' && cbr > 10) w.push(`MR = 1500 × CBR is intended for fine-grained soils with CBR up to about 10; with CBR ${cbr} it may overestimate MR.`);
    const wt = num(inp.wt);
    if (wt !== null && wt < 1.2) w.push(`Water table ${wt} m below formation level. The Ghana Road Design Guide (2023) cl. 13.9.2 suggests raising the subgrade about 1.2 m above the water table; where this is not possible, design on the soaked CBR and consider subsoil drains or a stabilised subbase or base.`);
    if (cbr !== null && cbr < 3) w.push(`Design CBR ${cbr}%: below 3%, treat or replace the subgrade (or add a capping layer) before the pavement is built.`);
    return { ok: true, W18, cbr, MR, MRmpa: MR * PSI_MPA, ZR, R: Rel, S0, p0, pt, dPSI, SN, SNp, adequate: ok, layers: out, mins, cls: { T: trafficClass(W18 / 1e6), S: subgradeClass(cbr) }, warnings: w };
  }
  /* compacted quantities per km: layers [{ D (mm), width (m), density }] */
  function quantities(layers, lengthKm) {
    const len = (num(lengthKm) ?? 1) * 1000;
    return layers.map((L) => { const wd = num(L.width), vol = wd !== null ? (wd * (L.D / 1000) * len) : null;
      return { ...L, width: wd, area: wd !== null ? wd * len : null, vol, tonnes: vol !== null && L.density ? vol * L.density : null }; });
  }

  /* ---------- TRL Overseas Road Note 31 (4th edition, 1993): structure catalogue, Charts 1–8 ----------
     Each cell lists the layers top down: SD = double surface dressing, FA = flexible ('semi-structural') bituminous
     surface, AC = bituminous surface (wearing course and basecourse), GB = granular roadbase (GB1–GB3), RB = bituminous
     roadbase, CB1 / CB2 = cement- or lime-stabilised roadbase (CM = CB1 or CB2, Chart 8), GS = granular sub-base, CS = stabilised sub-base,
     GC = granular capping layer or selected subgrade fill. Thicknesses in mm; * = the sub-base may be partly replaced by
     selected fill (Note 1 of Charts 1, 3, 5 and 7). Rows S1–S6, columns T1–T8; '' = not covered by the chart. */
  const ORN_ROWS = (rows) => Object.fromEntries(rows.map((r, k) => [`S${k + 1}`, Object.fromEntries(r.split('|').map((c, j) => [`T${j + 1}`, c.trim()]))]));
  const ORN31 = {
    1: { title: 'Granular roadbase / surface dressing', sub: true, csAlt: true, cells: ORN_ROWS([
      'SD GB150 GS175 GC300|SD GB150 GS225* GC300|SD GB200 GS200 GC300|SD GB200 GS250* GC300|SD GB200 GS300* GC300|SD GB225 GS325* GC300||',
      'SD GB150 GS150 GC200|SD GB150 GS200 GC200|SD GB200 GS175 GC200|SD GB200 GS225* GC200|SD GB200 GS275* GC200|SD GB225 GS300* GC200||',
      'SD GB150 GS200|SD GB150 GS250|SD GB200 GS225|SD GB200 GS275*|SD GB200 GS325*|SD GB225 GS350*||',
      'SD GB150 GS125|SD GB150 GS175|SD GB200 GS150|SD GB200 GS200|SD GB200 GS250|SD GB225 GS275||',
      'SD GB150 GS100|SD GB150 GS100|SD GB175 GS100|SD GB200 GS125|SD GB225 GS150|SD GB250 GS175||',
      'SD GB150|SD GB150|SD GB175|SD GB200|SD GB225|SD GB250||']) },
    2: { title: 'Composite roadbase (unbound and cemented) / surface dressing', cells: ORN_ROWS([
      'SD GB150 CB2150 GC300|SD GB150 CB2175 GC300|SD GB150 CB2200 GC300|SD GB150 CB2225 GC300|SD GB150 CB2275 GC300|SD GB150 CB1125 CB2150 GC300|SD GB150 CB1125 CB2175 GC300|',
      'SD GB125 CB2150 GC200|SD GB125 CB2150 GC200|SD GB150 CB2175 GC200|SD GB150 CB2200 GC200|SD GB150 CB2250 GC200|SD GB150 CB1125 CB2125 GC200|SD GB150 CB1125 CB2175 GC200|',
      'SD GB125 CB2150 GC100|SD GB125 CB2150 GC125|SD GB150 CB2150 GC125|SD GB150 CB2175 GC150|SD GB150 CB2225 GC150|SD GB150 CB1125 CB2125 GC150|SD GB150 CB1125 CB2150 GC150|',
      'SD GB125 CB2150|SD GB125 CB2175|SD GB150 CB2175|SD GB150 CB2200|SD GB150 CB2250|SD GB150 CB1125 CB2125|SD GB150 CB1125 CB2175|',
      'SD GB125 CB2125|SD GB125 CB2125|SD GB150 CB2125|SD GB150 CB2150|SD GB150 CB2175|SD GB150 CB2200|SD GB150 CB2250|',
      'SD GB150|SD GB150|SD GB175|SD GB200|SD GB225|SD GB125 CB2150|SD GB150 CB2175|']) },
    3: { title: 'Granular roadbase / semi-structural surface', sub: true, csAlt: true, cells: ORN_ROWS([
      '||FA50 GB175 GS200 GC300|FA50 GB175 GS250* GC300|FA50 GB175 GS300* GC300|FA50 GB200 GS325* GC300||',
      '||FA50 GB175 GS175 GC200|FA50 GB175 GS225* GC200|FA50 GB175 GS275* GC200|FA50 GB200 GS300* GC200||',
      '||FA50 GB175 GS225|FA50 GB175 GS275*|FA50 GB175 GS325*|FA50 GB200 GS350*||',
      '||FA50 GB175 GS150|FA50 GB175 GS200|FA50 GB175 GS250|FA50 GB200 GS275*||',
      '||FA50 GB150 GS100|FA50 GB175 GS125|FA50 GB175 GS150|FA50 GB200 GS175||',
      '||FA50 GB150|FA50 GB175|FA50 GB200|FA50 GB225||']) },
    4: { title: 'Composite roadbase / semi-structural surface', cells: ORN_ROWS([
      '||FA50 GB150 CB2175 GC300|FA50 GB150 CB2200 GC300|FA50 GB150 CB2250 GC300|FA50 GB150 CB1125 CB2125 GC300|FA50 GB150 CB1125 CB2150 GC300|FA50 GB150 CB1150 CB2150 GC300',
      '||FA50 GB150 CB2175 GC200|FA50 GB150 CB2200 GC200|FA50 GB150 CB2225 GC200|FA50 GB150 CB1125 CB2125 GC200|FA50 GB150 CB1125 CB2150 GC200|FA50 GB150 CB1150 CB2150 GC200',
      '||FA50 GB150 CB2150 GC125|FA50 GB150 CB2150 GC150|FA50 GB150 CB2200 GC150|FA50 GB150 CB2250 GC150|FA50 GB150 CB1125 CB2125 GC150|FA50 GB150 CB1150 CB2125 GC150',
      '||FA50 GB150 CB2150|FA50 GB150 CB2175|FA50 GB150 CB2225|FA50 GB150 CB2250|FA50 GB150 CB1125 CB2150|FA50 GB150 CB1150 CB2150',
      '||FA50 GB125 CB2125|FA50 GB150 CB2125|FA50 GB150 CB2150|FA50 GB150 CB2175|FA50 GB150 CB2225|FA50 GB150 CB1125 CB2125',
      '||FA50 GB150|FA50 GB175|FA50 GB200|FA50 GB100 CB2150|FA50 GB150 CB2150|FA50 GB150 CB1150']) },
    5: { title: 'Granular roadbase / structural surface', sub: true, csAlt: true, cells: ORN_ROWS([
      '|||||AC100 GB200 GS225* GC350|AC125 GB225 GS225 GC350|AC150 GB250 GS250 GC350',
      '|||||AC100 GB200 GS225* GC200|AC125 GB225 GS225 GC200|AC150 GB250 GS250 GC200',
      '|||||AC100 GB200 GS250|AC125 GB225 GS250|AC150 GB250 GS275',
      '|||||AC100 GB200 GS175|AC125 GB225 GS175|AC150 GB250 GS175',
      '|||||AC100 GB200 GS100|AC125 GB225 GS100|AC150 GB250 GS100',
      '|||||AC100 GB200|AC125 GB225|AC150 GB250']) },
    6: { title: 'Composite roadbase / structural surface', cells: ORN_ROWS([
      '|||||AC100 GB150 CB2200 GC350|AC125 GB150 CB2250 GC350|AC150 GB150 CB1125 CB2125 GC350',
      '|||||AC100 GB150 CB2200 GC200|AC125 GB150 CB2250 GC200|AC150 GB150 CB1125 CB2125 GC200',
      '|||||AC100 GB150 CB2175 GC125|AC125 GB150 CB2200 GC125|AC150 GB150 CB2225 GC125',
      '|||||AC100 GB150 CB2175|AC125 GB150 CB2200|AC150 GB150 CB2225',
      '|||||AC100 GB150 CB2150|AC125 GB150 CB2150|AC150 GB150 CB2150',
      '|||||AC100 GB100 CB2150|AC125 GB100 CB2150|AC150 GB100 CB2150']) },
    7: { title: 'Bituminous roadbase / semi-structural surface', sub: true, csAlt: true, cells: ORN_ROWS([
      '|||SD RB150 GS200 GC350|FA50 RB125 GS225* GC350|FA50 RB150 GS225* GC350|FA50 RB175 GS225* GC350|FA50 RB200 GS250* GC350',
      '|||SD RB150 GS200 GC200|FA50 RB125 GS225* GC200|FA50 RB150 GS225* GC200|FA50 RB175 GS225* GC200|FA50 RB200 GS250* GC200',
      '|||SD RB150 GS250|FA50 RB125 GS250|FA50 RB150 GS275*|FA50 RB175 GS275*|FA50 RB200 GS275*',
      '|||SD RB150 GS175|FA50 RB125 GS200|FA50 RB150 GS200|FA50 RB175 GS200|FA50 RB200 GS200',
      '|||SD RB150 GS125|FA50 RB125 GS125|FA50 RB150 GS125|FA50 RB175 GS125|FA50 RB200 GS125',
      '|||SD RB150|FA50 RB125|FA50 RB150|FA50 RB175|FA50 RB200']) },
    8: { title: 'Cemented roadbase / surface dressing', gsAlt: true, cells: ORN_ROWS([
      'SD CM150 CS150 GC350|SD CM150 CS175 GC350|SD CM175 CS175 GC350|SD CM200 CS200 GC350|SD CM200 CS225 GC350|SD CM200 CS250 GC350||',
      'SD CM150 CS150 GC225|SD CM150 CS175 GC225|SD CM175 CS175 GC225|SD CM200 CS175 GC225|SD CM200 CS225 GC225|SD CM200 CS275 GC225||',
      'SD CM150 CS150 GC125|SD CM150 CS150 GC125|SD CM175 CS150 GC125|SD CM200 CS175 GC125|SD CM200 CS200 GC125|SD CM200 CS225 GC125||',
      'SD CM150 CS150|SD CM150 CS150|SD CM175 CS150|SD CM200 CS100 GC100|SD CM200 CS150 GC100|SD CM200 CS200 GC100||',
      'SD CM150 CS100|SD CM150 CS100|SD CM175 CS100|SD CM175 CS150|SD CM200 CS175|SD CM200 CS200||',
      'SD CM150|SD CM150|SD CM175|SD CM200|SD CM225|SD CM250||']) },
  };
  /* Table 3.2: estimated design subgrade class under sealed roads with a water table (highest seasonal level), subgrade at
     ≥ 95% BS light MDD. Not for silts, micaceous, organic or tropically weathered clays. */
  const ORN_T32 = { soils: { sand: 'Non-plastic sand', sc10: 'Sandy clay, PI = 10', sc20: 'Sandy clay, PI = 20', silty30: 'Silty clay, PI = 30', heavy40: 'Heavy clay, PI > 40' },
    depths: [0.5, 1, 2, 3], cls: { sand: ['S4', 'S5', 'S5', 'S6'], sc10: ['S4', 'S4', 'S5', 'S5'], sc20: ['S2', 'S3', 'S4', 'S4'], silty30: ['S2', 'S2', 'S3', 'S3'], heavy40: ['S1', 'S1', 'S2', 'S2'] } };
  /* lowest CBR of a class, for the AASHTO check of an estimated class */
  const CLASS_CBR = { S1: 2, S2: 3, S3: 5, S4: 8, S5: 15, S6: 30 };
  function ornTable32(soil, wt) {
    const row = ORN_T32.cls[soil], d = num(wt);
    if (!row) return { ok: false, warnings: ['Choose the subgrade soil type.'] };
    if (d === null) return { ok: false, warnings: ['Enter the depth of the water table below formation level (highest seasonal level).'] };
    let k = -1; ORN_T32.depths.forEach((x, j) => { if (d + 1e-9 >= x) k = j; });
    const w = [];
    if (k < 0) { k = 0; w.push(`Water table ${d} m: shallower than the 0.5 m of Table 3.2. The class for 0.5 m is used; raise the formation or drain the subgrade.`); }
    const S = row[k];
    return { ok: true, S, cbr: CLASS_CBR[S], depth: ORN_T32.depths[k], soil: ORN_T32.soils[soil], warnings: w };
  }
  /* layer codes: label, role, AASHTO type used for the structural number check, ORN 31 requirement */
  const ORN_CODES = {
    SD: { label: 'Double surface dressing', role: 'surface', type: 'sd', req: 'Chapter 8: double surface dressing' },
    FA: { label: 'Flexible bituminous surface', role: 'surface', type: 'ac', req: 'Chapter 8: flexible ("semi-structural") asphalt surfacing; the granular roadbase below should be of the highest quality, preferably GB1,A' },
    AC: { label: 'Bituminous surface (wearing course and basecourse)', role: 'surface', type: 'ac', req: 'Chapter 8: asphalt wearing course and basecourse' },
    GB: { label: 'Granular roadbase', role: 'base', type: 'g80', req: 'Table 6.1: GB1 crushed rock (Tables 6.2, 6.3, TFV ≥ 110 kN), GB2 macadam, or GB3 natural gravel (Table 6.5, PI < 6, soaked CBR ≥ 80 at 98% BS heavy MDD); compacted to at least 98% BS heavy MDD' },
    RB: { label: 'Bituminous roadbase', role: 'base', type: 'bb', req: 'Table 10.1: bituminous roadbase RB1, RB2 or RB3 (Chapter 8)' },
    CM: { label: 'Cement- or lime-stabilised roadbase (CB1 or CB2)', role: 'base', type: 'cb', req: 'Table 7.1: CB1 UCS 3.0–6.0 MPa or CB2 1.5–3.0 MPa (150 mm cubes); material before stabilisation to Table 7.3' },
    CB1: { label: 'Stabilised roadbase CB1', role: 'base', type: 'cb', req: 'Table 7.1: UCS 3.0–6.0 MPa (150 mm cubes); before stabilisation Table 7.3 (LL ≤ 25, PI ≤ 6, LS ≤ 3)' },
    CB2: { label: 'Stabilised roadbase CB2', role: 'base', type: 'cb', req: 'Table 7.1: UCS 1.5–3.0 MPa (150 mm cubes); before stabilisation Table 7.3 (LL ≤ 30, PI ≤ 10, LS ≤ 5)' },
    GS: { label: 'Granular sub-base', role: 'subbase', type: 'g30', req: 'Section 6.2: soaked CBR ≥ 30 at the specified field density (usually 95% BS heavy MDD); plasticity to Table 6.6, grading Table 6.7' },
    CS: { label: 'Cement- or lime-stabilised sub-base', role: 'subbase', type: 'cs', req: 'Table 7.1: UCS 0.75–1.5 MPa (150 mm cubes); PI ≤ 20 before stabilisation (Table 7.3)' },
    GC: { label: 'Capping layer or selected subgrade fill', role: 'capping', type: 'g15', req: 'Section 6.3: soaked CBR ≥ 15 at the specified field density (usually 95% BS heavy MDD)' },
  };
  /* Table 10.1: roadbase material by chart and traffic class */
  const ORN_ROADBASE = {
    1: (t) => (t <= 4 ? 'GB1, GB2 or GB3' : t === 5 ? 'GB1,A or GB1,B' : 'GB1,A'),
    2: (t) => (t <= 4 ? 'GB1, GB2 or GB3' : t === 5 ? 'GB1' : 'GB1,A'),
    3: (t) => (t <= 4 ? 'GB1 or GB2' : t === 5 ? 'GB1' : 'GB1,A'),
    4: (t) => (t <= 4 ? 'GB1 or GB2' : t === 5 ? 'GB1' : 'GB1,A'),
    5: () => 'GB1,A', 6: () => 'GB1 or GB2', 7: () => 'RB1, RB2 or RB3', 8: () => 'CB1 or CB2',
  };
  const ORN_SURF = { 1: 'Double surface dressing', 2: 'Double surface dressing', 3: "'Flexible' asphalt", 4: "'Flexible' asphalt", 5: 'Wearing course and basecourse', 6: 'Wearing course and basecourse',
    7: "High quality single seal, or double seal for T4; 'flexible' asphalt for T5–T8", 8: 'Double surface dressing' };
  const ornParse = (cell) => (cell ? cell.split(/\s+/).map((tok) => { const m = /^(SD|FA|AC|GB|RB|CB1|CB2|CM|GS|CS|GC)(\d*)(\*?)$/.exec(tok); if (!m) throw new Error('bad ORN 31 cell ' + tok);
    const C = ORN_CODES[m[1]]; return { code: m[1], label: C.label, role: C.role, type: C.type, D: m[2] ? +m[2] : m[1] === 'SD' ? 20 : null, star: !!m[3], req: C.req }; }) : null);
  /* charts that have a structure for traffic class T and subgrade class S */
  const ornCharts = (T, S) => Object.keys(ORN31).filter((c) => ORN31[c].cells[S] && ORN31[c].cells[S][T]).map(Number);
  /* catalogue structure: chart 1–8, T 'T1'–'T8', S 'S1'–'S6' */
  function orn31(chart, T, S) {
    const C = ORN31[chart];
    if (!C) return { ok: false, warnings: ['Choose a Road Note 31 chart (1–8).'] };
    if (!T || !/^T[1-8]$/.test(T)) return { ok: false, warnings: [T === 'above T8' ? 'The traffic is above 30 msa (T8), beyond the Road Note 31 catalogue: design the pavement by an analytical method.' : 'Enter the traffic (or the design ESA).'] };
    if (!S || !/^S[1-6]$/.test(S)) return { ok: false, warnings: [S === 'below S1' ? 'Design CBR below 2%: outside Road Note 31 (Chapter 3). Treat or replace the subgrade, or raise the formation on selected fill, then redesign.' : 'Enter the design CBR of the subgrade.'] };
    const cell = C.cells[S][T], alt = ornCharts(T, S);
    if (!cell) return { ok: false, chart: +chart, T, S, alt, warnings: [`Chart ${chart} (${C.title.toLowerCase()}) has no structure for ${T}. Charts for ${T} ${S}: ${alt.join(', ') || 'none'}.`] };
    const layers = ornParse(cell), t = +T.slice(1), w = [], notes = [];
    const gb = layers.find((L) => L.code === 'GB');
    if (gb) gb.req = `Table 10.1: ${ORN_ROADBASE[chart](t)}. ` + gb.req;
    if (C.csAlt) notes.push('A cement- or lime-stabilised sub-base may also be used (Note 2).');
    if (C.gsAlt) notes.push('A granular sub-base may also be used (Note).');
    if (!C.sub) notes.push('Sub-base to fill substitution is not permitted (Note).');
    // Note 1: up to 100 mm of sub-base may be replaced by selected fill, 25 mm : 32 mm, keeping the sub-base at least the roadbase thickness or 200 mm
    let subst = null;
    const gs = layers.find((L) => L.code === 'GS' && L.star);
    if (gs) {
      const base = layers.filter((L) => L.role === 'base').reduce((s, L) => s + L.D, 0), keep = Math.max(base, 200);
      const cut = Math.floor(Math.min(100, gs.D - keep) / 25) * 25;
      if (cut > 0) subst = { cut, gs: gs.D - cut, fill: Math.ceil((cut * 32) / 25 / 25) * 25, fillExact: (cut * 32) / 25, keep };
      notes.push(`Note 1: up to 100 mm of the sub-base may be replaced by selected fill (25 mm of sub-base to 32 mm of fill), keeping the sub-base at least ${keep} mm (the roadbase thickness or 200 mm, whichever is greater).`);
    }
    if (layers.some((L) => L.code === 'FA')) notes.push('Charts 3, 4 and 7: the surfacing must be flexible (Chapter 8). In T6–T8 only GB1 or GB2 granular roadbases should be used; GB3 is acceptable in the lower traffic classes.');
    if (S === 'S1' || S === 'S2') notes.push('Weak subgrade (S1, S2): the capping layer or selected fill is part of the structure; its soaked CBR is to be at least 15%.');
    layers.filter((L) => L.D > 300).forEach((L) => notes.push(`${L.label}: ${L.D} mm is laid in two lifts (Section 10).`));
    let layersSub = null;
    if (subst) {
      layersSub = layers.map((L) => (L === gs ? { ...L, D: subst.gs, star: false } : { ...L }));
      const gc = layersSub.find((L) => L.code === 'GC');
      if (gc) gc.D += subst.fill; else { const C2 = ORN_CODES.GC; layersSub.push({ code: 'GC', label: C2.label, role: C2.role, type: C2.type, D: subst.fill, star: false, req: C2.req }); }
    }
    return { ok: true, chart: +chart, title: C.title, layersSub, surfacing: ORN_SURF[chart], roadbase: ORN_ROADBASE[chart](t), T, S, cell, layers, total: layers.reduce((s, L) => s + (L.code === 'SD' ? 0 : L.D), 0), subst, alt, notes, warnings: w };
  }
  /* structural number of a catalogue structure by AASHTO 1993 (independent check) */
  function orn31Check(o, inp) {
    if (!o || !o.ok) return null;
    return design({ ...inp, method: 'minsurf', layers: o.layers.map((L) => ({ type: L.type, D: L.code === 'SD' ? '' : String(L.D), m: '1.0' })) });
  }

  /* ---------- example data (made up) ---------- */
  function example() {
    return {
      traffic: { growth: '6', life: '15', toOpen: '2', dir: '0.5', lane: '1.0', exponent: '4.5',
        classes: [['Cars and taxis', '420', '0'], ['Pick-ups and light goods', '260', '0.01'], ['Small buses (mini-bus)', '180', '0.02'], ['Large buses', '40', ''], ['Medium goods (2 axles)', '90', ''], ['Heavy goods (3 axles)', '45', ''], ['Articulated (4+ axles)', '25', '']]
          .map(([name, aadt, ef]) => ({ name, aadt, ef, growth: '' })),
        survey: [[3, '5.0, 8.6'], [3, '4.2, 7.1'], [4, '4.6, 10.4'], [4, '3.1, 4.9'], [4, '5.2, 11.8'], [4, '2.9, 3.8'], [5, '6.0, 9.6, 9.4'], [5, '4.4, 4.1, 4.0'], [5, '6.4, 10.8, 10.6'], [6, '6.1, 9.2, 8.8, 8.9'], [6, '5.8, 10.2, 9.6, 9.7, 9.4'], [6, '5.0, 4.6, 4.2, 4.4']]
          .map(([cls, axles]) => ({ cls: String(cls), axles })) },
      design: { basis: 'orn31', chart: '3', ornSub: false, method: 'minsurf', cbrSource: 'dcp', cbr: '', rc: '95', band: '', mrMethod: 'aashto', MR: '', R: '90', S0: '0.45', p0: '4.2', pt: '2.0', W18: '',
        cw: '7.3', sh: '2.5', len: '5.6', wt: '',
        layers: [{ type: 'ac', a: '', m: '', E: '', D: '', width: '7.3' }, { type: 'g80', a: '', m: '1.0', E: '', D: '', width: '12.3' }, { type: 'g60', a: '', m: '1.0', E: '', D: '', width: '12.3' }] },
    };
  }

  const api = { ROAD_CLASSES, roadClass, PSI_MPA, TRAFFIC_CLASSES, SUBGRADE_CLASSES, trafficClass, subgradeClass, axleEsa, parseAxles, surveyFactors, growthSum, cumulativeEsa,
    METHODS: { layered: 'AASHTO layered design (each layer sized on SN over the layer below)', minsurf: 'Minimum surfacing; granular layers make up the structural number' }, RELIABILITY, log10W18, solveSN, mrFromCbr, baseModulus, subbaseModulus, minThickness, LAYER_TYPES, layerE, design, quantities, ORN31, ORN_CODES, ORN_T32, CLASS_CBR, ornTable32, ornCharts, orn31, orn31Check, example };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GeoPave = api;
})(typeof window !== 'undefined' ? window : globalThis);
