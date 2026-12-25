/* ---------- Retaining walls and culvert headwalls ----------
   Inlined into the page script by build.js (at the WALLUI marker in app.html). Calculations in wall.js (window.GeoWall).
   The foundation soil can be imported from a borehole; a culvert headwall can be set up from the Drainage tab. */
const GWL = window.GeoWall;
function blankWall() {
  return { kind: 'cantilever', title: '', Hs: '', tb: '0.4', B: '', toe: '', tt: '0.25', ts: '0.3', gc: '24', method: 'rankine', delta: '', gamma: '19', gsat: '20', phi: '30', beta: '0', q: '10', hw: '', Df: '0.8', toeSoil: true, passive: 'none',
    undrained: false, gF: '19', phiF: '30', cF: '0', cuF: '', dbFactor: '0.67', caFactor: '0.5', qa: '', FSslide: '1.5', FSover: '2.0', bh: '0', narrow: null,
    code: 'ec2', fck: '30', fcu: '37', fyk: '500', cs: '45', cb: '75', ct: '45', psi2: '0' };
}
function normaliseWall(o) {
  const b = blankWall();
  if (!o.wall) { o.wall = b; if (o.isExample) Object.assign(o.wall, window.GeoWall.example()); }
  o.wall = Object.assign(b, o.wall);
}
function computeWall() { R.wall = GWL.analyse(S.wall); R.wallHas = R.wall.ok; R.wallRc = GWL.design(S.wall); }

