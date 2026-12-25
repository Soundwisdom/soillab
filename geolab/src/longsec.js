/* GeoLab road long section helpers. No DOM; used by the page and the tests.
     Chainages are read as "2+350", "km 2+350", "2+350.5" or plain metres ("2350"), and written as "2+350".
     Labels along the section are placed in rows so that no two overlap. */
(function (root) {
  'use strict';
  const num = (v) => { if (v === '' || v === null || v === undefined) return null; const x = +v; return Number.isFinite(x) ? x : null; };
  /* first chainage in a text, in metres */
  function parseCh(v) {
    if (v === null || v === undefined) return null; const s = String(v).trim(); if (!s) return null;
    const m = s.match(/(\d+)\s*\+\s*(\d{1,3}(?:\.\d+)?)/); if (m) return +m[1] * 1000 + +m[2];
    const k = s.match(/^(?:km\s*)?(\d+(?:\.\d+)?)\s*km$/i); if (k) return +k[1] * 1000;
    return /^\d+(\.\d+)?$/.test(s) ? +s : null;
  }
  /* every chainage in a text ("km 2+100 to 2+500, RHS") */
  function parseChs(v) { return (String(v || '').match(/\d+\s*\+\s*\d{1,3}(?:\.\d+)?/g) || []).map(parseCh); }
  const sideOf = (v) => { const s = String(v || ''); return /\bboth\b|\bLHS\s*(?:and|&|\/)\s*RHS\b/i.test(s) ? 'both' : /\bRHS\b|right/i.test(s) ? 'R' : /\bLHS\b|left/i.test(s) ? 'L' : ''; };
  function fmtCh(m, dp = 0) { if (m === null || m === undefined || !Number.isFinite(m)) return '—'; const neg = m < 0, a = Math.abs(m), km = Math.floor(a / 1000 + 1e-9), r = a - km * 1000;
    return `${neg ? '−' : ''}${km}+${r.toFixed(dp).padStart(dp ? 4 + dp : 3, '0')}`; }
  /* tick spacing for a length in metres, about n ticks */
  function tickStep(len, n = 10) { const raw = len / n, p = 10 ** Math.floor(Math.log10(raw)), r = raw / p; return (r >= 5 ? 5 : r >= 2 ? 2 : 1) * p; }
  /* items: [{ x (px), w (label width, px) }] → row index for each, so labels in a row do not overlap */
  function labelRows(items, gap = 8) {
    const ends = [], rows = new Array(items.length);
    items.map((it, i) => ({ ...it, i })).sort((a, b) => a.x - b.x).forEach((it) => {
      const lo = it.x - it.w / 2; let r = ends.findIndex((e) => e + gap <= lo); if (r < 0) { r = ends.length; ends.push(0); }
      ends[r] = it.x + it.w / 2; rows[it.i] = r;
    });
    return rows;
  }
  /* road profile rows → sorted points; levels may be blank */
  function profile(rows) {
    return (rows || []).map((r) => ({ ch: parseCh(r.ch), ground: num(r.ground), road: num(r.road) })).filter((r) => r.ch !== null).sort((a, b) => a.ch - b.ch);
  }
  /* "ch, ground, road" lines (comma, tab, semicolon or spaces) */
  function parseProfile(text) {
    return String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => l.split(/\s*[,;\t]\s*|\s+/)).map((c) => ({ ch: c[0], ground: c[1] ?? '', road: c[2] ?? '' })).filter((r) => parseCh(r.ch) !== null);
  }
  const levelAt = (pts, key, ch) => { const p = pts.filter((q) => q[key] !== null); if (!p.length) return null; if (ch <= p[0].ch) return p[0][key]; if (ch >= p[p.length - 1].ch) return p[p.length - 1][key];
    let k = 1; while (p[k].ch < ch) k++; const a = p[k - 1], b = p[k]; return a[key] + ((ch - a.ch) / (b.ch - a.ch)) * (b[key] - a[key]); };

  /* lowest ground within a window, so a stream bed between survey points is picked up */
  function lowestGround(pts, a, b) {
    const v = [levelAt(pts, 'ground', a), levelAt(pts, 'ground', b), ...pts.filter((r) => r.ground !== null && r.ch > a && r.ch < b).map((r) => r.ground)].filter((x) => x !== null);
    return v.length ? Math.min(...v) : null;
  }
  const levelIn = (pts, key, ch) => { const p = pts.filter((q) => q[key] !== null); return p.length && ch >= p[0].ch - 1e-9 && ch <= p[p.length - 1].ch + 1e-9 ? levelAt(pts, key, ch) : null; };
  /* checks along the section and the schedule of quantities.
     items: { kind 'site'|'culvert'|'bridge'|'drain', id, ch, ch2, D, B, cells, L (barrel length), end, invert, pass, len, piers, soffit, roadLevel, side, shape, b, depth, lining, slope, turnout, checkSpacing, checkHeight }
     opts: { minCover (m, default 0.6), dupTol (m, default 15) } */
  function check(items, pts, opts) {
    opts = opts || {}; const minCover = num(opts.minCover) ?? 0.6, tol = num(opts.dupTol) ?? 15, w = [], dropped = [];
    const placed = items.filter((x) => x.ch !== null && x.ch !== undefined && (x.kind !== 'drain' || (x.ch2 !== null && x.ch2 !== undefined && x.ch2 !== x.ch)));
    const lacking = items.filter((x) => !placed.includes(x)).map((x) => x.id);
    const bridges = placed.filter((x) => x.kind === 'bridge').map((b) => ({ ...b, a: b.ch - (b.len || 0) / 2, z: b.ch + (b.len || 0) / 2 }));
    // the same crossing entered twice: the culvert sheet design (in full) wins over a traced site, a bridge wins over a site inside its opening
    const sheetC = placed.filter((x) => x.kind === 'culvert');
    const sites = placed.filter((x) => x.kind === 'site').filter((c) => {
      const sh = sheetC.find((o) => Math.abs(o.ch - c.ch) <= tol); if (sh) { dropped.push({ id: c.id, by: sh.id, text: `${c.id} at ${fmtCh(c.ch)} is the same crossing as the ${sh.id.toLowerCase()} on the Culvert sheet: that design is used.` }); return false; }
      const br = bridges.find((o) => c.ch >= o.a - tol && c.ch <= o.z + tol); if (br) { dropped.push({ id: c.id, by: br.id, text: `${c.id} at ${fmtCh(c.ch)} is the river crossed by the ${br.id.toLowerCase()}: the bridge is used.` }); return false; }
      return true; });
    for (let i = 0; i < sites.length; i++) for (let j = i + 1; j < sites.length; j++) if (Math.abs(sites[i].ch - sites[j].ch) <= tol) w.push(`${sites[i].id} and ${sites[j].id} are within ${tol} m of each other: check that they are not the same crossing.`);
    const culverts = [...sheetC, ...sites].map((c) => {
      const rd = levelIn(pts, 'road', c.ch), bed = lowestGround(pts, c.ch - tol, c.ch + tol), g = levelIn(pts, 'ground', c.ch);
      const invert = num(c.invert) ?? (pts.length ? bed ?? g : null), top = invert !== null && c.D ? invert + c.D : null, cover = top !== null && rd !== null ? rd - top : null;
      const coverOk = cover === null ? null : cover >= minCover - 1e-9;
      if (coverOk === false) w.push(`${c.id} at ${fmtCh(c.ch)}: ${cover.toFixed(2)} m of cover over the barrel is less than ${minCover} m. Raise the road, lower the invert, or use a box or a stronger pipe class.`);
      if (c.pass === false) w.push(`${c.id} at ${fmtCh(c.ch)} is not adequate for its design flood: resize it before the schedule is issued.`);
      const status = !c.D ? (c.bridge ? 'BRIDGE' : 'TO SIZE') : c.pass === false ? 'RESIZE' : coverOk === false ? 'COVER' : 'OK';
      return { ...c, invert, invertFrom: num(c.invert) !== null ? 'entered' : invert !== null ? 'profile' : null, road: rd, top, cover, coverOk, status, barrelLength: c.D ? (c.cells || 1) * (num(c.L) || 0) : 0 };
    });
    const bridgesOut = bridges.map((b) => { const rp = levelIn(pts, 'road', b.ch); if (b.roadLevel != null && rp !== null && Math.abs(b.roadLevel - rp) > 0.3) w.push(`${b.id}: the road level on the bridge sheet (${b.roadLevel.toFixed(2)} m) differs from the road profile (${rp.toFixed(2)} m) by more than 0.3 m. Check the datum.`);
      if (b.pass === false) w.push(`${b.id} at ${fmtCh(b.ch)} does not meet the backwater or freeboard checks.`); return { ...b, status: b.pass === false ? 'RESIZE' : 'OK' }; });
    const drains = placed.filter((x) => x.kind === 'drain').map((d) => {
      const a = Math.min(d.ch, d.ch2), z = Math.max(d.ch, d.ch2), length = z - a, turnouts = d.turnout ? Math.floor(length / d.turnout) : 0, checks = d.checkSpacing > 0 && isFinite(d.checkSpacing) ? Math.max(1, Math.floor(length / d.checkSpacing)) : 0;
      let grade = null; const ga = levelIn(pts, 'road', a) ?? levelIn(pts, 'ground', a), gz = levelIn(pts, 'road', z) ?? levelIn(pts, 'ground', z);
      if (ga !== null && gz !== null && length > 0) { grade = ((gz - ga) / length) * 100; if (d.slope != null && Math.abs(Math.abs(grade) - d.slope) > Math.max(0.3, d.slope * 0.5)) w.push(`${d.id}: designed at ${(+d.slope).toFixed(2)}% but the road profile falls ${Math.abs(grade).toFixed(2)}% between ${fmtCh(a)} and ${fmtCh(z)}. Check the drain gradient.`); }
      if (d.pass === false) w.push(`${d.id} (${fmtCh(a)} to ${fmtCh(z)}) does not carry its design flow within the freeboard and velocity limits${d.better ? `: use ${d.better}` : ''}.`);
      return { ...d, a, z, length, turnouts, checks, grade, status: d.pass === false ? 'RESIZE' : 'OK' }; });
    ['L', 'R'].forEach((sd) => { const on = drains.filter((d) => d.side === sd || d.side === 'both').sort((p, q) => p.a - q.a);
      for (let i = 1; i < on.length; i++) if (on[i].a < on[i - 1].z - 1e-6) w.push(`${on[i - 1].id} and ${on[i].id} overlap on the ${sd === 'L' ? 'LHS' : 'RHS'} between ${fmtCh(on[i].a)} and ${fmtCh(Math.min(on[i].z, on[i - 1].z))}.`); });
    if (lacking.length) w.push(`No chainage for ${lacking.join(', ')}: enter one to place ${lacking.length > 1 ? 'them' : 'it'} on the long section.`);
    return { culverts: culverts.sort((p, q) => p.ch - q.ch), bridges: bridgesOut, drains, dropped, lacking, minCover, warnings: w, bill: bill(culverts, bridgesOut, drains) };
  }
  /* bill of quantities: barrels by size, headwalls, outlet protection, bridges, side drains by section and lining, turn-outs, scour checks */
  function bill(culverts, bridges, drains) {
    const rows = [], add = (group, item, unit, qty, refs) => { const r = rows.find((x) => x.group === group && x.item === item && x.unit === unit); if (r) { r.qty += qty; r.refs.push(...refs); } else rows.push({ group, item, unit, qty, refs: [...refs] }); };
    const sized = culverts.filter((c) => c.D), sz = (c) => (c.B ? `${+c.B.toFixed(2)} m span × ${+c.D.toFixed(2)} m rise box` : `${Math.round(c.D * 1000)} mm diameter pipe`);
    [...sized].sort((p, q) => (!!p.B === !!q.B ? p.D - q.D || (p.B || 0) - (q.B || 0) : p.B ? 1 : -1)).forEach((c) => add('Culverts', `Culvert barrel, ${sz(c)}`, 'm', c.barrelLength, [c.id]));
    sized.forEach((c) => add('Culverts', `Headwall with wingwalls and apron, ${c.cells > 1 ? `${c.cells}-barrel` : 'single-barrel'} ${sz(c)}`, 'no.', 2, [c.id]));
    sized.filter((c) => c.end && !/^none/i.test(c.end)).forEach((c) => add('Culverts', `Outlet protection: ${c.end}`, 'no.', 1, [c.id]));
    bridges.forEach((b) => add('Bridges', `Bridge, ${(+(b.len || 0)).toFixed(1)} m opening${b.piers ? ` in ${b.piers + 1} spans (${b.piers} pier${b.piers > 1 ? 's' : ''})` : ', single span'}${b.soffit != null ? `, soffit not below ${(+b.soffit).toFixed(2)} m` : ''}`, 'no.', 1, [b.id]));
    drains.forEach((d) => { const n = d.side === 'both' ? 2 : 1;
      add('Side drains', `${d.section || d.size}${d.lining ? `, ${d.lining}` : ''}`, 'm', d.length * n, [d.id]);
      if (d.turnouts) add('Side drains', 'Turn-out (mitre drain) with outlet protection', 'no.', d.turnouts * n, [d.id]);
      if (d.checks) add('Side drains', `Scour check, ${d.checkHeight ?? 0.2} m high`, 'no.', d.checks * n, [d.id]); });
    rows.forEach((r) => { r.refs = [...new Set(r.refs)]; r.qty = Math.round(r.qty * 10) / 10; });
    return rows;
  }
  /* drawing sheets of about maxLen metres each, so labels do not crowd on long roads */
  function sheets(c0, c1, maxLen = 2000) {
    if (c1 - c0 <= maxLen * 1.25) return [[c0, c1]];
    const step = [500, 1000, 2000, 2500, 5000].find((x) => x >= maxLen) || maxLen, out = []; let a = c0;
    while (a < c1 - 1e-6) { const b = Math.min(c1, (Math.floor(a / step + 1e-9) + 1) * step); out.push([a, b]); a = b; }
    if (out.length > 1 && out[out.length - 1][1] - out[out.length - 1][0] < step * 0.25) { const l = out.pop(); out[out.length - 1][1] = l[1]; }
    return out;
  }
  const api = { parseCh, parseChs, sideOf, fmtCh, tickStep, labelRows, profile, parseProfile, levelAt, lowestGround, check, bill, sheets };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GeoLong = api;
})(typeof window !== 'undefined' ? window : this);
