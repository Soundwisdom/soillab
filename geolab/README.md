# GeoLab

A soil laboratory worksheet for road and earthworks materials. It records lab readings, calculates results, classifies the soil, and checks the material against a specification. Ghana Highway Authority (GHA) 2007 requirements are built in, and you can add developer or project specifications.

GeoLab is a prototype. A competent engineer must check all results before they are issued.

## Modules

| Tab | Standards | Output |
|---|---|---|
| Grading | BS 1377-2 / ASTM D6913 / GHA S7 sieve sets (GHA S7 in two parts split at 19 mm); hydrometer BS 1377-2 cl. 9.5 or ASTM D7928 (152H) or GHA S9 (three readings) | % passing down to clay sizes, silt and clay fractions, activity, gravel/sand/fines, D10/D30/D60, Cu, Cc, grading modulus, wearing course Gc |
| Atterberg limits | BS 1377-2 cone (cl. 4.3) or Casagrande multipoint (ASTM D4318), GHA S6 (three cone points, 150 mm shrinkage trough) | LL, PL, PI, linear shrinkage, plasticity modulus, flow line, plasticity chart |
| Classification | ASTM D2487, AASHTO M 145, BS 5930 | USCS symbol and name, AASHTO group and group index, BS plasticity class |
| Compaction | BS 1377-4 light/heavy, ASTM D698/D1557, GHA S1, GHA S4 (vibrating hammer) | MDD, OMC, curve with air-voids lines; MDD and OMC corrected for stone over 19 mm (GHA S1), used for the field densities |
| CBR | BS 1377-4 / ASTM D1883 / GHA S2 | CBR per specimen, with origin correction and swell; CBR at any % of MDD |
| Specification check | Built-in GHA 2007 specifications plus your own | Pass/fail per layer, grading envelopes, field compaction (per test and per lot) |
| Borrow pits | GHA Specification checks of each sample | Saved samples grouped by borrow pit (from a BP number in the sample id or location, or assigned): number, lowest, mean and highest of grading, plasticity, compaction, CBR and swell; suitability of each pit for each layer checked (all samples must pass, otherwise variable or not suitable); usable, loose and overburden volumes from the pit area and depths, haul distance; CBR chart by sample; report section after the specification assessment |
| DCP survey | TRL ORN 8, ASTM D6951 | In-situ CBR per layer band, layers found from the penetration curve, DSN800, CBR along the road, 10th percentiles, uniform sections (AASHTO 1993 cumulative difference) |
| Road materials | BS 1377-9 cl. 2.1, 2.2, 2.4, 2.5 (GHA S5), ASTM D1556, D6938; BS 812-110, 812-111; AASHTO T 96 / ASTM C131, C535; BS EN 933-3, 1097-6; ASTM C127, C88; BS 1924-2; GHA Specification 2007 cl. 2.9.3, Tables 12.1, 13.1, 16.6, 17.1 and Section 14 | **Field density** from raw readings (sand replacement, sand cone, core cutter, nuclear gauge with offsets) feeding the field compaction check; **aggregate tests** (LAA, ACV, 10% fines dry and soaked, wet/dry, flakiness, particle density and absorption, sulfate soundness) checked against GHA base, subbase, chipping and asphalt aggregate classes; **stabilisation design** (gravel ICL, UCS, soaked CBR, treated PI/PM, design content ≥ ICL + 1%, spreading rate and bag spacing); printable **test certificates** |
| Asphalt mix design | GHA Standard Specification (2007) Section 17 (Tables 17.3, 17.5, 17.6, 17.8, 17.9, Table 2.8); Asphalt Institute MS-2, 7th edition; AASHTO T 245, T 166, T 209 | **Blend**: stockpile gradings and specific gravities, combined grading against the GHA envelope (asphaltic concrete Type I/II wearing and base courses, dense bitumen macadam), suggested proportions, active filler limit, dust proportion. **Marshall**: specimens at five or more binder contents, Gmb, stability with volume correlation (4- or 6-inch moulds), flow, Gmm by T 209, soaked stability. **Design**: Va, VMA, VFB, stability, flow and density curves, optimum binder content at the design air voids or by the MS-2 average method, acceptable binder range, checks against GHA or MS-2 criteria, job mix formula with field and core density targets, certificate and report section; the Marshall density is used for the asphalt quantities in pavement design |
| Pavement design | TRL ORN 40 (traffic); TRL ORN 31, 4th edition 1993 (classes, structure catalogue Charts 1–8, Table 10.1, Chapters 6–7); AASHTO Guide for Design of Pavement Structures (1993) | **Traffic**: cumulative ESA from counts by vehicle class, growth, design life, directional and lane factors, with equivalence factors entered or from an axle load survey. **Road Note 31 catalogue**: structure for the traffic and subgrade classes from the chosen chart, all charts that cover the cell compared, sub-base to fill substitution, material requirements per layer, AASHTO structural number as a check. **Structure**: design CBR from the DCP survey (10th percentile of a band), the CBR tab, entered, or estimated from soil type and water table (ORN 31 Table 3.2); resilient modulus; structural number; layer thicknesses by the AASHTO layered method or minimum surfacing, with minimum thicknesses and compaction lifts; cross-section, design per uniform DCP section, quantities per km, report section |
| Pavement rehabilitation | TRL Overseas Road Note 18 (1999); AASHTO 1993 (structural number check) | **Condition survey**: blocks with crack type, intensity, position, width and extent, rut depth and shoving, potholes, bleeding, fretting, loss of stone, edge failures and drainage (ORN 18 ch. 4); performance charts; localised defects and treatments (Tables 6, 7). **Deflection survey**: Benkelman beam readings in both wheelpaths, duplicate tests to Table C1, load and temperature corrections, homogeneous sections by cumulative sums, representative deflection (mean + 1.3 s), deflection certificate. **Design**: critical deflection from rut depth against deflection (90% limit), criterion through the traffic to date, remaining life, overlay by eq. 3; structural number and SNC (eqs 1, 2) against the AASHTO required SN; causes of deterioration by the flow charts of Figures 8.1–8.8 and treatments from Tables 10 and 11 per section; quantities and report section |
| Gravel roads | GHA Standard Specification (2007) Section 10; TRRL LR 1111 (1984); Ghana Road Design Guide (2023) | **Material**: every saved sample assessed as wearing course from its own grading, linear shrinkage and CBR, plus borrow pits entered by hand: grading coefficient and shrinkage product, Figure 10.1 zone (good, erodible, ravels, corrugates, slippery) with remedies, Table 10.1 Class 1 or 2 grading, CBR ≥ 20 at 95% MDD. **Design**: annual gravel loss by the TRRL equation for the traffic, rainfall, gradient and gravel type; wearing course thickness for a re-gravelling interval, or the life of an adopted thickness; layers, volumes per km, re-gravelling quantities; crossfall, crown and mitre drain spacing; compaction, tolerances and test numbers; report section |
| Surface dressing | GHA Surface Dressing Manual (2005), Section 6 | Prime, primerseal, single, double and delayed double seals: voids factor (Fig 5.1), texture (Table 5.9), embedment (Fig 5.2), ALD from stone counts, sand patch, emulsion rates, spray rates at temperature, binder and chipping quantities |
| Summary sheet | | One-sample result sheet, plus results as text |
| Boreholes | BS 5930:2015; BS EN ISO 22476-3 (SPT); Skempton (1986); Liao & Whitman (1986); Peck, Hanson & Thornburn (Wolff 1989) or Hatanaka & Uchida (1996); Stroud (1974); Stroud & Butler (1975); BS 8002 | Borehole details, strata, samples and SPT from blow counts (refusal handled), N60 and (N1)60, drawn **borehole log** and N60 against depth, **geotechnical parameters** per stratum (φ', Dr, cu, mv, characteristic values) with your own test values taking precedence |
| Lab strength | BS 1377-5:1990 cl. 3 (oedometer); BS 1377-7:1990 cl. 4, 7, 8 (shear box, unconfined, triaxial UU); BS 1377-8:1990 cl. 7, 8 (triaxial CU, CD); ASTM D2435, D3080, D2166, D2850, D4767, D7181 | **Oedometer**: e–log p, mv per stage, Cc, Cs, σ'p, cv by Taylor root time (or entered t90/t50), k; **triaxial** UU, CU with pore pressure, CD: area correction, stress–strain, pore pressure or volume change, Mohr circles, c' and φ' (and total c, φ for CU), Skempton's A; **shear box**: peak and final envelopes; **unconfined compression**: qu, cu, sensitivity; moisture and density of every specimen. Results go to the borehole stratum at the sample depth (cu, c', φ', mv over σ'v0 to σ'v0 + 100 kPa, cv), test certificates and the report |
| Foundations | BS EN 1997-1 Annex D with a global factor (BS 8004) or DA1 (UK National Annex); Burland & Burbidge (1985); one-dimensional settlement with Boussinesq stresses; FHWA-IF-99-025 (bored piles); API RP 2A-WSD (driven piles) | **Shallow foundations** (strip, square, rectangular, circular; eccentric and inclined loads; groundwater): undrained and drained bearing, settlement, allowable bearing pressure and a pressure-against-width chart. **Single piles**: shaft and base capacity by stratum, allowable load, capacity against toe depth |
| Drainage and culverts | Ghana Road Design Guide (2023) Chapter 13 and Appendix C; FHWA HDS-5 | **Flood**: catchment sub-areas with runoff coefficients (Tables 13.4–13.6, weighted), time of concentration by Kirpich, rainfall intensity from the Appendix C table of the nearest of 71 stations, design and check return periods from Table 13.2; Rational, Modified Rational, NRCS curve number (soil groups A–D, Tables 13.14–13.17) and log-Pearson III analysis of annual peak flows (with transposition from a nearby gauge) compared side by side, the method chosen by catchment size as Table 13.3 recommends. **Culvert**: pipes or boxes in one or more barrels, inlet control (HDS-5) and outlet control headwater, HW/D ≤ 1.5 and allowable headwater, outlet velocity and end treatment (Table 13.51), channel velocity (Table 13.52), minimum sizes, performance curve and the smallest adequate size; report section; **side drains**: rectangular U-drains and storm drains, trapezoidal or V sections, flow collected along the drain with the station rainfall, normal depth (Manning), freeboard, scour and silting velocities (Table 13.52 for unlined drains), longest drain before it must discharge, turn-out and scour check spacing, a 0.6 m minimum U-drain depth and the smallest standard section from 0.6 × 0.6 m to 3.0 × 2.0 m; **bridge waterway** (Road Design Guide section 13.7): surveyed river cross-section with floodplain and channel roughness, normal water level, Bradley backwater with the Guide's base, pier and α2 charts, design and check floods, 0.5 m backwater and 1.5 m freeboard checks, pressure flow and overtopping, contraction, pier and abutment scour, scour levels for the foundations, riprap sizes, the shortest opening and lowest soffit, and a dimensioned cross-section drawing; **culvert sites and catchments**: any number of sites by coordinates (decimal or degrees–minutes–seconds, pasted as a list, or the phone's location), the catchment traced from SRTM elevation data (Priority-Flood and D8), area, longest flow path and slope, the nearest of the 71 Appendix C rainfall stations (from their printed coordinates), the design flood and the proposed culvert for every site in a schedule, and maps of each catchment and of all sites on satellite imagery, a street map or shaded relief, drawn sharp for screen, print and Word; **offline use**: save the elevation data for the area around the sites (or around your location, 5–40 km) before going to site, then trace catchments and draw shaded-relief maps with no connection; **road long section**: every culvert site, the designed culvert, the bridge and the side drains (LHS and RHS bands) at their chainages on the road profile, with data bands for chainage, ground and road levels and cut or fill, a schedule of structures with invert, road level, cover against a minimum (0.6 m default) and status (OK, resize, check cover, to size), duplicate crossings shown once, side drain gradients checked against the profile, overlapping drains flagged, a bill of quantities (barrels by size, headwalls, outlet protection, bridges, side drains by section, turn-outs, scour checks), drawings split into sheets of about 2 km in the report, and an A3 landscape print |
| Slopes and embankments | Bishop (1955) and Fellenius methods of slices; BS EN 1997-1; Osterberg (1957); Terzaghi consolidation; Ghana Road Design Guide (2023) Table 6.9 | **Slope stability**: embankment or cutting through horizontal layers (imported from a borehole with its design parameters, topsoil stripped under fills), water table, crest surcharge and earthquake coefficient; short-term (undrained cu) and long-term (c′, φ′) cases with an automatic search for the critical circle; global factors of safety or Eurocode 7 DA1-C2; cross-section with the slip circles; the steepest safe batter; typical batters and benches. **Soft ground**: settlement under the embankment from Cc/e0/σ′p or mv, time from cv, settlement–time curve, safe fill height on undrained clay and staged construction with strength gain; report section |
| Retaining walls | Rankine and Coulomb earth pressure; BS EN 1997-1 Annex D; BS 8002 practice; BS EN 1992-1-1 + UK NA or BS 8110-1:1997 (reinforcement) | Gravity (mass concrete or masonry) and cantilever walls and culvert headwalls per metre run: sloping backfill, surcharge, water behind the wall, passive resistance in front; forces and moments; sliding, overturning, middle third and bearing (allowable, or Annex D resistance on B − 2e); foundation soil from a borehole; typical proportions, the narrowest base that passes, a headwall for the culvert on the Drainage tab (masonry gravity or reinforced concrete); cross-section with the pressure diagram and resultant; **reinforcement** of stable cantilever walls and headwalls to Eurocode 2 or BS 8110 (chosen per job): design moments and shears at the stem, toe and heel (EC7 Design Approach 1 combinations, or the BS 8110 load factors), steel areas, bar sizes and spacing, minimum and distribution steel, crack spacing, shear without links, stem span/depth, anchorage, laps and curtailment, with a bar layout sketch; report section |
| Concrete | GHA Standard Specification (2007) Section 18 and cl. 2.10 (BS EN 206); BS EN 12390-2, -3, -7; BS EN 12350-2; DoE mix design (BRE) | **Mix design**: class and exposure (Table 18.3 maximum w/c, minimum cement), target mean fck + 12 or k s, free water by the DoE tables for slump, size and aggregate type, cement content, aggregate by absolute volume, fine/coarse split, trial batch with moisture and absorption corrections, trial mix acceptance (cl. 18.5.3), prescribed non-structural mixes (Table 18.4). **Cube tests**: strength and density of cubes or cylinders, sample means to 0.5 N/mm², 15% range rule, 7-day indicator, slump against Table 18.5, conformity to Table 2.4 with the cl. 2.10.3 rules, lot sample sizes (Table 2.10), chart, certificate and report section |
| Report | | **What to include**: tick boxes on the Summary and the Report (one shared choice) pick the tests and designs to print, for example only grading and Atterberg limits; tabs with no data are left out by themselves, tests left out are also taken out of the specification check (a layer with checks not covered reads PARTLY CHECKED, never PASS), and no data is deleted. Cover page (consultant, title, project, road or site, client, report no., revision, status, date, prepared / checked / approved with signature spaces, confidentiality note), contents page with the appendices, a running header (project, report no., revision, status) and "Page n of N" when printed, and the same cover and page breaks when copied to Word. Full report for the project: introduction, scope, methods, results for every sample, assessment against the specification, field compaction, DCP survey, asphalt mix design, pavement design, pavement rehabilitation, gravel road design, surface dressing, ground investigation with borehole logs, laboratory strength and consolidation tests, geotechnical parameters, foundation design, slopes and embankments, concrete, drafted conclusions and recommendations, sign-off and an appendix of charts per sample. Copy into Word with tables and charts, copy as text, or print / save as PDF **Site and sample photos** (added on the Sample tab, with caption, type, sample or pit, location, coordinates and date) are printed as a numbered appendix, in the PDF and in the Word copy. Photos are reduced to 1600 px, which also removes the hidden camera data; the date and position read from the camera are shown in editable fields. They are kept in the browser database on the device and travel in the backup file, not in "Copy project data". |
| Send feedback | | Last tab: testers describe a wrong result, error, layout problem or idea, then open a pre-filled issue on the public GitHub repository or copy the text for WhatsApp or email. Optional technical details (page, app version, specification, browser); no project data is sent |


