# soillab

For analysing and reporting of laboratory and field test results.

## What is in this repository

| Folder | What it is | How to use it |
|---|---|---|
| `/` (this folder) | **soillab**, a Python command-line tool: reads test results from CSV or Excel and writes an HTML report and Excel summary | See *Install* and *Quick start* below |
| [`geolab/`](geolab/) | **GeoLab**, a browser app for the lab and field: enter readings, get results, check against GHA 2007 or your own specification, DCP survey, surface dressing design, full project report. Installs on phones and desktops and works offline | Open **https://soundwisdom.github.io/soillab/**, or see [geolab/README.md](geolab/README.md) |

Both tools are kept separate: changes to one do not affect the other. GeoLab is published to GitHub
Pages automatically when `geolab/` changes on `main` (`.github/workflows/geolab-pages.yml`).

## soillab (Python tool)

`soillab` reads soil test data from CSV files or an Excel workbook, does the calculations, classifies
and describes each sample, and produces a branded HTML report with charts and an Excel summary.

| Test | What is calculated |
|---|---|
| Moisture content (ASTM D2216 / BS 1377-2) | Moisture content from masses, mean of determinations |
| Atterberg limits (ASTM D4318 / BS 1377-2) | Liquid limit by **Casagrande cup** (25 blows) or **fall cone** (20 mm), plastic limit, plasticity index, non-plastic |
| Particle size distribution (ASTM D6913 / BS 1377-2) | % passing, gravel/sand/fines, D10, D30, D60, Cu, Cc |
| Hydrometer / sedimentation (BS 1377-2 9.5 / ASTM D7928) | Particle diameters by Stokes' law, % finer, joined onto the sieve curve; silt and clay (<0.002 mm) percentages |
| Compaction / Proctor (ASTM D698, D1557 / BS 1377-4) | Dry densities, MDD and OMC from a fitted curve, 0/5/10 % air-voids lines |
| CBR (BS 1377-4 / ASTM D1883) | CBR at 2.5 mm and 5.0 mm, zero correction for concave-up curves, top/bottom faces |
| Triaxial UU (BS 1377-7 / ASTM D2850) | Undrained shear strength c<sub>u</sub> per specimen and mean, Mohr circles |
| Triaxial CU / CD (BS 1377-8 / ASTM D4767, D7181) | Effective c′ and φ′ from a best-fit envelope (total-stress c, φ if no pore pressures) |
| Classification (ASTM D2487, USCS) | Group symbol and group name, including dual symbols (e.g. SW-SM, GP-GC) |
| Description (BS 5930 / BS EN ISO 14688) | e.g. *"Stiff brown slightly sandy CLAY of intermediate plasticity"*: plasticity class (CI, MH…), consistency from I<sub>c</sub>, density from SPT N, strength term from c<sub>u</sub> |
| Field density (nuclear, sand replacement, core cutter) | Dry density, relative compaction against the lab MDD, moisture vs OMC, pass/fail |

The report flags data problems such as an unbracketed compaction peak, points above the zero air voids
line, extrapolated liquid limits, and plastic limit trials that disagree.

## Install

```bash
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -e ".[dev]"
```

## Quick start

```bash
# try it on the example data
soillab report examples/data -o output/report.html --excel output/summary.xlsx --project "My project"

# print a summary table in the terminal
soillab summary examples/data

# make a blank Excel workbook to fill in
soillab template my_results.xlsx

# make a report settings file for your company name, logo and colours
soillab init-config soillab.toml
```

Then open `output/report.html` in a browser; it prints cleanly to PDF. `examples/example_report.html`
shows what a report looks like.

## Input data

Provide **either** a folder containing any of these CSV files **or** one Excel workbook with sheets
of the same names. You only need the tables for the tests you ran.

| File / sheet | One row per | Key columns |
|---|---|---|
| `samples` | sample | `sample_id`, `location`, `depth_m`, `description` (logged), `colour`, `spt_n` |
| `moisture` | determination | `sample_id` + moisture* |
| `atterberg` | LL point or PL trial | `sample_id`, `test` (`LL`, `PL` or `NP`), `method` (`casagrande` / `cone`), `blows` or `penetration_mm` + moisture* |
| `psd` | sieve | `sample_id`, `sieve_mm` (0 = pan), `mass_retained_g`, `total_dry_mass_g` (optional) |
| `hydrometer` | hydrometer reading | `sample_id`, `time_min`, `reading` (1.0215 or 21.5), `temperature_C`, `specimen_dry_mass_g`, `specific_gravity`, `meniscus_correction`, `dispersant_reading`, `hydrometer_a_mm` + `hydrometer_b_mm` (or `effective_depth_mm`), `separating_sieve_mm` |
| `compaction` | compaction point | `sample_id`, `mould_mass_g`, `mould_soil_mass_g`, `mould_volume_cm3` (or `bulk_density_Mgm3`), `specific_gravity`, `test_type` + moisture* |
| `cbr` | force-penetration reading | `sample_id`, `face` (`top`/`bottom`, optional), `penetration_mm`, `force_kN`, `moisture_pct`, `dry_density_Mgm3` |
| `triaxial` | specimen at failure | `sample_id`, `test_type` (`UU`, `CU`, `CD`), `cell_pressure_kPa`, `deviator_stress_kPa`, `pore_pressure_kPa` (CU/CD) |
| `field` | field test | `test_id`, `wet_density_Mgm3` (or `dry_density_Mgm3`), `reference_sample` (or `mdd_Mgm3` + `omc_pct`), `min_relative_compaction_pct` (default 95), `moisture_tolerance_pct` + moisture* |

