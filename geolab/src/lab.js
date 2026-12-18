/* GeoLab laboratory strength and consolidation tests. No DOM; used by the page and the tests.
     Oedometer: BS 1377-5:1990 cl. 3 (also ASTM D2435). cv by root time (Taylor) or log time (Casagrande): cv = 0.112 H̄²/t90 or
                0.026 H̄²/t50 (m²/year, H̄ = mean specimen height in mm, t in minutes).
     Triaxial:  BS 1377-7:1990 cl. 8 (UU); BS 1377-8:1990 cl. 7 and 8 (CU with pore pressure, CD). Area correction for barrelling;
                envelope fitted in s'–t space (s' = (σ'1+σ'3)/2, t = (σ1−σ3)/2): sin φ' = slope, c' = intercept / cos φ'.
     Shear box: BS 1377-7:1990 cl. 4 (also ASTM D3080). Peak and final (residual) strength, envelope by least squares.
     Unconfined compression: BS 1377-7:1990 cl. 7 (also ASTM D2166). cu = qu / 2. */
(function (root) {
  'use strict';
  const num = (v) => { if (v === '' || v === null || v === undefined) return null; const x = +v; return Number.isFinite(x) ? x : null; };
  const deg = (r) => (r * 180) / Math.PI;
  const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;

  /* Least-squares line y = a + b x. With origin = true the line passes through zero. */
  function fitLine(pts, origin) {
    const p = pts.filter((q) => q[0] !== null && q[1] !== null);
    if (origin) { if (!p.length) return null; const sxx = p.reduce((s, q) => s + q[0] * q[0], 0); return sxx ? { a: 0, b: p.reduce((s, q) => s + q[0] * q[1], 0) / sxx, n: p.length } : null; }
    if (p.length < 2) return null;
    const mx = mean(p.map((q) => q[0])), my = mean(p.map((q) => q[1]));
    const sxx = p.reduce((s, q) => s + (q[0] - mx) ** 2, 0); if (!sxx) return null;
    const b = p.reduce((s, q) => s + (q[0] - mx) * (q[1] - my), 0) / sxx;
    return { a: my - b * mx, b, n: p.length };
  }
  /* Moisture and density of a specimen from its masses: wet (g), dry (g), volume (cm³) */
  function specimenState(wet, dry, volCm3, Gs) {
    const w = wet !== null && dry ? (100 * (wet - dry)) / dry : null, rho = wet !== null && volCm3 ? wet / volCm3 : null;
    const rd = rho !== null && w !== null ? rho / (1 + w / 100) : null;
    const e = rd && Gs ? Gs / rd - 1 : null, Sr = e && w !== null && Gs ? (w / 100) * Gs / e * 100 : null;
    return { w, rho, rd, e, Sr };
  }

  /* ---------- oedometer ---------- */
  /* Degree of consolidation for time factor T (Terzaghi, series solution) and its inverse */
  function Uof(T) { if (T <= 0) return 0; let s = 0; for (let m = 0; m < 60; m++) { const M = (Math.PI * (2 * m + 1)) / 2; s += (2 / (M * M)) * Math.exp(-M * M * T); } return 1 - s; }
  /* Taylor root-time t90 from readings [{ t (min), c (compression since the start of the stage, mm) }] */
  function taylorT90(rd) {
    const p = rd.filter((r) => r.t !== null && r.c !== null).sort((a, b) => a.t - b.t);
    if (p.length < 4) return { t90: null, warning: 'Too few time readings for the root-time method.' };
    const total = p[p.length - 1].c - p[0].c;
    if (!(total > 0)) return { t90: null, warning: 'No compression in this stage.' };
    // initial straight portion: readings after the start up to about 50% of the stage compression
    const early = p.filter((r) => r.t > 0 && r.c - p[0].c <= 0.5 * total + 1e-12);
    const line = fitLine(early.map((r) => [Math.sqrt(r.t), r.c]));
    if (!line || line.b <= 0 || early.length < 2) return { t90: null, warning: 'The early readings do not give a straight line on the root-time plot.' };
    // the 90% line has abscissae 1.15 times those of the initial line: c = a + b √t / 1.15
    // the curve lies above the 1.15 line early on (g > 0) and crosses it at 90% consolidation
    const g = (r) => r.c - (line.a + (line.b * Math.sqrt(r.t)) / 1.15), q = p.filter((r) => r.t > 0);
    for (let i = 1; i < q.length; i++) {
      const g0 = g(q[i - 1]), g1 = g(q[i]);
      if (g0 > 0 && g1 <= 0) {
        const p_ = q;
        const s0 = Math.sqrt(p_[i - 1].t), s1 = Math.sqrt(p_[i].t), s = s0 + ((s1 - s0) * (0 - g0)) / (g1 - g0);
        const d0 = line.a, c90 = line.a + (line.b * s) / 1.15, c100 = d0 + (c90 - d0) / 0.9;
        return { t90: s * s, d0, c90, c100, line };
      }
    }
    return { t90: null, warning: 'The readings do not cross the 1.15 line: consolidation may not have reached 90% (or read t90 by hand).' };
  }
  /* inp: { D (mm), H0 (mm), Gs, wet0 (g), dry (g), gauge0 (mm), increases (true if the gauge reading rises on compression),
            stages: [{ p (kPa), gauge (final reading), deform (apparatus deflection, mm), t90 (min, optional), t50 (min, optional), readings: [{ t, gauge }] }] } */
  function oedometer(inp) {
    const out = { warnings: [], ok: false };
    const D = num(inp.D), H0 = num(inp.H0), Gs = num(inp.Gs) ?? 2.65, g0 = num(inp.gauge0) ?? 0, sign = inp.increases === false ? -1 : 1;
    if (!D || !H0) { out.warnings.push('Enter the ring diameter and the initial specimen height.'); return out; }
    const A = (Math.PI * D * D) / 4, V0 = (A * H0) / 1000; // cm³
    const st0 = specimenState(num(inp.wet0), num(inp.dry), V0, Gs);
    let e0 = st0.e;
    const dry = num(inp.dry);
    if (e0 === null && dry) e0 = (Gs * V0) / dry - 1;
    if (e0 === null) { out.warnings.push('Enter the dry mass of the specimen (and its initial mass) to find the voids ratio.'); return { ...out, A, V0, st0 }; }
    const Hs = H0 / (1 + e0); // height of solids (mm)
    const comp = (g) => (g === null ? null : sign * (g - g0));
    let prev = { p: 0, dH: 0, e: e0, H: H0 }; const stages = [];
    (inp.stages || []).forEach((s, i) => {
      const p = num(s.p), g = num(s.gauge); if (p === null || g === null) return;
      const dH = comp(g) - (num(s.deform) ?? 0), H = H0 - dH, e = H / Hs - 1;
      const loading = p > prev.p, Hbar = (prev.H + H) / 2;
      const mv = loading && prev.p >= 0 && p > prev.p ? ((prev.e - e) / (1 + prev.e)) / (p - prev.p) * 1000 : null;
      // cv from the time readings of this stage
      const rd = (s.readings || []).map((r) => ({ t: num(r.t), c: comp(num(r.gauge)) === null ? null : comp(num(r.gauge)) - prev.dH })).filter((r) => r.t !== null && r.c !== null);
      const tay = rd.length ? taylorT90([{ t: 0, c: rd.some((r) => r.t === 0) ? rd.find((r) => r.t === 0).c : 0 }, ...rd.filter((r) => r.t > 0)]) : null;
      const t90 = num(s.t90) ?? (tay ? tay.t90 : null), t50 = num(s.t50);
      const cv = t90 ? (0.112 * Hbar * Hbar) / t90 : t50 ? (0.026 * Hbar * Hbar) / t50 : null;
      stages.push({ i, p, dH, H, e, loading, mv, Hbar, t90, t50, t90From: num(s.t90) !== null ? 'entered' : tay && tay.t90 ? 'root time' : null, cv, taylor: tay, readings: rd,
        k: cv !== null && mv !== null ? (cv / (365.25 * 24 * 3600)) * (mv / 1000) * 9.81 : null }); // k (m/s) = cv mv γw
      prev = { p, dH, e, H };
    });
    if (stages.length < 2) { out.warnings.push('Enter at least two load stages.'); return { ...out, A, V0, st0, e0, stages }; }
    const load = [], unload = [];
    let peak = -Infinity; stages.forEach((s) => { if (s.p > peak) { load.push(s); peak = s.p; } else unload.push(s); });
    // compression index from the last two loading stages; recompression/swelling index from the unloading stages
    const slope = (a, b) => (a && b && a.p > 0 && b.p > 0 && a.p !== b.p ? (a.e - b.e) / Math.log10(b.p / a.p) : null);
    const Cc = load.length >= 2 ? slope(load[load.length - 2], load[load.length - 1]) : null;
    const Cs = unload.length ? slope(unload[unload.length - 1], load[load.length - 1]) : null;
    // preconsolidation pressure: intersection of the lines through the first two and the last two loading points (e–log p)
    let pc = null;
    if (load.length >= 4) {
      const L = (a, b) => { const m = (b.e - a.e) / (Math.log10(b.p) - Math.log10(a.p)); return { m, c: a.e - m * Math.log10(a.p) }; };
      const l1 = L(load[0], load[1]), l2 = L(load[load.length - 2], load[load.length - 1]);
      if (l1.m !== l2.m) { const x = (l2.c - l1.c) / (l1.m - l2.m); if (x > Math.log10(load[0].p) && x < Math.log10(load[load.length - 1].p)) pc = 10 ** x; }
    }
    if (stages.some((s) => s.e < 0)) out.warnings.push('A voids ratio below zero: check the gauge readings, the initial height and the dry mass.');
    if (st0.Sr !== null && st0.Sr > 105) out.warnings.push(`Initial degree of saturation ${st0.Sr.toFixed(0)}%: check Gs, the masses and the dimensions.`);
    return { ok: true, A, V0, st0, e0, Hs, stages, load, unload, Cc, Cs, pc, warnings: out.warnings };
  }
  /* mv over a stress range (kPa), interpolating e on log p between loading stages */
  function mvRange(res, p1, p2) {
    if (!res || !res.ok || !(p2 > p1)) return null;
    const L = res.load.filter((s) => s.p > 0); if (L.length < 2) return null;
    const eAt = (p) => {
      if (p <= L[0].p) { const a = L[0], b = L[1]; return a.e + ((b.e - a.e) * Math.log10(Math.max(p, 1) / a.p)) / Math.log10(b.p / a.p); }
      for (let i = 1; i < L.length; i++) if (p <= L[i].p) { const a = L[i - 1], b = L[i]; return a.e + ((b.e - a.e) * Math.log10(p / a.p)) / Math.log10(b.p / a.p); }
      const a = L[L.length - 2], b = L[L.length - 1]; return b.e + ((b.e - a.e) * Math.log10(p / b.p)) / Math.log10(b.p / a.p);
    };
    const e1 = eAt(p1), e2 = eAt(p2);
    return ((e1 - e2) / (1 + e1)) / (p2 - p1) * 1000;
  }

  /* cv for a stress range: the loading stages whose increment overlaps p1–p2 (lowest value, cautious); else the nearest stage */
  function cvRange(res, p1, p2) {
    if (!res || !res.ok) return null;
    const L = res.load.filter((s) => s.cv !== null); if (!L.length) return null;
    const prevP = (s) => { const k = res.stages.indexOf(s); return k > 0 ? res.stages[k - 1].p : 0; };
    const over = L.filter((s) => s.p > p1 && prevP(s) < p2);
    if (over.length) return Math.min(...over.map((s) => s.cv));
    const mid = Math.sqrt(Math.max(p1, 1) * p2);
    return L.reduce((a, s) => (Math.abs(Math.log(s.p / mid)) < Math.abs(Math.log(a.p / mid)) ? s : a)).cv;
  }

  /* ---------- triaxial ---------- */
  const TX_TYPES = { UU: 'Unconsolidated undrained (UU), BS 1377-7 cl. 8', CU: 'Consolidated undrained with pore pressure (CU), BS 1377-8 cl. 7', CD: 'Consolidated drained (CD), BS 1377-8 cl. 8' };
  /* sp: { cell (kPa), back (kPa), D (mm), H (mm), wet, dry (g), dVc (consolidation volume change, ml, decrease positive), B,
           readings: [{ disp (mm), load, u (kPa), dV (ml, decrease positive) }] } ; loadFactor converts the load reading to N */
  function triaxialSpecimen(sp, type, opts = {}) {
    const D = num(sp.D), H0 = num(sp.H), cell = num(sp.cell), back = num(sp.back) ?? 0, k = num(opts.loadFactor) ?? 1, w = [];
    if (!D || !H0 || cell === null) return { ok: false, warnings: ['Enter the diameter, height and cell pressure.'] };
    const A0 = (Math.PI * D * D) / 4, V0 = (A0 * H0) / 1000;
    const st0 = specimenState(num(sp.wet), num(sp.dry), V0, num(opts.Gs));
    // after isotropic consolidation (BS 1377-8): Hc = H0 (1 − εvc/3), Ac = A0 (1 − 2εvc/3)
    const evc = type === 'UU' ? 0 : (num(sp.dVc) ?? 0) / V0;
    const Hc = H0 * (1 - evc / 3), Ac = A0 * (1 - (2 * evc) / 3), Vc = V0 * (1 - evc);
    const s3e0 = type === 'UU' ? null : cell - back; // effective consolidation pressure
    const rows = (sp.readings || []).map((r) => {
      const d = num(r.disp), L = num(r.load); if (d === null || L === null) return null;
      const ea = d / Hc, ev = type === 'CD' ? (num(r.dV) ?? 0) / Vc : 0;
      const A = type === 'CD' ? (Ac * (1 - ev)) / (1 - ea) : Ac / (1 - ea);
      const q = ((L * k) / A) * 1000; // kPa
      const u = type === 'CU' ? num(r.u) : type === 'CD' ? back : null;
      const s3 = u !== null ? cell - u : null, s1 = s3 !== null ? s3 + q : null;
      return { d, ea: 100 * ea, ev: 100 * ev, A, q, u, du: u !== null && type === 'CU' ? u - back : null, s3, s1, ratio: s3 > 0 ? s1 / s3 : null };
    }).filter(Boolean);
    if (rows.length < 2) return { ok: false, warnings: ['Enter the readings.'], A0, st0 };
    const crit = opts.criterion === 'ratio' && type !== 'UU' ? 'ratio' : 'q';
    let f = rows.reduce((a, r) => (r[crit] !== null && (a === null || r[crit] > a[crit]) ? r : a), null);
    const last = rows[rows.length - 1];
    if (f === last) w.push(crit === 'q' ? 'The deviator stress was still rising at the last reading: failure is taken at the end of the test.' : 'σ\'1/σ\'3 was still rising at the last reading.');
    if (last.ea < 15 && f === last) w.push('The test ended before 15% axial strain.');
    const B = num(sp.B); if (type !== 'UU' && B !== null && B < 0.95) w.push(`B value ${B} is below 0.95: the specimen may not be fully saturated (BS 1377-8 cl. 5).`);
    const fail = { ...f, cu: f.q / 2, s3total: cell, s1total: cell + f.q };
    const Af = f.du !== null && f.q ? f.du / f.q : null; // Skempton's A at failure
    return { ok: true, A0, V0, Hc, Ac, st0, s3e0, rows, fail, Af, warnings: w };
  }
  /* Envelope through the failure points, in s'–t space. Total stresses for UU (φu ≈ 0, cu = mean t). */
  function envelope(points, forceOrigin) {
    // points: [{ s3, s1 }]
    const st = points.filter((p) => p.s3 !== null && p.s1 !== null).map((p) => [(p.s1 + p.s3) / 2, (p.s1 - p.s3) / 2]);
    if (st.length < 2) return null;
    let L = forceOrigin ? fitLine(st, true) : fitLine(st), forced = !!forceOrigin;
    if (!L) return null;
    if (!forced && L.a < 0) { L = fitLine(st, true); forced = true; }
    const sinp = Math.min(0.99, Math.max(0, L.b)), phi = deg(Math.asin(sinp)), c = L.a / Math.cos(Math.asin(sinp));
    return { phi, c: Math.max(0, c), a: L.a, slope: L.b, forced, n: st.length };
  }
  function triaxial(inp) {
    const type = TX_TYPES[inp.type] ? inp.type : 'UU';
    const specs = (inp.specimens || []).map((sp) => triaxialSpecimen(sp, type, inp));
    const ok = specs.filter((s) => s.ok), warnings = [];
    if (!ok.length) return { ok: false, type, specs, warnings: ['Enter at least one specimen with readings.'] };
    let res = { ok: true, type, specs };
    if (type === 'UU') {
      const cu = ok.map((s) => s.fail.cu), tot = envelope(ok.map((s) => ({ s3: s.fail.s3total, s1: s.fail.s1total })));
      res = { ...res, cu: mean(cu), cuMin: Math.min(...cu), cuMax: Math.max(...cu), phiU: tot ? tot.phi : null, cuEnv: tot };
      if (tot && tot.phi > 5) warnings.push(`The total-stress circles rise with cell pressure (φu ≈ ${tot.phi.toFixed(0)}°): the specimens may be partly saturated or fissured.`);
    } else {
      const eff = envelope(ok.map((s) => ({ s3: s.fail.s3, s1: s.fail.s1 })), inp.forceOrigin);
      // total stresses for CU, taken above the back pressure: σ3 = effective consolidation pressure
      const tot = type === 'CU' ? envelope(ok.map((s) => ({ s3: s.s3e0, s1: s.s3e0 + s.fail.q }))) : null;
      res = { ...res, eff, tot, phi: eff ? eff.phi : null, c: eff ? eff.c : null };
      if (!eff) warnings.push('At least two specimens are needed for the strength envelope.');
      else if (eff.forced && !inp.forceOrigin) warnings.push("The best-fit envelope gave a negative c': c' is taken as 0.");
    }
    return { ...res, warnings: [...warnings, ...ok.flatMap((s, i) => s.warnings.map((m) => `Specimen ${i + 1}: ${m}`))] };
  }
  /* Mohr circle at failure, for drawing */
  const mohr = (s3, s1) => ({ c: (s1 + s3) / 2, r: (s1 - s3) / 2 });

  /* ---------- shear box ---------- */
  /* inp: { L (mm, square box side), loadFactor, areaCorrection, specimens: [{ normal (kg on hanger or kN?), sigma (kPa, normal stress), readings: [{ dx, force, dy }] }] } */
  function shearBox(inp) {
    const Lb = num(inp.L) ?? 60, A0 = Lb * Lb, k = num(inp.loadFactor) ?? 1, corr = !!inp.areaCorrection, warnings = [];
    const specs = (inp.specimens || []).map((sp) => {
      const sigma = num(sp.sigma); if (sigma === null) return { ok: false };
      const rows = (sp.readings || []).map((r) => { const dx = num(r.dx), F = num(r.force); if (dx === null || F === null) return null;
        const A = corr ? Lb * (Lb - dx) : A0; return { dx, F, dy: num(r.dy), A, tau: ((F * k) / A) * 1000, sn: corr ? (sigma * A0) / A : sigma }; }).filter(Boolean);
      if (rows.length < 2) return { ok: false, sigma };
      const pk = rows.reduce((a, r) => (r.tau > a.tau ? r : a), rows[0]), last = rows[rows.length - 1];
      const w = pk === last ? ['shear stress still rising at the last reading'] : [];
      return { ok: true, sigma, rows, peak: pk, final: last, warnings: w };
    });
    const ok = specs.filter((s) => s.ok);
    if (!ok.length) return { ok: false, specs, warnings: ['Enter the normal stress and readings for each specimen.'] };
    const fit = (key) => { let L = fitLine(ok.map((s) => [s[key].sn, s[key].tau])), forced = false; if (L && L.a < 0) { L = fitLine(ok.map((s) => [s[key].sn, s[key].tau]), true); forced = true; }
      return L ? { phi: deg(Math.atan(Math.max(0, L.b))), c: Math.max(0, L.a), forced } : null; };
    const peak = fit('peak'), fin = fit('final');
    if (ok.length < 2) warnings.push('At least two specimens are needed for the strength envelope.');
    if (peak && peak.forced) warnings.push("The best-fit peak envelope gave a negative c': c' is taken as 0.");
    ok.forEach((s, i) => s.warnings.forEach((m) => warnings.push(`Specimen ${i + 1}: ${m}.`)));
    return { ok: true, specs, peak, final: fin, phi: peak ? peak.phi : null, c: peak ? peak.c : null, A0, warnings };
  }

  /* ---------- unconfined compression ---------- */
  /* inp: { D, H (mm), wet, dry (g), loadFactor, readings: [{ disp, load }], remoulded qu (kPa, optional) } */
  function ucs(inp) {
    const D = num(inp.D), H = num(inp.H), k = num(inp.loadFactor) ?? 1;
    if (!D || !H) return { ok: false, warnings: ['Enter the specimen diameter and height.'] };
    const A0 = (Math.PI * D * D) / 4, V0 = (A0 * H) / 1000, st0 = specimenState(num(inp.wet), num(inp.dry), V0, num(inp.Gs));
    const rows = (inp.readings || []).map((r) => { const d = num(r.disp), L = num(r.load); if (d === null || L === null) return null;
      const ea = d / H, A = A0 / (1 - ea); return { d, ea: 100 * ea, A, s: ((L * k) / A) * 1000 }; }).filter(Boolean);
    if (rows.length < 2) return { ok: false, warnings: ['Enter the readings.'], A0, st0 };
    let f = rows.reduce((a, r) => (r.s > a.s ? r : a), rows[0]); const w = [];
    // BS 1377-7 cl. 7: if there is no peak, failure is taken at 20% strain
    if (f === rows[rows.length - 1]) { const at20 = rows.find((r) => r.ea >= 20); if (at20) f = at20; w.push('No peak: failure taken at the maximum stress within the readings (20% strain if reached).'); }
    const qu = f.s, rem = num(inp.remoulded);
    if (H / D < 1.8) w.push(`Height/diameter ${(H / D).toFixed(2)}: BS 1377-7 needs about 2.`);
    return { ok: true, A0, st0, rows, fail: f, qu, cu: qu / 2, sensitivity: rem ? qu / rem : null, warnings: w };
  }

  /* ---------- example data (made up), generated from known parameters so the tests can check that they are recovered ---------- */
  const r = (v, d) => String(+v.toFixed(d));
  const peakCurve = (x, xp) => (2 * (x / xp)) / (1 + (x / xp) ** 2); // rises to 1 at xp, then falls
  function exampleOed() {
    const D = 75, H0 = 19, Gs = 2.70, dry = 137.4, V0 = (Math.PI * D * D / 4) * H0 / 1000, e0 = Gs * V0 / dry - 1, Hs = H0 / (1 + e0);
    const E = [[25, 0.643], [50, 0.637], [100, 0.627], [200, 0.608], [400, 0.570], [800, 0.522], [200, 0.533], [50, 0.545]];
    const dH = (e) => (e0 - e) * Hs, T90 = { 100: 19, 200: 15 };
    const times = [0, 0.1, 0.25, 0.5, 1, 2.25, 4, 6.25, 9, 16, 25, 36, 49, 64, 100, 225, 400, 1440];
    let prev = 0;
    const stages = E.map(([p, e]) => {
      const fin = dH(e), st = { p: String(p), gauge: r(fin, 3), deform: '', t90: '', t50: '', readings: [] };
      if (T90[p] && p > 50) st.readings = times.map((t) => ({ t: String(t), gauge: r(prev + Uof((0.848 * t) / T90[p]) * (fin - prev), 3) }));
      prev = fin; return st;
    });
    return { kind: 'oed', id: 'OED-1', bh: '0', depth: '2.0', sample: 'U100', desc: 'Firm reddish-brown mottled grey sandy CLAY', D: String(D), H0: String(H0), Gs: String(Gs),
      wet0: r(dry * 1.21, 1), dry: String(dry), gauge0: '0', increases: true, stages };
  }
  function exampleTx(type) {
    const D = 38, H = 76, A0 = Math.PI * D * D / 4, V0 = A0 * H / 1000, disp = [0, 0.25, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11.4, 13.3, 15.2];
    const mk = (cell, back, dVc, qf, uf, ef) => {
      const evc = dVc / V0, Hc = H * (1 - evc / 3), Ac = A0 * (1 - 2 * evc / 3);
      return { cell: String(cell), back: String(back), D: String(D), H: String(H), wet: r(V0 * 2.0, 1), dry: r(V0 * 2.0 / 1.22, 1), dVc: type === 'UU' ? '' : r(dVc, 2), B: type === 'UU' ? '' : '0.97',
        readings: disp.map((d) => { const ea = d / Hc, q = qf * peakCurve(100 * ea, ef), A = Ac / (1 - ea);
          const u = type === 'CU' ? back + (uf - back) * (1 - Math.exp(-100 * ea / 2.5)) / (1 - Math.exp(-ef / 2.5)) : null;
          return { disp: String(d), load: r(q * A / 1000, 1), u: u === null ? '' : r(u, 1), dV: '' }; }) };
    };
    if (type === 'UU') return { kind: 'tx', id: 'TX-1', bh: '0', depth: '2.0', sample: 'U100', desc: 'Firm reddish-brown mottled grey sandy CLAY', type: 'UU', loadFactor: '1', criterion: 'q', forceOrigin: false, Gs: '2.70',
      specimens: [mk(50, 0, 0, 136, 0, 8), mk(100, 0, 0, 144, 0, 8), mk(200, 0, 0, 140, 0, 8)] };
    // CU: c' = 5 kPa, φ' = 26°: q at failure = σ'3f (Nφ − 1) + 2 c' √Nφ
    const Nf = Math.tan((58 * Math.PI) / 180) ** 2, qf = (s3) => s3 * (Nf - 1) + 2 * 5 * Math.sqrt(Nf);
    return { kind: 'tx', id: 'TX-2', bh: '0', depth: '3.0', sample: 'U100', desc: 'Stiff reddish-brown mottled grey sandy CLAY', type: 'CU', loadFactor: '1', criterion: 'q', forceOrigin: false, Gs: '2.70',
      specimens: [mk(300, 200, 1.2, qf(70), 230, 10), mk(400, 200, 2.0, qf(135), 265, 10), mk(600, 200, 3.4, qf(260), 340, 10)] };
  }
  function exampleSb() {
    const dx = [0, 0.2, 0.4, 0.6, 0.8, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 5.0, 6.0, 7.0, 8.0, 10.0];
    const mk = (sigma) => { const tp = 3 + sigma * Math.tan((32 * Math.PI) / 180);
      return { sigma: String(sigma), readings: dx.map((x) => ({ dx: String(x), force: r((tp * peakCurve(x, 3) * 3600) / 1000, 1), dy: r(-0.05 * x + 0.02 * Math.max(0, x - 1), 3) })) }; };
    return { kind: 'sb', id: 'SB-1', bh: '0', depth: '4.5', sample: 'B', desc: 'Medium dense brownish-yellow clayey SAND (remoulded to field density)', L: '60', loadFactor: '1', areaCorrection: false,
      specimens: [mk(50), mk(100), mk(200)] };
  }
  function exampleUcs() {
    const D = 38, H = 76, A0 = Math.PI * D * D / 4, disp = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 6, 7, 8];
    return { kind: 'ucs', id: 'UCS-1', bh: '0', depth: '1.5', sample: 'U100', desc: 'Firm reddish-brown sandy CLAY', D: String(D), H: String(H), wet: r(A0 * H / 1000 * 1.98, 1), dry: r(A0 * H / 1000 * 1.98 / 1.22, 1), loadFactor: '1', remoulded: '',
      readings: disp.map((d) => { const ea = d / H; return { disp: String(d), load: r((132 * peakCurve(100 * ea, 6) * A0 / (1 - ea)) / 1000, 1) }; }) };
  }
  const examples = () => [exampleOed(), exampleTx('UU'), exampleTx('CU'), exampleSb(), exampleUcs()];

  const api = { examples, fitLine, specimenState, Uof, taylorT90, oedometer, mvRange, cvRange, TX_TYPES, triaxialSpecimen, envelope, triaxial, mohr, shearBox, ucs };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GeoLabTests = api;
})(typeof window !== 'undefined' ? window : globalThis);
