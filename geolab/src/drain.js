/* GeoLab drainage hydrology and culvert hydraulics. No DOM; used by the page and the tests.
     Source:   Ghana Road Design Guide (2023), Chapter 13 and Appendix C.
     Floods:   design and check storm frequencies by structure and design class, Table 13.2; Rational method
               Q = C I A / 3.6 (A in km², up to 1 km²) and the Modified Rational method with ARF = 1 − 0.04 t^(−1/3) A^(1/2)
               (eqs 13.3–13.5); weighted runoff coefficient (eq. 13.6, Tables 13.4–13.6); time of concentration by
               Kirpich, Tc = 0.0195 L^0.77 / S^0.385 minutes (eq. 13.15); rainfall intensity from the Appendix C station
               tables, I(Tc, Tr) = I(0.4 h, Tr) / (Tc + 0.6)^0.96 (Tc in hours).
     Side drains: Manning at normal depth, flow built up along the drain from the Appendix C intensity at the inlet plus travel time;
               side ditch frequency Table 13.2; unlined velocity limits Table 13.52; GSSRB 2007 Table 8.4 turn-outs, cl. 8.21 scour checks;
               standard U-drain and rectangular storm drain sections 0.6 × 0.6 m to 3.0 × 2.0 m (the owner's current practice).
     Culverts: outlet control H = (1 + ke + 19.6 n² L / R^1.33) V²/2g, HW = H + ho − L So, ho = TW when TW > D, else the
               greater of TW and (dc + D)/2 (eqs 13.96–13.99), entrance losses Table 13.49; inlet control by the FHWA
               HDS-5 (2012) inlet control equations that underlie the nomographs the Guide uses (unsubmerged form 1 and
               submerged form, SI with Ku = 1.811, interpolated between Q/AD^0.5 = 3.5 and 4.0); allowable HW/D 1.5
               (cl. 13.6.12.2); minimum sizes cl. 13.6.8; outlet end treatment Table 13.51; channel velocities Table 13.52. */
