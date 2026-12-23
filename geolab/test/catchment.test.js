// Catchment delineation: Priority-Flood, D8, accumulation, upstream area, longest flow path, boundary, coordinates
const assert = require('assert');
const C = require('../src/catchment.js');
const GD = require('../src/drain.js');
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

// Web Mercator round trip
{ const z = 13; near(C.px2lat(C.lat2px(6.6885, z), z), 6.6885, 1e-9, 'lat'); near(C.px2lon(C.lon2px(-1.6244, z), z), -1.6244, 1e-9, 'lon'); near(C.resAt(0, 13), 19.109, 0.001, 'cell size on the equator at zoom 13'); }
// terrarium decoding
near(C.decodeTerrarium(new Uint8Array([128, 100, 128, 255]))[0], 100.5, 1e-6, 'terrarium');
// coordinates
near(C.parseCoord('6°41\'12"N', true), 6 + 41 / 60 + 12 / 3600, 1e-9, 'DMS'); near(C.parseCoord('1 37 30 W', false), -1.625, 1e-9, 'DMS west'); near(C.parseCoord('-1.6244', false), -1.6244, 1e-12, 'decimal');
assert.strictEqual(C.parseCoord('6 41 N', false), null, 'N is not a longitude');
{ const s = C.parseSites('C-01, 6.6885, -1.6244, km 2+350\nC-02;6.70;-1.61;km 3+100\n\n6.71\t-1.62\tbridge'); assert.strictEqual(s.length, 3); assert.strictEqual(s[1].id, 'C-02'); assert.strictEqual(s[0].name, 'km 2+350'); assert.strictEqual(s[2].lat, '6.71'); }
// heap
{ const h = new C.Heap(10); [5, 1, 4, 2, 3].forEach((k) => h.push(k, k)); const o = []; while (h.n) o.push(h.pop()); assert.deepStrictEqual(o, [1, 2, 3, 4, 5]); }
// Priority-Flood fills a pit to its spill level and leaves every cell a way down
{ const w = 5, h = 5, e = new Float32Array(w * h).fill(10); e[12] = 2; e[2] = 5; const f = C.fill(e, w, h); assert.ok(f[12] >= 10 && f[12] < 10.01, 'pit filled'); const d = C.d8(f, w, h); assert.ok(d[12] !== 8, 'the filled pit drains'); }
// accumulation on a plane tilted to the south: a column sums its cells
{ const w = 6, h = 6, e = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) e[y * w + x] = 100 - 10 * y - 0.01 * Math.abs(x - 2.5); const f = C.fill(e, w, h), d = C.d8(f, w, h), a = C.accumulate(d, w, h); assert.ok(a[(h - 2) * w + 2] >= 4, 'flow builds down the slope'); }
// boundary of a 3 × 2 block is a closed loop of 10 cell edges
{ const w = 6, h = 5, m = new Uint8Array(w * h); for (let y = 1; y <= 2; y++) for (let x = 1; x <= 3; x++) m[y * w + x] = 1; const b = C.boundary(m, w, h); assert.strictEqual(b.length, 10); }
// a synthetic valley: band 2B wide between ridges, draining south, closed by a ridge at the top
{ const w = 400, h = 400, xc = 200, B = 40, yTop = 60, yOut = 300, e = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = Math.abs(x - xc); let z = 500 - 0.5 * y + 0.8 * dx; // valley floor falls to the south
    if (dx >= B) z = 500 - 0.5 * y + 0.8 * B + 30 - 0.3 * (dx - B); // ridges at ±B, falling away outside
    if (y < yTop) z = 500 - 0.5 * yTop + 0.8 * Math.min(dx, B) + 40 - 1.0 * (yTop - y); // closing ridge at the top, falling away to the north
    e[y * w + x] = z; }
  const z = 13, px0 = Math.round(C.lon2px(0, z) - xc), py0 = Math.round(C.lat2px(0, z) - yOut);
  const lat = C.px2lat(py0 + yOut + 0.5, z), lon = C.px2lon(px0 + xc + 0.5, z);
  const r = C.analyse({ w, h, z, px0, py0, elev: e }, lat, lon, { snap: 0 }); assert.ok(r.ok && !r.edge);
  const res = C.resAt(lat, z), expA = (2 * B * (yOut - yTop) - B * B) * res * res / 1e6; // cells beside the outlet drain diagonally to the channel below it
  near(r.areaKm2, expA, expA * 0.06, 'valley area'); assert.ok(r.L > (yOut - yTop) * res * 0.98 && r.L < (yOut - yTop + B) * res * 1.45, `flow length ${r.L}`);
  near(r.H, r.zTop - r.zOut, 1e-9, 'fall'); near(r.S, r.H / r.L, 1e-12, 'S = H/L'); assert.ok(r.boundary.length >= 4 && r.streams.length >= 1);
  // through tiles: a getTile that cuts the same function into 256-px tiles gives the same area
  const big = (gx, gy) => { const x = gx - px0 - 0.5, y = gy - py0 - 0.5; const dx = Math.abs(x - xc); let zz = 500 - 0.5 * y + 0.8 * dx; if (dx >= B) zz = 500 - 0.5 * y + 0.8 * B + 30 - 0.3 * (dx - B); if (y < yTop) zz = 500 - 0.5 * yTop + 0.8 * Math.min(dx, B) + 40 - 1.0 * (yTop - y); return zz; };
  const getTile = async (tz, tx, ty) => { const t = new Float32Array(256 * 256); for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) t[j * 256 + i] = big(tx * 256 + i + 0.5, ty * 256 + j + 0.5); return t; };
  C.delineate(lat, lon, { snap: 0 }, getTile).then((t) => { assert.ok(t.ok && !t.edge); near(t.areaKm2, r.areaKm2, r.areaKm2 * 0.02, 'tiled delineation');
    // flood and culvert with GeoDrain
    const d = C.design({ type: 'farm', kind: 'minor' }, t, { station: 'Kumasi', cls: 'D', culvert: { inlet: 'rcpSquare', L: '12', So: '1.0' } }, GD);
    assert.ok(d.flood.ok); near(d.flood.A, t.areaKm2, 1e-3, 'area into the flood'); assert.ok(d.sized === null || d.sized.cells >= 1);
    console.log('catchment tests passed'); }).catch((err) => { console.error(err); process.exit(1); });
}
