/* GeoLab photographs: the parts without a page. Used by the page and the tests.
   exif(buffer): date and position that the camera wrote in a JPEG; fit(w, h, max): size after reduction;
   parseDataUrl(text): checks a picture that comes out of a backup file before it is used. */
(function (root) {
  'use strict';
  const MAX_SIDE = 1600; // px: about 230 dots per inch across an A4 page, 470 when two stand side by side
  const KINDS = { site: 'Site', pit: 'Borrow pit', trial: 'Trial pit or borehole', sample: 'Sample', field: 'Field test', lab: 'Laboratory test', defect: 'Defect or failure', structure: 'Structure or drainage', other: 'Other' };

  function fit(w, h, max) {
    const k = Math.min(1, (max || MAX_SIDE) / Math.max(w, h));
    return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
  }

  /* -> { date: 'dd/mm/yyyy' | '', lat, lon } ; never throws */
  function exif(buffer) {
    const out = { date: '', lat: null, lon: null };
    try {
      const d = new DataView(buffer);
      if (d.getUint16(0) !== 0xffd8) return out;
      let p = 2;
      while (p + 4 < d.byteLength) {
        const marker = d.getUint16(p), len = d.getUint16(p + 2);
        if (marker === 0xffe1 && d.getUint32(p + 4) === 0x45786966) return tiff(new DataView(buffer, p + 10, Math.min(len - 8, d.byteLength - p - 10)), out); // "Exif"
        if ((marker & 0xff00) !== 0xff00 || marker === 0xffda || len < 2) return out;
        p += 2 + len;
      }
    } catch (_) { /* damaged or unusual header */ }
    return out;
  }
  function tiff(d, out) {
    const le = d.getUint16(0) === 0x4949, u16 = (o) => d.getUint16(o, le), u32 = (o) => d.getUint32(o, le);
    const dir = (o) => { const t = {}; const n = Math.min(u16(o), 200); for (let i = 0; i < n; i++) { const e = o + 2 + i * 12; t[u16(e)] = { type: u16(e + 2), n: u32(e + 4), at: e + 8 }; } return t; };
    const text = (e) => { if (!e || e.type !== 2) return ''; const o = e.n > 4 ? u32(e.at) : e.at; let s = ''; for (let i = 0; i < Math.min(e.n, 40); i++) { const c = d.getUint8(o + i); if (!c) break; s += String.fromCharCode(c); } return s; };
    const dms = (e) => { if (!e || e.type !== 5 || e.n < 3) return null; const o = u32(e.at), r = (i) => { const q = u32(o + i * 8 + 4); return q ? u32(o + i * 8) / q : i ? 0 : NaN; }; const v = r(0) + r(1) / 60 + r(2) / 3600; return Number.isFinite(v) ? v : null; };
    try {
      const a = dir(u32(4)), ex = a[0x8769] ? dir(u32(a[0x8769].at)) : {};
      const m = (text(ex[0x9003]) || text(a[0x0132])).match(/^(\d{4})\D(\d\d)\D(\d\d)/);
      if (m && +m[1] > 1990 && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31) out.date = `${m[3]}/${m[2]}/${m[1]}`;
      if (a[0x8825]) {
        const g = dir(u32(a[0x8825].at)), la = dms(g[2]), lo = dms(g[4]);
        // 0, 0 is what a phone writes when it has no position
        if (la !== null && lo !== null && la <= 90 && lo <= 180 && (la || lo)) { out.lat = text(g[1]) === 'S' ? -la : la; out.lon = text(g[3]) === 'W' ? -lo : lo; }
      }
    } catch (_) { /* keep what was read */ }
    return out;
  }

  /* "data:image/jpeg;base64,..." -> { type, bytes } or null. Only plain pictures: an SVG can carry a script. */
  function parseDataUrl(s) {
    const m = typeof s === 'string' && s.match(/^data:(image\/(?:jpeg|png|webp));base64,/);
    if (!m) return null;
    try { const bin = atob(s.slice(m[0].length)), bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i); return bytes.length ? { type: m[1], bytes } : null; } catch (_) { return null; }
  }
  const goodId = (id) => typeof id === 'string' && /^[a-z0-9]{6,40}$/.test(id);
  /* the list as read from storage or a backup: unknown entries dropped, every field present */
  function cleanList(list) {
    const seen = new Set(), t = (v, n) => (typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, n) : '');
    return (Array.isArray(list) ? list : []).filter((x) => x && goodId(x.id) && !seen.has(x.id) && seen.add(x.id)).map((x) => ({ id: x.id, caption: t(x.caption, 600), kind: KINDS[x.kind] ? x.kind : 'site', link: t(x.link, 120), place: t(x.place, 200), coords: t(x.coords, 60), date: t(x.date, 30),
      w: +x.w > 0 ? Math.round(+x.w) : 4, h: +x.h > 0 ? Math.round(+x.h) : 3, on: x.on !== false }));
  }
  const api = { MAX_SIDE, KINDS, fit, exif, parseDataUrl, goodId, cleanList };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.GeoPhotos = api;
})(typeof window !== 'undefined' ? window : globalThis);
