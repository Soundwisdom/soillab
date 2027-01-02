const assert = require('assert'), P = require('../src/photos.js');
/* a JPEG header with EXIF as a camera writes it: date, and position as degrees, minutes, seconds */
function jpeg({ le = true, date = '2026:12:30 09:15:00', lat = [6, 41, 1860, 100], latRef = 'N', lon = [1, 37, 2784, 100], lonRef = 'W', gps = true, before = false } = {}) {
  const b = new DataView(new ArrayBuffer(400)), T = 0, u16 = (o, v) => b.setUint16(o, v, le), u32 = (o, v) => b.setUint32(o, v, le), str = (o, s) => [...s].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  b.setUint16(T, le ? 0x4949 : 0x4d4d); u16(2, 42); u32(4, 8);
  const ent = (o, tag, type, n, v, short) => { u16(o, tag); u16(o + 2, type); u32(o + 4, n); if (typeof v === 'string') str(o + 8, v); else u32(o + 8, v); };
  u16(8, gps ? 2 : 1); ent(10, 0x8769, 4, 1, 60); if (gps) ent(22, 0x8825, 4, 1, 120);
  u16(60, 1); ent(62, 0x9003, 2, 20, 90); str(90, date);
  u16(120, 4); ent(122, 1, 2, 2, latRef); ent(134, 2, 5, 3, 200); ent(146, 3, 2, 2, lonRef); ent(158, 4, 5, 3, 230);
  [[200, lat], [230, lon]].forEach(([o, v]) => { u32(o, v[0]); u32(o + 4, 1); u32(o + 8, v[1]); u32(o + 12, 1); u32(o + 16, v[2]); u32(o + 20, v[3]); });
  const pre = before ? [0xff, 0xe0, 0, 4, 1, 2] : [], body = new Uint8Array(b.buffer);
  return Uint8Array.from([0xff, 0xd8, ...pre, 0xff, 0xe1, (body.length + 8) >> 8, (body.length + 8) & 255, 0x45, 0x78, 0x69, 0x66, 0, 0, ...body, 0xff, 0xda, 0, 2]).buffer;
}
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} vs ${b}`);
for (const le of [true, false]) { const e = P.exif(jpeg({ le, before: !le })); assert.strictEqual(e.date, '30/12/2026'); near(e.lat, 6 + 41 / 60 + 18.6 / 3600); near(e.lon, -(1 + 37 / 60 + 27.84 / 3600)); }
near(P.exif(jpeg({ latRef: 'S', lonRef: 'E' })).lat, -(6 + 41 / 60 + 18.6 / 3600));
assert.deepStrictEqual(P.exif(jpeg({ gps: false })), { date: '30/12/2026', lat: null, lon: null });
assert.strictEqual(P.exif(jpeg({ lat: [0, 0, 0, 1], lon: [0, 0, 0, 1] })).lat, null, 'no position is not 0, 0');
assert.strictEqual(P.exif(jpeg({ date: '0000:00:00 00:00:00' })).date, '');
// damaged files never stop the page
const good = new Uint8Array(jpeg()); for (let n = 0; n < good.length; n += 3) P.exif(good.slice(0, n).buffer);
for (let n = 12; n < 200; n++) { const x = good.slice(); x[n] = 255; P.exif(x.buffer); }
assert.deepStrictEqual(P.exif(new ArrayBuffer(0)), { date: '', lat: null, lon: null });
// size
assert.deepStrictEqual(P.fit(4000, 3000), { w: 1600, h: 1200 }); assert.deepStrictEqual(P.fit(3000, 4000), { w: 1200, h: 1600 }); assert.deepStrictEqual(P.fit(800, 600), { w: 800, h: 600 }); assert.deepStrictEqual(P.fit(20000, 1), { w: 1600, h: 1 });
// pictures from a backup
const ok = P.parseDataUrl('data:image/jpeg;base64,/9j/'); assert.ok(ok.type === 'image/jpeg' && ok.bytes[0] === 0xff && ok.bytes.length === 3);
for (const bad of [null, 5, '', 'data:image/svg+xml;base64,PHN2Zz4=', 'data:text/html;base64,PGI+', 'javascript:alert(1)', 'data:image/jpeg;base64,', 'data:image/jpeg;base64,%%%', 'https://example.com/a.jpg']) assert.strictEqual(P.parseDataUrl(bad), null, String(bad));
// captions from a backup
const L = P.cleanList([{ id: 'abc12345', caption: 'Pit', kind: 'pit', w: '1600', h: 1200 }, { id: 'abc12345' }, { id: '"><img>' }, null, { id: 'zzz99999', kind: 'nonsense', caption: { a: 1 }, on: false }]);
assert.strictEqual(L.length, 2); assert.ok(L[0].on && L[0].w === 1600 && L[0].link === ''); assert.ok(!L[1].on && L[1].kind === 'site' && L[1].caption === '' && L[1].w === 4);
assert.deepStrictEqual(P.cleanList(undefined), []);
console.log('photos: all tests passed');
