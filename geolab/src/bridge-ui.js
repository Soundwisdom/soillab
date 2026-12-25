/* ---------- Drainage tab: bridge waterway sheet ----------
   Inlined into the page script by build.js (at the BRIDGEUI marker in app.html), after drain-ui.js.
   Calculations are in bridge.js (window.GeoBridge), after the Ghana Road Design Guide (2023) section 13.7. */
const GBR = window.GeoBridge;
function brPoint(x) { return Object.assign({ x: '', z: '' }, x || {}); }
function blankBridge() {
  return { title: '', Q: '', Qc: '', S: '', points: [brPoint(), brPoint(), brPoint(), brPoint(), brPoint()], xL: '', xR: '', nL: '0.06', nC: '0.035', nR: '0.06',
    aL: '', aR: '', abutment: 'spill', piers: '0', pierWidth: '', pierLength: '', pierType: 'wall', nose: 'round', attack: '0', dKe: '',
    soffit: '', road: '', freeboard: '1.5', bwLimit: '0.5', D50: '', bed: 'clear', degradation: '0', theta: '90', Sg: '2.65', K2r: '1.7', proposed: null, ch: '' };
}
function normaliseBridge(d, isExample) {
  const b = blankBridge();
  if (!d.bridge && isExample) d.bridge = window.GeoBridge.example();
  d.bridge = Object.assign(b, d.bridge || {});
  d.bridge.points = (Array.isArray(d.bridge.points) && d.bridge.points.length ? d.bridge.points : b.points).map(brPoint);
}
function brCtx() {
  const fl = R.drFlood, bridgeKind = S.drain.kind === 'short' || S.drain.kind === 'medium';
  return fl && fl.ok && bridgeKind ? { Q: +fl.Q.toFixed(3), Qc: fl.Qc ? +fl.Qc.toFixed(3) : null } : {};
}
function computeBridge() { R.br = GBR.check(S.drain.bridge, brCtx()); R.brHas = R.br.ok; }