Every tab opens with **How to use this tab**, a short guide to what the tab is for and the steps in order. The Sample tab has a **backup file** (download and open the whole project, with its own specifications and traced catchments, as one `.json` file) **paste from Excel** (a block of copied cells fills any table of inputs down and across from the box pasted into, adding rows where the table can grow), and **blank data sheets** to print on A4 for sieving, Atterberg limits, compaction, CBR, sand replacement, DCP, borehole logs and culvert site records.
### Built-in GHA specifications
Taken from the *GHA Standard Specification for Road and Bridge Works (2007, v1.1)*. Each layer's note gives the clause or table its values came from.

- **Earthworks and natural gravel** (Sections 5, 8, 10, 12): embankment fill, selected fill, subgrade top 300 mm, culvert backfill, gravel wearing course classes 1 and 2, G30/G40/G60 subbase, G60/G80 base.
- **Graded crushed stone** (Section 13): classes A–C base 0/30, 0/40 and subbase 0/40, 0/60; class D base and subbase.
- **Material for stabilisation** (Section 14): natural material before cement or lime treatment.

Stone tests and results after stabilisation are on the Road materials tab. Not checked yet: organic matter, sulfate content, methylene blue, sand equivalent, stripping and elongation index.

## Project layout

```
src/core.js     calculation engine (no DOM); used by the page and the tests
src/sample.js   example dataset (made up, for demonstration)
src/guide-ui.js the "How to use this tab" guides
src/sheets-ui.js printable blank data sheets
src/paste-ui.js paste a block of cells from Excel into any table
src/seal.js     surface dressing design (GHA Surface Dressing Manual 2005)
src/road.js     road materials: field density, aggregate tests, stabilisation design
src/found.js    boreholes, SPT, parameters, shallow foundations and piles (no DOM)
src/found-ui.js Boreholes and Foundations tabs (inlined into the page by build.js)
src/lab.js      oedometer, triaxial, shear box and unconfined compression (no DOM)
src/lab-ui.js   Lab strength tab (inlined into the page by build.js)
src/asphalt.js  Marshall asphalt mix design: blending, volumetrics, optimum binder content (no DOM)
src/asphalt-ui.js Asphalt mix tab (inlined into the page by build.js)
src/rehab.js    pavement evaluation, deflection and overlay design to TRL ORN 18 (no DOM)
src/rehab-ui.js Rehabilitation tab (inlined into the page by build.js)
src/gravel.js   gravel wearing course material, gravel loss and thickness (no DOM)
src/gravel-ui.js Gravel roads tab (inlined into the page by build.js)
src/slope.js    slope stability, embankment settlement and staged construction (no DOM)
src/slope-ui.js Slopes tab (inlined into the page by build.js)
src/concrete.js concrete mix design, cube results and conformity (no DOM)
src/concrete-ui.js Concrete tab (inlined into the page by build.js)
src/feedback-ui.js Send feedback tab (inlined into the page by build.js)
src/drain.js    flood estimate and culvert hydraulics (no DOM)
src/drain-ui.js Drainage tab (inlined into the page by build.js)
src/bridge.js   bridge waterway: backwater, freeboard, scour, riprap (no DOM)
src/bridge-ui.js bridge waterway sheet and cross-section drawing on the Drainage tab
src/catchment.js catchment delineation from elevation tiles (no DOM)
src/catchment-ui.js culvert sites, tile loading and the catchment maps on the Drainage tab
src/longsec.js  chainage and label helpers for the road long section (no DOM)
src/longsec-ui.js road long section drawing, schedule and A3 print on the Drainage tab
src/wall.js     retaining wall stability and reinforcement (no DOM)
src/wall-ui.js  Retaining walls tab (inlined into the page by build.js)
src/pits.js     borrow pit grouping, statistics, suitability and volumes (no DOM)
src/pits-ui.js  Borrow pits tab (inlined into the page by build.js)
src/pave.js     traffic, Road Note 31 catalogue and AASHTO 1993 flexible pavement design (no DOM)
src/pave-ui.js  Pavement design tab (inlined into the page by build.js)
src/app.html    the page: layout, charts, specification library
build.js        builds geolab.html (single file) and dist/ (installable app)
geolab.html     built single-file app; open it in a browser
pwa/            installable-app files: manifest, service worker, install/update script, icons
docs/           sources used and an example report (PDF)
test/test.js    calculation checks against hand-worked values
test/seal.test.js  surface dressing checks against the manual's worked examples
test/road.test.js  road materials checks against hand-worked values
test/found.test.js boreholes and foundations checks against hand-worked values and published tables
test/pave.test.js  pavement design checks, including the AASHTO 1993 worked example and Road Note 31 chart cells
test/pits.test.js borrow pit checks: pit names, statistics, suitability and volumes
test/wall.test.js retaining wall checks: Ka, Kp, thrust, sliding, overturning, eccentricity, bearing, a rigid block by hand, and the reinforcement (Concrete Centre EC2 Example 3.1, BS 8110 Table 3.8, stem, toe and heel moments by hand, VRd,c, Table 7.3N, anchorage)
test/drain.test.js drainage checks: Appendix C intensities, Table 13.2, Rational method and the Guide's culvert example
test/bridge.test.js bridge waterway: section geometry, normal stage, Bradley backwater, scour and riprap equations, shortest opening
test/longsec.test.js long section: chainage parsing and formatting, label rows, profile
test/catchment.test.js catchments: Mercator, terrarium decoding, coordinates, Priority-Flood, D8, a synthetic valley in and across tiles
test/concrete.test.js concrete checks: strength, conformity rules, GHA tables and the DoE mix design
test/slope.test.js slope checks against Taylor's charts and the infinite slope, settlement, staged construction
test/gravel.test.js gravel road checks: Gc, Sp, Figure 10.1 zones, Table 10.1, gravel loss, thickness and turnouts
test/rehab.test.js rehabilitation checks: deflection beam, sections, eq. 3, structural number and the cause flow charts
test/asphalt.test.js asphalt mix checks, including the MS-2 Table 5.1 worked example and GHA tables
test/lab.test.js   lab strength and consolidation checks: hand-worked values and parameters recovered from made-up readings
```

