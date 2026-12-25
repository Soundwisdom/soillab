/* GeoLab road long section: the drainage structures along the road, by chainage, and the schedule of quantities.
   No DOM. Used by the page (window.GeoLsec, inlined by build.js at the LSEC marker) and by test/lsec.test.js.
   The structures come from the Drainage tab (culvert sheet, culvert sites, bridge waterway, side drains); this module only places
   them along the road, reads levels from the surveyed profile, checks the cover and adds up the quantities. */
(function (root) {
  const num = (v) => (v === '' || v === null || v === undefined || isNaN(+v) ? null : +v);

  /* "2+350", "km 2+350", "2350" or 2350 -> metres; null when there is no chainage */
  function parseChainage(c) {
    if (c === null || c === undefined) return null;
    const s = String(c).trim(); if (!s) return null;
    const m = s.match(/^(?:km\s*)?(\d+)\s*\+\s*(\d+(?:\.\d+)?)$/i);
    if (m) return +m[1] * 1000 + +m[2];
    return /^\d+(?:\.\d+)?$/.test(s) ? +s : null;
  }
  /* every chainage written as km+m in free text, in order ("Town section km 2+100 to 2+500, RHS" -> [2100, 2500]) */
  function findChainages(text) {
    const out = [], re = /(\d+)\s*\+\s*(\d{1,3}(?:\.\d+)?)(?!\d)/g; let m;
    while ((m = re.exec(String(text || '')))) out.push(+m[1] * 1000 + +m[2]);
    return out;
  }
  /* the side of the road named in free text: LHS, RHS or both */
  function findSide(text) {
    const s = String(text || '');
    if (/\b(both|LHS\s*(?:and|&|\/)\s*RHS|RHS\s*(?:and|&|\/)\s*LHS)\b/i.test(s)) return 'both';
    if (/\b(LHS|left)\b/i.test(s)) return 'LHS';
    if (/\b(RHS|right)\b/i.test(s)) return 'RHS';
    return '';
  }
  const fmtChainage = (x) => { if (x === null || x === undefined || isNaN(x)) return ''; const r = Math.round(x); return `${Math.floor(r / 1000)}+${String(r % 1000).padStart(3, '0')}`; };

  /* surveyed profile: rows of chainage, ground level, road (finished) level; sorted, invalid rows dropped */
  function profile(rows) {
    return (rows || []).map((r) => ({ ch: parseChainage(r.ch), ground: num(r.ground), road: num(r.road) }))
      .filter((r) => r.ch !== null && (r.ground !== null || r.road !== null)).sort((a, b) => a.ch - b.ch);
  }
  /* "chainage, ground, road" a line (tabs, commas, semicolons or spaces) */
  function parseProfile(text) {
    return String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => l.split(/[\t,;]+|\s+/).filter(Boolean))
      .filter((p) => parseChainage(p[0]) !== null && p.slice(1).some((v) => num(v) !== null)).map((p) => ({ ch: p[0], ground: p[1] ?? '', road: p[2] ?? '' }));
  }
  /* level by straight-line interpolation between the surveyed points that have it; null outside the survey */
  function levelAt(P, ch, key) {
    const q = P.filter((r) => r[key] !== null); if (!q.length || ch === null) return null;
    if (ch < q[0].ch - 1e-9 || ch > q[q.length - 1].ch + 1e-9) return null;
    for (let i = 0; i < q.length; i++) {
      if (Math.abs(q[i].ch - ch) < 1e-9) return q[i][key];
      if (i && q[i].ch > ch) { const a = q[i - 1], b = q[i]; return a[key] + ((b[key] - a[key]) * (ch - a.ch)) / (b.ch - a.ch); }
    }
    return null;
  }
  /* lowest ground within a window (a stream bed between survey points is picked up) */
  function lowestGround(P, a, b) {
    const v = [levelAt(P, a, 'ground'), levelAt(P, b, 'ground'), ...P.filter((r) => r.ground !== null && r.ch > a && r.ch < b).map((r) => r.ground)].filter((x) => x !== null);
    return v.length ? Math.min(...v) : null;
  }

  const sizeText = (c) => (c.shape === 'box' ? `${c.cells} × ${+c.B.toFixed(2)} m × ${+c.D.toFixed(2)} m box${c.cells > 1 ? 'es' : ''}` : `${c.cells} × ${Math.round(c.D * 1000)} mm pipe${c.cells > 1 ? 's' : ''}`);
  const drainText = (d) => `${d.shape === 'rect' ? 'U-drain' : d.shape === 'trap' ? 'Trapezoidal drain' : 'V-drain'} ${d.shape === 'vee' ? '' : `${+d.b.toFixed(2)} m wide × `}${+d.depth.toFixed(2)} m deep${d.shape !== 'rect' && (d.z1 || d.z2) ? `, sides 1:${+(d.z1 || 0).toFixed(1)} and 1:${+(d.z2 || 0).toFixed(1)}` : ''}`;

  /* Places the structures along the road.
     inp.culverts: { ref, name, ch, shape 'pipe'|'box', cells, D (m, diameter or rise), B (box span), L (barrel length), end (outlet treatment), Q, pass, source 'sheet'|'site', note }
     inp.bridges:  { ref, name, ch, length (opening), spans, piers, soffit, road, Q, pass }
     inp.drains:   { ref, name, from, to, side 'LHS'|'RHS'|'both', shape, b, depth, z1, z2, lining, liningLabel, turnout (m), checkSpacing (m), Q, pass, note }
     inp.profile:  rows { ch, ground, road }; inp.minCover (m); inp.from / inp.to (optional limits of the drawing) */
  function build(inp) {
    const w = [], P = profile(inp.profile), minCover = num(inp.minCover) ?? 0.6, dupTol = num(inp.dupTol) ?? 15;
    const lacking = [];
    const bridges = (inp.bridges || []).filter((b) => { if (b.ch === null || b.ch === undefined) { lacking.push(b.ref); return false; } return true; })
      .map((b) => ({ ...b, kind: 'bridge', a: b.ch - (b.length || 0) / 2, z: b.ch + (b.length || 0) / 2 }));
    let culverts = (inp.culverts || []).filter((c) => { if (c.ch === null || c.ch === undefined) { lacking.push(c.ref); return false; } return true; }).map((c) => ({ ...c, kind: 'culvert' }));
    // the same crossing entered twice: the culvert sheet (designed in full) wins over a traced site; a bridge wins over a site inside its opening
    const dropped = [];
    culverts = culverts.filter((c) => {
      if (c.source !== 'site') return true;
      const sheet = culverts.find((o) => o !== c && o.source !== 'site' && Math.abs(o.ch - c.ch) <= dupTol);
      if (sheet) { dropped.push(`${c.ref} at ${fmtChainage(c.ch)} is the same crossing as ${sheet.ref}: the culvert sheet design is used.`); return false; }
      const br = bridges.find((o) => c.ch >= o.a - dupTol && c.ch <= o.z + dupTol);
      if (br) { dropped.push(`${c.ref} at ${fmtChainage(c.ch)} is the river crossed by ${br.ref}: the bridge is used.`); return false; }
      return true;
    });
    for (let i = 0; i < culverts.length; i++) for (let j = i + 1; j < culverts.length; j++) if (Math.abs(culverts[i].ch - culverts[j].ch) <= dupTol && culverts[i].source === 'site' && culverts[j].source === 'site') w.push(`${culverts[i].ref} and ${culverts[j].ref} are within ${dupTol} m of each other: check that they are not the same crossing.`);
    const drains = (inp.drains || []).filter((d) => { if (d.from === null || d.from === undefined || d.to === null || d.to === undefined || d.to === d.from) { lacking.push(d.ref); return false; } return true; })
      .map((d) => ({ ...d, kind: 'drain', a: Math.min(d.from, d.to), z: Math.max(d.from, d.to), length: Math.abs(d.to - d.from) }));

    // levels and cover
    culverts.forEach((c) => {
      const rise = c.D || 0, g = levelAt(P, c.ch, 'ground'), bed = lowestGround(P, c.ch - dupTol, c.ch + dupTol), rd = levelAt(P, c.ch, 'road');
      c.invert = num(c.invert) ?? bed ?? g; c.road = rd;
      c.top = c.invert !== null && c.D ? c.invert + rise : null;
      c.cover = c.top !== null && rd !== null ? rd - c.top : null;
      c.coverOk = c.cover === null ? null : c.cover >= minCover - 1e-9;
      if (c.coverOk === false) w.push(`${c.ref} at ${fmtChainage(c.ch)}: cover ${c.cover.toFixed(2)} m over the barrel is below ${minCover} m. Raise the road, lower the invert, or use a box or a stronger pipe class.`);
      c.size = c.D ? sizeText(c) : c.pending || 'to be sized'; c.barrelLength = c.D ? (c.cells || 1) * (c.L || 0) : 0;
    });
    bridges.forEach((b) => { b.bed = lowestGround(P, b.a, b.z); b.roadP = levelAt(P, b.ch, 'road'); if (b.road === null || b.road === undefined) b.road = b.roadP;
      if (b.road !== null && b.roadP !== null && b.roadP !== undefined && Math.abs(b.road - b.roadP) > 0.3) w.push(`${b.ref}: the road level on the bridge sheet (${b.road.toFixed(2)} m) differs from the road profile (${b.roadP.toFixed(2)} m) by more than 0.3 m. Check the datum.`); });
    drains.forEach((d) => { d.size = drainText(d);
      d.turnouts = d.turnout ? Math.max(0, Math.floor(d.length / d.turnout)) : 0;
      d.checks = d.checkSpacing && isFinite(d.checkSpacing) && d.checkSpacing > 0 ? Math.max(1, Math.floor(d.length / d.checkSpacing)) : 0;
      if (P.length >= 2) { const ga = levelAt(P, d.a, 'road') ?? levelAt(P, d.a, 'ground'), gz = levelAt(P, d.z, 'road') ?? levelAt(P, d.z, 'ground');
        if (ga !== null && gz !== null) { d.grade = ((gz - ga) / d.length) * 100; if (d.slope !== null && d.slope !== undefined && Math.abs(Math.abs(d.grade) - d.slope) > Math.max(0.3, d.slope * 0.5)) w.push(`${d.ref}: designed at ${(+d.slope).toFixed(2)}% but the road profile falls ${Math.abs(d.grade).toFixed(2)}% between ${fmtChainage(d.a)} and ${fmtChainage(d.z)}. Check the drain gradient.`); } } });
    culverts.filter((c) => c.pass === false).forEach((c) => w.push(`${c.ref} at ${fmtChainage(c.ch)} (${c.size}) is not adequate for its design flood: resize it before the schedule is issued.`));
    bridges.filter((b) => b.pass === false).forEach((b) => w.push(`${b.ref} at ${fmtChainage(b.ch)} does not meet the backwater or freeboard checks.`));
    drains.filter((d) => d.pass === false).forEach((d) => w.push(`${d.ref} (${fmtChainage(d.a)} to ${fmtChainage(d.z)}) does not carry its design flow within the freeboard and velocity limits.`));
    // side drains that overlap on the same side
    ['LHS', 'RHS'].forEach((s) => { const on = drains.filter((d) => d.side === s || d.side === 'both').sort((a, b) => a.a - b.a);
      for (let i = 1; i < on.length; i++) if (on[i].a < on[i - 1].z - 1e-6) w.push(`${on[i - 1].ref} and ${on[i].ref} overlap on the ${s} between ${fmtChainage(on[i].a)} and ${fmtChainage(Math.min(on[i].z, on[i - 1].z))}.`); });
    if (lacking.length) w.push(`No chainage for ${lacking.join(', ')}: enter one to place ${lacking.length > 1 ? 'them' : 'it'} on the long section.`);

    // extent of the drawing
    const xs = [...culverts.map((c) => c.ch), ...bridges.flatMap((b) => [b.a, b.z]), ...drains.flatMap((d) => [d.a, d.z]), ...P.map((r) => r.ch)];
    let lo = parseChainage(inp.from), hi = parseChainage(inp.to);
    if (xs.length) { const a = Math.min(...xs), b = Math.max(...xs), pad = Math.max(50, (b - a) * 0.04); if (lo === null) lo = P.length ? Math.min(a, P[0].ch) : Math.max(0, Math.floor((a - pad) / 50) * 50); if (hi === null) hi = P.length ? Math.max(b, P[P.length - 1].ch) : Math.ceil((b + pad) / 50) * 50; }
    if (lo !== null && hi !== null && hi <= lo) { w.push('The end chainage of the drawing must be after the start.'); hi = lo + 100; }
    const items = [...culverts, ...bridges, ...drains].sort((a, b) => (a.kind === 'drain' ? a.a : a.ch) - (b.kind === 'drain' ? b.a : b.ch));
    return { ok: items.length > 0, items, culverts: culverts.sort((a, b) => a.ch - b.ch), bridges: bridges.sort((a, b) => a.ch - b.ch), drains: drains.sort((a, b) => a.a - b.a), profile: P, range: lo === null ? null : [lo, hi], minCover, warnings: w, dropped, bill: bill(culverts, bridges, drains) };
  }

  /* bill of quantities: barrels by size, headwalls, outlet protection, side drains by section and lining, turn-outs, scour checks, bridges */
  function bill(culverts, bridges, drains) {
    const rows = [], add = (group, item, unit, qty, refs) => { const r = rows.find((x) => x.group === group && x.item === item && x.unit === unit); if (r) { r.qty += qty; r.refs.push(...refs); } else rows.push({ group, item, unit, qty, refs: [...refs] }); };
    culverts = culverts.filter((c) => c.D);
    [...culverts].sort((a, b) => (a.shape === b.shape ? a.D - b.D || (a.B || 0) - (b.B || 0) : a.shape === 'pipe' ? -1 : 1)).forEach((c) => {
      add('Culverts', c.shape === 'box' ? `Box culvert barrel ${+c.B.toFixed(2)} m span × ${+c.D.toFixed(2)} m rise` : `Pipe culvert barrel ${Math.round(c.D * 1000)} mm diameter`, 'm', c.barrelLength, [c.ref]);
    });
    culverts.forEach((c) => add('Culverts', `Headwall with wingwalls and apron, ${c.cells > 1 ? `${c.cells}-barrel` : 'single-barrel'} ${c.shape === 'box' ? `${+c.B.toFixed(2)} × ${+c.D.toFixed(2)} m box` : `${Math.round(c.D * 1000)} mm pipe`}`, 'no.', 2, [c.ref]));
    culverts.filter((c) => c.end && !/^None/.test(c.end)).forEach((c) => add('Culverts', `Outlet protection: ${c.end}`, 'no.', 1, [c.ref]));
    bridges.forEach((b) => add('Bridges', `Bridge, ${+(b.length || 0).toFixed(1)} m opening${b.spans > 1 ? ` in ${b.spans} spans (${b.piers} pier${b.piers > 1 ? 's' : ''})` : ', single span'}${b.soffit !== null && b.soffit !== undefined ? `, soffit not below ${(+b.soffit).toFixed(2)} m` : ''}`, 'no.', 1, [b.ref]));
    drains.forEach((d) => { const n = d.side === 'both' ? 2 : 1;
      add('Side drains', `${d.size}, ${d.liningLabel || d.lining || 'unlined'}`, 'm', d.length * n, [d.ref]);
      if (d.turnouts) add('Side drains', 'Turn-out (mitre drain) with outlet protection', 'no.', d.turnouts * n, [d.ref]);
      if (d.checks) add('Side drains', `Scour check, ${(d.checkHeight ?? 0.2)} m high`, 'no.', d.checks * n, [d.ref]); });
    rows.forEach((r) => { r.refs = [...new Set(r.refs)]; r.qty = Math.round(r.qty * 10) / 10; });
    return rows;
  }

  /* drawing sheets: the length of road shown on each sheet so that structure labels do not crowd (at least minGap px apart) */
  function sheets(range, items, opts = {}) {
    if (!range) return [];
    const [lo, hi] = range, maxLen = opts.maxLen || 2000, nice = [100, 200, 250, 500, 1000, 2000, 2500, 5000];
    if (hi - lo <= maxLen * 1.25) return [[lo, hi]];
    const step = nice.find((x) => x >= maxLen) || maxLen, out = []; let a = lo;
    while (a < hi - 1e-6) { const b = Math.min(hi, (Math.floor(a / step) + 1) * step); out.push([a, b]); a = b; }
    // fold a very short last sheet into the one before
    if (out.length > 1 && out[out.length - 1][1] - out[out.length - 1][0] < step * 0.25) { const l = out.pop(); out[out.length - 1][1] = l[1]; }
    return out;
  }
  /* chainage tick spacing for a length of road drawn over px pixels */
  function tickStep(len, px) { const want = len / Math.max(1, px / 70); return [10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000].find((s) => s >= want) || 10000; }

  /* example road profile (made up), consistent with the example bridge section (road 107.2 m, bed 99.0 m at 4+120) */
  function example() {
    return { from: '', to: '', minCover: '0.6', paste: '', profile: [
      [2000, 112.4, 113.0], [2100, 111.8, 112.6], [2200, 111.0, 112.1], [2300, 110.4, 111.7], [2350, 109.2, 111.5], [2400, 110.3, 111.4], [2500, 110.9, 111.3], [2700, 111.6, 111.9],
      [2900, 112.8, 113.0], [3000, 113.2, 113.5], [3200, 111.6, 112.0], [3300, 110.0, 110.5], [3500, 110.6, 111.4], [3700, 109.8, 110.6], [3850, 109.2, 110.1], [3900, 107.9, 109.8],
      [3950, 108.6, 109.4], [4004, 106.0, 108.4], [4084, 103.0, 107.2], [4104, 101.2, 107.2], [4120, 99.0, 107.2], [4134, 102.9, 107.2], [4164, 103.3, 107.2], [4229, 106.0, 107.6],
      [4300, 107.0, 108.0], [4400, 108.0, 108.6]].map(([c, g, r]) => ({ ch: fmtChainage(c), ground: String(g), road: String(r) })) };
  }

  const api = { parseChainage, findChainages, findSide, fmtChainage, profile, parseProfile, levelAt, lowestGround, build, bill, sheets, tickStep, sizeText, example };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GeoLsec = api;
})(typeof window !== 'undefined' ? window : this);