function wlSection(small) {
  const r = R.wall; if (!r.ok) return '';
  const W = small ? 520 : 600, x0 = -1, x1 = r.B + 2.2, y0 = -Math.max(0.4, (nn(S.wall.Df) ?? r.tb) - r.tb + 0.3), y1 = r.Hv + 0.6;
  const sc = Math.min((W - 74) / (x1 - x0), (420 - 56) / (y1 - y0)), F = frame({ x: [x0, x0 + (W - 74) / sc], y: [y0, y0 + (Math.max(240, (y1 - y0) * sc + 56) - 56) / sc], xl: 'Distance from the toe (m)', yl: 'Height above the base (m)', w: W, h: Math.max(240, (y1 - y0) * sc + 56), xd: 1, yd: 1 });
  let s = F.open('Wall cross-section, earth pressure and resultant');
  const P = (pts) => path(pts.map(([x, y]) => [F.X(x), F.Y(y)]));
  const top = r.tb + r.Hs, sf = r.ts - r.tt, beta = ((+S.wall.beta || 0) * Math.PI) / 180, fill = (x) => top + Math.max(0, x - (r.toe + r.ts)) * Math.tan(beta);
  // backfill and ground in front
  s += `<path d="${P([[r.toe + r.ts, top], [x1, fill(x1)], [x1, 0], [r.B, 0], [r.B, r.tb], [r.toe + r.ts, r.tb]])}Z" fill="var(--s3)" fill-opacity="0.15"/>`;
  const Df = nn(S.wall.Df) ?? r.tb; if (Df > 0) s += `<path d="${P([[x0, Df], [r.toe + sf, Df], [r.toe + sf, Math.min(Df, r.tb)], [0, Math.min(Df, r.tb)], [0, 0], [x0, 0]])}Z" fill="var(--s3)" fill-opacity="0.15"/>`;
  // wall
  s += `<path d="${P([[0, 0], [r.B, 0], [r.B, r.tb], [r.toe + r.ts, r.tb], [r.toe + r.ts, top], [r.toe + sf, top], [r.toe, r.tb], [0, r.tb]])}Z" fill="var(--ink)" fill-opacity="0.18" stroke="var(--ink)" stroke-width="1.5"/>`;
  // pressure diagram on the virtual back
  const xb = r.method === 'coulomb' ? r.toe + r.ts : r.B, pmax = (r.PaH * 2) / r.Hv, scP = 1.6 / Math.max(pmax, 1);
  s += `<path d="${P([[xb, r.Hv], [xb, 0], [xb + pmax * scP, 0]])}Z" fill="var(--crit)" fill-opacity="0.12" stroke="var(--crit)" stroke-dasharray="4 3"/>`;
  s += `<line x1="${F.X(xb + 1.9)}" y1="${F.Y(r.yP)}" x2="${F.X(xb + 0.15)}" y2="${F.Y(r.yP)}" stroke="var(--crit)" stroke-width="2"/><path d="M${F.X(xb + 0.15) + 7} ${F.Y(r.yP) - 4}L${F.X(xb + 0.15)} ${F.Y(r.yP)}L${F.X(xb + 0.15) + 7} ${F.Y(r.yP) + 4}" fill="none" stroke="var(--crit)" stroke-width="2"/><text x="${F.X(xb + 1.9)}" y="${F.Y(r.yP) - 6}" text-anchor="end" style="font-size:10px;fill:var(--crit)">Pa = ${f(r.PaH, 1)} kN/m</text>`;
  // resultant on the base and the middle third
  s += `<line x1="${F.X(r.B / 3)}" x2="${F.X((2 * r.B) / 3)}" y1="${F.Y(0) + 6}" y2="${F.Y(0) + 6}" stroke="var(--good)" stroke-width="3"/>${dot(F.X(r.xR), F.Y(0), Math.abs(r.e) <= r.B / 6 ? 'var(--good)' : 'var(--crit)', `Resultant ${f(r.xR, 2)} m from the toe, e = ${f(r.e, 3)} m`, 4)}`;
  if (S.wall.hw !== '' && nn(S.wall.hw) !== null) s += `<line x1="${F.X(r.toe + r.ts)}" x2="${F.X(x1)}" y1="${F.Y(nn(S.wall.hw))}" y2="${F.Y(nn(S.wall.hw))}" stroke="var(--s1)" stroke-dasharray="6 3"/>`;
  if (+S.wall.q > 0) for (let k = 0; k <= 4; k++) { const x = r.toe + r.ts + ((x1 - r.toe - r.ts) * k) / 4, y = fill(x); s += `<path d="M${F.X(x)} ${F.Y(y) - 14}L${F.X(x)} ${F.Y(y) - 2}M${F.X(x) - 3} ${F.Y(y) - 7}L${F.X(x)} ${F.Y(y) - 2}L${F.X(x) + 3} ${F.Y(y) - 7}" stroke="var(--crit)" fill="none"/>`; }
  return `${s}${F.close}<p class="sub">Green bar: middle third of the base; dot: point where the resultant cuts the base. Dashed: earth pressure on the ${r.method === 'coulomb' ? 'back of the stem' : 'vertical plane through the heel'}.</p>`;
}
function wlVerdict() {
  const r = R.wall; if (!r.ok) return '';
  return `${S.wall.title || (S.wall.kind === 'gravity' ? 'The gravity wall' : 'The cantilever wall')}, ${f(r.H, 2)} m high on a ${f(r.B, 2)} m base: sliding ${f(r.FSs, 2)}, overturning ${f(r.FSo, 2)}, e = ${f(r.e, 3)} m (B/6 = ${f(r.B / 6, 3)}), bearing ${f(r.qmax, 0)} kPa${r.bearing.mode === 'ultimate' ? ` (factor ${f(r.bearing.F, 1)} on the ultimate)` : ''}. ${r.pass ? 'The wall is stable.' : `The wall fails: ${r.checks.filter((c) => !c.ok).map((c) => c.lbl.toLowerCase().split(' (')[0]).join(', ')}.`}`;
}
function wlOut() {
  const r = R.wall; if (!r.ok) return notes(r.warnings);
  const tiles = `<div class="results">${tile('Ka', f(r.Ka, 3), '', r.method === 'coulomb' ? `Coulomb, δ ${f(r.delta, 1)}°` : `Rankine${r.beta ? `, β ${r.beta}°` : ''}`)}${tile('Thrust', f(r.PaH, 1), 'kN/m', `at ${f(r.yP, 2)} m${r.Pw ? `; water ${f(r.Pw, 1)}` : ''}`)}${r.checks.map((c) => tile(c.lbl.split(' (')[0].replace('Bearing: ultimate / applied on B′', 'Bearing'), f(c.v, c.k === 'e' ? 3 : c.k === 'q' && r.bearing.mode === 'allowable' ? 0 : 2), c.k === 'e' ? 'm' : c.k === 'q' && r.bearing.mode === 'allowable' ? 'kPa' : '', c.lim, !c.ok)).join('')}</div>`;
  const rows = r.parts.map((p) => `<tr><td style="text-align:left">${esc(p.name)}</td><td class="num">${f(p.W, 1)}</td><td class="num">${f(p.x, 2)}</td><td class="num">${f(p.W * p.x, 1)}</td></tr>`).join('');
  const tbl = `<div class="tbl-wrap"><table>${thr(['<Force (per m run)', 'Vertical (kN)', 'Arm from toe (m)', 'Moment (kNm)'])}<tbody>${rows}<tr><td style="text-align:left"><b>Total restoring</b></td><td class="num"><b>${f(r.V, 1)}</b></td><td></td><td class="num"><b>${f(r.MR, 1)}</b></td></tr>
    <tr><td style="text-align:left">Horizontal thrust</td><td class="num">${f(r.PaH, 1)} (horizontal)</td><td class="num">${f(r.yP, 2)} (height)</td><td class="num">${f(r.MO, 1)} (overturning)</td></tr>${r.Pp ? `<tr><td style="text-align:left">Passive resistance in front</td><td class="num">${f(r.Pp, 1)} (horizontal)</td><td></td><td></td></tr>` : ''}</tbody></table></div>`;
  const chk = `<div class="tbl-wrap"><table>${thr(['<Check', 'Value', 'Requirement', ''])}<tbody>${r.checks.map((c) => `<tr><td style="text-align:left">${c.lbl}</td><td class="num">${f(c.v, c.k === 'e' ? 3 : c.k === 'q' && r.bearing.mode === 'allowable' ? 0 : 2)}</td><td class="num">${c.lim}</td><td>${c.ok ? '<span class="pill PASS">PASS</span>' : '<span class="pill FAIL">FAIL</span>'}</td></tr>`).join('')}</tbody></table></div>`;
  return `${tiles}<div class="verdict" style="margin:10px 0">${esc(wlVerdict())}</div>${chk}${tbl}
    <p class="sub">Bearing pressure under the base ${f(r.qmax, 0)} kPa at the toe, ${f(r.qmin, 0)} kPa at the heel (V = ${f(r.Vb, 1)} kN/m including the surcharge on the heel); effective width B′ = B − 2e = ${f(r.Bp, 2)} m${r.bearing.mode === 'ultimate' ? `; ultimate bearing resistance ${f(r.bearing.qult, 0)} kPa (BS EN 1997-1 Annex D with load inclination)` : ''}. Sliding resistance ${r.und ? 'cu B′' : 'V tan(δb) + ca B′'}${r.Pp ? ' + passive' : ''}.</p>${notes(r.warnings)}
    ${S.wall.narrow ? `<p class="note info">${S.wall.narrow}</p>` : ''}`;
}