## Build and test

Requires Node.js 18 or later. There are no dependencies.

```
node test/test.js        # prints ALL TESTS PASSED
node test/seal.test.js   # prints SEAL TESTS PASSED
node test/road.test.js   # prints ROAD TESTS PASSED
node test/found.test.js  # prints FOUNDATION TESTS PASSED
node test/lab.test.js    # prints LAB TESTS PASSED
node test/pave.test.js   # prints PAVEMENT TESTS PASSED
node test/asphalt.test.js # prints ASPHALT TESTS PASSED
node test/rehab.test.js   # prints REHAB TESTS PASSED
node test/gravel.test.js  # prints GRAVEL TESTS PASSED
node test/slope.test.js   # prints SLOPE TESTS PASSED
node test/concrete.test.js # prints CONCRETE TESTS PASSED
node test/drain.test.js   # prints DRAIN TESTS PASSED
node test/bridge.test.js  # prints bridge tests passed
node test/catchment.test.js # prints catchment tests passed
node test/longsec.test.js # prints longsec tests passed
node test/wall.test.js    # prints WALL TESTS PASSED
node test/pits.test.js    # prints PITS TESTS PASSED
node build.js            # writes geolab.html and dist/
```

Open `geolab.html` in any modern browser. Save each sample to the project on the Sample tab; the report covers every saved sample. Data is kept in that browser's local storage. Use **Copy sample data** and **Copy this specification** to move work between computers.

