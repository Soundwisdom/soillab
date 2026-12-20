/* ---------- Retaining walls and culvert headwalls ----------
   Inlined into the page script by build.js (at the WALLUI marker in app.html). Calculations in wall.js (window.GeoWall).
   The foundation soil can be imported from a borehole; a culvert headwall can be set up from the Drainage tab. */
const GWL = window.GeoWall;
function blankWall() {
  return { kind: 'cantilever', title: '', Hs: '', tb: '0.4', B: '', toe: '', tt: '0.25', ts: '0.3', gc: '24', method: 'rankine', delta: '', gamma: '19', gsat: '20', phi: '30', beta: '0', q: '10', hw: '', Df: '0.8', toeSoil: true, passive: 'none',
    undrained: false, gF: '19', phiF: '30', cF: '0', cuF: '', dbFactor: '0.67', caFactor: '0.5', qa: '', FSslide: '1.5', FSover: '2.0', bh: '0', narrow: null };
}
function normaliseWall(o) {
  const b = blankWall();
  if (!o.wall) { o.wall = b; if (o.isExample) Object.assign(o.wall, window.GeoWall.example()); }
  o.wall = Object.assign(b, o.wall);
}
function computeWall() { R.wall = GWL.analyse(S.wall); R.wallHas = R.wall.ok; }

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
function renderWall() {
  const V = S.wall, P = 'wall', bhs = S.bh.list.map((b, k) => [k, b.id]), cyl = V.kind === 'gravity';
  return `<section class="panel"><div class="sheet"><h2>Wall</h2><p class="sub">Stability of a gravity or cantilever retaining wall, or a culvert headwall, per metre run: earth pressure, sliding, overturning, eccentricity and bearing. Structural design of the stem and base (reinforcement) is not included.</p>
      <div class="fields">${field('Title', `${P}.title`, { wide: true })}${sel(`${P}.kind`, { cantilever: 'Reinforced concrete cantilever', gravity: 'Mass concrete or masonry gravity wall' }, V.kind, 'Wall type', true)}${field('Stem height Hs', `${P}.Hs`, { num: 1, unit: 'm' })}${field('Base thickness', `${P}.tb`, { num: 1, unit: 'm', ph: cyl ? '0 (no slab)' : '0.4' })}
        ${field('Base width B', `${P}.B`, { num: 1, unit: 'm' })}${field('Toe', `${P}.toe`, { num: 1, unit: 'm' })}${field('Stem top', `${P}.tt`, { num: 1, unit: 'm' })}${field('Stem bottom', `${P}.ts`, { num: 1, unit: 'm' })}${field('Unit weight of wall', `${P}.gc`, { num: 1, unit: 'kN/m³', ph: '24 concrete, 22 masonry' })}</div>
      <div class="btns"><button class="btn" data-act="wlprop">Typical proportions for this height</button><button class="btn" data-act="wlnarrow">Find the narrowest base that passes</button>${S.drain && R.drCulv && R.drCulv.ok ? '<button class="btn" data-act="wlhead">Headwall for the culvert on the Drainage tab</button>' : ''}</div></div>
    <div class="sheet"><h2>Backfill and loads</h2><div class="fields">${sel(`${P}.method`, { rankine: 'Rankine on the virtual back (through the heel)', coulomb: 'Coulomb on the wall back (gravity walls)' }, V.method, 'Earth pressure', true)}${V.method === 'coulomb' ? field('Wall friction δ', `${P}.delta`, { num: 1, unit: '°', ph: '2/3 φ′' }) : ''}
        ${field('γ backfill', `${P}.gamma`, { num: 1, unit: 'kN/m³' })}${field('γsat', `${P}.gsat`, { num: 1, unit: 'kN/m³' })}${field("φ′ backfill", `${P}.phi`, { num: 1, unit: '°' })}${field('Backfill slope β', `${P}.beta`, { num: 1, unit: '°' })}${field('Surcharge', `${P}.q`, { num: 1, unit: 'kPa', ph: '10 traffic' })}${field('Water level behind', `${P}.hw`, { num: 1, unit: 'm above base', ph: 'blank: drained' })}</div></div>
    <div class="sheet"><h2>Foundation</h2><div class="fields">${field('Founding depth Df', `${P}.Df`, { num: 1, unit: 'm below front ground' })}${chk(`${P}.undrained`, 'Clay, undrained (cu)')}${field('γ', `${P}.gF`, { num: 1, unit: 'kN/m³' })}${V.undrained === true || V.undrained === 'true' ? field('cu', `${P}.cuF`, { num: 1, unit: 'kPa' }) : `${field("φ′", `${P}.phiF`, { num: 1, unit: '°' })}${field("c′", `${P}.cF`, { num: 1, unit: 'kPa' })}`}
        ${field('Base friction δb / φ′', `${P}.dbFactor`, { num: 1, ph: '0.67 (1.0 cast on the soil)' })}${field('Adhesion ca / c′', `${P}.caFactor`, { num: 1, ph: '0.5' })}${sel(`${P}.passive`, { none: 'Ignored', half: 'Half of Rankine passive', full: 'Full Rankine passive' }, V.passive, 'Passive resistance in front')}${field('Allowable bearing', `${P}.qa`, { num: 1, unit: 'kPa', ph: 'blank: EC7 resistance ÷ 3' })}
        ${field('Required FS sliding', `${P}.FSslide`, { num: 1, ph: '1.5' })}${field('Required FS overturning', `${P}.FSover`, { num: 1, ph: '2.0' })}</div>
      ${bhs.length ? `<div class="btns"><select data-act="set" data-key="wall.bh" aria-label="Borehole">${bhs.map(([k, n]) => `<option value="${k}" ${String(k) === String(V.bh) ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select><button class="btn" data-act="wlimport">Foundation soil from borehole (at Df)</button></div>` : ''}</div>
    <div class="sheet"><h2>Stability</h2><div id="wlOut">${wlOut()}</div><div id="wlSec" style="max-width:640px">${wlSection()}</div></div></section>`;
}
function refreshWall() { const set = (id, h) => { const el = document.getElementById(id); if (el) el.innerHTML = h; }; set('wlOut', wlOut()); set('wlSec', wlSection()); }
function wallClick(a) {
  const V = S.wall;
  switch (a) {
    case 'wlprop': { const H = (nn(V.Hs) ?? 0) + (nn(V.tb) ?? 0); const p = GWL.proportion(V.kind, H); if (!p) { toast('Enter the stem height first.'); return true; } Object.entries(p).forEach(([k, v]) => { V[k] = String(v); }); V.narrow = null; toast('Typical proportions set: check them and refine.'); return true; }
    case 'wlnarrow': { const r = GWL.narrowest(V); V.narrow = r ? `Narrowest base that passes every check: B = ${r.B} m${V.kind === 'gravity' ? '' : ` (toe B/3 = ${f(r.B / 3, 2)} m)`}. The base width has been set to it.` : 'No base up to 15 m passes: improve the foundation, add a shear key, or lower the wall.'; if (r) { V.B = String(r.B); if (V.kind === 'gravity') V.ts = String(r.B); else V.toe = String(+(r.B / 3).toFixed(2)); } return true; }
    case 'wlhead': { const c = R.drCulv.b, H = +(c.D + 0.6).toFixed(2); Object.assign(V, { kind: 'gravity', title: `Headwall, ${S.drain.title || 'culvert'}`, Hs: String(H), tb: '0', toe: '0', B: String(+(0.6 * H).toFixed(2)), tt: '0.3', ts: String(+(0.6 * H).toFixed(2)), method: 'coulomb', q: '10', gc: '22' }); V.narrow = null; toast(`Headwall ${H} m high (culvert ${c.D} m + 0.6 m) set up as a masonry gravity wall.`); return true; }
    case 'wlimport': { const k = Math.min(+V.bh || 0, S.bh.list.length - 1), A = R.bhA[k]; if (!A || !A.strata.length) { toast('That borehole has no strata yet.'); return true; }
      const Df = nn(V.Df) ?? 1, L = A.strata.find((s) => Df >= s.top && Df < s.bottom) || A.strata[A.strata.length - 1], d = L.design, coh = L.kind === 'cohesive';
      V.undrained = coh && d.cu !== null; V.gF = d.gamma ? String(+d.gamma.toFixed(1)) : V.gF; if (d.cu != null) V.cuF = String(+d.cu.toFixed(0)); if (d.phi != null) V.phiF = String(+d.phi.toFixed(1)); V.cF = d.c != null ? String(+d.c.toFixed(0)) : '0';
      toast(`Foundation from ${S.bh.list[k].id} at ${Df} m: ${(L.desc || GF.SOILS[L.soil].label).replace(/\.$/, '')}.`); return true; }
    default: return false;
  }
}
function wallMethods(meth) { if (R.wallHas) meth.add(`Retaining wall: ${R.wall.method === 'coulomb' ? 'Coulomb' : 'Rankine'} earth pressure, sliding, overturning, eccentricity and bearing (BS EN 1997-1 Annex D on the effective width), global factors as in BS 8002 practice`); }
function wallReport(add) { if (R.wallHas) add('Retaining walls', `${wlOut()}${wlSection(true)}`); }
function wallConclusions(con, recs) {
  if (!R.wallHas) return; con.push(wlVerdict());
  const r = R.wall;
  if (!r.pass) recs.push(`Redesign ${S.wall.title || 'the wall'}: widen the base, add a shear key under the base, or improve the foundation, until every stability check passes.`);
  recs.push(`Provide a free-draining backfill behind ${S.wall.title || 'the wall'} with a filter and weepholes (or a drain at the heel) so that water pressure cannot build up; compact the backfill in thin layers with light plant close to the wall.`);
}
function wallText(H, L) { if (R.wallHas) { H('Retaining walls'); L.push(wlVerdict()); } }