(function (root) {
  'use strict';
  const num = (v) => { if (v === '' || v === null || v === undefined) return null; const x = +v; return Number.isFinite(x) ? x : null; };
  const G = 9.81;

  /* ---------- rainfall: Appendix C, intensity (mm/h) for 0.4 h at return periods 5–100 years ---------- */
  const RETURN = [5, 10, 15, 20, 25, 50, 75, 100];
  const STATIONS = {
    'Abetifi': [83.59, 95.59, 101.9, 107.31, 110.92, 122.64, 129.85, 134.36],
    'Accra': [103.7, 128.95, 146.08, 158.71, 169.53, 206.5, 231.75, 250.69],
    'Ada Foah': [106.41, 128.05, 140.67, 149.69, 156.9, 181.25, 195.68, 206.5],
    'Adidome': [88.28, 103.7, 112.72, 119.03, 123.54, 138.87, 146.99, 153.3],
    'Agona Nkwanta': [138.87, 170.43, 189.37, 202.89, 212.81, 246.18, 266.02, 280.44],
    'Akatsi': [81.79, 92.88, 99.19, 103.7, 107.31, 117.23, 122.64, 126.25],
    'Akim Oda': [66.82, 91.08, 96.49, 100.09, 103.7, 112.72, 118.13, 121.74],
    'Akosombo': [86.84, 95.59, 100.09, 102.8, 105.5, 112.72, 116.33, 119.03],
    'Akuse': [89.72, 99.19, 104.6, 108.21, 110.92, 119.03, 123.54, 127.15],
    'Apam': [108.21, 137.97, 156.9, 171.33, 183.06, 222.73, 247.98, 267.82],
    'Asamankese': [135.26, 165.02, 182.15, 193.88, 202.89, 230.85, 247.98, 258.8],
    'Asankragua': [87.74, 102.8, 111.82, 118.13, 122.64, 137.07, 145.18, 151.49],
    'Asante Bekwai': [91.08, 106.41, 115.42, 121.74, 127.15, 142.48, 151.49, 157.81],
    'Asante Mampong': [95.59, 106.41, 111.82, 116.33, 118.13, 126.25, 129.85, 132.56],
    'Asesewa': [96.49, 113.62, 123.54, 129.85, 135.26, 150.59, 159.61, 166.82],
    'Assin Fosu': [94.68, 108.21, 115.42, 120.83, 124.44, 136.16, 143.38, 147.89],
    'Asutsuare': [86.57, 105.5, 116.33, 124.44, 129.85, 146.99, 156.9, 164.12],
    'Atebubu': [106.41, 128.05, 141.57, 150.59, 158.71, 183.96, 199.29, 211.01],
    'Axim': [150.59, 170.43, 181.25, 188.47, 193.88, 211.01, 220.93, 228.14],
    'Babile': [80.17, 91.08, 97.39, 101.9, 104.6, 115.42, 120.83, 125.34],
    'Bechem': [92.88, 106.41, 114.52, 119.93, 124.44, 137.07, 145.18, 150.59],
    'Benso': [105.5, 118.13, 124.44, 128.95, 132.56, 141.57, 146.99, 149.69],
    'Berekum': [76.02, 82.87, 86.48, 88.82, 90.18, 95.59, 98.29, 100.09],
    'Bimbila': [91.08, 106.41, 115.42, 120.83, 126.25, 140.67, 148.79, 154.2],
    'Bole': [85.4, 97.39, 104.6, 109.11, 112.72, 123.54, 129.85, 133.46],
    'Damango': [75.12, 86.12, 93.78, 99.19, 103.7, 119.93, 130.75, 139.77],
    'Duayaw Nkwanta': [73.85, 82.87, 88.01, 91.98, 94.68, 102.8, 107.31, 110.92],
    'Dunkwa on Offin': [92.88, 104.6, 110.92, 116.33, 119.93, 130.75, 137.07, 141.57],
    'Enchi': [93.78, 103.7, 108.21, 111.82, 113.62, 119.93, 122.64, 125.34],
    'Gambaga': [76.56, 88.91, 95.59, 100.09, 102.8, 112.72, 117.23, 120.83],
    'Half Assini': [162.32, 191.17, 207.4, 219.13, 227.24, 254.29, 268.72, 279.54],
    'Ho': [90.18, 103.7, 111.82, 117.23, 121.74, 136.16, 145.18, 151.49],
    'Kete Krachi': [109.11, 125.34, 134.36, 140.67, 145.18, 160.51, 168.63, 174.04],
    'Kibi': [83.59, 99.19, 109.11, 115.42, 120.83, 138.87, 148.79, 156.9],
    'Kintampo': [88.46, 107.31, 119.93, 128.95, 137.07, 163.22, 181.25, 194.78],
    'Koforidua': [88.19, 103.7, 113.62, 120.83, 126.25, 146.08, 158.71, 167.73],
    'Konongo': [90.08, 102.8, 110.92, 115.42, 119.93, 131.66, 138.87, 144.28],
    'Kpando': [101, 117.23, 127.15, 133.46, 138.87, 154.2, 163.22, 169.53],
    'Kpeve': [87.11, 99.19, 106.41, 110.92, 114.52, 126.25, 132.56, 137.07],
    'Kumasi': [92.88, 104.6, 110.92, 115.42, 119.03, 128.95, 134.36, 138.87],
    'Kusi': [89.63, 101.9, 108.21, 112.72, 116.33, 128.05, 134.36, 138.87],
    'Kwadaso': [80.17, 87.02, 90.18, 92.88, 93.78, 98.29, 101, 101.9],
    'Kwame Danso': [87.74, 112.72, 128.95, 141.57, 152.4, 190.27, 216.42, 236.26],
    'Manga Bawku': [85.94, 100.09, 108.21, 114.52, 119.03, 132.56, 140.67, 146.08],
    'Nadawli': [67.45, 77.37, 82.78, 86.57, 89.54, 98.29, 103.7, 107.31],
    'Navrongo': [83.77, 103.7, 117.23, 129.85, 139.77, 179.45, 210.11, 234.46],
    'Nkoranza': [82.96, 94.68, 101, 105.5, 109.11, 119.93, 126.25, 130.75],
    'Nkroful': [165.92, 188.47, 200.19, 207.4, 212.81, 227.24, 235.36, 239.87],
    'Nsawam': [96.49, 110.92, 119.93, 125.34, 129.85, 144.28, 152.4, 158.71],
    'Obuasi': [98.29, 115.42, 124.44, 130.75, 135.26, 149.69, 157.81, 164.12],
    'Pomadze': [98.29, 118.13, 129.85, 138.87, 146.08, 170.43, 184.86, 196.58],
    'Prang': [100.09, 124.44, 140.67, 154.2, 165.02, 202.89, 229.04, 249.78],
    'Salaga': [95.59, 108.21, 115.42, 119.93, 123.54, 134.36, 140.67, 145.18],
    'Saltpond': [113.62, 131.66, 141.57, 147.89, 153.3, 169.53, 178.55, 185.76],
    'Sandema': [90.18, 116.33, 135.26, 150.59, 163.22, 211.91, 246.18, 274.13],
    'Sefwi Bekwai': [91.08, 101.9, 107.31, 110.92, 113.62, 122.64, 127.15, 130.75],
    'Sunyani': [90.18, 104.6, 112.72, 119.03, 123.54, 137.97, 146.08, 152.4],
    'Takoradi': [110.01, 125.34, 134.36, 140.67, 145.18, 159.61, 168.63, 174.94],
    'Takwa': [101.9, 117.23, 125.34, 131.66, 136.16, 149.69, 156.9, 162.32],
    'Tamale': [88.37, 101, 108.21, 112.72, 117.23, 128.95, 137.07, 141.57],
    'Techiman': [85.67, 97.39, 103.7, 108.21, 111.82, 121.74, 128.05, 132.56],
    'Tema': [84.04, 98.29, 107.31, 113.62, 119.03, 135.26, 145.18, 152.4],
    'Tumu': [82.15, 93.78, 100.09, 104.6, 107.31, 118.13, 124.44, 128.05],
    'Twifo Praso': [85.04, 98.29, 106.41, 112.72, 117.23, 133.46, 143.38, 150.59],
    'Wa': [75.66, 86.66, 92.88, 97.39, 101, 110.92, 117.23, 121.74],
    'Walewale': [80.62, 96.49, 106.41, 114.52, 120.83, 143.38, 158.71, 170.43],
    'Wassa Akropong': [121.77, 140.76, 150.82, 158.64, 164.22, 180.98, 191.04, 197.74],
    'Wenchi': [88.55, 101, 108.21, 112.72, 117.23, 128.95, 136.16, 141.57],
    'Yendi': [88.73, 101, 107.31, 112.72, 116.33, 127.15, 133.46, 137.97],
    'Zabzugu': [91.98, 103.7, 110.92, 115.42, 119.03, 129.85, 136.16, 140.67],
    'Zuarungu': [78.27, 91.08, 98.29, 103.7, 108.21, 121.74, 130.75, 137.07],
  };
  /* intensity (mm/h) for duration t (h) and return period Tr; Tr between the tabulated values is interpolated on log Tr */
  function intensity(station, Tr, t) {
    const r = STATIONS[station]; if (!r || !(t > 0) || !(Tr > 0)) return null;
    let I04;
    if (Tr <= RETURN[0]) I04 = r[0]; else if (Tr >= RETURN[RETURN.length - 1]) I04 = r[r.length - 1];
    else { const k = RETURN.findIndex((x) => x >= Tr); const a = RETURN[k - 1], b = RETURN[k]; I04 = r[k - 1] + ((Math.log(Tr) - Math.log(a)) / (Math.log(b) - Math.log(a))) * (r[k] - r[k - 1]); }
    return I04 / (t + 0.6) ** 0.96;
  }

  /* ---------- station positions from the Appendix C table headings (latitude, longitude in degrees; west negative).
     Asamankese and Enchi have no position in the Guide and Kpeve's printed latitude repeats its longitude: for those three
     the town position is used (flag 1). ---------- */
  const STATION_LL = {
    'Abetifi': [6.67127, -0.74615], 'Accra': [5.60372, -0.18696], 'Ada Foah': [5.77968, 0.61799], 'Adidome': [6.07297, 0.51161],
    'Agona Nkwanta': [4.90000, -1.76667], 'Akatsi': [6.12825, 0.79846], 'Akim Oda': [5.92956, -0.97251], 'Akosombo': [6.26680, 0.04432],
    'Akuse': [6.10175, 0.12767], 'Apam': [5.29413, -0.73902], 'Asamankese': [5.8667, -0.6667, 1], 'Asankragua': [5.81434, -2.43570],
    'Asante Bekwai': [6.45322, -1.58385], 'Asante Mampong': [7.05314, -1.40000], 'Asesewa': [6.39973, -0.14248], 'Assin Fosu': [5.70224, -1.28429],
    'Asutsuare': [6.09254, 0.19531], 'Atebubu': [7.75412, -0.98446], 'Axim': [4.86651, -2.24089], 'Babile': [10.51982, -2.83527],
    'Bechem': [7.08578, -2.02977], 'Benso': [5.15735, -1.89405], 'Berekum': [7.45768, -2.58421], 'Bimbila': [8.85281, 0.06066],
    'Bole': [9.03216, -2.48515], 'Damango': [9.09127, -1.82696], 'Duayaw Nkwanta': [7.17964, -2.10085], 'Dunkwa on Offin': [5.96981, -1.78310],
    'Enchi': [5.8167, -2.8167, 1], 'Gambaga': [10.53212, -0.43845], 'Half Assini': [5.05091, -2.88016], 'Ho': [6.61010, 0.47843],
    'Kete Krachi': [7.80144, -0.05133], 'Kibi': [6.16833, -0.54942], 'Kintampo': [8.05926, -1.72955], 'Koforidua': [6.07844, -0.27139],
    'Konongo': [6.62494, -1.20732], 'Kpando': [6.99063, 0.29488], 'Kpeve': [6.6833, 0.3337, 1], 'Kumasi': [6.66660, -1.61627], 'Kusi': [6.04712, -0.86155],
    'Kwadaso': [6.69047, -1.64935], 'Kwame Danso': [7.73299, -0.67968], 'Manga Bawku': [11.01733, -0.26435], 'Nadawli': [10.36689, -2.66361],
    'Navrongo': [10.89402, -1.09215], 'Nkoranza': [7.55931, -1.71009], 'Nkroful': [4.96609, -2.32339], 'Nsawam': [5.81945, -0.35130],
    'Obuasi': [6.20121, -1.69125], 'Pomadze': [5.34390, -0.65122], 'Prang': [7.99377, -0.88420], 'Salaga': [8.55253, -0.51869],
    'Saltpond': [5.20231, -1.05143], 'Sandema': [10.73534, -1.28429], 'Sefwi Bekwai': [6.19803, -2.32463], 'Sunyani': [7.33494, -2.31230],
    'Takoradi': [4.90158, -1.78310], 'Tamale': [9.40342, -0.84242], 'Takwa': [5.30183, -1.99305], 'Techiman': [7.59071, -1.93436],
    'Tema': [5.73482, 0.03022], 'Tumu': [10.87830, -1.98326], 'Twifo Praso': [5.60699, -1.54508], 'Wa': [10.05994, -2.50986],
    'Walewale': [10.35163, -0.79846], 'Wassa Akropong': [5.78309, -2.08834], 'Wenchi': [7.74196, -2.10085], 'Yendi': [9.44504, -0.00933],
    'Zabzugu': [9.29502, 0.37008], 'Zuarungu': [10.79614, -0.80798],
  };
  const haversine = (a, b) => { const r = Math.PI / 180, dl = (b[0] - a[0]) * r, dn = (b[1] - a[1]) * r, h = Math.sin(dl / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dn / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
  /* the n nearest stations to (lat, lon), with distance in km */
  function nearestStations(lat, lon, n = 3) {
    if (lat === '' || lon === '' || lat == null || lon == null || !Number.isFinite(+lat) || !Number.isFinite(+lon)) return [];
    return Object.entries(STATION_LL).map(([name, [la, lo, town]]) => ({ name, km: haversine([+lat, +lon], [la, lo]), town: !!town })).sort((a, b) => a.km - b.km).slice(0, n);
  }


  /* ---------- NRCS curve number method (Road Design Guide cl. 13.3.2) ---------- */
  /* Tables 13.14–13.16 (ARC II, Ia = 0.2S): curve numbers for hydrologic soil groups A–D, covers found on Ghana road catchments */
  const CN_COVERS = {
    open_good: ['Open space, grass cover over 75%', [39, 61, 74, 80]], open_fair: ['Open space, grass cover 50–75%', [49, 69, 79, 84]], open_poor: ['Open space, grass cover under 50%', [68, 79, 86, 89]],
    paved: ['Paved areas, roofs, paved roads with drains', [98, 98, 98, 98]], paved_ditch: ['Paved roads with open ditches (incl. road reserve)', [83, 89, 92, 93]],
    gravel: ['Gravel roads (incl. road reserve)', [76, 85, 89, 91]], dirt: ['Earth roads (incl. road reserve)', [72, 82, 87, 89]],
    commercial: ['Commercial and business areas (85% impervious)', [89, 92, 94, 95]], industrial: ['Industrial areas (72% impervious)', [81, 88, 91, 93]],
    res_005: ['Dense housing, plots 0.05 ha or less (65% impervious)', [77, 85, 90, 92]], res_01: ['Residential, plots about 0.1 ha (38% impervious)', [61, 75, 83, 87]],
    res_02: ['Residential, plots about 0.2 ha (25% impervious)', [54, 70, 80, 85]], res_04: ['Residential, plots about 0.4 ha (20% impervious)', [51, 68, 79, 84]],
    graded: ['Newly graded or bare ground', [77, 86, 91, 94]], rowcrop_poor: ['Row crops, straight rows, poor condition', [72, 81, 88, 91]], rowcrop_good: ['Row crops, straight rows, good condition', [67, 78, 85, 89]],
    pasture_poor: ['Pasture or grazing land, poor (under 50% cover)', [68, 79, 86, 89]], pasture_fair: ['Pasture or grazing land, fair (50–75% cover)', [49, 69, 79, 84]], pasture_good: ['Pasture or grazing land, good (over 75% cover)', [39, 61, 74, 80]],
    meadow: ['Meadow, continuous grass', [30, 58, 71, 78]], brush_poor: ['Brush, poor', [48, 67, 77, 83]], brush_fair: ['Brush, fair', [35, 56, 70, 77]], brush_good: ['Brush, good', [30, 48, 65, 73]],
    woods_poor: ['Woods, poor', [45, 66, 77, 83]], woods_fair: ['Woods, fair', [36, 60, 73, 79]], woods_good: ['Woods, good', [30, 55, 70, 77]],
    woodsgrass: ['Woods and grass (orchard or tree farm), fair', [43, 65, 76, 82]], farmsteads: ['Farmsteads', [59, 74, 82, 86]],
  };
  /* a cover to start from for each runoff coefficient preset of Tables 13.4–13.6 */
  const CN_FROM_C = { paved: 'paved', gravelroad: 'gravel', fineSoil: 'open_poor', coarseSoil: 'open_fair', grassSand: 'pasture_good', grassClay: 'pasture_fair', farm: 'rowcrop_good',
    residential: 'res_01', forest: 'woods_fair', flatArable: 'rowcrop_poor', rugged: 'brush_poor', mountain: 'open_poor', urban: 'res_005' };
  const SOIL_GROUPS = { A: 'A — deep sands, gravels (Acrisols, Arenosols)', B: 'B — silty and sandy loams (Alisols)', C: 'C — sandy clay loams, shallow soils (Leptosols, Luvisols…)', D: 'D — clays, high water table (Lixisols, Ferrosols, Vertisols)' };
  /* Table 13.17, rainfall type II (typical of Ghana): Ia/P, C0, C1, C2 */
  const QU_II = [[0.10, 2.55323, -0.61512, -0.16403], [0.30, 2.46532, -0.62257, -0.11657], [0.35, 2.41896, -0.61594, -0.08820], [0.40, 2.36409, -0.59857, -0.05621], [0.45, 2.29238, -0.57005, -0.02281], [0.50, 2.20282, -0.51599, -0.01259]];
  const FP = [[0, 1.0], [0.2, 0.97], [1.0, 0.87], [3.0, 0.75], [5.0, 0.72]]; // Table 13.18
  const lin = (x, pts) => { if (x <= pts[0][0]) return pts[0].slice(1); const n = pts.length - 1; if (x >= pts[n][0]) return pts[n].slice(1); let k = 1; while (pts[k][0] < x) k++; const a = pts[k - 1], b = pts[k], t = (x - a[0]) / (b[0] - a[0]); return a.slice(1).map((v, i) => v + t * (b[i + 1] - v)); };
  function unitPeak(tcH, iaP) { const [C0, C1, C2] = lin(iaP, QU_II), L = Math.log10(tcH); return 0.000431 * 10 ** (C0 + C1 * L + C2 * L * L); } // eq. 13.30, m³/s/km²/mm
  function cnRunoff(P, CN) { const S = 25.4 * (1000 / CN - 10), Ia = 0.2 * S; return { S, Ia, Q: P > Ia ? (P - Ia) ** 2 / (P + 0.8 * S) : 0 }; } // eqs 13.21–13.23
  function arcAdjust(cn, arc) { return arc === 'I' ? (4.2 * cn) / (10 - 0.058 * cn) : arc === 'III' ? (23 * cn) / (10 + 0.13 * cn) : cn; } // eqs 13.25–13.26
  /* peak flow by eqs 13.29–13.31; P is the 24-hour rainfall (mm), tc in hours, A in km² */
  function nrcsPeak({ A, CN, P, tc, pond }) {
    const w = [], r = cnRunoff(P, CN), iaP = r.Ia / P;
    if (CN < 40) w.push('CN below 40: outside the method (cl. 13.3.2.7).'); if (tc < 0.1 || tc > 10) w.push(`tc ${tc.toFixed(2)} h is outside 0.1–10 h.`);
    if (iaP < 0.1 || iaP > 0.5) w.push(`Ia/P ${iaP.toFixed(2)} is outside 0.1–0.5; the nearest row of Table 13.17 is used.`);
    const qu = unitPeak(Math.min(10, Math.max(0.1, tc)), Math.min(0.5, Math.max(0.1, iaP))), Fp = lin(pond || 0, FP)[0];
    return { ...r, iaP, qu, Fp, Qp: qu * A * r.Q * Fp, warnings: w };
  }

  /* ---------- statistical analysis of stream data (cl. 13.3.3): log-Pearson type III by moments ---------- */
  /* Tables 13.20–13.25: frequency factor K for skew −2.0 … +2.0 (rows) at exceedance probability 0.5, 0.2, 0.1, 0.05, 0.04, 0.02, 0.01, 0.005 */
  const LP3_P = [0.5, 0.2, 0.1, 0.05, 0.04, 0.02, 0.01, 0.005];
  const LP3_K = [
    [0.30685, 0.77686, 0.89464, 0.94871, 0.95918, 0.9798, 0.98995, 0.99499], [0.29443, 0.78816, 0.91988, 0.98381, 0.99672, 1.02311, 1.03695, 1.04427],
    [0.2815, 0.79868, 0.94496, 1.01973, 1.03543, 1.06864, 1.08711, 1.09749], [0.26808, 0.80837, 0.96977, 1.05631, 1.07513, 1.11628, 1.14042, 1.15477],
    [0.25422, 0.8172, 0.99418, 1.09338, 1.11566, 1.16584, 1.1968, 1.21618], [0.23996, 0.82516, 1.0181, 1.13075, 1.15682, 1.21716, 1.25611, 1.28167],
    [0.22535, 0.83223, 1.04144, 1.16827, 1.19842, 1.26999, 1.31815, 1.35114], [0.2104, 0.83841, 1.06413, 1.20578, 1.24028, 1.32412, 1.38267, 1.42439],
    [0.19517, 0.84369, 1.08608, 1.24313, 1.28225, 1.37929, 1.44942, 1.50114], [0.17968, 0.84809, 1.10726, 1.28019, 1.32414, 1.43529, 1.51808, 1.5811],
    [0.16397, 0.85161, 1.12762, 1.31684, 1.36584, 1.49188, 1.58838, 1.6639], [0.14807, 0.85426, 1.14712, 1.35299, 1.4072, 1.54886, 1.66001, 1.74919],
    [0.13199, 0.85607, 1.16574, 1.38855, 1.44813, 1.60604, 1.73271, 1.8366], [0.11578, 0.85703, 1.18347, 1.42345, 1.48852, 1.66325, 1.80621, 1.9258],
    [0.09945, 0.85718, 1.20028, 1.45762, 1.5283, 1.72033, 1.88029, 2.01644], [0.08302, 0.85653, 1.21618, 1.49101, 1.5674, 1.77716, 1.95472, 2.10825],
    [0.06651, 0.85508, 1.23114, 1.52357, 1.60574, 1.83361, 2.02933, 2.20092], [0.04993, 0.85285, 1.24516, 1.55527, 1.64329, 1.88959, 2.10394, 2.29423],
    [0.03325, 0.84986, 1.25824, 1.58607, 1.67999, 1.94499, 2.1784, 2.38795], [0.01662, 0.84611, 1.27037, 1.61594, 1.7158, 1.99973, 2.25258, 2.48187],
    [0.0, 0.84162, 1.28155, 1.64485, 1.75069, 2.05375, 2.32635, 2.57583], [-0.01662, 0.83639, 1.29178, 1.67279, 1.78462, 2.10697, 2.39961, 2.66965],
    [-0.03325, 0.83044, 1.30105, 1.69971, 1.81756, 2.15935, 2.47226, 2.76321], [-0.04993, 0.82377, 1.30936, 1.72562, 1.84949, 2.21081, 2.54421, 2.85636],
    [-0.06651, 0.81638, 1.31671, 1.75048, 1.88039, 2.26133, 2.61539, 2.949], [-0.08302, 0.80829, 1.32309, 1.77428, 1.91022, 2.31084, 2.68572, 3.04102],
    [-0.09945, 0.7995, 1.3285, 1.79701, 1.93896, 2.35931, 2.75514, 3.13232], [-0.11578, 0.79002, 1.33294, 1.81864, 1.9666, 2.4067, 2.82359, 3.22281],
    [-0.13199, 0.77986, 1.3364, 1.83916, 1.99311, 2.45298, 2.89101, 3.31243], [-0.14807, 0.76902, 1.33889, 1.85856, 2.01848, 2.49811, 2.95735, 3.40109],
    [-0.16397, 0.75752, 1.34039, 1.87683, 2.04269, 2.54206, 3.02256, 3.48874], [-0.17968, 0.74537, 1.34092, 1.89395, 2.06573, 2.5848, 3.0866, 3.5753],
    [-0.19517, 0.73257, 1.34047, 1.90992, 2.08758, 2.62631, 3.14944, 3.66073], [-0.2104, 0.71915, 1.33904, 1.92472, 2.10823, 2.66657, 3.21103, 3.74497],
    [-0.22535, 0.70512, 1.33665, 1.93836, 2.12768, 2.70556, 3.27134, 3.82798], [-0.23996, 0.6905, 1.3333, 1.95083, 2.14591, 2.74325, 3.33035, 3.90973],
    [-0.25422, 0.67532, 1.329, 1.96213, 2.16293, 2.77964, 3.38804, 3.99016], [-0.26808, 0.65959, 1.32376, 1.97227, 2.17873, 2.81472, 3.44438, 4.06926],
    [-0.2815, 0.64335, 1.3176, 1.98124, 2.19332, 2.84848, 3.49935, 4.147], [-0.29443, 0.62662, 1.31054, 1.98906, 2.2067, 2.88091, 3.55295, 4.22336],
    [-0.30685, 0.60944, 1.30259, 1.99573, 2.21888, 2.91202, 3.60517, 4.29832]];
  function lp3K(Cs, T) {
    const s = Math.max(-2, Math.min(2, Cs)), i = Math.min(39, Math.floor((s + 2) * 10 + 1e-9)), t = (s - (-2 + i / 10)) * 10;
    const row = LP3_K[i].map((v, k) => v + t * (LP3_K[i + 1][k] - v)), p = 1 / T, lp = LP3_P.map((x) => Math.log(x));
    if (p >= LP3_P[0]) return row[0]; if (p <= LP3_P[7]) return row[7];
    let k = 1; while (LP3_P[k] > p) k++; const u = (Math.log(p) - lp[k - 1]) / (lp[k] - lp[k - 1]); return row[k - 1] + u * (row[k] - row[k - 1]);
  }
  const MIN_RECORD = [[10, 8], [25, 10], [50, 20], [100, 25]]; // Table 13.19
  const parsePeaks = (v) => (Array.isArray(v) ? v : String(v || '').split(/[\s,;]+/)).map(Number).filter((x) => Number.isFinite(x) && x > 0);
  function lp3(peaks, Trs) {
    const q = parsePeaks(peaks), n = q.length; if (n < 3) return { ok: false, warnings: ['Enter at least three annual peak flows.'] };
    const y = q.map(Math.log10), m = y.reduce((a, b) => a + b, 0) / n, s2 = y.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1), sd = Math.sqrt(s2);
    const Cs = sd > 0 ? (n * y.reduce((a, b) => a + (b - m) ** 3, 0)) / ((n - 1) * (n - 2) * sd ** 3) : 0; // eqs 13.41–13.43
    const Q = (T) => 10 ** (m + lp3K(Cs, T) * sd); // eq. 13.40
    const ranked = q.slice().sort((a, b) => b - a).map((v, i) => ({ Q: v, rank: i + 1, T: (n + 1) / (i + 1) })); // Weibull, eq. 13.35
    return { ok: true, n, mean: m, sd, Cs, Q, ranked, table: (Trs || [2, 5, 10, 25, 50, 100]).map((T) => ({ T, K: lp3K(Cs, T), Q: Q(T) })), warnings: Math.abs(Cs) > 2 ? ['The skew is beyond ±2: K is taken at the table limit.'] : [] };
  }

  /* ---------- the flood by every method that applies (Table 13.3), and the one to design with ---------- */
  const METHODS = { auto: 'Choose by catchment size (Table 13.3)', rational: 'Rational / Modified Rational', nrcs: 'NRCS curve number', gauge: 'Statistical analysis of stream data' };
  function floodMethods(inp) {
    const base = flood(inp), rows = [], w = [];
    if (!base.ok) return { ok: false, base, warnings: base.warnings };
    const A = base.A, Tr = base.Tr, Trc = base.Trc;
    rows.push({ key: 'rational', label: base.modified ? 'Modified Rational (eq. 13.4)' : 'Rational (eq. 13.3)', range: base.modified ? 'no limit' : 'up to 1 km²', applies: true, Q: base.Q, Qc: base.Qc, note: `C ${base.Cw.toFixed(2)}, I ${base.I.toFixed(0)} mm/h at Tc ${base.tcMin.toFixed(0)} min` });
    // NRCS
    const soil = 'ABCD'.includes(inp.soil) && inp.soil ? inp.soil : 'B', gi = 'ABCD'.indexOf(soil), unit = inp.unit === 'km2' ? 1 : inp.unit === 'm2' ? 1e-6 : 0.01;
    const parts = (inp.areas || []).map((a) => ({ A: (num(a.A) || 0) * unit, CN: num(a.cn) ?? (CN_COVERS[a.cover || CN_FROM_C[a.type]] || CN_COVERS.pasture_fair)[1][gi] })).filter((a) => a.A > 0);
    const CN2 = num(inp.CN) ?? (parts.length ? parts.reduce((s, a) => s + a.A * a.CN, 0) / parts.reduce((s, a) => s + a.A, 0) : null); // eq. 13.27
    let nr = null;
    if (CN2 !== null && inp.station && STATIONS[inp.station]) {
      const CN = arcAdjust(CN2, inp.arc), P = num(inp.P24) ?? 24 * intensity(inp.station, Tr, 24), Pc = Trc ? 24 * intensity(inp.station, Trc, 24) : null;
      const a = nrcsPeak({ A, CN, P, tc: base.tc, pond: num(inp.pond) || 0 }), c = Pc && num(inp.P24) === null ? nrcsPeak({ A, CN, P: Pc, tc: base.tc, pond: num(inp.pond) || 0 }) : null;
      nr = { CN2, CN, P, ...a, check: c };
      rows.push({ key: 'nrcs', label: 'NRCS curve number (eqs 13.20–13.31)', range: '0.5 to 65 km²', applies: A >= 0.5 && A <= 65, Q: a.Qp, Qc: c ? c.Qp : null, note: `CN ${CN.toFixed(0)} (soil ${soil}), P24 ${P.toFixed(0)} mm, runoff ${a.Q.toFixed(0)} mm, qu ${a.qu.toFixed(3)}`, warnings: a.warnings });
    }
    // gauge record
    let ga = null;
    if (parsePeaks(inp.peaks).length) {
      const r = lp3(inp.peaks); if (r.ok) {
        const Ag = num(inp.gaugeA), f2 = Ag && Ag > 0 ? Math.sqrt(A / Ag) : 1; // transposition, eq. 13.44
        if (Ag && (A / Ag > 1.5 || A / Ag < 0.5)) w.push(`The site and gauged catchments differ by more than 50% in area (${+A.toPrecision(3)} and ${Ag} km²): transposition is not recommended (cl. 13.3.3.3).`);
        const need = lin(Tr, MIN_RECORD)[0]; if (r.n < need) w.push(`${r.n} years of record is short for a ${Tr}-year flood: Table 13.19 asks for at least ${Math.round(need)}.`);
        ga = { ...r, Ag, f: f2 };
        rows.push({ key: 'gauge', label: `Log-Pearson III, ${r.n} years of record${Ag ? ', transposed' : ''}`, range: 'no limit', applies: r.n >= need, Q: r.Q(Tr) * f2, Qc: Trc ? r.Q(Trc) * f2 : null, note: `mean log ${r.mean.toFixed(3)}, s ${r.sd.toFixed(3)}, Cs ${r.Cs.toFixed(3)}${Ag ? `, × √(${+A.toPrecision(3)}/${Ag})` : ''}`, warnings: r.warnings });
      }
    }
    // the method to design with
    const pick = inp.method && inp.method !== 'auto' ? inp.method : (ga && rows.find((x) => x.key === 'gauge').applies ? 'gauge' : A <= 1 ? 'rational' : nr && A <= 65 ? 'nrcs' : 'rational');
    const row = rows.find((x) => x.key === pick) || rows[0];
    const why = inp.method && inp.method !== 'auto' ? 'chosen' : row.key === 'gauge' ? 'a long enough gauge record is available' : row.key === 'nrcs' ? 'catchment between 0.5 and 65 km² (Table 13.3)' : A <= 1 ? 'catchment up to 1 km² (Table 13.3)' : A > 65 ? 'catchment over 65 km²: use a gauge record or a hydrograph model if one can be had' : 'no curve number data';
    if (A > 65 && row.key === 'rational') w.push(`The catchment is ${A.toFixed(0)} km²: Table 13.3 recommends a statistical analysis of gauge records or a hydrograph method (HEC-HMS) for this size.`);
    return { ok: true, base, rows, nr, ga, pick: row.key, row, Q: row.Q, Qc: row.Qc, why, warnings: [...base.warnings.filter((x) => !/Modified Rational method with ARF/.test(x) || row.key === 'rational'), ...w] };
  }

  /* ---------- Table 13.2 design and check storm frequencies (years) by design class ---------- */
  const CLASSES = ['A', 'B', 'C', 'D', 'E'];
  const FREQ = {
    gutters: ['Gutters and inlets', [[10, 25], [10, 25], [10, 25], [5, 10], [5, 10]]],
    ditches: ['Side ditches', [[10, 25], [10, 25], [10, 25], [5, 10], [5, 10]]],
    ford: ['Vented fords', [null, null, null, [5, 10], [5, 10]]],
    minor: ['Minor culverts (span ≤ 2 m)', [[25, 50], [25, 50], [25, 50], [10, 25], [10, 25]]],
    major: ['Major culverts (2 m < span ≤ 6 m)', [[50, 100], [50, 100], [25, 50], [25, 50], [25, 50]]],
    short: ['Short span bridges (6–15 m)', [[50, 100], [50, 100], [25, 50], [25, 50], [25, 50]]],
    medium: ['Medium span bridges (15–50 m)', [[100, 200], [100, 200], [100, 200], [50, 100], [50, 100]]],
  };
  const frequency = (kind, cls) => { const r = FREQ[kind]; if (!r) return null; const v = r[1][CLASSES.indexOf(cls)]; return v ? { design: v[0], check: v[1] } : null; };

  /* ---------- runoff ---------- */
  /* typical values: middle of the ranges in Tables 13.4–13.6 */
  const C_PRESETS = {
    paved: ['Paved road and shoulder (Table 13.4)', 0.85], gravelroad: ['Gravel road surface (Table 13.4)', 0.5], fineSoil: ['Fine grained soil slopes (Table 13.4)', 0.53],
    coarseSoil: ['Coarse grained soil slopes (Table 13.4)', 0.2], grassSand: ['Grass on sandy soil, 2–7% (Table 13.4)', 0.13], grassClay: ['Grass on clayey soil, 2–7% (Table 13.4)', 0.2],
    farm: ['Farm (Table 13.4)', 0.2], residential: ['Residential area (Table 13.5)', 0.6], forest: ['Forest area (Table 13.6)', 0.3], flatArable: ['Flat arable area (Table 13.6)', 0.53],
    rugged: ['Rugged land and forests (Table 13.6)', 0.63], mountain: ['Steep mountainous area (Table 13.6)', 0.83], urban: ['Urban area (Table 13.6)', 0.75],
  };
  const kirpich = (L, S) => (L > 0 && S > 0 ? (0.0195 * L ** 0.77) / S ** 0.385 : null); // minutes
  function flood(inp) {
    inp = inp || {}; const w = [];
    const subs = (inp.areas || []).map((a) => ({ name: a.name || '', A: num(a.A), C: num(a.C) ?? (C_PRESETS[a.type] || [])[1] ?? null })).filter((a) => a.A > 0 && a.C !== null);
    if (!subs.length) return { ok: false, warnings: ['Enter the catchment areas and their runoff coefficients.'] };
    const unit = inp.unit === 'km2' ? 1 : inp.unit === 'm2' ? 1e-6 : 0.01; // hectares by default
    const A = subs.reduce((s, a) => s + a.A, 0) * unit, Cw = subs.reduce((s, a) => s + a.A * a.C, 0) / subs.reduce((s, a) => s + a.A, 0);
    const L = num(inp.L), S = num(inp.S) !== null ? num(inp.S) / 100 : null, kf = num(inp.kf) ?? 1;
    const tcK = kirpich(L, S), tcMin = num(inp.tc) ?? (tcK !== null ? Math.max(5, tcK * kf) : null);
    if (tcMin === null) return { ok: false, warnings: ['Enter the flow path length and slope (or the time of concentration).'] };
    if (tcK !== null && tcK * kf < 5 && num(inp.tc) === null) w.push('Time of concentration below 5 minutes: 5 minutes used.');
    const fr = frequency(inp.kind, inp.cls), Tr = num(inp.Tr) ?? (fr ? fr.design : null), Trc = fr ? fr.check : null, tc = tcMin / 60;
    const I = num(inp.I) ?? intensity(inp.station, Tr, tc), Ic = Trc && num(inp.I) === null ? intensity(inp.station, Trc, tc) : null;
    if (I === null) return { ok: false, warnings: ['Choose the rainfall station and return period (or enter the intensity).'] };
    const modified = A > 1, ARF = modified ? 1 - 0.04 * tc ** (-1 / 3) * Math.sqrt(A) : 1;
    const Q = (ARF * Cw * I * A) / 3.6, Qc = Ic !== null ? (ARF * Cw * Ic * A) / 3.6 : null;
    if (tcMin > 30) w.push(`Time of concentration ${tcMin.toFixed(0)} minutes is over 30 minutes: use the Rational method with caution (cl. 13.3.1).`);
    if (modified) w.push(`Catchment ${A.toFixed(2)} km² is over 1 km²: Modified Rational method with ARF ${ARF.toFixed(3)} (eq. 13.4).${A > 25 ? ' For large catchments use the NRCS or a statistical method (Table 13.3).' : ''}`);
    return { ok: true, A, Cw, subs, tcK, tcMin, tc, Tr, TrFrom: num(inp.Tr) !== null ? 'entered' : 'Table 13.2', Trc, Ic, Qc, I, IFrom: num(inp.I) !== null ? 'entered' : `${inp.station}, Appendix C`, modified, ARF, Q, warnings: w };
  }

  /* ---------- culvert hydraulics ---------- */
  /* HDS-5 inlet control coefficients (form 1): K, M, c, Y; Ks = −0.5 (+0.7 for mitred) */
  const INLETS = {
    rcpSquare: { label: 'Concrete pipe, square edge with headwall', shape: 'pipe', K: 0.0098, M: 2.0, c: 0.0398, Y: 0.67, ke: 0.5, n: 0.012 },
    rcpSocket: { label: 'Concrete pipe, socket end with headwall', shape: 'pipe', K: 0.0018, M: 2.0, c: 0.0292, Y: 0.74, ke: 0.2, n: 0.012 },
    rcpProject: { label: 'Concrete pipe, socket end projecting', shape: 'pipe', K: 0.0045, M: 2.0, c: 0.0317, Y: 0.69, ke: 0.2, n: 0.012 },
    cmpHead: { label: 'Corrugated metal pipe, headwall', shape: 'pipe', K: 0.0078, M: 2.0, c: 0.0379, Y: 0.69, ke: 0.5, n: 0.024 },
    cmpMitre: { label: 'Corrugated metal pipe, mitred to slope', shape: 'pipe', K: 0.021, M: 1.33, c: 0.0463, Y: 0.75, Ks: 0.7, ke: 0.7, n: 0.024 },
    cmpProject: { label: 'Corrugated metal pipe, projecting', shape: 'pipe', K: 0.034, M: 1.5, c: 0.0553, Y: 0.54, ke: 0.9, n: 0.024 },
    box3075: { label: 'Concrete box, wingwalls 30°–75°, square edge', shape: 'box', K: 0.026, M: 1.0, c: 0.0347, Y: 0.81, ke: 0.5, n: 0.013 },
    box90: { label: 'Concrete box, headwall (wingwalls 90° or 15°)', shape: 'box', K: 0.061, M: 0.75, c: 0.04, Y: 0.8, ke: 0.5, n: 0.013 },
    box0: { label: 'Concrete box, wingwalls parallel (extension of sides)', shape: 'box', K: 0.061, M: 0.75, c: 0.0423, Y: 0.82, ke: 0.7, n: 0.013 },
  };
  /* circular section at depth y: area, top width, wetted perimeter */
  function circ(D, y) { const y2 = Math.min(Math.max(y, 1e-9), D), th = 2 * Math.acos(1 - (2 * y2) / D); return { A: (D * D / 8) * (th - Math.sin(th)), T: D * Math.sin(th / 2), P: (D * th) / 2 }; }
  const rect = (B, y) => ({ A: B * y, T: B, P: B + 2 * y });
  const bisect = (f, lo, hi) => { let a = lo, b = hi, fa = f(a); for (let k = 0; k < 80; k++) { const m = (a + b) / 2, fm = f(m); if ((fm > 0) === (fa > 0)) { a = m; fa = fm; } else b = m; } return (a + b) / 2; };
  function critical(shape, D, B, Q) {
    if (shape === 'box') return Math.min(D, ((Q / B) ** 2 / G) ** (1 / 3));
    const f = (y) => { const s = circ(D, y); return (Q * Q) / G - (s.A ** 3) / s.T; };
    return f(0.999 * D) > 0 ? D : bisect(f, 1e-4, 0.999 * D);
  }
  function normal(shape, D, B, Q, n, S) {
    if (!(S > 0)) return null;
    const sec = (y) => (shape === 'box' ? rect(B, y) : circ(D, y)), cap = (y) => { const s = sec(y); return (s.A * (s.A / s.P) ** (2 / 3) * Math.sqrt(S)) / n; };
    const top = shape === 'box' ? D : 0.938 * D; // full-flow maximum of a pipe at about 94% depth
    if (cap(top) < Q) return { full: true, y: D };
    return { full: false, y: bisect((y) => cap(y) - Q, 1e-4, top) };
  }
  /* one barrel: { shape, D (pipe diameter or box rise, m), B (box span), L, So, n, ke, inlet, TW, Q (per barrel) } */
  function barrel(c) {
    const I = INLETS[c.inlet] || INLETS.rcpSquare, shape = I.shape, D = num(c.D), B = shape === 'box' ? num(c.B) : D, L = num(c.L) ?? 0, So = (num(c.So) ?? 0) / 100;
    const n = num(c.n) ?? I.n, ke = num(c.ke) ?? I.ke, TW = num(c.TW) ?? 0, Q = num(c.Q);
    if (!(D > 0) || !(B > 0) || !(Q > 0)) return null;
    const A = shape === 'box' ? B * D : (Math.PI * D * D) / 4, P = shape === 'box' ? 2 * (B + D) : Math.PI * D, R = A / P;
    // inlet control (HDS-5): Ku Q / (A D^0.5)
    const X = (1.811 * Q) / (A * Math.sqrt(D)), Ks = I.Ks ?? -0.5, dc = critical(shape, D, B, Q);
    const sc = shape === 'box' ? rect(B, dc) : circ(D, dc), Vc = Q / sc.A, Hc = dc + (Vc * Vc) / (2 * G);
    const un = Hc / D + I.K * X ** I.M + Ks * So, sub = I.c * X * X + I.Y + Ks * So;
    const hwD = X <= 3.5 ? un : X >= 4 ? sub : un + ((X - 3.5) / 0.5) * (sub - un);
    const HWi = hwD * D;
    // outlet control, full barrel (Guide eqs 13.96–13.99)
    const V = Q / A, H = (1 + ke + (19.6 * n * n * L) / R ** 1.33) * (V * V) / (2 * G);
    const ho = TW > D ? TW : Math.max(TW, (dc + D) / 2), HWo = H + ho - L * So;
    const ctrl = HWi >= HWo ? 'inlet' : 'outlet', HW = Math.max(HWi, HWo);
    // outlet velocity: normal depth (inlet control) or the outlet depth (outlet control)
    const nd = normal(shape, D, B, Q, n, So);
    let Vo;
    if (ctrl === 'inlet' && nd && !nd.full) { const s = shape === 'box' ? rect(B, nd.y) : circ(D, nd.y); Vo = Q / s.A; }
    else { const y = Math.min(D, Math.max(dc, TW)), s = shape === 'box' ? rect(B, y) : circ(D, y); Vo = Q / s.A; }
    return { shape, D, B, L, So, n, ke, A, R, X, dc, HWi, hwDi: HWi / D, H, ho, HWo, ctrl, HW, hwD: HW / D, V, Vo, yn: nd ? nd.y : null, inletLabel: I.label };
  }
  const endTreatment = (V) => (V <= 1.8 ? 'None' : V <= 3 ? 'CE-1 Class I riprap at end sections; none at headwalls' : V <= 4.3 ? 'CE-1 Class I riprap' : V <= 5.8 ? 'CE-1 Class II riprap' : 'Special design'); // Table 13.51
  const VLIMITS = { clay: ['Stiff clay', 1.0, 1.5], silt: ['Silty soil / sandy clay', 0.6, 0.9], fsand: ['Fine sand / coarse silt', 0.4, 0.7], sandy: ['Sandy soil', 0.5, 0.7], firm: ['Firm soil / coarse sand', 0.7, 1.0], sandgravel: ['Graded sand and gravel', 1.2, 1.5], gravel10: ['Gravel (10 mm)', 1.2, 1.5], gravel25: ['Coarse gravel (25 mm)', 1.5, 1.9], cobbles: ['Cobbles (100 mm)', 3.0, 3.5], grass: ['Well established grass in good soil', 1.8, 2.4] }; // Table 13.52
  const minSize = (cls, multilane) => (cls === 'A' || cls === 'B' || multilane ? 1.2 : 0.9); // cl. 13.6.8 (pipes); boxes 1.5 m high
  /* culvert: { Q (total), cells, shape..., AHW, cls, multilane } */
  function culvert(inp) {
    inp = inp || {}; const w = [], Qt = num(inp.Q), cells = Math.max(1, Math.round(num(inp.cells) ?? 1));
    if (!(Qt > 0)) return { ok: false, warnings: ['Enter the design discharge (from the flood estimate or entered).'] };
    const b = barrel({ ...inp, Q: Qt / cells });
    if (!b) return { ok: false, warnings: ['Enter the culvert size.'] };
    const AHW = num(inp.AHW), lim = 1.5;
    const ok = b.hwD <= lim + 1e-9 && (AHW === null || b.HW <= AHW + 1e-9);
    if (b.hwD > lim) w.push(`HW/D ${b.hwD.toFixed(2)} is over 1.5 (cl. 13.6.12.2 viii): enlarge the culvert or add barrels.`);
    if (AHW !== null && b.HW > AHW) w.push(`Headwater ${b.HW.toFixed(2)} m is above the allowable ${AHW} m.`);
    const ms = minSize(inp.cls, inp.multilane === true || inp.multilane === 'true');
    if (b.shape === 'pipe' && b.D < ms - 1e-9) w.push(`Pipe diameter ${b.D} m is below the minimum ${ms} m for this road (cl. 13.6.8).`);
    if (b.shape === 'box' && b.D < 1.5 - 1e-9) w.push('Box culvert height below the recommended minimum of 1.5 m (cl. 13.6.8).');
    const vl = VLIMITS[inp.bed], vOk = vl ? b.Vo <= vl[inp.silt === true || inp.silt === 'true' ? 2 : 1] + 1e-9 : null;
    if (vl && !vOk) w.push(`Outlet velocity ${b.Vo.toFixed(2)} m/s exceeds ${vl[inp.silt === true || inp.silt === 'true' ? 2 : 1]} m/s for ${vl[0].toLowerCase()} (Table 13.52): protect the outlet channel.`);
    const Qc = num(inp.Qc), bc = Qc > 0 ? barrel({ ...inp, Q: Qc / cells }) : null;
    return { ok: true, Qt, cells, b, bc, Qc, AHW, lim, pass: ok, end: endTreatment(b.Vo), vl, vOk, minSize: ms, warnings: w };
  }
  /* smallest standard pipe (or box) that passes */
  const PIPES = [0.6, 0.9, 1.05, 1.2, 1.5, 1.8, 2.1, 2.4];
  const BOXES = [[1.5, 1.5], [2.0, 1.5], [2.0, 2.0], [2.5, 2.0], [3.0, 2.0], [3.0, 2.5], [3.0, 3.0], [4.0, 3.0]];
  function sizeUp(inp) {
    const I = INLETS[inp.inlet] || INLETS.rcpSquare, cellsList = [1, 2, 3, 4, 5, 6];
    for (const cells of cellsList) {
      if (I.shape === 'pipe') { for (const D of PIPES) { if (D < minSize(inp.cls, inp.multilane === true || inp.multilane === 'true') - 1e-9) continue; const r = culvert({ ...inp, cells, D: String(D) }); if (r.ok && r.pass) return { cells, D, r }; } }
      else for (const [B, D] of BOXES) { const r = culvert({ ...inp, cells, B: String(B), D: String(D) }); if (r.ok && r.pass) return { cells, B, D, r }; }
    }
    return null;
  }

  /* ---------- example (made up): culvert under a feeder road near Kumasi ---------- */
  function example() {
    return { station: 'Kumasi', cls: 'D', kind: 'minor', Tr: '', unit: 'ha', L: '650', S: '2.5', kf: '1', tc: '', I: '',
      areas: [{ name: 'Farmland', A: '18', C: '', type: 'farm' }, { name: 'Village', A: '4', C: '', type: 'residential' }, { name: 'Road and shoulders', A: '1.2', C: '', type: 'gravelroad' }],
      culvert: { Q: '', cells: '2', inlet: 'rcpSquare', D: '0.9', B: '', L: '12', So: '1.0', n: '', ke: '', TW: '0.6', AHW: '1.8', multilane: false, bed: 'silt', silt: true } };
  }

  /* headwater against discharge for one size (performance curve) */
function curve(inp, Qmax) { const cells = Math.max(1, Math.round(num(inp.cells) ?? 1)), out = []; for (let k = 1; k <= 30; k++) { const Q = (Qmax * k) / 30, b = barrel({ ...inp, Q: Q / cells }); if (b) out.push({ Q, HW: b.HW, HWi: b.HWi, HWo: b.HWo }); } return out; }
  /* ---------- side drains ----------
     Manning's equation at normal depth for trapezoidal, V and rectangular (U-drain) sections. The flow builds up along the drain:
     Q = C I W L / 3.6e6 (W = width draining to it, m; L = length to the outlet, m) plus any inflow, with the intensity at the inlet time
     plus the travel time along the drain, from the Appendix C table for the station. Side ditch return period from Table 13.2. */
  const LININGS = {
    ...Object.fromEntries(Object.entries(VLIMITS).map(([k, v]) => [k, { label: `Unlined: ${v[0].toLowerCase()} (Table 13.52)`, n: k === 'grass' ? 0.035 : 0.025, vmax: v[1], vmaxSilt: v[2] }])),
    stone: { label: 'Plain stone pitching (GSSRB cl. 8.15.1)', n: 0.030, vmax: 2.5 },
    grouted: { label: 'Grouted stone pitching (GSSRB cl. 8.15.2)', n: 0.025, vmax: 4.0 },
    concrete: { label: 'Concrete lined or U-drain (GSSRB cl. 8.11)', n: 0.015, vmax: 6.0 },
  };
  const DRAIN_SHAPES = { rect: 'Rectangular (U-drain or storm drain)', trap: 'Trapezoidal', vee: 'V-shaped' };
  /* standard rectangular sections, width × depth (m): U-drains from 0.6 m deep, rectangular storm drains up to 3.0 × 2.0 m */
  const RECT_SIZES = [[0.6, 0.6], [0.6, 0.9], [0.9, 0.9], [0.9, 1.2], [1.2, 1.2], [1.5, 1.2], [1.5, 1.5], [1.8, 1.5], [2.0, 1.5], [2.0, 2.0], [2.5, 2.0], [3.0, 2.0]];
  /* GSSRB Table 8.4: spacing of turn-outs by gradient (%) */
  const turnoutSpacing = (pct) => (pct === null || pct === undefined ? null : pct <= 2 ? 200 : pct <= 4 ? 150 : 100);
  const openSection = (b, z1, z2) => (y) => ({ A: b * y + 0.5 * (z1 + z2) * y * y, P: b + y * (Math.sqrt(1 + z1 * z1) + Math.sqrt(1 + z2 * z2)), T: b + (z1 + z2) * y });
  const manning = (s, n, S) => (s.A > 0 && s.P > 0 && n > 0 && S > 0 ? (s.A * (s.A / s.P) ** (2 / 3) * Math.sqrt(S)) / n : 0);
  function chNormal(sec, Q, n, S, ymax) {
    if (!(Q > 0) || !(n > 0) || !(S > 0) || manning(sec(ymax), n, S) < Q) return null;
    let lo = 0, hi = ymax; for (let k = 0; k < 80; k++) { const m = (lo + hi) / 2; if (manning(sec(m), n, S) < Q) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }
  function drainGeom(d) {
    const shape = DRAIN_SHAPES[d.shape] ? d.shape : 'rect', b = shape === 'vee' ? 0 : num(d.b) ?? 0;
    const z1 = shape === 'rect' ? 0 : num(d.z1) ?? 0, z2 = shape === 'rect' ? 0 : num(d.z2) ?? 0;
    return { shape, b, z1, z2, sec: openSection(b, z1, z2) };
  }
  /* flow collected along length L; rain(tMin) gives the intensity in mm/h */
  function drainFlow(d, L, rain, n, S, sec, ymax) {
    const C = num(d.C), W = num(d.width), t0 = num(d.inletTime) ?? 10, Qx = num(d.Qin) ?? 0, Iin = num(d.I);
    let t = t0, I = null, Q = Qx, y = null, V = null;
    for (let k = 0; k < 40; k++) {
      I = Iin ?? (rain ? rain(t) : null);
      Q = (C !== null && W !== null && I !== null ? (C * I * W * L) / 3.6e6 : 0) + Qx;
      y = chNormal(sec, Q, n, S, ymax); if (y === null) break;
      V = Q / sec(y).A;
      const t2 = t0 + L / V / 60; if (Math.abs(t2 - t) < 1e-7) break; t = t2;
    }
    return { Q, I, t, y, V };
  }
  /* sideDrain(d, ctx): ctx = { station, cls } from the drainage tab */
  function sideDrain(d, ctx) {
    d = d || {}; ctx = ctx || {}; const w = [];
    const fr = frequency('ditches', ctx.cls), Tr = num(d.Tr) ?? (fr ? fr.design : 10);
    const rain = ctx.station && STATIONS[ctx.station] ? (t) => intensity(ctx.station, Tr, Math.max(5, t) / 60) : null;
    const lin = LININGS[d.lining] || LININGS.concrete, silt = d.silt === true || d.silt === 'true';
    const n = num(d.n) ?? lin.n, vmax = num(d.vmax) ?? (silt && lin.vmaxSilt ? lin.vmaxSilt : lin.vmax), vmin = num(d.vmin) ?? 0.6;
    const D = num(d.depth), fb = num(d.freeboard) ?? 0.15, L = num(d.length), slopePct = num(d.slope), S = slopePct === null ? null : slopePct / 100;
    const minDepth = num(d.minDepth) ?? 0.6;
    const { shape, b, z1, z2, sec } = drainGeom(d);
    const out = { ok: false, Tr, TrFrom: num(d.Tr) !== null ? 'entered' : 'Table 13.2', n, vmax, vmin, D, fb, L, S, slopePct, shape, b, z1, z2, lining: lin, minDepth, warnings: w };
    if (!(S > 0)) { w.push('Enter the drain gradient.'); return out; }
    if (!(D > 0)) { w.push('Enter the drain depth.'); return out; }
    if (shape !== 'vee' && !(b > 0)) { w.push('Enter the bottom width.'); return out; }
    if (shape !== 'rect' && !(z1 > 0 || z2 > 0)) { w.push('Enter the side slopes.'); return out; }
    const Qd = num(d.Q);
    if (Qd === null && !(L > 0)) { w.push('Enter the drain length to the outlet, or the design flow.'); return out; }
    if (Qd === null && !rain && num(d.I) === null) { w.push('Choose the rainfall station above, or enter the intensity.'); return out; }
    const flowFor = (sec2, h) => { if (Qd !== null) { const y = chNormal(sec2, Qd, n, S, h * 4); return { Q: Qd, I: null, t: null, y, V: y === null ? null : Qd / sec2(y).A }; } return drainFlow(d, L, rain, n, S, sec2, h * 4); };
    const fl = flowFor(sec, D);
    Object.assign(out, fl, { ok: true });
    out.capacity = manning(sec(Math.max(D - fb, 1e-4)), n, S);
    if (fl.y !== null && fl.Q > 0) {
      const s = sec(fl.y); out.top = s.T; out.Fr = fl.V / Math.sqrt(G * s.A / s.T);
      out.depthReq = fl.y + fb; out.depthOk = out.depthReq <= D + 1e-9; out.vOk = fl.V <= vmax + 1e-9; out.vMinOk = fl.V >= vmin - 1e-9;
      if (!out.depthOk) w.push(`Flow depth ${fl.y.toFixed(3)} m plus ${fb} m freeboard exceeds the ${D} m depth: enlarge the drain or discharge it sooner.`);
      if (!out.vOk) w.push(`Velocity ${fl.V.toFixed(2)} m/s exceeds ${vmax} m/s for ${lin.label}: line the drain or place scour checks (GSSRB cl. 8.21).`);
      if (!out.vMinOk) w.push(`Velocity ${fl.V.toFixed(2)} m/s is below ${vmin} m/s: silt will settle. Steepen the drain where possible.`);
      if (out.Fr > 0.8 && out.Fr < 1.2) w.push(`Froude number ${out.Fr.toFixed(2)} is close to 1: the water surface will be unstable, so allow extra freeboard.`);
    } else if (fl.Q > 0) { out.depthOk = false; w.push('The drain cannot carry this flow.'); }
    out.pass = !!(out.depthOk && out.vOk);
    /* steepest gradient keeping the velocity within vmax; scour check spacing = check height / (S − S stable) */
    if (fl.Q > 0 && fl.V > vmax) {
      const vAt = (s2) => { const y = chNormal(sec, fl.Q, n, s2, D * 4); return y === null ? Infinity : fl.Q / sec(y).A; };
      let lo = 1e-6, hi = S; for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; if (vAt(m) > vmax) hi = m; else lo = m; }
      out.sStable = lo; out.checkHeight = num(d.checkHeight) ?? 0.2; out.checkSpacing = out.checkHeight / (S - lo);
    }
    /* longest drain the section carries inside the freeboard */
    if (Qd === null && num(d.C) !== null && num(d.width) !== null) {
      const qAt = (len) => drainFlow(d, len, rain, n, S, sec, D * 4).Q;
      if (qAt(5000) <= out.capacity) out.maxLength = 5000; else if (qAt(1) > out.capacity) out.maxLength = 0;
      else { let lo = 1, hi = 5000; for (let k = 0; k < 50; k++) { const m = (lo + hi) / 2; if (qAt(m) > out.capacity) hi = m; else lo = m; } out.maxLength = lo; }
      if (L && out.maxLength < L) w.push(`The drain fills at about ${Math.floor(out.maxLength)} m: discharge it by then through a turn-out or a culvert.`);
    }
    out.turnout = turnoutSpacing(slopePct);
    if (S < 0.005) w.push('Gradient flatter than 0.5%: silting is likely. GSSRB cl. 8.20 sets 1 in 100 as the minimum for intercepting ditches.');
    if (shape !== 'rect' && Math.min(z1 || Infinity, z2 || Infinity) < 2) w.push('A side slope is steeper than 1:2: GSSRB cl. 3.3.8 needs the Engineer\'s ruling.');
    if (shape === 'rect') {
      if (D < minDepth - 1e-9) w.push(`Depth ${D} m is below the ${minDepth} m minimum usually adopted for U-drains.`);
      out.sizes = RECT_SIZES.filter(([, h]) => h >= minDepth - 1e-9).map(([bw, h]) => { const s2 = openSection(bw, 0, 0), r = flowFor(s2, h);
        return { b: bw, depth: h, Q: r.Q, y: r.y, V: r.V, ok: r.y !== null && r.y + fb <= h + 1e-9 && r.V <= vmax + 1e-9 }; });
      out.best = out.sizes.find((x) => x.ok) || null;
    }
    return out;
  }

  const api = { curve, RETURN, STATIONS, STATION_LL, nearestStations, CN_COVERS, CN_FROM_C, SOIL_GROUPS, cnRunoff, arcAdjust, unitPeak, nrcsPeak, LP3_K, lp3K, lp3, parsePeaks, METHODS, floodMethods, intensity, CLASSES, FREQ, frequency, C_PRESETS, kirpich, flood, INLETS, circ, critical, normal, barrel, endTreatment, VLIMITS, minSize, culvert, PIPES, BOXES, sizeUp, example, LININGS, DRAIN_SHAPES, RECT_SIZES, turnoutSpacing, openSection, manning, chNormal, drainFlow, sideDrain };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GeoDrain = api;
})(typeof window !== 'undefined' ? window : globalThis);