### Road materials: assumptions to check
- 10% fines value is rounded to the nearest 10 kN at 10 kN or more, otherwise to 1 kN (BS 812-111). Table 12.1 does not say whether its 10% fines minimum is dry or soaked; GeoLab checks the dry value, and reads "ratio dry/soaked ≥ 0.6" as wet/dry ≥ 60%.
- Gravel ICL is the lowest content whose pH is within 0.02 of the 10% lime control (GHA cl. 2.9.3), rounded to 0.5%. Without a control it is taken where the pH stops rising.
- Design stabiliser content is the lowest content meeting every target (interpolated between tested contents), at least ICL + 1% (cl. 14.5), rounded up to 0.5%. Treated PI and PM limits are checked as "not more than".
- Spreading rate assumes the layer is built at the specified % of the mix MDD (97% base, 95% subbase).
- UCS is load ÷ area with no height/diameter correction. Particle density by BS EN 1097-6 uses the density of water at the entered temperature.

### Surface dressing chart readings
Figures 5.1 (basic voids factor) and 5.2 (embedment allowance) are charts in the manual. GeoLab uses values read from them, and reproduces the manual's worked examples (cl. 6.6). The basic voids factor is rounded to 0.01, as in those examples. Each reading can be overridden on the page.

## Install as an app (desktop and phone)