\*Moisture is either `moisture_pct` directly, **or** `container_mass_g`, `wet_mass_g` (container + wet soil)
and `dry_mass_g` (container + dry soil).

Units: grams, cm³, Mg/m³ (= g/cm³), mm and percent. Column names are not case-sensitive. The `guide`
sheet in the template workbook describes every column. See `examples/data/` for a complete worked set.

For **washed** grading, enter the total dry mass before washing in `total_dry_mass_g`. Material lost
through the 0.075 mm sieve is then counted as fines automatically.

## Company branding

Report settings live in a `soillab.toml` file. Make one with `soillab init-config`, then edit it:

```toml
[company]
name = "Your Company Ltd"
address = "Street, Town, Postcode"
phone = "..."
email = "..."
website = "..."
logo = "logo.png"           # PNG, JPG or SVG, relative to this file
accent_colour = "#2b6cb0"   # headings, charts and highlights

[report]
title = "Laboratory and field test results"
project = "..."
job_number = "..."
client = "..."
report_number = "..."
revision = "0"
prepared_by = "..."
checked_by = "..."
approved_by = "..."
footer = ""                 # replaces the default method notes
```

`soillab report` uses `soillab.toml` automatically if it is in the data folder or beside the workbook.
Otherwise pass `--config path/to/soillab.toml`. The logo is embedded, so the report stays a single file.
`--title` and `--project` override the file. Filling in `prepared_by`, `checked_by` or `approved_by` adds a
sign-off block.

## Using it from Python

```python
from soillab import load_dataset, analyse_dataset
from soillab.report import write_html, write_excel

results = analyse_dataset(load_dataset("my_results.xlsx"))
print(results.summary())
results.samples["BH1-3.0"].compaction.max_dry_density
write_html(results, "report.html", title="Site investigation", project="Job 1234")
```

The calculation functions in `soillab.moisture`, `soillab.atterberg`, `soillab.psd`,
`soillab.compaction`, `soillab.classification` and `soillab.field` can also be used on their own.

## Method notes and limitations

- **Liquid limit:** a straight line is fitted through all points, against log(blows) for the cup or
  against penetration for the cone. One-point methods are not implemented.
- **Compaction:** a quadratic is fitted for 3–4 points and a cubic for 5 or more. MDD and OMC are the
  maximum of that curve within the tested moisture range. If the maximum falls at the end of the range,
  the report warns that the peak is not bracketed.
- **Classification:** uses USCS (ASTM D2487) boundaries: gravel/sand at 4.75 mm and sand/fines at
  0.075 mm. Organic soils (OL, OH, PT) cannot be identified from these tests.
- **BS 5930 descriptions** use BS boundaries (2 mm, 0.063 mm; 0.075 mm if there is no 0.063 mm result).
  A soil is described as fine (CLAY/SILT) at 35 % fines or more. CLAY or SILT comes from the A-line, and
  plasticity is L <35, I 35–50, H 50–70, V 70–90, E >90.
  - Secondary terms, as % of the whole sample:
    - fines in coarse soil: *slightly* 1–5, plain 5–15, *very* 15–35
    - other coarse fraction: *slightly* 5–20, plain 20–40, *very* >40
  - Consistency comes from I<sub>c</sub> = (LL − w)/PI: very soft, soft, firm, stiff, very stiff.
  - Density comes from SPT N: 0–4–10–30–50.
  - Editions and company practice differ, so all these thresholds are constants at the top of
    `src/soillab/bs5930.py` and can be changed. Colour and structure (fissures etc.) can't be measured.
    Give `colour` in the samples table and read the generated description alongside the logged one.
- **Hydrometer:** D = 0.005531·√(η·H<sub>r</sub>/((ρ<sub>s</sub>−1)·t)) with water viscosity η from the
  temperature. Effective depth comes from the hydrometer calibration H<sub>r</sub> = a − b·R<sub>h</sub>, where
  R<sub>h</sub> = R<sub>h</sub>′ + C<sub>m</sub>. % finer = 100·ρ<sub>s</sub>·(R<sub>h</sub>′ − R<sub>0</sub>′)/(m·(ρ<sub>s</sub>−1))
  for 1000 ml of suspension.
  - If `separating_sieve_mm` is given (e.g. 2 for material passing 2 mm), results are scaled by the
    % passing that sieve so they join the sieve curve.
  - Points coarser than the finest sieve are dropped, and the curve is not allowed to rise as size
    decreases. If hydrometer results exceed the sieve result, the report warns you.
  - Silt and clay are given only when there are hydrometer results. Clay is the % finer than
    0.002 mm, and silt is fines (at 0.075 mm) minus clay.
- **CBR:** standard forces are 13.24 kN at 2.5 mm and 19.96 kN at 5.0 mm, and the higher value is
  reported. Where the curve is concave upwards at the start, the zero point moves to where a tangent
  through its steepest part meets zero force.
- **Triaxial:** c′ and φ′ come from a least-squares line through the failure points in s′–t space. Give
  stresses at failure. Full stress-strain curves are not read.
- Errors in one sample, such as too few points, are recorded in the report; they do not stop the run.
- Results should be checked by a competent person before use.

## Development

```bash
pytest
```
