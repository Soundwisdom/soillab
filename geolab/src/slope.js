/* GeoLab slope stability, embankments and settlement on soft ground. No DOM; used by the page and the tests.
     Geometry: a slope of height H at 1 (vertical) : n (horizontal), crest at the left (x ≤ 0, level y = H), toe at x = nH,
               level ground y = 0 beyond; horizontal soil layers by top elevation (an embankment is a fill layer from 0 to H
               on its foundation, a cutting is the natural strata cut to the slope).
     Stability: circular slips, method of slices. Bishop simplified (moment equilibrium, vertical force equilibrium of
               each slice): F = Σ [c′b + (W − ub) tan φ′] / mα ÷ Σ W sin α, mα = cos α + sin α tan φ′ / F, iterated;
               Fellenius (ordinary method): F = Σ [c′b sec α + (W cos α − ub sec α) tan φ′] ÷ Σ W sin α.
               Undrained (short-term) layers: φ = 0, c = cu, pore pressure not used (total stress). Pore pressure from a
               horizontal water table, u = γw (zw − y). Surcharge q on the crest; pseudo-static earthquake load kh W at
               each slice centroid (moment kh W (yc − yg)). Grid search of centres and tangent levels, then refined.
     Criteria: global factor of safety (default 1.3 end of construction, 1.5 long term, as commonly used, e.g. USACE
               EM 1110-2-1902 Table 3-1), or Eurocode 7 (BS EN 1997-1) Design Approach 1 Combination 2: tan φ′ / 1.25,
               c′ / 1.25, cu / 1.4, variable surcharge × 1.3, F ≥ 1.0.
     Soft ground: vertical stress under the centre of the embankment (Osterberg 1957); consolidation settlement
               mv Δσ H or Cc/(1 + e0) log (with Cr below σ′p); time from cv (Terzaghi, Tv = π/4 U² below U = 60%,
               Tv = 1.781 − 0.933 log(100 − U%) above); safe fill height on undrained clay H = 5.14 cu / (γ F);
               staged construction with a strength gain Δcu = 0.22 U Δσ′ (cu/σ′v ≈ 0.22 for normally consolidated clay).
     Batters:  Ghana Road Design Guide (2023) Table 6.9 typical design batter slopes and cl. 6.7.1 benches. */
