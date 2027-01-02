/* ---------- "How to use this tab": a short guide at the top of every tab ----------
   Inlined into the page script by build.js (at the GUIDEUI marker in app.html). Each entry: what the tab is for,
   the steps in order, and tips. Plain words for site and laboratory staff; standards named once. */
const GUIDE = {
  project: ['Name the project and the sample you are testing, and keep the project safe.', [
    'Fill in the project, client, sample ID, location and who tested and checked it. These head the summary sheet and the report.',
    'Enter the tests for the sample on the next tabs (Grading to CBR).',
    'Press <b>Save this sample to the project</b>, then <b>Start a new sample</b> for the next one. The report covers every saved sample.',
    'Add photos of the site, pits, samples and tests under <b>Site and sample photos</b>, with a caption for each. They are printed at the end of the report.',
    'At the end of each day press <b>Download backup file</b> and keep the file off the phone (memory card, e-mail, computer).'],
    'Your work is kept in this browser only. Clearing the browser data or reinstalling it deletes it, so back up.'],
  grading: ['Particle size distribution by wet or dry sieving (BS 1377-2 / ASTM D6913 / GHA S7), with an optional hydrometer for the fines.', [
    'Choose the sieve set, then enter the total dry mass and the mass retained on each sieve.',
    'Read the percentage passing, the grading curve and the coefficients (D10, D30, D60, Cu, Cc).',
    'For fine soils tick the hydrometer and enter its readings to extend the curve to silt and clay sizes. GHA S9 needs only three readings.'],
    'The classification at the bottom needs the Atterberg limits from the next tab.'],
  limits: ['Liquid limit, plastic limit, plasticity index and linear shrinkage (BS 1377-2 / ASTM D4318 / GHA S6).', [
    'Choose the cone penetrometer or the Casagrande cup.',
    'Enter at least three liquid limit points (penetration or blows with the tin masses), then the plastic limit tins.',
    'Enter the linear shrinkage mould readings if you ran it. Tick non-plastic if the soil could not be rolled.'],
    'The flow line is drawn as you type; points far from the line are worth repeating.'],
  compaction: ['Maximum dry density and optimum moisture content (BS 1377-4 / AASHTO T 180 / GHA).', [
    'Choose the method (it sets the mould volume) and enter the mould mass. For the vibrating hammer (GHA S4) also enter the height of each specimen.',
    'For each point enter the mould + wet soil mass and the moisture tin masses.',
    'Read the MDD and OMC from the fitted curve; check the points sit below the zero-air-voids line.',
    'If more than 5% of the sample is over 19 mm, enter the specific gravity of the stone. Field densities are then compared with the corrected MDD.'],
    'Enter Gs if you know it; the air-voids lines use it.'],
  cbr: ['California Bearing Ratio of compacted specimens (BS 1377-4 / AASHTO T 193 / GHA S2).', [
    'Choose the method and the load unit (kN, or ring divisions with the ring factor).',
    'For each specimen enter the mould, the density and moisture data, then the loads at each penetration, top and bottom.',
    'Read the CBR at 2.5 and 5.0 mm (corrected where the curve starts concave) and the CBR at the specified density.'],
    'Three specimens at different compactive efforts give the CBR against density chart. GHA S2 uses three alike, at 100% of MDD, and reports their mean.'],
  spec: ['Checks the sample against the specification for the layer it is meant for (GHA 2007 or your own).', [
    'Pick the specification, then tick the layers on this job.',
    'Read pass or fail for each property: grading envelope, LL, PI, PM, CBR, swell.',
    'Enter field density tests under Field compaction check to compare them with the MDD.'],
    'You can copy a standard specification and edit it for a client on this tab.'],
  pits: ['Groups saved samples by borrow pit and gives the statistics and best use of each pit.', [
    'Save each sample on the Sample tab with its pit name in the sample ID or location.',
    'Check each sample is in the right pit; change the pit for a sample here if needed.',
    'Read the mean, range and characteristic values for each pit, and the layers the material passes for.'],
    'The Gravel roads and Report tabs use these pit results.'],
  dcp: ['Dynamic Cone Penetrometer survey of an existing road (TRL ORN 8 / ORN 31).', [
    'Set the cone and hammer, the road and the layers, then add a test point for each DCP test.',
    'Enter the depth reading after each set of blows.',
    'Read the layer strengths (mm/blow and CBR), the DN chart and the survey along the road.'],
    'The Pavement design and Rehabilitation tabs can use the DCP results for the existing road.'],
  road: ['Field density (sand replacement or core cutter), aggregates and stabilisation.', [
    'Add a field test for each density test and enter its readings; the result compares it with the MDD.',
    'Use the buttons at the top for aggregate tests (ACV, TFV, LAA, flakiness), lime or cement stabilisation (ICL) and test certificates.'],
    'Calibrate the sand and cone once per batch of sand; the calibration is kept with the project.'],
  mix: ['Asphalt concrete mix design by the Marshall method (Asphalt Institute MS-2, GHA specification).', [
    'Enter the stockpile gradings and the proportions to blend them; check the combined grading in the envelope.',
    'Enter the Marshall specimens at each bitumen content: masses, stability and flow.',
    'Read the optimum bitumen content and the checks on stability, flow, VMA, VFB and air voids.'],
    ''],
  pave: ['New pavement design for the traffic (TRL ORN 31, AASHTO 1993 check).', [
    'Enter the traffic counts, growth and design life, or an axle load survey, to get the cumulative standard axles.',
    'Enter the subgrade CBR (from the samples or the DCP survey).',
    'Read the ORN 31 structure from the charts and the layer thicknesses.'],
    ''],
  rehab: ['Condition and deflection surveys and overlay design for an existing road (TRL ORN 18).', [
    'Enter the condition survey block by block (cracking, rutting, potholes, edge, drainage).',
    'Enter the Benkelman beam deflections; the tab corrects them and splits the road into homogeneous sections.',
    'Read the remaining life, the overlay thickness and the treatment for each section.'],
    ''],
  gravel: ['Gravel wearing course: material quality, gravel loss and re-gravelling (GHA 2007 Section 10, TRRL LR 1111).', [
    'Enter the road, traffic, rainfall and gradient.',
    'Check the samples and borrow pits against Figure 10.1 and the Class 1 or 2 grading.',
    'Read the annual gravel loss, the thickness for the re-gravelling interval and the quantities.'],
    ''],
  drain: ['Floods, culverts, bridges and side drains (Ghana Road Design Guide 2023, Chapter 13).', [
    '<b>Culvert sites:</b> enter each crossing\'s latitude and longitude and press <b>Trace all sites</b>; each gets its catchment, the nearest rainfall station, the flood and a proposed culvert, with a map. Before going to a site with no signal, open the options and press <b>Save the area around the sites</b>.',
    '<b>Design flood:</b> choose the rainfall station nearest the site, the road class and the structure, then enter the catchment areas, flow path and slope (or use a traced catchment). The flood is worked out by every method that applies (Rational, NRCS curve number, a gauge record if you have one) and the one Table 13.3 recommends for the catchment size is used.',
    '<b>Culvert:</b> check a size, or press <b>Find the smallest adequate size</b>.',
    '<b>Bridge waterway:</b> enter the river cross-section and the bridge, and read the backwater, freeboard and scour; <b>Find the shortest opening</b> proposes a length and soffit level.',
    '<b>Side drains:</b> enter each drain; rectangular drains get the smallest standard U-drain or storm drain.',
    '<b>Road long section:</b> check the chainages of the structures, enter or paste the road profile, then print it on A3.'],
    'Open "What this tab does, and what the road design classes mean" for the road classes A to E.'],
  seal: ['Surface dressing design (GHA / Ministry of Roads Surface Dressing Manual 2005): chippings and binder rates.', [
    'Choose the treatment and enter the traffic and the existing surface.',
    'Enter the chipping size, ALD and flakiness, and the voids factor items.',
    'Read the spray rate and the chipping spread rate for each layer.'],
    ''],
  bh: ['Borehole logs and geotechnical parameters (BS 5930).', [
    'Add a borehole and enter its strata with descriptions and depths.',
    'Enter the samples and in-situ tests (SPT, with the hammer energy).',
    'Read the log, the N60 profile and the parameters derived for each stratum.'],
    'The Foundations, Slopes and Retaining walls tabs can take their soil from a borehole.'],
  lab: ['Laboratory strength and consolidation tests: oedometer, triaxial, shear box, UCS.', [
    'Add a test of the right type and enter the specimen details.',
    'Enter the load stages and readings.',
    'Read the results (cv, mv, Cc, σ′p; c′ and φ′; cu) and the plots.'],
    ''],
  fdn: ['Shallow foundations and single piles (BS EN 1997-1, BS 8004).', [
    'Choose shallow foundation or pile and enter the size, depth and loads.',
    'Enter the soil, or import it from a borehole.',
    'Read the bearing resistance, settlement and allowable pressure, or the pile capacity against depth.'],
    ''],
  slope: ['Slope stability of embankments and cuttings, and settlement on soft ground.', [
    'Enter the slope height and batter, then the soil layers (or import them from a borehole) and the water table.',
    'Read the factor of safety for the short and long term from the critical slip circle.',
    'Use the soft ground section for settlement, time and the safe fill height.'],
    ''],
  wall: ['Gravity and cantilever retaining walls and culvert headwalls (Rankine / Coulomb, BS 8002 practice), with the reinforcement of cantilever walls to Eurocode 2 or BS 8110.', [
    'Choose the wall type and enter its dimensions, or press the button for typical proportions.',
    'Enter the backfill, surcharge and water, and the foundation soil.',
    'Read sliding, overturning, eccentricity and bearing; the narrowest base that passes can be found.',
    'For a reinforced concrete cantilever wall that is stable, choose Eurocode 2 or BS 8110, enter the concrete, steel and covers, and read the bars for the stem, toe and heel.'],
    'A headwall can be sized for the culvert on the Drainage tab.'],
  conc: ['Concrete mix design (BRE DoE method) and concrete test results.', [
    'Enter the characteristic strength, margin, cement and aggregate types and the slump or Vebe.',
    'Read the water/cement ratio, the water, cement, fine and coarse aggregate contents, and a trial batch.',
    'Enter cube results to check conformity.'],
    ''],
  summary: ['A one-page summary of the laboratory results for the sample that is open.', [
    'Under <b>What to include</b>, tick the tests you need. Tests with no data are left out by themselves.',
    'Check every result is there.',
    'Copy the summary as text, or print it.'],
    'For the full project report use the Report tab.'],
  report: ['The report for the whole project, with only the parts you choose.', [
    'Under <b>What to include</b>, tick the tests and designs you need, for example only Grading and Atterberg limits. The choice is shared with the Summary and can be changed at any time; no data is deleted.',
    'Fill in the report details (prepared for, by, reference) and any further recommendations.',
    'Read through the report: it covers every saved sample that has results among the tests ticked.',
    'Press <b>Copy report for Word</b> and paste it into Word, or <b>Print or save as PDF</b>.'],
    'Charts and maps are included as sharp images when copied to Word.'],
};
document.addEventListener('toggle', (e) => { if (e.target.classList && e.target.classList.contains('guide')) S.ui.guideOpen = e.target.open; }, true);
function guideHtml(tab) {
  const g = GUIDE[tab]; if (!g) return '';
  const [what, steps, tip] = g;
  return `<details class="share guide" style="margin:0 0 12px"${S.ui.guideOpen ? ' open' : ''}><summary>How to use this tab</summary><div style="margin-top:8px"><p>${what}</p><ol style="margin:6px 0 6px 20px;padding:0">${steps.map((s) => `<li style="margin:3px 0">${s}</li>`).join('')}</ol>${tip ? `<p class="sub">${tip}</p>` : ''}<p class="sub"><b>From Excel:</b> copy a block of cells, click the first box to fill in a table here, and paste. The values fill down and across in the order of the boxes, and rows are added where the table has an Add button.</p></div></details>`;
}
