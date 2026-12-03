# soillab

For analysing and reporting of laboratory and field test results.

`soillab` reads soil test data from CSV files or an Excel workbook, does the calculations, classifies
each sample and produces an HTML report with charts and an Excel summary.

| Test | What is calculated |
|---|---|
| Moisture content (ASTM D2216 / BS 1377-2) | Moisture content from masses, mean of determinations |
| Atterberg limits (ASTM D4318 / BS 1377-2) | Liquid limit by **Casagrande cup** (25 blows) or **fall cone** (20 mm), plastic limit, plasticity index, non-plastic |
| Particle size distribution (ASTM D6913 / BS 1377-2) | % passing, gravel/sand/fines, D10, D30, D60, Cu, Cc |
| Compaction / Proctor (ASTM D698, D1557 / BS 1377-4) | Dry densities, MDD and OMC from a fitted curve, 0/5/10 % air-voids lines |
| Classification (ASTM D2487, USCS) | Group symbol and group name, including dual symbols (e.g. SW-SM, GP-GC) |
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
```

Then open `output/report.html` in a browser; it prints cleanly to PDF. `examples/example_report.html`
shows what a report looks like.

## Input data

Provide **either** a folder containing any of these CSV files **or** one Excel workbook with sheets
of the same names. You only need the tables for the tests you ran.

| File / sheet | One row per | Key columns |
|---|---|---|
| `samples` | sample | `sample_id`, `location`, `depth_m`, `description` |
| `moisture` | determination | `sample_id` + moisture* |
| `atterberg` | LL point or PL trial | `sample_id`, `test` (`LL`, `PL` or `NP`), `method` (`casagrande` / `cone`), `blows` or `penetration_mm` + moisture* |
| `psd` | sieve | `sample_id`, `sieve_mm` (0 = pan), `mass_retained_g`, `total_dry_mass_g` (optional) |
| `compaction` | compaction point | `sample_id`, `mould_mass_g`, `mould_soil_mass_g`, `mould_volume_cm3` (or `bulk_density_Mgm3`), `specific_gravity`, `test_type` + moisture* |
| `field` | field test | `test_id`, `wet_density_Mgm3` (or `dry_density_Mgm3`), `reference_sample` (or `mdd_Mgm3` + `omc_pct`), `min_relative_compaction_pct` (default 95), `moisture_tolerance_pct` + moisture* |

\*Moisture is either `moisture_pct` directly, **or** `container_mass_g`, `wet_mass_g` (container + wet soil)
and `dry_mass_g` (container + dry soil).

Units: grams, cm³, Mg/m³ (= g/cm³), mm and percent. Column names are not case-sensitive. The `guide`
sheet in the template workbook describes every column. See `examples/data/` for a complete worked set.

For **washed** grading, enter the total dry mass before washing in `total_dry_mass_g`. Material lost
through the 0.075 mm sieve is then counted as fines automatically.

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
  0.075 mm. Organic soils (OL, OH, PT) cannot be identified from these tests. BS 5930 descriptions are
  not produced.
- Errors in one sample, such as too few points, are recorded in the report; they do not stop the run.
- Results should be checked by a competent person before use.

## Development

```bash
pytest
```
