/* GeoLab borrow pit assessment. No DOM; used by the page and the tests.
   Groups the saved samples by borrow pit, gives the range of each property (number, lowest, mean, highest), the suitability
   of each pit for each layer from the specification check of every sample, and the usable and overburden volumes from the
   pit area and depths. A pit is taken from the assignment the engineer makes, else from a "BP-3" style name in the sample id
   or location. */
(function (root) {
  'use strict';
  const num = (v) => { if (v === '' || v === null || v === undefined) return null; const x = +v; return Number.isFinite(x) ? x : null; };
  /* "BP-3 / S-12", "Borrow pit BP 5, ch. 8+100" -> "BP-3", "BP-5" */
  function pitKey(id, location) {
    const m = String(id || '').match(/\bB\.?P\.?\s*-?\s*(\d+[A-Z]?)\b/i) || String(location || '').match(/\bB\.?P\.?\s*-?\s*(\d+[A-Z]?)\b/i) || String(location || '').match(/borrow\s*pit\s*(?:no\.?\s*)?(\d+[A-Z]?)/i);
    return m ? `BP-${m[1].toUpperCase()}` : null;
  }
  function stats(values) {
    const v = values.filter((x) => x !== null && x !== undefined && Number.isFinite(x));
    if (!v.length) return null;
    const mean = v.reduce((s, x) => s + x, 0) / v.length;
    return { n: v.length, min: Math.min(...v), mean, max: Math.max(...v), sd: v.length > 1 ? Math.sqrt(v.reduce((s, x) => s + (x - mean) ** 2, 0) / (v.length - 1)) : null };
  }
  /* PROPS: key, label, decimals, getter on a sample row */
  const PROPS = [
    ['fines', 'Passing 0.075 mm (%)', 0], ['p2', 'Passing 2 mm (%)', 0], ['GM', 'Grading modulus', 2], ['LL', 'Liquid limit (%)', 0], ['PI', 'Plasticity index (%)', 0], ['LS', 'Linear shrinkage (%)', 1], ['PM', 'Plasticity modulus', 0],
    ['mdd', 'MDD (Mg/m³)', 3], ['omc', 'OMC (%)', 1], ['cbr95', 'Soaked CBR at 95% MDD (%)', 0], ['cbr98', 'Soaked CBR at 98% MDD (%)', 0], ['swell', 'Swell (%)', 2],
  ];
  /* rows: [{ id, location, depth, props: { key: value }, comply: [{ layer, status }], uscs, aashto }] */
  function group(rows, assign, pits) {
    assign = assign || {}; pits = pits || {};
    const by = {};
    rows.forEach((r) => { const k = (assign[r.id] && assign[r.id].trim()) || pitKey(r.id, r.location) || 'Unassigned'; (by[k] = by[k] || []).push(r); });
    return Object.keys(by).sort((a, b) => (a === 'Unassigned') - (b === 'Unassigned') || a.localeCompare(b, undefined, { numeric: true })).map((k) => {
      const list = by[k], P = (typeof pits === 'function' ? pits(k) : pits[k]) || {};
      const st = Object.fromEntries(PROPS.map(([key]) => [key, stats(list.map((r) => num(r.props[key])))]));
      const layers = [...new Set(list.flatMap((r) => r.comply.map((c) => c.layer)))];
      const suit = layers.map((L) => { const s = list.map((r) => (r.comply.find((c) => c.layer === L) || {}).status).filter(Boolean), pass = s.filter((x) => x === 'PASS').length, fail = s.filter((x) => x === 'FAIL').length;
        return { layer: L, n: s.length, pass, fail, verdict: !s.length ? null : fail === 0 && pass === s.length ? 'suitable' : pass === 0 ? 'not suitable' : fail === 0 ? 'incomplete' : 'variable' }; });
      const area = num(P.area), usable = num(P.depth), over = num(P.over), bulk = num(P.bulk) ?? 1.25;
      const vol = area !== null && usable !== null ? { usable: area * usable, over: over !== null ? area * over : null, loose: area * usable * bulk, ratio: over !== null && usable > 0 ? over / usable : null } : null;
      return { key: k, n: list.length, rows: list, st, suit, vol, P, classes: [...new Set(list.map((r) => r.uscs).filter(Boolean))] };
    });
  }
  const best = (g) => g.suit.filter((s) => s.verdict === 'suitable').map((s) => s.layer);

  const api = { pitKey, stats, PROPS, group, best };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GeoPits = api;
})(typeof window !== 'undefined' ? window : globalThis);