/* ---------- reinforcement (BS EN 1992-1-1 + UK NA), calculations in GeoWall.design ---------- */
const barTxt = (b) => (b ? `H${b.phi} @ ${b.s}` : '—');
function wlRcVerdict() {
  const d = R.wallRc; if (!d || !d.ok) return '';
  const main = d.loc.filter((l) => l.ch).map((l) => `${l.key} ${barTxt(l.ch)}`).join(', ');
  const ec = d.code !== 'bs8110';
  return `Reinforcement to ${ec ? `BS EN 1992-1-1 (fck ${d.fck}` : `BS 8110-1:1997 (fcu ${d.fcu}`}, fy ${d.fyk} N/mm²): ${main}${d.horiz ? `; stem horizontals ${barTxt(d.horiz)} each face` : ''}. ${d.pass ? `Bending, shear, minimum steel, spacing and cracking pass${d.ld && !d.ld.ok ? `; the stem span/depth ${f(d.ld.act, 1)} exceeds the limit ${f(d.ld.lim, 1)}, so thicken the stem or calculate the deflection` : ', and so does the stem span/depth'}.` : `Not adequate: ${d.fails.length} check${d.fails.length > 1 ? 's' : ''} fail.`}`;
}
function wlRcDrawing(small) {
  const d = R.wallRc; if (!d || !d.ok) return '';
  const r = d.stab, W = small ? 420 : 520, pad = 30, sc = Math.min((W - 2 * pad) / r.B, 300 / (r.tb + r.Hs)), H = (r.tb + r.Hs) * sc + 2 * pad;
  const X = (x) => pad + x * sc, Y = (y) => H - pad - y * sc, top = r.tb + r.Hs, sf = r.ts - r.tt, mm = (v) => v / 1000;
  const L = Object.fromEntries(d.loc.map((l) => [l.key, l]));
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Reinforcement layout">`;
  s += `<path d="${path([[0, 0], [r.B, 0], [r.B, r.tb], [r.toe + r.ts, r.tb], [r.toe + r.ts, top], [r.toe + sf, top], [r.toe, r.tb], [0, r.tb]].map(([x, y]) => [X(x), Y(y)]))}Z" fill="var(--ink)" fill-opacity="0.08" stroke="var(--ink)" stroke-width="1.5"/>`;
  const bar = (pts, col, dash) => `<path d="${path(pts.map(([x, y]) => [X(x), Y(y)]))}" fill="none" stroke="${col}" stroke-width="2.2"${dash ? ' stroke-dasharray="5 3"' : ''}/>`;
  const lab = (x, y, t, anchor = 'start', col = 'var(--ink)') => `<text x="${X(x)}" y="${Y(y)}" text-anchor="${anchor}" style="font-size:10.5px;fill:${col}">${esc(t)}</text>`;
  const cs = mm(d.cs), cb = mm(d.cb), ct = mm(d.ct), xb = r.toe + r.ts - cs;
  if (L.stem && L.stem.ch) { s += bar([[xb, top - cs], [xb, cb + 0.02], [Math.max(cb, r.toe + 0.1), cb + 0.02]], 'var(--crit)');
    if (d.cut) s += `<line x1="${X(xb) - 8}" x2="${X(xb) + 8}" y1="${Y(r.tb + d.cut)}" y2="${Y(r.tb + d.cut)}" stroke="var(--crit)"/>${lab(xb + 0.08, r.tb + d.cut, `half the bars stop ${f(d.cut, 2)} m above the base`, 'start', 'var(--crit)')}`;
    s += lab(r.toe + r.ts + 0.08, r.tb + r.Hs * 0.75, `${barTxt(L.stem.ch)} (back face)`, 'start', 'var(--crit)'); }
  if (d.frontV) s += bar([[r.toe + sf * 0.98 + cs, top - cs], [r.toe + cs, r.tb + 0.05]], 'var(--s1)', true) + lab(r.toe - 0.08, r.tb + r.Hs * 0.35, `${barTxt(d.frontV)} (front face)`, 'end', 'var(--s1)');
  if (L.toe && L.toe.ch) s += `<text x="${X(0)}" y="${Y(0) + 15}" style="font-size:10.5px;fill:var(--crit)">toe ${esc(barTxt(L.toe.ch))} (bottom)</text>`;
  s += bar([[cb, cb], [r.B - cb, cb]], L.toe && L.toe.ch ? 'var(--crit)' : 'var(--s1)', !(L.toe && L.toe.ch));
  s += bar([[cb, r.tb - ct], [r.B - cb, r.tb - ct]], L.heel && L.heel.ch ? 'var(--crit)' : 'var(--s1)', !(L.heel && L.heel.ch));
  if (L.heel && L.heel.ch) s += lab(r.B - 0.05, r.tb + 0.08, `heel ${barTxt(L.heel.ch)} (top)`, 'end', 'var(--crit)');
  return `${s}</svg><p class="sub">Red: main tension bars; blue dashed: nominal and distribution bars (schematic, not to a bar schedule).</p>`;
}
function wlRcOut() {
  const d = R.wallRc;
  if (!d || !d.ok) return notes(d ? d.warnings : []);
  const row = (l) => { const c = l.ch; if (!c) return `<tr><td style="text-align:left">${esc(l.lbl)}</td><td class="num">${f(l.M, 1)}</td><td class="num">${f(l.V, 1)}</td><td colspan="8" style="text-align:left"><span class="pill FAIL">FAIL</span> K &gt; 0.167: thicken</td></tr>`;
    return `<tr><td style="text-align:left">${esc(l.lbl)}<br><span class="unit">${esc(l.face)}; ${esc(l.cmb)}</span></td><td class="num">${f(l.M, 1)}</td><td class="num">${f(l.V, 1)}</td><td class="num">${f(c.fl.d, 0)}</td><td class="num">${f(c.fl.K, 3)}</td><td class="num">${f(c.fl.AsReq, 0)}</td><td class="num">${f(Math.max(c.fl.AsMin, c.fl.AsCrack), 0)}</td><td class="num"><b>${barTxt(c)}</b><br>${f(c.As, 0)}</td><td class="num">${d.code === 'bs8110' ? `${f((l.V * 1000) / (1000 * c.fl.d), 2)} / ${f(c.sh.v, 2)}` : f(c.sh.V, 0)} ${c.shearOk ? '' : '<span class="pill FAIL">FAIL</span>'}</td><td class="num">${f(c.ss, 0)} / ${f(Math.floor(c.sCr), 0)} ${c.crackOk ? '' : '<span class="pill FAIL">FAIL</span>'}</td><td class="num">${barTxt(l.sec)}</td></tr>`; };
  const st = d.loc.find((l) => l.key === 'stem');
  const tiles = `<div class="results">${d.loc.map((l) => tile(l.key[0].toUpperCase() + l.key.slice(1), l.ch ? barTxt(l.ch) : '—', '', l.ch ? `${f(l.ch.As, 0)} mm²/m (needs ${f(l.ch.need, 0)})` : 'thicken', !l.ch || !l.ch.shearOk)).join('')}${d.horiz ? tile('Stem horizontals', barTxt(d.horiz), '', 'each face') : ''}${d.ld ? tile('Stem span/depth', f(d.ld.act, 1), '', `limit ${f(d.ld.lim, 1)} (${d.code === 'bs8110' ? 'Tables 3.9, 3.10' : 'cl. 7.4.2'})`, !d.ld.ok) : ''}</div>`;
  const ec = d.code !== 'bs8110';
  const tbl = `<div class="tbl-wrap"><table>${thr(ec ? ['<Section (per m run)', 'MEd (kNm)', 'VEd (kN)', 'd (mm)', 'K', 'As,req (mm²)', 'As,min (mm²)', 'Bars, As (mm²)', 'VRd,c (kN)', 'σs / s,max (N/mm², mm)', 'Distribution'] : ['<Section (per m run)', 'M (kNm)', 'V (kN)', 'd (mm)', 'K', 'As,req (mm²)', 'As,min (mm²)', 'Bars, As (mm²)', 'v / vc (N/mm²)', 'fs / s,max (N/mm², mm)', 'Distribution'])}<tbody>${d.loc.map(row).join('')}</tbody></table></div>`;
  const more = st && st.ch ? `<p class="sub">Stem front face: ${barTxt(d.frontV)} vertical (with the back face at least 0.002 Ac, cl. 9.6.2(1)); horizontal bars ${barTxt(d.horiz)} each face (at least 25% of the vertical steel or 0.001 Ac in all, cl. 9.6.3(1)). Stem bars: anchorage ${f(st.lbd, 0)} mm (cl. 8.4.3), lap ${f(st.l0, 0)} mm (cl. 8.7.3, α6 = 1.5)${d.cut ? `; half of them may stop ${f(d.cut, 2)} m above the base (moment shifted by al = d, cl. 9.2.1.3, plus the anchorage)` : ''}.${d.loc.filter((l) => l.key !== 'stem' && l.ch).map((l) => ` ${l.key[0].toUpperCase() + l.key.slice(1)} bars: anchorage ${f(l.lbd, 0)} mm${l.key === 'heel' ? ' (top bars, poor bond η1 = 0.7)' : ''} past the face of the stem.`).join('')} Compression faces of the base: ${barTxt(d.loc[1] && d.loc[1].sec)} or more as distribution steel.</p>` : '';
  const moreBs = st && st.ch ? `<p class="sub">Stem front face: ${barTxt(d.frontV)} vertical; horizontal bars ${barTxt(d.horiz)} each face (0.13% bh, Table 3.25). Stem bars: anchorage ${f(st.lbd, 0)} mm (cl. 3.12.8.4, β 0.5), lap ${f(st.l0, 0)} mm${d.cut ? `; half of them may stop ${f(d.cut, 2)} m above the base (extended d or 12φ past the point they are no longer needed, cl. 3.12.9.1)` : ''}.${d.loc.filter((l) => l.key !== 'stem' && l.ch).map((l) => ` ${l.key[0].toUpperCase() + l.key.slice(1)} bars: anchorage ${f(l.lbd, 0)} mm past the face of the stem${l.key === 'heel' ? `, laps ${f(l.l0, 0)} mm (top bars × 1.4, cl. 3.12.8.13)` : ''}.`).join('')} Distribution bars in both directions of the base: at least 0.13% bh.</p>` : '';
  const fl = d.fails.length ? `<ul class="notes">${d.fails.map((x) => `<li class="note">${esc(x)}</li>`).join('')}</ul>` : '';
  const basis = ec ? `<p class="sub">Actions: BS EN 1997-1 DA1, Combination 1 (γG 1.35, γQ 1.5) and Combination 2 (γG 1.0, γQ 1.3, tan φ′/1.25), UK National Annex; the larger effect governs each section. Bending cl. 6.1 (K′ = 0.167, z ≤ 0.95d); minimum steel eq. 9.1N and eq. 7.1; spacing cl. 9.3.1.1(3); crack width 0.3 mm by Table 7.3N with σs from the quasi-permanent load (ψ2 = ${d.psi2}); shear eq. 6.2 without links at the face. Bars B${d.fyk} to BS 4449, notation H (BS 8666).</p>` : `<p class="sub">Loads: BS 8110-1 Table 2.1, earth and water pressure × 1.4, dead load × 1.4 or 1.0, surcharge × 1.6; φ′ unfactored; the larger effect governs each section. Bending cl. 3.4.4.4 (K′ = 0.156, z ≤ 0.95d, 0.87 fy); minimum 0.13% bh (Table 3.25); bar spacing cl. 3.12.11.2 (clear ≤ 3d, 750 mm, and 47 000/fs ≤ 300 mm for h over 250 mm); shear Table 3.8 without links at the face; span/depth Tables 3.9 and 3.10. Bars grade ${d.fyk} to BS 4449, notation H (BS 8666).</p>`;
  return `${tiles}<div class="verdict" style="margin:10px 0">${esc(wlRcVerdict())}</div>${fl}${tbl}${ec ? more : moreBs}${basis}${notes(d.warnings)}`;
}
function renderWall() {
  const V = S.wall, P = 'wall', bhs = S.bh.list.map((b, k) => [k, b.id]), cyl = V.kind === 'gravity';
  return `<section class="panel"><div class="sheet"><h2>Wall</h2><p class="sub">Stability of a gravity or cantilever retaining wall, or a culvert headwall, per metre run: earth pressure, sliding, overturning, eccentricity and bearing. The reinforcement of a cantilever wall is designed in the last section.</p>
      <div class="fields">${field('Title', `${P}.title`, { wide: true })}${sel(`${P}.kind`, { cantilever: 'Reinforced concrete cantilever', gravity: 'Mass concrete or masonry gravity wall' }, V.kind, 'Wall type', true)}${field('Stem height Hs', `${P}.Hs`, { num: 1, unit: 'm' })}${field('Base thickness', `${P}.tb`, { num: 1, unit: 'm', ph: cyl ? '0 (no slab)' : '0.4' })}
        ${field('Base width B', `${P}.B`, { num: 1, unit: 'm' })}${field('Toe', `${P}.toe`, { num: 1, unit: 'm' })}${field('Stem top', `${P}.tt`, { num: 1, unit: 'm' })}${field('Stem bottom', `${P}.ts`, { num: 1, unit: 'm' })}${field('Unit weight of wall', `${P}.gc`, { num: 1, unit: 'kN/m³', ph: '24 concrete, 22 masonry' })}</div>
      <div class="btns"><button class="btn" data-act="wlprop">Typical proportions for this height</button><button class="btn" data-act="wlnarrow">Find the narrowest base that passes</button>${S.drain && R.drCulv && R.drCulv.ok ? '<button class="btn" data-act="wlhead">Headwall for the culvert on the Drainage tab</button><button class="btn" data-act="wlheadrc">Reinforced concrete headwall for the culvert</button>' : ''}</div></div>
    <div class="sheet"><h2>Backfill and loads</h2><div class="fields">${sel(`${P}.method`, { rankine: 'Rankine on the virtual back (through the heel)', coulomb: 'Coulomb on the wall back (gravity walls)' }, V.method, 'Earth pressure', true)}${V.method === 'coulomb' ? field('Wall friction δ', `${P}.delta`, { num: 1, unit: '°', ph: '2/3 φ′' }) : ''}
        ${field('γ backfill', `${P}.gamma`, { num: 1, unit: 'kN/m³' })}${field('γsat', `${P}.gsat`, { num: 1, unit: 'kN/m³' })}${field("φ′ backfill", `${P}.phi`, { num: 1, unit: '°' })}${field('Backfill slope β', `${P}.beta`, { num: 1, unit: '°' })}${field('Surcharge', `${P}.q`, { num: 1, unit: 'kPa', ph: '10 traffic' })}${field('Water level behind', `${P}.hw`, { num: 1, unit: 'm above base', ph: 'blank: drained' })}</div></div>
    <div class="sheet"><h2>Foundation</h2><div class="fields">${field('Founding depth Df', `${P}.Df`, { num: 1, unit: 'm below front ground' })}${chk(`${P}.undrained`, 'Clay, undrained (cu)')}${field('γ', `${P}.gF`, { num: 1, unit: 'kN/m³' })}${V.undrained === true || V.undrained === 'true' ? field('cu', `${P}.cuF`, { num: 1, unit: 'kPa' }) : `${field("φ′", `${P}.phiF`, { num: 1, unit: '°' })}${field("c′", `${P}.cF`, { num: 1, unit: 'kPa' })}`}
        ${field('Base friction δb / φ′', `${P}.dbFactor`, { num: 1, ph: '0.67 (1.0 cast on the soil)' })}${field('Adhesion ca / c′', `${P}.caFactor`, { num: 1, ph: '0.5' })}${sel(`${P}.passive`, { none: 'Ignored', half: 'Half of Rankine passive', full: 'Full Rankine passive' }, V.passive, 'Passive resistance in front')}${field('Allowable bearing', `${P}.qa`, { num: 1, unit: 'kPa', ph: 'blank: EC7 resistance ÷ 3' })}
        ${field('Required FS sliding', `${P}.FSslide`, { num: 1, ph: '1.5' })}${field('Required FS overturning', `${P}.FSover`, { num: 1, ph: '2.0' })}</div>
      ${bhs.length ? `<div class="btns"><select data-act="set" data-key="wall.bh" aria-label="Borehole">${bhs.map(([k, n]) => `<option value="${k}" ${String(k) === String(V.bh) ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select><button class="btn" data-act="wlimport">Foundation soil from borehole (at Df)</button></div>` : ''}</div>
    <div class="sheet"><h2>Stability</h2><div id="wlOut">${wlOut()}</div><div id="wlSec" style="max-width:640px">${wlSection()}</div></div>
    <div class="sheet"><h2>Reinforcement</h2><p class="sub">Steel areas, bar sizes and spacing for a reinforced concrete cantilever wall that passes its stability checks, per metre run, to Eurocode 2 (BS EN 1992-1-1:2004 and the UK National Annex) or BS 8110-1:1997, as the job requires. Covers to BS 8500-1 (or BS 8110 Tables 3.3–3.4) for the exposure (earth faces of road walls are often XC2 or XD for de-icing salts or sulfate ground).</p>
      <div class="fields">${sel(`${P}.code`, { ec2: 'Eurocode 2: BS EN 1992-1-1 + UK NA', bs8110: 'BS 8110-1:1997' }, V.code, 'Design code', true)}${V.code === 'bs8110' ? field('Concrete fcu (cube)', `${P}.fcu`, { num: 1, unit: 'N/mm²', ph: '37 (C30/37)' }) : field('Concrete fck', `${P}.fck`, { num: 1, unit: 'N/mm²', ph: '30 (C30/37)' })}${field('Steel fy', `${P}.fyk`, { num: 1, unit: 'N/mm²', ph: '500' })}${field('Cover, stem', `${P}.cs`, { num: 1, unit: 'mm', ph: '45' })}${field('Cover, base bottom', `${P}.cb`, { num: 1, unit: 'mm', ph: '75 on soil, 50 on blinding' })}${field('Cover, base top', `${P}.ct`, { num: 1, unit: 'mm', ph: '45' })}${V.code === 'bs8110' ? '' : field('ψ2 for the surcharge', `${P}.psi2`, { num: 1, ph: '0 traffic' })}</div>
      <div id="wlRc">${wlRcOut()}</div><div id="wlRcSec" style="max-width:560px">${wlRcDrawing()}</div></div></section>`;
}
function refreshWall() { const set = (id, h) => { const el = document.getElementById(id); if (el) el.innerHTML = h; }; set('wlOut', wlOut()); set('wlSec', wlSection()); set('wlRc', wlRcOut()); set('wlRcSec', wlRcDrawing()); }
function wallClick(a) {
  const V = S.wall;
  switch (a) {
    case 'wlprop': { const H = (nn(V.Hs) ?? 0) + (nn(V.tb) ?? 0); const p = GWL.proportion(V.kind, H); if (!p) { toast('Enter the stem height first.'); return true; } Object.entries(p).forEach(([k, v]) => { V[k] = String(v); }); V.narrow = null; toast('Typical proportions set: check them and refine.'); return true; }
    case 'wlnarrow': { const r = GWL.narrowest(V); V.narrow = r ? `Narrowest base that passes every check: B = ${r.B} m${V.kind === 'gravity' ? '' : ` (toe B/3 = ${f(r.B / 3, 2)} m)`}. The base width has been set to it.` : 'No base up to 15 m passes: improve the foundation, add a shear key, or lower the wall.'; if (r) { V.B = String(r.B); if (V.kind === 'gravity') V.ts = String(r.B); else V.toe = String(+(r.B / 3).toFixed(2)); } return true; }
    case 'wlhead': { const c = R.drCulv.b, H = +(c.D + 0.6).toFixed(2); Object.assign(V, { kind: 'gravity', title: `Headwall, ${S.drain.title || 'culvert'}`, Hs: String(H), tb: '0', toe: '0', B: String(+(0.6 * H).toFixed(2)), tt: '0.3', ts: String(+(0.6 * H).toFixed(2)), method: 'coulomb', q: '10', gc: '22' }); V.narrow = null; toast(`Headwall ${H} m high (culvert ${c.D} m + 0.6 m) set up as a masonry gravity wall.`); return true; }
    case 'wlheadrc': { const c = R.drCulv.b, H = +(c.D + 0.6).toFixed(2), B = +Math.max(1, 0.6 * H).toFixed(2); Object.assign(V, { kind: 'cantilever', title: `Headwall, ${S.drain.title || 'culvert'} (reinforced concrete)`, Hs: String(+(H - 0.3).toFixed(2)), tb: '0.3', B: String(B), toe: String(+(B / 3).toFixed(2)), tt: '0.2', ts: '0.25', method: 'rankine', q: '10', gc: '24' }); V.narrow = null; toast(`Headwall ${H} m high (culvert ${c.D} m + 0.6 m) set up as a reinforced concrete cantilever.`); return true; }
    case 'wlimport': { const k = Math.min(+V.bh || 0, S.bh.list.length - 1), A = R.bhA[k]; if (!A || !A.strata.length) { toast('That borehole has no strata yet.'); return true; }
      const Df = nn(V.Df) ?? 1, L = A.strata.find((s) => Df >= s.top && Df < s.bottom) || A.strata[A.strata.length - 1], d = L.design, coh = L.kind === 'cohesive';
      V.undrained = coh && d.cu !== null; V.gF = d.gamma ? String(+d.gamma.toFixed(1)) : V.gF; if (d.cu != null) V.cuF = String(+d.cu.toFixed(0)); if (d.phi != null) V.phiF = String(+d.phi.toFixed(1)); V.cF = d.c != null ? String(+d.c.toFixed(0)) : '0';
      toast(`Foundation from ${S.bh.list[k].id} at ${Df} m: ${(L.desc || GF.SOILS[L.soil].label).replace(/\.$/, '')}.`); return true; }
    default: return false;
  }
}
function wallMethods(meth) { if (R.wallHas) meth.add(`Retaining wall: ${R.wall.method === 'coulomb' ? 'Coulomb' : 'Rankine'} earth pressure, sliding, overturning, eccentricity and bearing (BS EN 1997-1 Annex D on the effective width), global factors as in BS 8002 practice`);
  if (R.wallRc && R.wallRc.ok) meth.add(R.wallRc.code === 'bs8110' ? 'Retaining wall reinforcement: BS 8110-1:1997 (loads Table 2.1, bending cl. 3.4.4.4, shear Table 3.8, minimum steel Table 3.25, bar spacing cl. 3.12.11.2, span/depth Tables 3.9–3.10, anchorage and laps cl. 3.12.8)' : 'Retaining wall reinforcement: BS EN 1992-1-1:2004 and UK National Annex (bending cl. 6.1, shear cl. 6.2.2, minimum steel cl. 9.2.1.1 and 7.3.2, cracking Table 7.3N, span/depth cl. 7.4.2, anchorage and laps cl. 8.4, 8.7), actions by BS EN 1997-1 Design Approach 1'); }
function wallReport(add) { if (R.wallHas) add('Retaining walls', `${wlOut()}${wlSection(true)}${R.wallRc && R.wallRc.ok ? `<h3>Reinforcement</h3>${wlRcOut()}${wlRcDrawing(true)}` : ''}`); }
function wallConclusions(con, recs) {
  if (!R.wallHas) return; con.push(wlVerdict());
  const r = R.wall;
  if (!r.pass) recs.push(`Redesign ${S.wall.title || 'the wall'}: widen the base, add a shear key under the base, or improve the foundation, until every stability check passes.`);
  const d = R.wallRc; if (d && d.ok) { con.push(wlRcVerdict()); if (!d.pass) recs.push(`Thicken the failing sections of ${S.wall.title || 'the wall'} or raise the concrete class until the reinforcement checks pass: ${d.fails.join(' ')}`); }
  recs.push(`Provide a free-draining backfill behind ${S.wall.title || 'the wall'} with a filter and weepholes (or a drain at the heel) so that water pressure cannot build up; compact the backfill in thin layers with light plant close to the wall.`);
}
function wallText(H, L) { if (R.wallHas) { H('Retaining walls'); L.push(wlVerdict()); if (R.wallRc && R.wallRc.ok) L.push(wlRcVerdict()); } }