GeoLab is a Progressive Web App. Once it is hosted, users install it from the browser. It gets its own icon and window, works offline, and updates itself.

**Publish (one time).** In the repository open *Settings > Pages > Build and deployment* and set *Source* to **GitHub Actions**. After that, every push to `main` that changes `geolab/` runs the tests, builds `dist/` and publishes it at **https://soundwisdom.github.io/soillab/**. The workflow is `.github/workflows/geolab-pages.yml` at the repository root (GitHub only runs workflows from there). It can also be run by hand from the *Actions* tab.

**Install.**
- Android (Chrome): open the link, then tap **Install** on the GeoLab bar or *menu > Install app*.
- iPhone and iPad (Safari): open the link, tap **Share**, then **Add to Home Screen**.
- Windows and Mac (Chrome or Edge): open the link, then click **Install** on the GeoLab bar or the install icon in the address bar.

**Updates.** When a new version is published, an open copy shows *A new version of GeoLab is ready* with a Reload button. Projects are kept.

**Data.** Projects are stored on each device, in that browser's storage. The app asks the browser to keep this data, but uninstalling the app or clearing site data deletes it. Use *Copy project data* (Sample tab) to keep a backup or move a project to another device.

To redraw the icons: `python3 pwa/make-icons.py` (needs Pillow).