/* cross-section drawing: vector, large text with a halo so labels stay legible over the lines */
function brDrawing(r, forReport) {
  if (!r || !r.ok) return '';
  const d = r.d, sc = r.sc, B = S.drain.bridge, p = d.p, x0 = p[0].x, xn = p[p.length - 1].x;
  const W = 900, H = 470, m = { l: 64, r: 18, t: 26, b: 46 }, pw = W - m.l - m.r, ph = H - m.t - m.b;
  const road = r.road ?? (r.soffit !== null ? r.soffit + 1.2 : null), deckTop = road, soffit = r.soffit;
  const scLevels = sc.ok ? [sc.pierLevel, sc.abLevelL, sc.abLevelR].filter((v) => v !== null && v !== undefined) : [];
  const zlo = Math.min(...p.map((q) => q.z), ...scLevels) - 0.6, ztop = Math.max(...p.map((q) => q.z), r.gov.upWL, deckTop ?? -1e9, soffit ?? -1e9), zhi = ztop + (ztop - zlo) * 0.16;
  const X = (x) => m.l + ((x - x0) / (xn - x0)) * pw, Y = (z) => m.t + ((zhi - z) / (zhi - zlo)) * ph;
  const exag = ((pw / (xn - x0)) / (ph / (zhi - zlo))); const vex = 1 / exag;
  const T = (x, y, t, o = {}) => `<text x="${x}" y="${y}" text-anchor="${o.a || 'start'}" style="font-size:${o.fs || 12.5}px;font-weight:${o.b ? 700 : 400};fill:${o.c || 'var(--ink)'};paint-order:stroke;stroke:var(--surface);stroke-width:4px;stroke-linejoin:round">${t}</text>`;
  let s = `<svg class="chart xsec" viewBox="0 0 ${W} ${H}" role="img" aria-label="Bridge cross-section with water levels and scour" style="${forReport ? '' : 'min-width:820px;'}font-family:var(--f-body)">`;
  // level grid and axes
  const step = (zhi - zlo) > 12 ? 2 : 1;
  for (let z = Math.ceil(zlo / step) * step; z <= zhi; z += step) s += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(z)}" y2="${Y(z)}" stroke="var(--grid)"/>${T(m.l - 6, Y(z) + 4, z.toFixed(0), { a: 'end', fs: 11.5, c: 'var(--muted)' })}`;
  const xs = (xn - x0) > 300 ? 50 : (xn - x0) > 120 ? 20 : 10;
  for (let x = Math.ceil(x0 / xs) * xs; x <= xn; x += xs) s += `<line x1="${X(x)}" x2="${X(x)}" y1="${m.t + ph}" y2="${m.t + ph + 5}" stroke="var(--line-strong)"/>${T(X(x), m.t + ph + 18, x, { a: 'middle', fs: 11.5, c: 'var(--muted)' })}`;
  s += T(m.l + pw / 2, H - 8, `Chainage across the river (m), looking downstream; levels in m; vertical scale exaggerated ×${vex >= 1.5 ? Math.round(vex) : f(vex, 1)}`, { a: 'middle', fs: 12 });
  s += `<text x="16" y="${m.t + ph / 2}" transform="rotate(-90 16 ${m.t + ph / 2})" text-anchor="middle" style="font-size:12px;fill:var(--ink)">Level (m)</text>`;
  // water (normal stage) under the ground fill
  s += `<rect x="${m.l}" y="${Y(d.WL)}" width="${pw}" height="${Y(zlo) - Y(d.WL)}" fill="#3d8bd9" fill-opacity="0.28"/>`;
  // ground
  const gpath = p.map((q, i) => `${i ? 'L' : 'M'}${X(q.x).toFixed(1)} ${Y(q.z).toFixed(1)}`).join(' ');
  s += `<path d="${gpath} L${X(xn)} ${Y(zlo)} L${X(x0)} ${Y(zlo)} Z" fill="#c9a77a" fill-opacity="0.55" stroke="none"/><path d="${gpath}" fill="none" stroke="var(--ink)" stroke-width="2.2" stroke-linejoin="round"/>`;
  // approach embankments up to road level, ending at the abutments
  if (road !== null) {
    const ab = B.abutment === 'spill' ? 1.5 : 0;
    const emb = (xa, side) => { const zg = GBR.zAt(p, xa), top = xa + side * ab * (road - zg), edge = side < 0 ? x0 : xn;
      const ground = p.filter((q) => (side < 0 ? q.x < xa && q.x > x0 : q.x > xa && q.x < xn)).map((q) => [q.x, q.z]);
      const pts = [[edge, road], [top, road], [xa, zg], ...(side < 0 ? ground.reverse() : ground), [edge, GBR.zAt(p, edge)]];
      return `<path d="${pts.map(([x, z], i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(z).toFixed(1)}`).join(' ')} Z" fill="#d9d9d9" stroke="var(--ink)" stroke-width="1.4"/>`; };
    s += emb(d.aL, -1) + emb(d.aR, 1);
  }
  // deck
  if (soffit !== null) {
    const top = road ?? soffit + 1.2;
    s += `<rect x="${X(d.aL) - 4}" y="${Y(top)}" width="${X(d.aR) - X(d.aL) + 8}" height="${Math.max(4, Y(soffit) - Y(top))}" fill="#6b6b6b" fill-opacity="0.75" stroke="var(--ink)" stroke-width="1.4"/>`;
    s += T((X(d.aL) + X(d.aR)) / 2, Y(top) - 8, `Deck: soffit ${f(soffit, 2)} m${road !== null && r.road !== null ? `, road ${f(road, 2)} m` : ''}`, { a: 'middle', b: true });
    const yd = Y(top) - 34; s += `<line x1="${X(d.aL)}" x2="${X(d.aR)}" y1="${yd}" y2="${yd}" stroke="var(--ink)" stroke-width="1.2"/><line x1="${X(d.aL)}" x2="${X(d.aL)}" y1="${yd - 6}" y2="${yd + 6}" stroke="var(--ink)" stroke-width="1.2"/><line x1="${X(d.aR)}" x2="${X(d.aR)}" y1="${yd - 6}" y2="${yd + 6}" stroke="var(--ink)" stroke-width="1.2"/>` + T((X(d.aL) + X(d.aR)) / 2, yd - 5, `Opening ${f(d.length, 1)} m (abutments at ${f(d.aL, 1)} and ${f(d.aR, 1)} m)`, { a: 'middle', fs: 12 });
  }
  // piers and their scour holes
  const zc = (x) => GBR.zAt(p, x) - (sc.ok ? sc.deg + sc.ysC : 0);
  if (sc.ok && (sc.deg + sc.ysC) > 0.005) {
    const inside = [[d.aL, GBR.zAt(p, d.aL)], ...p.filter((q) => q.x > d.aL && q.x < d.aR).map((q) => [q.x, q.z]), [d.aR, GBR.zAt(p, d.aR)]];
    s += `<path d="${inside.map(([x, z], i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(z - sc.deg - sc.ysC).toFixed(1)}`).join(' ')}" fill="none" stroke="#a0522d" stroke-width="2" stroke-dasharray="7 4"/>`;
  }
  d.piers.forEach((q, i) => {
    const top = soffit ?? d.WL + 1, w = Math.max(5, d.Wp * (pw / (xn - x0)));
    s += `<rect x="${X(q.x) - w / 2}" y="${Y(top)}" width="${w}" height="${Y(q.zb) - Y(top)}" fill="#9a9a9a" stroke="var(--ink)" stroke-width="1.4"/>`;
    const sp = sc.ok ? sc.piers[i] : null;
    if (sp && sp.ys > 0) {
      const zb = zc(q.x), half = Math.max(2.8 * sp.ys + d.Wp / 2, 0.5), xa = Math.max(d.aL, q.x - half), xb = Math.min(d.aR, q.x + half);
      s += `<path d="M${X(xa)} ${Y(zc(xa))} L${X(q.x) - w / 2} ${Y(zb - sp.ys)} L${X(q.x) + w / 2} ${Y(zb - sp.ys)} L${X(xb)} ${Y(zc(xb))}" fill="none" stroke="#a0522d" stroke-width="2" stroke-dasharray="7 4"/>`;
      s += `<line x1="${X(q.x)}" x2="${X(q.x)}" y1="${Y(q.zb)}" y2="${Y(zb - sp.ys)}" stroke="var(--ink)" stroke-width="1.4" stroke-dasharray="3 3"/>`;
      const lf = i % 2 === 0 && d.piers.length > 1; s += T(X(q.x) + (lf ? -w / 2 - 6 : w / 2 + 6), Y(zb - sp.ys) + 4 + (i % 4 > 1 ? 16 : 0), `Pier ${i + 1} scour ${f(zb - sp.ys, 2)} m`, { a: lf ? 'end' : 'start', fs: 12, c: '#7a3a12', b: true });
    }
  });
  if (sc.ok) [[sc.abL, d.aL, sc.abLevelL, -1], [sc.abR, d.aR, sc.abLevelR, 1]].forEach(([a, x, lvl, side]) => {
    if (!a.blocked || lvl === null) return; const zb = zc(x);
    s += `<path d="M${X(x) - 18} ${Y(zb)} L${X(x)} ${Y(lvl)} L${X(x) + 18} ${Y(zb)}" fill="none" stroke="#a0522d" stroke-width="2" stroke-dasharray="7 4"/>`;
    s += T(X(x) - side * 24, Y(lvl) + 4, `${a.name} abutment scour ${f(lvl, 2)} m`, { a: side < 0 ? 'end' : 'start', fs: 12, c: '#7a3a12', b: true });
  });
  // water levels: lines across, labels stacked at the right end so they never overlap
  s += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(d.WL)}" y2="${Y(d.WL)}" stroke="#1f6fbf" stroke-width="2.2"/>`;
  s += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(d.upWL)}" y2="${Y(d.upWL)}" stroke="#1f6fbf" stroke-width="2" stroke-dasharray="9 5"/>`;
  if (r.c) s += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(r.c.upWL)}" y2="${Y(r.c.upWL)}" stroke="#c0302b" stroke-width="1.8" stroke-dasharray="3 4"/>`;
  const labs = [[Y(d.WL), `Normal water level ${f(d.WL, 2)} m (design ${f(d.Q, 0)} m³/s)`, '#164f8a', false], [Y(d.upWL), `Upstream ${f(d.upWL, 2)} m (backwater ${f(d.h1, 2)} m)`, '#164f8a', true]];
  if (r.c) labs.push([Y(r.c.upWL), `Check flood ${f(r.c.Q, 0)} m³/s: upstream ${f(r.c.upWL, 2)} m (backwater ${f(r.c.h1, 2)} m)`, '#9c1f1b', true]);
  labs.sort((a, b) => b[0] - a[0]); let yl = Infinity;
  labs.forEach(([y, t, c, bo]) => { const yy = Math.min(y + 17, yl - 17); yl = yy; s += T(W - m.r - 6, yy, t, { a: 'end', c, b: bo }); });
  // banks
  [[d.b.xL, 'Left bank', -1], [d.b.xR, 'Right bank', 1]].forEach(([x, t, side]) => { const y = Y(GBR.zAt(p, x)); s += `<line x1="${X(x)}" x2="${X(x)}" y1="${y - 8}" y2="${y + 8}" stroke="var(--ink)" stroke-width="2.4"/>` + T(X(x) - side * 6, y - 12, t, { a: side < 0 ? 'end' : 'start', fs: 11.5 }); });
  // freeboard dimension
  if (soffit !== null) {
    const xm = X(d.piers.length ? (d.aL + d.piers[0].x) / 2 : (d.aL + d.aR) / 2), ok = r.fbOk;
    s += `<line x1="${xm}" x2="${xm}" y1="${Y(soffit)}" y2="${Y(d.upWL)}" stroke="${ok ? 'var(--good)' : 'var(--crit)'}" stroke-width="2" marker-start="url(#brArr)" marker-end="url(#brArr)"/>`;
    s += `<defs><marker id="brArr" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="${ok ? 'var(--good)' : 'var(--crit)'}"/></marker></defs>`;
    s += T(xm - 8, (Y(soffit) + Y(r.c ? r.c.upWL : d.upWL)) / 2 + 4, `Freeboard ${f(r.fb, 2)} m (${ok ? '≥' : '<'} ${f(r.fbReq, 1)} m)`, { a: 'end', b: true, c: ok ? 'var(--good)' : 'var(--crit)' });
  }
  return s + '</svg>';
}
function brLegend() {
  return `<div class="legend"><span><i class="dash" style="border-color:#1f6fbf;border-top-style:solid"></i>Normal water level</span><span><i class="dash" style="border-color:#1f6fbf"></i>Upstream (backwater) level</span>${R.br.c ? '<span><i class="dash" style="border-color:#c0302b;border-top-style:dotted"></i>Check flood</span>' : ''}<span><i class="dash" style="border-color:#a0522d"></i>Scour (degradation + contraction + local)</span><span><i class="dot" style="background:#8c8c8c"></i>Embankment, deck and piers</span></div>`;
}
function brVerdict() {
  const r = R.br; if (!r.ok) return '';
  const d = r.d, name = S.drain.bridge.title || 'The bridge';
  const bits = [`${name}: ${f(d.length, 1)} m opening${d.N ? ` with ${d.N} pier${d.N > 1 ? 's' : ''}` : ''}, design flood ${f(d.Q, 1)} m³/s`,
    `backwater ${f(r.gov.h1, 2)} m at the ${r.c ? 'check' : 'design'} flood (limit ${f(r.lim, 2)} m)`, `velocity ${f(d.Vn2, 2)} m/s through the opening`];
  if (r.fb !== null) bits.push(`freeboard ${f(r.fb, 2)} m (needs ${f(r.fbReq, 2)} m)`); else bits.push(`soffit needs to be at least ${f(r.minSoffit, 2)} m`);
  return `${bits.join(', ')}. ${r.pass ? 'The waterway is adequate.' : 'The waterway is not adequate.'}`;
}
function brRows(r) {
  const cols = r.c ? [r.d, r.c] : [r.d], row = (t, fn, u = '') => `<tr><td style="text-align:left;white-space:normal">${t}${u ? ` <span class="unit">(${u})</span>` : ''}</td>${cols.map((x) => `<td class="num">${fn(x)}</td>`).join('')}</tr>`;
  return `<div class="tbl-wrap"><table>${thr(['<Bradley backwater (Guide eqs 13.114–13.123)', ...(r.c ? ['Design flood', 'Check flood'] : ['Design flood'])])}<tbody>
    ${row('Discharge Q', (x) => f(x.Q, 2), 'm³/s')}${row('Normal water level', (x) => f(x.WL, 3), 'm')}${row('Flow area A4 and conveyance K1', (x) => `${f(x.A4, 1)} m², ${f(x.K1, 0)}`)}
    ${row('Kinetic energy coefficient α1 (eq. 13.120)', (x) => f(x.alpha1, 2))}${row('Flow blocked left Qa / through the opening Qb / blocked right Qc', (x) => `${f(x.Qa, 1)} / ${f(x.Qb, 1)} / ${f(x.Qc, 1)}`, 'm³/s')}
    ${row('Bridge opening ratio M = Kb/K1 (eq. 13.119)', (x) => f(x.M, 3))}${row('Gross area of the opening An2 and velocity Vn2', (x) => `${f(x.An2, 1)} m², ${f(x.Vn2, 2)} m/s`)}
    ${row(`Base coefficient Kb (Figure 13.81, ${esc(GBR.ABUTMENTS[S.drain.bridge.abutment] ? GBR.ABUTMENTS[S.drain.bridge.abutment].label.toLowerCase() : '')}${r.d.length > 60 ? ', lower curve as the bridge is over 60 m' : ''})`, (x) => f(x.Kb, 3))}
    ${r.d.N ? `${row('Pier area ratio J = Ap/An2', (x) => f(x.J, 4))}${row(`ΔK = ${GBR.PIERS[r.d.pierType].slope} J and σ (Figure 13.82, ${esc(GBR.PIERS[r.d.pierType].label.toLowerCase())})`, (x) => `${f(x.dK, 3)}, σ ${f(x.sigma, 3)}`)}${row('ΔKp = σ ΔK (eq. 13.122)', (x) => f(x.dKp, 3))}` : ''}
    ${r.d.dKe ? row('ΔKe entered (eccentricity or skew)', (x) => f(x.dKe, 3)) : ''}${row('Total coefficient K*', (x) => f(x.Kstar, 3))}${row('α2 (Figure 13.80)', (x) => f(x.alpha2, 2))}
    ${row('First term K* α2 Vn2²/2g', (x) => f(x.Kstar * x.alpha2 * x.vh, 3), 'm')}${row('Total backwater h1* (eq. 13.114)', (x) => `<b>${f(x.h1, 3)}</b>`, 'm')}${row('Upstream water level', (x) => f(x.upWL, 3), 'm')}${row('Froude number in the opening', (x) => f(x.Fr2, 2))}
    </tbody></table></div>`;
}
function brScour(r, forReport) {
  const s = r.sc; if (!s.ok) return notes(s.warnings);
  const d = r.d, tr = (a, b, c = '') => `<tr><td style="text-align:left;white-space:normal">${a}</td><td class="num">${b}</td><td style="text-align:left;white-space:normal">${c}</td></tr>`;
  const piers = s.piers.map((q, i) => tr(`Pier ${i + 1} at chainage ${f(q.x, 1)} m`, f(q.ys, 2), `y1 ${f(q.y, 2)} m, V1 ${f(q.V, 2)} m/s, Fr ${f(q.Fr, 2)}; K1 ${s.K1p}, K2 ${f(s.K2p, 2)}, K3 ${s.K3}${q.capped ? `; limited to ${q.Fr <= 0.8 ? '2.4' : '3.0'} × pier width` : ''}; scour level <b>${f(q.zb - s.deg - s.ysC - q.ys, 2)} m</b>`)).join('');
  const ab = [[s.abL, s.abLevelL], [s.abR, s.abLevelR]].map(([a, lvl]) => a.blocked ? tr(`${a.name} abutment (Froehlich, eq. 13.150)`, f(a.ys, 2), `blocked length ${f(a.L, 1)} m, ya ${f(a.ya, 2)} m, Fr ${f(a.Fr, 2)}, K1 ${s.K1a}, K2 ${f(s.K2a, 2)}; scour level <b>${f(lvl, 2)} m</b>${a.L / a.ya > 25 ? '; L/ya over 25, where Froehlich over-predicts (HEC-18 then uses the HIRE equation)' : ''}`) : tr(`${a.name} abutment`, '—', 'the embankment does not block flow at the design flood')).join('');
  return `<div class="tbl-wrap"><table>${thr(['<Scour component', 'Depth (m)', '<Basis'])}<tbody>
    ${tr('Long-term degradation (entered)', f(s.deg, 2))}
    ${tr(`Contraction scour, ${s.live ? 'live-bed (Laursen, eqs 13.142–13.143)' : 'clear-water (eq. 13.144)'}`, f(s.ysC, 2), `${s.live ? `V1 ${f(s.V1, 2)} m/s ≥ Vc ${f(s.Vc, 2)} m/s, so the bed is mobile; V*/T ${f(s.ratio, 2)}, k1 ${s.k1} (Table 13.54); y2 = ${f(s.y2live, 2)} m` : `V1 ${f(s.V1, 2)} m/s < Vc ${f(s.Vc, 2)} m/s; Dm ${f(1.25 * Math.max(s.D50, 0.0002) * 1000, 2)} mm, y2 = ${f(s.y2clear, 2)} m`}, y0 ${f(s.y0, 2)} m; W1 ${f(s.W1, 1)} m, W2 ${f(s.W2, 1)} m, Q2 ${f(s.Q2, 1)} m³/s`)}
    ${piers}${ab}
    ${tr('Rock riprap at the piers, d50 (eqs 13.156–13.157)', f(s.d50pier, 2), `V = ${s.K1r} × ${f(s.K2r, 2)} × ${f(d.Vn2, 2)} = ${f(s.Vdes, 2)} m/s, Sg ${s.Sg}`)}
    ${tr('Rock riprap at the abutments, d50 (eqs 13.159–13.160)', f(s.d50ab, 2), `Fr ${f(s.FrA, 2)}, K ${s.kA}, y ${f(s.yA, 2)} m`)}
    </tbody></table></div>${forReport ? '' : notes(s.warnings)}<p class="sub">Pier scour uses the depth and velocity at each pier (velocity shared out by depth to the power 2/3). Foundations should be below the total scour level (cl. 13.7.5.4.1 vi). These estimates are no substitute for a 2-D model on complex sites (cl. 13.7.5.4.2 F).</p>`;
}
function brOut() {
  const r = R.br; if (!r.ok) return notes(r.warnings);
  const d = r.d, B = S.drain.bridge;
  const tiles = `<div class="results">${tile('Normal water level', f(d.WL, 2), 'm', `${f(d.Q, 1)} m³/s ${r.c ? 'design' : ''}`)}${tile('Opening ratio M', f(d.M, 3), '', `Qb ${f(d.Qb, 1)} of ${f(d.Q, 1)} m³/s`)}
    ${tile('Backwater', f(r.gov.h1, 2), 'm', `${r.c ? 'check' : 'design'} flood; limit ${f(r.lim, 2)} m`, true)}${tile('Upstream water level', f(d.upWL, 2), 'm', 'design flood')}
    ${tile('Velocity in the opening', f(d.Vn2, 2), 'm/s', `Fr ${f(d.Fr2, 2)}`)}${r.fb !== null ? tile('Freeboard', f(r.fb, 2), 'm', `needs ${f(r.fbReq, 2)} m`, true) : tile('Lowest soffit', f(r.minSoffit, 2), 'm', `${f(r.fbReq, 1)} m freeboard`, true)}
    ${r.sc.ok && r.sc.pierLevel !== null ? tile('Pier scour level', f(r.sc.pierLevel, 2), 'm', 'lowest; foundations below it') : ''}</div>`;
  const cx = (((d.aL + d.aR) / 2 - d.p[0].x) / (d.p[d.p.length - 1].x - d.p[0].x)).toFixed(3);
  return `<div class="xwrap" data-cx="${cx}" style="overflow-x:auto;margin:6px 0 4px">${brDrawing(r)}</div><p class="sub xhint">Swipe sideways to see the whole section.</p>${brLegend()}${tiles}
    <p>Backwater ${drPass(r.bwOk)} Freeboard ${drPass(r.fbOk)} Pressure flow ${drPass(!r.pressure)} Road overtopping ${drPass(r.road === null ? null : !r.overtop)}</p>
    <div class="verdict" style="margin:10px 0">${esc(brVerdict())}</div>${B.proposed ? `<p class="note info">${esc(B.proposed)}</p>` : ''}${notes(r.warnings)}
    <details class="share" open><summary>Backwater calculation</summary><div style="margin-top:8px">${brRows(r)}<p class="sub">${d.firstOnly ? 'M is over 0.7, Vn2 under 2 m/s and K* Vn2²/2g under 0.15 m, so the first term alone would be accurate enough; the full equation is used.' : 'The full equation 13.114 is used, with A1 found by iteration at the backwater level.'} Kb, ΔK, σ and α2 are read from the Guide's Figures 13.80–13.82 (digitised).</p></div></details>
    <details class="share" open><summary>Scour and protection</summary><div style="margin-top:8px">${brScour(r)}</div></details>`;
}
/* on narrow screens the drawing scrolls; open it centred on the bridge, or where the user left it */
function brCentre(keep) {
  const el = document.querySelector('#brOut .xwrap'), hint = document.querySelector('#brOut .xhint'); if (!el) return;
  const scrolls = el.scrollWidth > el.clientWidth + 2; if (hint) hint.style.display = scrolls ? '' : 'none'; if (!scrolls) return;
  el.scrollLeft = keep != null ? keep : +el.dataset.cx * el.scrollWidth - el.clientWidth / 2;
}
function brSheet() {
  const B = S.drain.bridge, P = 'drain.bridge', ctx = brCtx();
  const pts = `<div class="tbl-wrap"><table>${thr(['Point', 'Chainage (m)', 'Level (m)', ''])}<tbody>${B.points.map((q, j) => `<tr><td class="num">${j + 1}</td><td>${cell(`${P}.points.${j}.x`)}</td><td>${cell(`${P}.points.${j}.z`)}</td><td><button class="rowx" data-act="brdelpt" data-i="${j}" aria-label="Remove point ${j + 1}">×</button></td></tr>`).join('')}</tbody></table></div>
    <div class="btns"><button class="btn" data-act="braddpt">Add point</button></div>`;
  return `<div class="sheet"><h2>Bridge waterway</h2><p class="sub">Backwater by Bradley's method, freeboard, and contraction, pier and abutment scour for a river crossing, after the Ghana Road Design Guide (2023) section 13.7. Survey the cross-section at the bridge site across the whole floodplain, looking downstream.</p>
    <div class="fields">${field('Bridge', `${P}.title`, { wide: true })}${field('Road chainage', `${P}.ch`, { ph: lsPh(B.title) })}${field('Design discharge', `${P}.Q`, { num: 1, unit: 'm³/s', ph: ctx.Q ? `${f(ctx.Q, 1)} (flood estimate)` : 'set structure type to a bridge above, or enter' })}${field('Check discharge', `${P}.Qc`, { num: 1, unit: 'm³/s', ph: ctx.Qc ? `${f(ctx.Qc, 1)} (check flood)` : '100-year flood for backwater' })}${field('River slope', `${P}.S`, { num: 1, unit: '%' })}</div>
    <div class="grid2"><div><h3 class="lbl" style="margin:16px 0 6px">River cross-section</h3>${pts}
      <div class="fields">${field('Left bank chainage', `${P}.xL`, { num: 1, unit: 'm' })}${field('Right bank chainage', `${P}.xR`, { num: 1, unit: 'm' })}${field("Manning's n, left floodplain", `${P}.nL`, { num: 1, ph: '0.035 grass – 0.10 bush' })}${field("Manning's n, channel", `${P}.nC`, { num: 1, ph: '0.030–0.040' })}${field("Manning's n, right floodplain", `${P}.nR`, { num: 1 })}</div></div>
    <div><h3 class="lbl" style="margin:16px 0 6px">Bridge</h3>
      <div class="fields">${field('Left abutment chainage', `${P}.aL`, { num: 1, unit: 'm' })}${field('Right abutment chainage', `${P}.aR`, { num: 1, unit: 'm' })}${sel(`${P}.abutment`, Object.fromEntries(Object.entries(GBR.ABUTMENTS).map(([k, v]) => [k, v.label])), B.abutment, 'Abutments', true)}
        ${field('Number of piers', `${P}.piers`, { num: 1 })}${field('Pier width', `${P}.pierWidth`, { num: 1, unit: 'm' })}${field('Pier length', `${P}.pierLength`, { num: 1, unit: 'm', ph: 'along the flow' })}
        ${sel(`${P}.pierType`, Object.fromEntries(Object.entries(GBR.PIERS).map(([k, v]) => [k, v.label])), B.pierType, 'Pier type (Figure 13.82)', true)}${sel(`${P}.nose`, Object.fromEntries(Object.entries(GBR.NOSE).map(([k, v]) => [k, `${v[0]} (K1 ${v[1]})`])), B.nose, 'Pier nose (Table 13.55)')}${field('Flow angle to piers', `${P}.attack`, { num: 1, unit: '°' })}
        ${field('Soffit level', `${P}.soffit`, { num: 1, unit: 'm' })}${field('Road level at the bridge', `${P}.road`, { num: 1, unit: 'm' })}${field('Freeboard needed', `${P}.freeboard`, { num: 1, unit: 'm', ph: '1.5; 0.5 for small streams' })}${field('Backwater limit', `${P}.bwLimit`, { num: 1, unit: 'm' })}${field('Extra ΔK (eccentricity, skew)', `${P}.dKe`, { num: 1, ph: 'Figures 13.83, 13.85' })}</div>
      <h3 class="lbl" style="margin:16px 0 6px">River bed and scour</h3>
      <div class="fields">${field('Bed material D50', `${P}.D50`, { num: 1, unit: 'mm' })}${sel(`${P}.bed`, Object.fromEntries(Object.entries(GBR.BED).map(([k, v]) => [k, `${v[0]} (K3 ${v[1]})`])), B.bed, 'Bed condition', true)}${field('Long-term degradation', `${P}.degradation`, { num: 1, unit: 'm' })}
        ${field('Embankment angle to flow', `${P}.theta`, { num: 1, unit: '°', ph: '90 = square' })}${field('Riprap specific gravity', `${P}.Sg`, { num: 1 })}${field('Pier velocity factor K2', `${P}.K2r`, { num: 1, ph: '0.9 near bank – 1.7 main current at a bend' })}</div></div></div>
    <div class="btns"><button class="btn" data-act="brfind">Find the shortest opening</button></div>
    <div id="brOut">${brOut()}</div></div>`;
}
function bridgeClick(a, btn, i) {
  const B = S.drain.bridge;
  switch (a) {
    case 'braddpt': B.points.push(brPoint()); return true;
    case 'brdelpt': B.points.splice(i, 1); if (!B.points.length) B.points.push(brPoint()); return true;
    case 'brfind': {
      const r = GBR.shortestOpening(B, brCtx());
      if (!r) { B.proposed = 'No opening within the surveyed section keeps the backwater within the limit. Check the discharge and the section, or survey a wider section.'; return true; }
      B.aL = String(r.aL); B.aR = String(r.aR); const lowSoffit = nn(B.soffit) === null || nn(B.soffit) < r.soffit; if (lowSoffit) B.soffit = String(r.soffit);
      B.proposed = `Shortest opening: ${f(r.length, 0)} m, abutments at chainages ${f(r.aL, 1)} and ${f(r.aR, 1)} m (backwater ${f(r.r.gov.h1, 2)} m). Lowest soffit for ${f(r.r.fbReq, 1)} m freeboard: ${f(r.soffit, 2)} m${lowSoffit ? ', now set' : ''}. Arrange the spans and piers to suit, then recheck.`;
      return true; }
    default: return false;
  }
}
function bridgeMethods(meth) { if (R.brHas) meth.add('Bridge waterway: normal stage by Manning conveyance, backwater by Bradley (1978) with the base curves, pier and α2 charts of the Ghana Road Design Guide (2023) section 13.7 (Figures 13.80–13.82), 0.5 m backwater and 1.5 m freeboard criteria, contraction scour (Laursen live-bed and clear-water), HEC-18 pier scour, Froehlich abutment scour and riprap sizing (eqs 13.142–13.160)'); }
function bridgeReport() {
  if (!R.brHas) return '';
  return `<h4>Bridge waterway${S.drain.bridge.title ? `: ${esc(S.drain.bridge.title)}` : ''}</h4>${brDrawing(R.br, true)}${brLegend()}<p>${esc(brVerdict())}</p>${brRows(R.br)}<h4>Scour and protection</h4>${brScour(R.br, true)}`;
}
function bridgeConclusions(con, recs) {
  if (!R.brHas) return; const r = R.br, name = S.drain.bridge.title || 'the bridge';
  con.push(brVerdict());
  if (!r.bwOk) { const s = GBR.shortestOpening(S.drain.bridge, brCtx()); recs.push(`Lengthen the opening of ${name}${s ? ` to at least ${f(s.length, 0)} m (abutments at chainages ${f(s.aL, 1)} and ${f(s.aR, 1)} m)` : ''} so that the backwater is within ${f(r.lim, 2)} m.`); }
  if (r.fbOk === false || r.pressure) recs.push(`Raise the soffit of ${name} to at least ${f(r.minSoffit, 2)} m for ${f(r.fbReq, 1)} m freeboard above the upstream water level.`);
  if (r.overtop) recs.push(`Raise the road at ${name} above the upstream flood level ${f(r.gov.upWL, 2)} m, or design the approaches for overtopping.`);
  const s = r.sc; if (s.ok) {
    if (s.pierLevel !== null) recs.push(`Found the piers of ${name} below ${f(s.pierLevel, 2)} m, the estimated total scour level, or protect them with rock riprap of d50 at least ${f(s.d50pier, 2)} m.`);
    const ab = [s.abLevelL, s.abLevelR].filter((v) => v !== null); if (ab.length) recs.push(`Found the abutments of ${name} below ${f(Math.min(...ab), 2)} m or protect them with rock riprap of d50 at least ${f(s.d50ab, 2)} m on a filter.`);
  }
}
function bridgeText(L) { if (R.brHas) L.push(brVerdict()); }
