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
| Summary sheet | | Report page, plus results as text to paste into Word |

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
src/app.html    the page: layout, charts, specification library
build.js        inlines core.js and sample.js into app.html to produce geolab.html
geolab.html     built single-file app; open it in a browser
test/test.js    calculation checks against hand-worked values
```

## Build and test

Requires Node.js 18 or later. There are no dependencies.

```
node test/test.js    # prints ALL TESTS PASSED
node build.js        # writes geolab.html
```

Open `geolab.html` in any modern browser. Data is kept in that browser's local storage. Use **Copy sample data** and **Copy this specification** to move work between computers.
