# GeoLab

A soil laboratory worksheet for road and earthworks materials. It records lab readings, calculates results, classifies the soil, and checks the material against a specification. Ghana Highway Authority (GHA) 2007 requirements are built in, and you can add developer or project specifications.

GeoLab is a prototype. A competent engineer must check all results before they are issued.

## Modules

| Tab | Standards | Output |
|---|---|---|
| Grading | BS 1377-2 / ASTM D6913 sieve sets; hydrometer BS 1377-2 cl. 9.5 or ASTM D7928 (152H) | % passing down to clay sizes, silt and clay fractions, activity, gravel/sand/fines, D10/D30/D60, Cu, Cc, grading modulus, wearing course Gc |
| Atterberg limits | BS 1377-2 cone (cl. 4.3) or Casagrande multipoint (ASTM D4318) | LL, PL, PI, linear shrinkage, plasticity modulus, flow line, plasticity chart |
| Classification | ASTM D2487, AASHTO M 145, BS 5930 | USCS symbol and name, AASHTO group and group index, BS plasticity class |
| Compaction | BS 1377-4 light/heavy, ASTM D698/D1557, GHA S1 | MDD, OMC, curve with air-voids lines |
| CBR | BS 1377-4 / ASTM D1883 | CBR per specimen, with origin correction and swell; CBR at any % of MDD |
| Specification check | Built-in GHA 2007 specifications plus your own | Pass/fail per layer, grading envelopes, field compaction (per test and per lot) |
| DCP survey | TRL ORN 8, ASTM D6951 | In-situ CBR per layer band, layers found from the penetration curve, DSN800, CBR along the road, 10th percentiles, uniform sections (AASHTO 1993 cumulative difference) |
| Surface dressing | GHA Surface Dressing Manual (2005), Section 6 | Prime, primerseal, single, double and delayed double seals: voids factor (Fig 5.1), texture (Table 5.9), embedment (Fig 5.2), ALD from stone counts, sand patch, emulsion rates, spray rates at temperature, binder and chipping quantities |
| Summary sheet | | One-sample result sheet, plus results as text |
| Report | | Full report for the project: introduction, scope, methods, results for every sample, assessment against the specification, field compaction, DCP survey, surface dressing, drafted conclusions and recommendations, sign-off and an appendix of charts per sample. Copy into Word with tables and charts, copy as text, or print / save as PDF |

### Built-in GHA specifications
Taken from the *GHA Standard Specification for Road and Bridge Works (2007, v1.1)*. Each layer's note gives the clause or table its values came from.

- **Earthworks and natural gravel** (Sections 5, 8, 10, 12): embankment fill, selected fill, subgrade top 300 mm, culvert backfill, gravel wearing course classes 1 and 2, G30/G40/G60 subbase, G60/G80 base.
- **Graded crushed stone** (Section 13): classes A–C base 0/30, 0/40 and subbase 0/40, 0/60; class D base and subbase.
- **Material for stabilisation** (Section 14): natural material before cement or lime treatment.

Not checked yet: stone tests (LAA, 10% FACT, flakiness, water absorption), organic matter, sulfate, and results after stabilisation (UCS, cured CBR).

## Project layout

```
src/core.js     calculation engine (no DOM); used by the page and the tests
src/sample.js   example dataset (made up, for demonstration)
src/seal.js     surface dressing design (GHA Surface Dressing Manual 2005)
src/app.html    the page: layout, charts, specification library
build.js        builds geolab.html (single file) and dist/ (installable app)
geolab.html     built single-file app; open it in a browser
pwa/            installable-app files: manifest, service worker, install/update script, icons
docs/           sources used and an example report (PDF)
test/test.js    calculation checks against hand-worked values
test/seal.test.js  surface dressing checks against the manual's worked examples
```

## Build and test

Requires Node.js 18 or later. There are no dependencies.

```
node test/test.js        # prints ALL TESTS PASSED
node test/seal.test.js   # prints SEAL TESTS PASSED
node build.js            # writes geolab.html and dist/
```

Open `geolab.html` in any modern browser. Save each sample to the project on the Sample tab; the report covers every saved sample. Data is kept in that browser's local storage. Use **Copy sample data** and **Copy this specification** to move work between computers.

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