(function (root) {
  'use strict';
  const num = (v) => { if (v === '' || v === null || v === undefined) return null; const x = +v; return Number.isFinite(x) ? x : null; };
  const GW = 9.81, rad = Math.PI / 180;

  /* ---------- geometry and soil ---------- */
  function model(inp) {
    const H = num(inp.H), n = num(inp.n);
    if (!(H > 0) || !(n > 0)) return null;
    const layers = (inp.layers || []).map((L) => ({ name: L.name || '', top: num(L.top), gamma: num(L.gamma) ?? 18, gsat: num(L.gsat) ?? num(L.gamma) ?? 18, undrained: L.undrained === true || L.undrained === 'true',
      cu: num(L.cu), c: num(L.c) ?? 0, phi: num(L.phi) ?? 0 })).filter((L) => L.top !== null).sort((a, b) => b.top - a.top);
    if (!layers.length) return null;
    const zw = num(inp.zw), q = num(inp.q) ?? 0, qFrom = num(inp.qFrom) ?? 0, qW = num(inp.qWidth) ?? 1e9, kh = num(inp.kh) ?? 0;
    const ground = (x) => (x <= 0 ? H : x >= n * H ? 0 : H - x / n);
    /* layer i occupies (top of layer i+1, top of layer i]; the top layer also takes anything above its top */
    const lo = (i) => (i + 1 < layers.length ? layers[i + 1].top : -Infinity);
    const layerAt = (y) => { for (let i = 0; i < layers.length; i++) if (y > lo(i)) return layers[i]; return layers[layers.length - 1]; };
    /* weight of a vertical column from yb to ys (kN per m width per m run) and the height of its centroid; saturated unit weight below the water table */
    const column = (yb, ys) => {
      let w = 0, m = 0;
      const add = (p0, p1, g) => { if (p1 > p0) { w += g * (p1 - p0); m += g * (p1 - p0) * ((p0 + p1) / 2); } };
      layers.forEach((L, i) => {
        const a = Math.max(yb, lo(i)), b = i === 0 ? ys : Math.min(ys, L.top); if (b <= a) return;
        if (zw === null) add(a, b, L.gamma); else { add(a, Math.min(b, zw), L.gsat); add(Math.max(a, zw), b, L.gamma); }
      });
      return { w, yg: w ? m / w : (yb + ys) / 2 };
    };
    return { H, n, layers, zw, q, qFrom, qW, kh, ground, layerAt, column, depth: num(inp.depth) ?? H, crest: num(inp.crest) ?? Math.max(2 * H, 3 * (num(inp.depth) ?? H), 10), right: Math.max(3 * H, 3 * (num(inp.depth) ?? H), 10) };
  }
  /* design strengths for a case: 'short' (undrained layers use cu) or 'long' (all drained); ec7 factors */
  function strength(L, cs, ec7) {
    const und = cs === 'short' && L.undrained && L.cu !== null;
    const fc = ec7 ? 1.25 : 1, fu = ec7 ? 1.4 : 1;
    return und ? { und: true, c: L.cu / fu, tan: 0 } : { und: false, c: L.c / fc, tan: Math.tan(L.phi * rad) / fc };
  }

  /* ---------- one circle ---------- */
  function slices(M, xc, yc, R, ns) {
    const lowArc = (x) => yc - Math.sqrt(Math.max(0, R * R - (x - xc) ** 2));
    const xr = M.n * M.H + M.right, x0 = Math.max(xc - R, -M.crest), x1 = Math.min(xc + R, xr);
    // entry and exit: where the arc crosses the ground
    const N = 240, inside = []; for (let k = 0; k <= N; k++) { const x = x0 + ((x1 - x0) * k) / N; inside.push([x, lowArc(x) < M.ground(x) - 1e-6 && Math.abs(x - xc) < R]); }
    let a = -1, b = -1; for (let k = 0; k <= N; k++) if (inside[k][1]) { if (a < 0) a = k; b = k; }
    if (a < 0 || b <= a) return null;
    if ((b === N && x1 >= xr - 1e-9) || (a === 0 && x0 <= -M.crest + 1e-9)) return null; // leaves the model
    for (let k = a; k <= b; k++) if (!inside[k][1]) return null; // one slip mass only
    const refine = (lo, hi) => { for (let it = 0; it < 30; it++) { const m = (lo + hi) / 2, ins = lowArc(m) < M.ground(m) && Math.abs(m - xc) < R; if (ins === (lowArc(hi) < M.ground(hi) && Math.abs(hi - xc) < R)) hi = m; else lo = m; } return (lo + hi) / 2; };
    const xa = a > 0 ? refine(inside[a - 1][0], inside[a][0]) : inside[a][0], xb = b < N ? refine(inside[b + 1][0], inside[b][0]) : inside[b][0];
    if (xb - xa < 0.2 * M.H) return null;
    if (xa < -M.crest + 1e-6) return null; // runs off the model
    const out = [], bw = (xb - xa) / ns;
    for (let k = 0; k < ns; k++) {
      const xl = xa + k * bw, xr = xl + bw, xm = (xl + xr) / 2, yb = lowArc(xm), ys = M.ground(xm);
      if (ys - yb <= 0) continue;
      const col = M.column(yb, ys), alpha = Math.asin(Math.max(-1, Math.min(1, (xc - xm) / R)));
      const onQ = xm <= -M.qFrom && xm >= -M.qFrom - M.qW ? M.q : 0;
      const u = M.zw !== null && M.zw > yb ? GW * (M.zw - yb) : 0;
      out.push({ x: xm, b: bw, yb, ys, W: col.w * bw, yg: col.yg, Q: onQ * bw, alpha, u, L: M.layerAt(yb) });
    }
    return out.length ? { xa, xb, sl: out } : null;
  }
  function fosCircle(M, xc, yc, R, cs, ec7, ns) {
    const S = slices(M, xc, yc, R, ns || 30); if (!S) return null;
    const qf = ec7 ? 1.3 : 1;
    let drive = 0, fel = 0;
    S.sl.forEach((s) => { const W = s.W + s.Q * qf; s.Wt = W; drive += W * Math.sin(s.alpha) + M.kh * s.W * (yc - s.yg) / R;
      const st = strength(s.L, cs, ec7); s.st = st; const u = st.und ? 0 : s.u;
      fel += (st.c * s.b) / Math.cos(s.alpha) + Math.max(0, W * Math.cos(s.alpha) - (u * s.b) / Math.cos(s.alpha)) * st.tan; });
    if (!(drive > 0)) return null;
    const Ff = fel / drive;
    let F = Ff;
    for (let it = 0; it < 60; it++) {
      let res = 0, bad = false;
      S.sl.forEach((s) => { const st = s.st, u = st.und ? 0 : s.u, ma = Math.cos(s.alpha) + (Math.sin(s.alpha) * st.tan) / F; if (ma < 0.2 && st.tan > 0) bad = true; res += (st.c * s.b + Math.max(0, s.Wt - u * s.b) * st.tan) / ma; });
      if (bad) return null;
      const Fn = res / drive; if (Math.abs(Fn - F) < 1e-5) { F = Fn; break; } F = Fn;
    }
    return { F, Ff, xc, yc, R, xa: S.xa, xb: S.xb, slices: S.sl, drive };
  }

  /* ---------- search ---------- */
  function search(M, cs, ec7, opts) {
    opts = opts || {}; const H = M.H, n = M.n, L = n * H;
    let best = null; const consider = (r) => { if (r && (!best || r.F < best.F)) best = r; };
    const tangents = (yc) => { const t = [], dmax = M.depth; for (let k = 0; k <= 8; k++) t.push(-dmax + (k / 8) * (dmax + 0.5 * H)); return t.filter((y) => y < yc - 0.5); };
    const run = (xs, ys, rs) => xs.forEach((xc) => ys.forEach((yc) => { (rs ? rs(yc) : tangents(yc)).forEach((yt) => consider(fosCircle(M, xc, yc, yc - yt, cs, ec7, opts.ns))); const rt = Math.hypot(xc - L, yc); consider(fosCircle(M, xc, yc, rt, cs, ec7, opts.ns)); }));
    const lin = (a, b, k) => Array.from({ length: k }, (_, i) => a + ((b - a) * i) / (k - 1));
    run(lin(-0.5 * H - 0.5 * M.depth, L + 0.5 * H + 0.5 * M.depth, 14), lin(H, H * 2.5 + L * 0.3 + M.depth, 12));
    if (!best) return null;
    // refine around the best centre
    for (let pass = 0; pass < 3; pass++) {
      const dx = (L + H) / (12 * (pass + 1) * 1.5), dy = (H * 1.5) / (10 * (pass + 1) * 1.5), b0 = best, ytb = b0.yc - b0.R;
      run(lin(b0.xc - 2 * dx, b0.xc + 2 * dx, 5), lin(Math.max(H, b0.yc - 2 * dy), b0.yc + 2 * dy, 5), () => lin(ytb - 0.3 * H / (pass + 1), Math.min(ytb + 0.3 * H / (pass + 1), b0.yc - 0.5), 5));
    }
    return best;
  }

  /* ---------- soft ground ---------- */
  /* Osterberg (1957): stress under the centre of an embankment of top half-width b, side length a (horizontal), load q */
  function osterberg(q, a, b, z) {
    if (!(z > 0)) return q;
    const a2 = Math.atan(b / z), a1 = Math.atan((a + b) / z) - a2;
    return 2 * (q / Math.PI) * (((a + b) / a) * (a1 + a2) - (b / a) * a2);
  }
  const Tv = (U) => (U <= 0 ? 0 : U < 0.6 ? (Math.PI / 4) * U * U : 1.781 - 0.933 * Math.log10(100 - 100 * Math.min(U, 0.9999)));
  const Uof = (T) => { if (T <= 0) return 0; if (T <= Tv(0.6)) return Math.sqrt((4 * T) / Math.PI); return Math.min(1, (100 - 10 ** ((1.781 - T) / 0.933)) / 100); };
  /* comp: [{ name, top, bottom (depth below ground, m), gamma, gsat, mv (m²/MN) or Cc, Cr, e0, sp (σ′p, kPa), cv (m²/yr), drain: 'two'|'one' }] */
  function settlement(inp) {
    const H = num(inp.H), n = num(inp.n), bw = num(inp.topWidth), gf = num(inp.gFill) ?? 20, zw = num(inp.zwDepth) ?? 0, w = [];
    if (!(H > 0) || !(n > 0) || !(bw > 0)) return { ok: false, warnings: ['Enter the embankment height, side slope and top width for the settlement.'] };
    const q = gf * H, a = n * H, b = bw / 2;
    const comp = (inp.comp || []).map((c) => ({ ...c, top: num(c.top), bottom: num(c.bottom), gamma: num(c.gamma) ?? 17, gsat: num(c.gsat) ?? num(c.gamma) ?? 17, mv: num(c.mv), Cc: num(c.Cc), Cr: num(c.Cr), e0: num(c.e0), sp: num(c.sp), cv: num(c.cv), drain: c.drain === 'one' ? 'one' : 'two' }))
      .filter((c) => c.top !== null && c.bottom !== null && c.bottom > c.top).sort((x, y) => x.top - y.top);
    if (!comp.length) return { ok: false, warnings: ['Enter the compressible layers below the embankment.'] };
    // effective vertical stress at depth z below ground (layers taken in order; gaps at 17 kN/m³); buoyant below the water table
    const eff = (g, gs, z0, z1) => { const dry = Math.max(0, Math.min(z1, zw) - z0), wet = Math.max(0, z1 - Math.max(z0, zw)); return g * dry + (gs - GW) * wet; };
    const sv0 = (z) => { let s = 0, d = 0; for (const c of comp) { if (z <= d) break; if (c.top > d) { s += eff(17, 17, d, Math.min(c.top, z)); d = Math.min(c.top, z); } if (z > c.top) { const e = Math.min(c.bottom, z); s += eff(c.gamma, c.gsat, c.top, e); d = e; } } if (z > d) s += eff(17, 17, d, z); return s; };
    const rows = comp.map((c) => {
      const nsub = Math.max(4, Math.ceil((c.bottom - c.top) / 0.5)), dz = (c.bottom - c.top) / nsub; let s = 0;
      for (let k = 0; k < nsub; k++) { const z = c.top + (k + 0.5) * dz, s0 = Math.max(1, sv0(z)), ds = osterberg(q, a, b, z);
        if (c.Cc !== null && c.e0 !== null) { const sp = c.sp !== null && c.sp > s0 ? c.sp : s0, s1 = s0 + ds;
          s += s1 <= sp ? ((c.Cr ?? c.Cc / 5) * dz * Math.log10(s1 / s0)) / (1 + c.e0) : (((c.Cr ?? c.Cc / 5) * Math.log10(sp / s0) + c.Cc * Math.log10(s1 / sp)) * dz) / (1 + c.e0); }
        else if (c.mv !== null) s += (c.mv / 1000) * ds * dz; }
      const Hdr = c.drain === 'one' ? c.bottom - c.top : (c.bottom - c.top) / 2;
      const t = (U) => (c.cv > 0 ? (Tv(U) * Hdr * Hdr) / c.cv : null);
      return { name: c.name, top: c.top, bottom: c.bottom, s, Hdr, cv: c.cv, t50: t(0.5), t90: t(0.9), dsMid: osterberg(q, a, b, (c.top + c.bottom) / 2), s0Mid: sv0((c.top + c.bottom) / 2), by: c.Cc !== null && c.e0 !== null ? 'Cc' : c.mv !== null ? 'mv' : null };
    });
    rows.filter((r) => r.by === null).forEach((r) => w.push(`${r.name || 'Layer'}: enter mv or Cc and e0.`));
    const total = rows.reduce((x, r) => x + r.s, 0);
    const at = (t) => rows.reduce((x, r) => x + r.s * (r.cv > 0 ? Uof((r.cv * t) / (r.Hdr * r.Hdr)) : 1), 0);
    const t90 = rows.filter((r) => r.t90 !== null && r.s > 0).reduce((x, r) => Math.max(x, r.t90), 0) || null;
    const curve = t90 ? Array.from({ length: 41 }, (_, k) => { const tt = (k / 40) * 1.5 * t90; return [tt, at(tt)]; }) : [];
    return { ok: true, q, a, b, rows, total, at, t90, curve, warnings: w };
  }
  /* safe fill height on undrained clay and staged construction */
  function staged(inp) {
    const cu = num(inp.cu), gf = num(inp.gFill) ?? 20, F = num(inp.F) ?? 1.3, H = num(inp.H), U = (num(inp.U) ?? 90) / 100, tU = num(inp.tU);
    if (!(cu > 0) || !(H > 0)) return null;
    const Hs = (c) => (5.14 * c) / (gf * F);
    const stages = []; let c = cu, h = 0;
    for (let k = 0; k < 6 && h < H - 1e-9; k++) { const hn = Math.min(H, Hs(c)); if (hn <= h + 0.05) { stages.push({ k: k + 1, to: h, cu: c, stalled: true }); break; } stages.push({ k: k + 1, from: h, to: hn, cu: c, wait: hn < H ? tU : null }); c += 0.22 * U * gf * (hn - h); h = hn; }
    return { Hsafe: Hs(cu), F, cu, stages, ok: h >= H - 1e-9, time: stages.filter((s) => s.wait).reduce((x, s) => x + (s.wait || 0), 0) };
  }

  /* ---------- Road Design Guide Table 6.9 ---------- */
  const BATTERS = {
    cut: { earth: [[1, 3], [3, 2], [Infinity, 1.5]], medium: [[1, 2], [3, 1.5], [Infinity, 1]], rock: [[1, 1], [3, 0.33], [Infinity, 0.1]] },
    fill: [[1, 4], [3, 2], [Infinity, 2]],
  };
  const MATERIALS = { earth: 'Earth', medium: 'Medium / hard', rock: 'Rock' };
  function batter(kind, mat, h) {
    if (h === null) return null;
    const T = kind === 'cut' ? BATTERS.cut[mat] || BATTERS.cut.earth : BATTERS.fill;
    const n = T.find((r) => h <= r[0] + 1e-9)[1];
    const note = kind === 'fill' ? (h <= 1 ? '1:4' : h <= 3 ? '1:4 to 1:2' : '1:2 desirable maximum with guard rail, 1:1.5 absolute maximum with guard rail') : mat === 'rock' && h > 1 ? (h > 3 ? 'variable, 3:1 to 10:1' : '1:1 to 3:1') : `1:${n}`;
    return { n, note, bench: h > 5, benchNote: 'Benches on batters over 5–6 m high: at least 2 m wide, crossfall up to 10%, drained to the ends (cl. 6.7.1)' };
  }

  /* ---------- the whole analysis ---------- */
  function analyse(inp) {
    inp = inp || {}; const M = model(inp), w = [];
    if (!M) return { ok: false, warnings: ['Enter the slope height, the side slope and the soil layers.'] };
    const ec7 = inp.criteria === 'ec7';
    const req = ec7 ? { short: 1.0, long: 1.0 } : { short: num(inp.Fshort) ?? 1.3, long: num(inp.Flong) ?? 1.5 };
    const anyUnd = M.layers.some((L) => L.undrained && L.cu !== null);
    const cases = (anyUnd ? ['short', 'long'] : ['long']).map((cs) => { const r = search(M, cs, ec7, { ns: num(inp.ns) || 30 }); return { cs, r, req: req[cs], ok: r ? r.F >= req[cs] - 1e-9 : null }; });
    if (cases.some((c) => !c.r)) w.push('No valid slip circle was found: check the geometry and the layers.');
    const kind = inp.kind === 'cut' ? 'cut' : 'fill', bt = batter(kind, inp.mat || 'earth', M.H);
    if (bt && M.n < bt.n - 1e-9) w.push(`The side slope 1:${M.n} is steeper than the typical design batter for ${kind === 'cut' ? 'a cut' : 'a fill'} ${M.H} m high (${bt.note}, Road Design Guide Table 6.9).`);
    M.layers.filter((L) => !(L.c > 0) && !(L.phi > 0) && !(L.undrained && L.cu > 0)).forEach((L) => w.push(`${L.name || 'A layer'} has no strength (c′, φ′ and cu all zero): enter its parameters.`));
    if (M.n < 0.5) w.push('Slopes steeper than 1:0.5: the critical circle may have its centre below the crest, which this analysis does not search; treat the factor of safety as approximate (it can be about 10% high for a vertical cut).');
    if (M.kh > 0) w.push(`Pseudo-static earthquake coefficient kh = ${M.kh} included.`);
    return { ok: cases.every((c) => c.r), M, cases, ec7, req, kind, batter: bt, pass: cases.every((c) => c.ok), warnings: w };
  }
  /* steepest batter (1:n, n in steps of 0.25) that meets the required factors */
  function steepest(inp) {
    for (let n = 1; n <= 5 + 1e-9; n += 0.25) { const a = analyse({ ...inp, n: String(n) }); if (a.ok && a.pass) return { n, a }; }
    return null;
  }

  /* ---------- example (made up): 6 m embankment on 5 m of soft clay ---------- */
  function example() {
    return { kind: 'fill', mat: 'earth', H: '6', n: '2', topWidth: '12', criteria: 'fos', Fshort: '1.3', Flong: '1.5', zw: '-0.5', q: '10', qFrom: '0', qWidth: '6', kh: '0', depth: '8',
      layers: [{ name: 'Embankment fill (lateritic gravel)', top: '6', gamma: '20', gsat: '21', undrained: false, cu: '', c: '5', phi: '32' },
        { name: 'Soft grey silty CLAY', top: '0', gamma: '16.5', gsat: '16.5', undrained: true, cu: '30', c: '2', phi: '24' },
        { name: 'Medium dense clayey SAND', top: '-5', gamma: '19', gsat: '20', undrained: false, cu: '', c: '0', phi: '33' }],
      comp: [{ name: 'Soft grey silty CLAY', top: '0', bottom: '5', gamma: '16.5', gsat: '16.5', mv: '', Cc: '0.45', Cr: '0.06', e0: '1.25', sp: '45', cv: '1.5', drain: 'two' }],
      zwDepth: '0.5', U: '90' };
  }

  const api = { model, strength, slices, fosCircle, search, osterberg, Tv, Uof, settlement, staged, BATTERS, MATERIALS, batter, analyse, steepest, example };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GeoSlope = api;
})(typeof window !== 'undefined' ? window : globalThis);
