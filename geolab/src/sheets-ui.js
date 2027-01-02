/* ---------- printable blank data sheets for site and laboratory ----------
   Inlined into the page script by build.js (at the SHEETSUI marker in app.html). Each sheet is plain HTML in #sheetDoc,
   which is the only thing shown when it is printed (A4 portrait, black on white, large writing spaces). */
const BS_ = (n) => Array.from({ length: n }, () => '');
const shCell = (w) => `<td${w ? ` style="width:${w}"` : ''}></td>`;
function shRows(cols, n, first) { return BS_(n).map((_, i) => `<tr>${first ? `<td class="lab">${first[i] ?? ''}</td>` : ''}${BS_(cols).map(() => '<td></td>').join('')}</tr>`).join(''); }
function shHead(title, std, fill, extra) {
  const p = fill ? S.project : {}, v = (k) => esc(p[k] || '');
  const cells = [['Project', v('name')], ['Client', v('client')], ['Sample ID', v('sampleId')], ['Location / chainage', v('location')], ['Depth (m)', v('depth')], ['Date', ''], ['Tested by', v('testedBy')], ['Checked by', v('checkedBy')], ...(extra || [])];
  return `<header><div class="t">${esc(title)}</div><div class="s">${esc(std)}</div></header>
    <table class="hd"><tbody>${cells.reduce((rows, c, i) => { if (i % 2 === 0) rows.push([]); rows[rows.length - 1].push(c); return rows; }, []).map((r) => `<tr>${r.map(([k, val]) => `<th>${k}</th><td>${val}</td>`).join('')}${r.length < 2 ? '<th></th><td></td>' : ''}</tr>`).join('')}</tbody></table>`;
}
const shFoot = () => `<div class="notesbox"><b>Remarks</b></div><footer>GeoLab blank data sheet · enter the readings in GeoLab on the matching tab · page printed ${esc(new Date().toLocaleDateString())}</footer>`;
const SHEETS = {
  grading: ['Particle size distribution (sieving)', 'BS 1377-2:1990 cl. 9 / ASTM D6913', (fill) => {
    const sizes = G.SIEVE_SETS.BS.sizes;
    return `${shHead('Particle size distribution — sieve analysis', 'BS 1377-2:1990 clause 9 (wet sieving) / ASTM D6913', fill)}
      <table class="g kv"><tbody><tr><th>Total dry mass before washing (g)</th><td></td><th>Dry mass after washing (g)</th><td></td></tr><tr><th>Container no.</th><td></td><th>Method (wet / dry)</th><td></td></tr></tbody></table>
      <table class="g"><thead><tr><th>Sieve (mm)</th><th>Mass retained (g)</th><th>Cumulative retained (g)</th><th>% retained</th><th>% passing</th></tr></thead><tbody>${shRows(4, sizes.length + 1, [...sizes.map((s) => (s === 0.063 ? '0.063 (63 µm)' : s)), 'Pan'])}</tbody></table>${shFoot()}`; }],
  gradingGha: ['Sieving in two parts, GHA', 'GHA S7', (fill) => { const sizes = G.SIEVE_SETS.GHA.sizes, over = sizes.filter((s) => s >= 19), under = sizes.filter((s) => s < 19);
    return `${shHead('Particle size distribution — sieving in two parts', 'GHA Standard Methods of Test for Soils (1996), S7', fill)}
      <h3>1. Whole sample, air-dry, over the 19 mm sieve</h3><table class="g"><thead><tr><th>Sieve (mm)</th><th>Retained, air-dry (g)</th><th>Notes</th></tr></thead><tbody>${shRows(2, over.length, over)}</tbody></table>
      <table class="g kv"><tbody><tr><th>All soil passing 19 mm, air-dry (g)</th><td></td><th>Part taken for washing, air-dry (g)</th><td></td></tr></tbody></table>
      <table class="g"><thead><tr><th>Moisture, air-dry</th><th>Tin no.</th><th>Tin (g)</th><th>Tin + air-dry (g)</th><th>Tin + oven-dry (g)</th><th>Moisture (%)</th></tr></thead><tbody>${shRows(5, 2, ['Stone over 19 mm', 'Soil passing 19 mm'])}</tbody></table>
      <h3>2. Part washed on 0.075 mm, oven-dried and sieved</h3><table class="g"><thead><tr><th>Sieve (mm)</th><th>Retained, oven-dry (g)</th><th>Notes</th></tr></thead><tbody>${shRows(2, under.length + 1, [...under, 'Pan'])}</tbody></table>${shFoot()}`; }],
  limits: ['Atterberg limits and linear shrinkage', 'BS 1377-2:1990 cl. 4, 5, 6 / ASTM D4318', (fill) => `${shHead('Liquid limit, plastic limit and linear shrinkage', 'BS 1377-2:1990 clauses 4.3 (cone), 4.5 (cup), 5, 6.5', fill)}
      <h3>Liquid limit — cone penetrometer (penetration, mm) or Casagrande cup (blows)</h3>
      <table class="g"><thead><tr><th></th><th>Test 1</th><th>Test 2</th><th>Test 3</th><th>Test 4</th><th>Test 5</th></tr></thead><tbody>${shRows(5, 8, ['Penetration 1 (mm) / blows', 'Penetration 2 (mm)', 'Mean penetration (mm)', 'Tin no.', 'Tin (g)', 'Tin + wet soil (g)', 'Tin + dry soil (g)', 'Moisture content (%)'])}</tbody></table>
      <h3>Plastic limit</h3><table class="g"><thead><tr><th></th><th>Tin 1</th><th>Tin 2</th><th>Tin 3</th></tr></thead><tbody>${shRows(3, 5, ['Tin no.', 'Tin (g)', 'Tin + wet soil (g)', 'Tin + dry soil (g)', 'Moisture content (%)'])}</tbody></table>
      <h3>Linear shrinkage</h3><table class="g kv"><tbody><tr><th>Mould length L0 (mm): 140 BS, 150 GHA</th><td></td><th>Length after drying LD (mm)</th><td></td><th>LS = (1 − LD/L0) × 100 (%)</th><td></td></tr></tbody></table>
      <table class="g kv"><tbody><tr><th>Preparation (natural / air dried)</th><td></td><th>% passing 425 µm</th><td></td><th>Non-plastic?</th><td></td></tr></tbody></table>${shFoot()}`],
  compaction: ['Compaction (MDD and OMC)', 'BS 1377-4:1990 cl. 3 / AASHTO T 180', (fill) => `${shHead('Compaction — dry density / moisture content relationship', 'BS 1377-4:1990 clause 3 / AASHTO T 99, T 180 / GHA', fill, [['Method (rammer, layers, blows)', ''], ['Mould mass (g) / volume (cm³)', '']])}
      <table class="g"><thead><tr><th></th><th>Point 1</th><th>Point 2</th><th>Point 3</th><th>Point 4</th><th>Point 5</th><th>Point 6</th></tr></thead><tbody>${shRows(6, 11, ['Water added (ml)', 'Mould + wet soil (g)', 'Wet soil (g)', 'Bulk density (Mg/m³)', 'Tin no.', 'Tin (g)', 'Tin + wet soil (g)', 'Tin + dry soil (g)', 'Moisture content (%)', 'Dry density (Mg/m³)', 'Notes'])}</tbody></table>
      <table class="g kv"><tbody><tr><th>Particle density Gs</th><td></td><th>% retained on 20 mm (replaced?)</th><td></td></tr><tr><th>Stone over 19 mm (% of dry mass)</th><td></td><th>Stone: bulk SG (oven-dry) / absorption (%)</th><td></td></tr></tbody></table>${shFoot()}`],
  compactionS4: ['Compaction by vibrating hammer, GHA', 'GHA S4', (fill) => `${shHead('Compaction — vibrating hammer', 'GHA Standard Methods of Test for Soils (1996), S4', fill, [['Retained on 37.5 mm (% of dry mass)', ''], ['Mould and collar mass (g)', ''], ['Calibration: water to fill mould (g)', ''], ['Calibration: height (mm) / water temp. (°C)', '']])}
      <table class="g"><thead><tr><th></th>${[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `<th>${n}</th>`).join('')}</tr></thead><tbody>${shRows(8, 13, ['Water added (%)', 'Mould + collar + wet soil (g)', 'Depth below collar 1 (mm)', 'Depth 2 (mm)', 'Depth 3 (mm)', 'Depth 4 (mm)', 'Specimen height (mm)', 'Tin no.', 'Tin (g)', 'Tin + wet soil (g)', 'Tin + dry soil (g)', 'Moisture content (%)', 'Dry density (Mg/m³)'])}</tbody></table>
      <p class="hint">Three layers, 60 seconds each, 300 to 400 N downward. Specimens 117 to 123 mm high. Points 6 to 8 are all at the optimum moisture content.</p>${shFoot()}`],
  hydS9: ['Hydrometer (three readings), GHA', 'GHA S9', (fill) => `${shHead('Grain size of soil fines by hydrometer', 'GHA Standard Methods of Test for Soils (1996), S9', fill, [['Hydrometer no.', ''], ['Cylinder no.', '']])}
      <table class="g"><thead><tr><th></th><th>Test 1</th><th>Test 2</th><th>Test 3</th></tr></thead><tbody>${shRows(3, 7, ['Sample no.', 'Dry soil passing 0.425 mm used (g), 100 or 50', '1-hour reading', 'Temperature at 1 hour (°C)', '18-second reading', '40-second reading', 'Remarks (flocculation)'])}</tbody></table>
      <p class="hint">Keep the cylinder at 20 °C. Take the 1-hour reading first, then shake again and read at 18 and 40 seconds. Read to the nearest 0.5.</p>${shFoot()}`],
  cbr: ['CBR (laboratory)', 'BS 1377-4:1990 cl. 7 / AASHTO T 193', (fill) => {
    const pens = [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3, 3.25, 3.5, 3.75, 4, 4.25, 4.5, 4.75, 5, 5.5, 6, 6.5, 7, 7.5]; // BS 1377-4 cl. 7.4.3 readings
    return `${shHead('California Bearing Ratio', 'BS 1377-4:1990 clause 7 / AASHTO T 193 / GHA', fill, [['Load ring no. / factor', ''], ['Soaked? days / swell (mm)', '']])}
      <table class="g small"><thead><tr><th>Specimen</th><th colspan="2">A</th><th colspan="2">B</th><th colspan="2">C</th></tr></thead><tbody>${shRows(6, 6, ['Blows / layers', 'Mould + wet soil (g)', 'Mould (g)', 'Moisture: tin / wet / dry (g)', 'Moisture content (%)', 'Dry density (Mg/m³)'])}</tbody></table>
      <table class="g small"><thead><tr><th rowspan="2">Penetration (mm)</th><th colspan="2">Specimen A</th><th colspan="2">Specimen B</th><th colspan="2">Specimen C</th></tr><tr><th>Top</th><th>Bottom</th><th>Top</th><th>Bottom</th><th>Top</th><th>Bottom</th></tr></thead><tbody>${shRows(6, pens.length, pens)}</tbody></table>${shFoot()}`; }],
  fd: ['Field density (sand replacement)', 'BS 1377-9:1990 cl. 2.2 / AASHTO T 191', (fill) => `${shHead('In-situ density — sand replacement', 'BS 1377-9:1990 clause 2.2 (small pouring cylinder) / 2.3 (large)', fill, [['Layer and specified density', ''], ['Sand batch / bulk density (Mg/m³)', '']])}
      <table class="g"><thead><tr><th></th><th>Test 1</th><th>Test 2</th><th>Test 3</th><th>Test 4</th></tr></thead><tbody>${shRows(4, 16, ['Test no. / chainage / offset', 'Layer depth (mm)', 'Cylinder + sand before (g)', 'Cylinder + sand after (g)', 'Sand in cone (g)', 'Sand in hole (g)', 'Volume of hole (cm³)', 'Wet soil from hole (g)', 'Bulk density (Mg/m³)', 'Tin no.', 'Tin (g)', 'Tin + wet soil (g)', 'Tin + dry soil (g)', 'Moisture content (%)', 'Dry density (Mg/m³)', 'Relative compaction (% MDD)'])}</tbody></table>${shFoot()}`],
  fdRing: ['Field density (funnel and ring), GHA', 'GHA S5', (fill) => `${shHead('In-situ density — sand replacement with funnel and ring', 'GHA Standard Methods of Test for Soils (1996), S5', fill, [['Layer and specified density', ''], ['Sand batch / bulk density (Mg/m³)', '']])}
      <table class="g"><thead><tr><th></th><th>Test 1</th><th>Test 2</th><th>Test 3</th><th>Test 4</th></tr></thead><tbody>${shRows(4, 17, ['Test no. / chainage / offset', 'Hole depth (mm), 100 to 150', '1st pour: small container before (g)', '1st pour: after filling funnel + ring (g)', '2nd pour: large container before (g)', '2nd pour: after funnel, ring + hole (g)', 'Sand in hole = 2nd − 1st pour (g)', 'Volume of hole (cm³)', 'Wet soil from hole (g)', 'Bulk density (Mg/m³)', 'Tin no.', 'Tin (g)', 'Tin + wet soil (g)', 'Tin + dry soil (g)', 'Moisture content (%)', 'Dry density (Mg/m³)', 'Relative compaction (% MDD)'])}</tbody></table>${shFoot()}`],
  dcp: ['DCP test', 'TRL ORN 8 / ASTM D6951', (fill) => `${shHead('Dynamic Cone Penetrometer', 'TRL Overseas Road Note 8 / ASTM D6951 (8 kg hammer, 575 mm drop, 60° cone)', fill, [['Road / lane / wheelpath', ''], ['Weather, surface, notes', '']])}
      <table class="g dcp"><thead><tr><th colspan="3">Point …… ch. ……… offset ……</th><th colspan="3">Point …… ch. ……… offset ……</th><th colspan="3">Point …… ch. ……… offset ……</th></tr><tr><th>Blows</th><th>Total blows</th><th>Reading (mm)</th><th>Blows</th><th>Total blows</th><th>Reading (mm)</th><th>Blows</th><th>Total blows</th><th>Reading (mm)</th></tr></thead><tbody>${shRows(9, 25)}</tbody></table>
      <p class="hint">Write the zero reading on the first line. Record a reading after every 1, 2 or 5 blows, more often in soft layers.</p>${shFoot()}`],
  bh: ['Borehole log', 'BS 5930:2015', (fill) => `${shHead('Borehole / trial pit record', 'BS 5930:2015 descriptions; SPT to BS EN ISO 22476-3', fill, [['Borehole no. / coordinates', ''], ['Ground level / method / diameter', '']])}
      <table class="g"><thead><tr><th>From (m)</th><th>To (m)</th><th style="width:38%">Description (BS 5930: consistency/density, colour, minor and main soil type, geology)</th><th>Sample no. / type / depth</th><th>SPT blows 6 × 75 mm</th><th>N</th><th>Water</th></tr></thead><tbody>${shRows(7, 20)}</tbody></table>
      <table class="g kv"><tbody><tr><th>Water struck (m)</th><td></td><th>Water after 20 min (m)</th><td></td><th>Hammer energy ratio</th><td></td></tr></tbody></table>${shFoot()}`],
  site: ['Culvert site record', 'Ghana Road Design Guide (2023) Chapter 13', (fill) => `${shHead('Culvert and drainage site record', 'For the Drainage tab: coordinates, existing structure and catchment notes', fill, [['Road / section', ''], ['GPS used / accuracy', '']])}
      <table class="g"><thead><tr><th>Site no.</th><th>Chainage</th><th>Latitude</th><th>Longitude</th><th>Existing structure, size, condition</th><th>Flood marks, debris, scour, land use upstream</th><th>Photos</th></tr></thead><tbody>${shRows(7, 12)}</tbody></table>
      <p class="hint">Latitude and longitude in decimal degrees (6.68850, −1.62440) or degrees, minutes and seconds with N and W. Stand at the culvert outlet or the stream bed at the road.</p>${shFoot()}`],
};
function sheetsSection() {
  return `<div class="sheet"><h2>Blank data sheets</h2><p class="sub">Print paper forms for the laboratory and site. Fill them by hand, then type the readings in on the matching tab. Each prints on one A4 page.</p>
    <div class="fields">${chk('ui.sheetFill', 'Fill in the project and sample details from the Sample tab')}</div>
    <div class="btns">${Object.entries(SHEETS).map(([k, v]) => `<button class="btn" data-act="printsheet" data-k="${k}">${esc(v[0])}</button>`).join('')}</div></div>`;
}
function printSheet(k) {
  const s = SHEETS[k]; if (!s) return; let el = document.getElementById('sheetDoc'); if (!el) { el = document.createElement('div'); el.id = 'sheetDoc'; document.body.appendChild(el); }
  el.innerHTML = s[2](!!S.ui.sheetFill); document.body.classList.add('print-sheet');
  const done = () => { document.body.classList.remove('print-sheet'); el.innerHTML = ''; window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  try { window.print(); } catch (_) { done(); toast('Printing is not available here.'); }
}
