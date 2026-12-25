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
  const api = { parseCh, parseChs, sideOf, fmtCh, tickStep, labelRows, profile, parseProfile, levelAt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GeoLong = api;
})(typeof window !== 'undefined' ? window : this);
