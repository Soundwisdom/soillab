"""Loading test data from CSV files or an Excel workbook.

A dataset is either
* a folder with any of ``samples.csv``, ``moisture.csv``, ``atterberg.csv``,
  ``psd.csv``, ``compaction.csv``, ``field.csv``, or
* an Excel workbook with sheets of the same names.

Column names are case-insensitive; spaces are treated as underscores.
Masses are in grams, volumes in cm3, densities in Mg/m3 (= g/cm3), sieve
sizes in mm and moisture contents in percent.
"""

from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd

from .moisture import moisture_content

TABLES = ("samples", "moisture", "atterberg", "psd", "hydrometer", "compaction", "cbr", "triaxial", "field")

# Moisture may be given directly (moisture_pct) or from masses.
_MOISTURE_COLS = [
    ("moisture_pct", "Moisture content, %. Give this OR the three masses below."),
    ("container_mass_g", "Empty container mass, g (0 if not used)."),
    ("wet_mass_g", "Container + wet soil, g."),
    ("dry_mass_g", "Container + dry soil, g."),
]

COLUMNS: dict[str, list[tuple[str, str]]] = {
    "samples": [
        ("sample_id", "Unique sample reference, e.g. BH1-1.0 (required)."),
        ("location", "Borehole / trial pit / chainage."),
        ("depth_m", "Sample depth, m."),
        ("description", "Logged (visual) description."),
        ("colour", "Colour, used in the BS 5930 description, e.g. brown, greyish brown."),
        ("spt_n", "SPT N value, for the density term of coarse soils."),
    ],
    "moisture": [("sample_id", "Sample reference (required).")] + _MOISTURE_COLS,
    "atterberg": [
        ("sample_id", "Sample reference (required)."),
        ("test", "LL, PL or NP (non-plastic) (required)."),
        ("method", "LL rows: casagrande or cone."),
        ("blows", "LL rows, casagrande: number of blows."),
        ("penetration_mm", "LL rows, cone: cone penetration, mm."),
    ]
    + _MOISTURE_COLS,
    "psd": [
        ("sample_id", "Sample reference (required)."),
        ("sieve_mm", "Sieve aperture, mm; 0 for the pan (required)."),
        ("mass_retained_g", "Dry mass retained on this sieve, g (required)."),
        ("total_dry_mass_g", "Total dry mass before washing/sieving, g. Optional; defaults to sum incl. pan."),
    ],
    "hydrometer": [
        ("sample_id", "Sample reference (required)."),
        ("time_min", "Elapsed time since start of sedimentation, minutes (required)."),
        ("reading", "Hydrometer reading Rh', e.g. 1.0215 or 21.5 (required)."),
        ("temperature_c", "Suspension temperature at the reading, degC (required)."),
        ("specimen_dry_mass_g", "Dry mass of soil in the 1000 ml suspension, g (required, first row is enough)."),
        ("specific_gravity", "Particle density, Mg/m3 (default 2.65)."),
        ("meniscus_correction", "Meniscus correction Cm in divisions (default 0.5)."),
        ("dispersant_reading", "Reading R0' in dispersant solution only, e.g. 1.0010 or 1.0 (default 0)."),
        ("effective_depth_mm", "Effective depth Hr for this reading, mm. Or give the calibration below."),
        ("hydrometer_a_mm", "Calibration Hr = a - b x Rh: a, mm."),
        ("hydrometer_b_mm", "Calibration Hr = a - b x Rh: b, mm per division."),
        ("separating_sieve_mm", "Sieve the specimen passed, e.g. 2 or 0.063; % passing is read from the psd table."),
        ("passing_separating_sieve_pct", "Or: % of the whole sample passing the separating sieve."),
    ],
    "compaction": [
        ("sample_id", "Sample reference (required)."),
        ("test_type", "e.g. Standard Proctor, 2.5 kg rammer."),
        ("point", "Point number."),
        ("mould_mass_g", "Empty mould mass, g."),
        ("mould_soil_mass_g", "Mould + compacted soil, g."),
        ("mould_volume_cm3", "Mould volume, cm3."),
        ("bulk_density_mgm3", "Bulk density, Mg/m3. Alternative to the three mould columns."),
        ("specific_gravity", "Particle density / specific gravity for air-voids lines (default 2.65)."),
    ]
    + _MOISTURE_COLS,
    "cbr": [
        ("sample_id", "Sample reference (required)."),
        ("face", "top or bottom (optional)."),
        ("penetration_mm", "Plunger penetration, mm (required)."),
        ("force_kn", "Force on plunger, kN (required)."),
        ("moisture_pct", "Specimen moisture content, % (optional)."),
        ("dry_density_mgm3", "Specimen dry density, Mg/m3 (optional)."),
    ],
    "triaxial": [
        ("sample_id", "Sample reference (required)."),
        ("test_type", "UU, CU or CD (required)."),
        ("specimen", "Specimen number."),
        ("cell_pressure_kpa", "Total cell pressure (minor principal stress) at failure, kPa (required)."),
        ("deviator_stress_kpa", "Deviator stress at failure (sigma1 - sigma3), kPa (required)."),
        ("pore_pressure_kpa", "CU/CD: pore pressure at failure incl. back pressure, kPa."),
    ],
    "field": [
        ("test_id", "Field test reference (required)."),
        ("date", "Test date."),
        ("location", "Location / chainage / layer."),
        ("method", "e.g. Nuclear, Sand replacement."),
        ("wet_density_mgm3", "Field bulk (wet) density, Mg/m3."),
        ("dry_density_mgm3", "Field dry density, Mg/m3 (alternative to wet density)."),
        ("reference_sample", "sample_id of the lab compaction test to compare with."),
        ("mdd_mgm3", "Reference max dry density, Mg/m3, if not using reference_sample."),
        ("omc_pct", "Reference optimum moisture, %, if not using reference_sample."),
        ("min_relative_compaction_pct", "Specified minimum relative compaction, % (default 95)."),
        ("moisture_tolerance_pct", "Allowed deviation from OMC, +/- % (optional)."),
    ]
    + _MOISTURE_COLS,
}

REQUIRED = {
    "samples": ["sample_id"],
    "moisture": ["sample_id"],
    "atterberg": ["sample_id", "test"],
    "psd": ["sample_id", "sieve_mm", "mass_retained_g"],
    "compaction": ["sample_id"],
    "hydrometer": ["sample_id", "time_min", "reading", "temperature_c"],
    "cbr": ["sample_id", "penetration_mm", "force_kn"],
    "triaxial": ["sample_id", "test_type", "cell_pressure_kpa", "deviator_stress_kpa"],
    "field": ["test_id"],
}

NUMERIC = {
    "moisture_pct", "container_mass_g", "wet_mass_g", "dry_mass_g", "blows", "penetration_mm",
    "sieve_mm", "mass_retained_g", "total_dry_mass_g", "mould_mass_g", "mould_soil_mass_g",
    "mould_volume_cm3", "bulk_density_mgm3", "specific_gravity", "wet_density_mgm3",
    "dry_density_mgm3", "mdd_mgm3", "omc_pct", "min_relative_compaction_pct",
    "moisture_tolerance_pct", "depth_m", "spt_n", "force_kn", "cell_pressure_kpa",
    "deviator_stress_kpa", "pore_pressure_kpa", "time_min", "reading", "temperature_c",
    "specimen_dry_mass_g", "meniscus_correction", "dispersant_reading", "effective_depth_mm",
    "hydrometer_a_mm", "hydrometer_b_mm", "separating_sieve_mm", "passing_separating_sieve_pct",
}


class DataError(ValueError):
    """Raised for problems in input data, with a message naming the source."""


def _id_str(v) -> str | None:
    if v is None or (isinstance(v, float) and np.isnan(v)):
        return None
    if isinstance(v, float) and v.is_integer():
        v = int(v)
    s = str(v).strip()
    return s or None


def _normalise(df: pd.DataFrame, table: str, source: str) -> pd.DataFrame:
    df = df.copy()
    df.columns = [str(c).strip().lower().replace(" ", "_") for c in df.columns]
    df = df.dropna(how="all")
    missing = [c for c in REQUIRED[table] if c not in df.columns]
    if missing:
        raise DataError(f"{source}: missing required column(s): {', '.join(missing)}")
    for c in df.columns:
        if c in NUMERIC:
            converted = pd.to_numeric(df[c], errors="coerce")
            bad = converted.isna() & df[c].notna() & (df[c].astype(str).str.strip() != "")
            if bad.any():
                row = int(bad.idxmax()) + 2  # header + 1-based
                raise DataError(f"{source}: column {c!r} row {row}: {df[c][bad].iloc[0]!r} is not a number")
            df[c] = converted
    key = "test_id" if table == "field" else "sample_id"
    df[key] = df[key].map(_id_str)
    if df[key].isna().any():
        row = int(df[key].isna().idxmax()) + 2
        raise DataError(f"{source}: row {row} has no {key}")
    return df.reset_index(drop=True)


def resolve_moisture(df: pd.DataFrame, source: str, required: bool = True) -> pd.Series:
    """Moisture content per row from ``moisture_pct`` or from masses."""
    out = []
    for i, r in df.iterrows():
        w = r.get("moisture_pct")
        if w is not None and not pd.isna(w):
            out.append(float(w))
            continue
        wet, dry = r.get("wet_mass_g"), r.get("dry_mass_g")
        if wet is None or dry is None or pd.isna(wet) or pd.isna(dry):
            if required:
                raise DataError(
                    f"{source}: row {i + 2}: give moisture_pct or wet_mass_g and dry_mass_g"
                )
            out.append(np.nan)
            continue
        c = r.get("container_mass_g")
        c = 0.0 if c is None or pd.isna(c) else float(c)
        try:
            out.append(moisture_content(float(wet), float(dry), c))
        except ValueError as e:
            raise DataError(f"{source}: row {i + 2}: {e}") from None
    return pd.Series(out, index=df.index, dtype=float)


def load_dataset(path: str | Path) -> dict[str, pd.DataFrame]:
    """Load a dataset folder or workbook. Returns {table name: DataFrame}."""
    p = Path(path)
    raw: dict[str, tuple[pd.DataFrame, str]] = {}
    if p.is_dir():
        for t in TABLES:
            for ext in (".csv", ".xlsx"):
                f = p / f"{t}{ext}"
                if f.exists():
                    df = pd.read_csv(f) if ext == ".csv" else pd.read_excel(f)
                    raw[t] = (df, f.name)
                    break
    elif p.suffix.lower() in (".xlsx", ".xlsm", ".xls"):
        sheets = pd.read_excel(p, sheet_name=None)
        for name, df in sheets.items():
            key = name.strip().lower()
            if key in TABLES:
                raw[key] = (df, f"{p.name}[{name}]")
    elif p.suffix.lower() == ".csv":
        key = p.stem.lower()
        if key not in TABLES:
            raise DataError(f"{p.name}: CSV file name must be one of {', '.join(TABLES)}")
        raw[key] = (pd.read_csv(p), p.name)
    elif not p.exists():
        raise DataError(f"{p}: not found")
    else:
        raise DataError(f"{p}: expected a folder, .csv or .xlsx file")

    if not raw:
        raise DataError(
            f"{p}: no test data found (expected files or sheets named {', '.join(TABLES)})"
        )
    data = {}
    for t, (df, source) in raw.items():
        df = _normalise(df, t, source)
        if t == "atterberg":
            df["test"] = df["test"].astype(str).str.strip().str.upper()
            bad = ~df["test"].isin(["LL", "PL", "NP"])
            if bad.any():
                raise DataError(f"{source}: row {int(bad.idxmax()) + 2}: test must be LL, PL or NP")
            needs = df["test"] != "NP"
            w = pd.Series(np.nan, index=df.index, dtype=float)
            if needs.any():
                w[needs] = resolve_moisture(df[needs], source)
            df["moisture_pct"] = w
        elif t in ("moisture", "compaction"):
            df["moisture_pct"] = resolve_moisture(df, source)
        elif t == "field":
            df["moisture_pct"] = resolve_moisture(df, source, required=False)
        df.attrs["source"] = source
        data[t] = df
    return data


def write_template(path: str | Path) -> Path:
    """Write an empty Excel workbook with one sheet per table and a guide sheet."""
    p = Path(path)
    if p.suffix.lower() != ".xlsx":
        p = p.with_suffix(".xlsx")
    guide = pd.DataFrame(
        [(t, c, d) for t in TABLES for c, d in COLUMNS[t]],
        columns=["sheet", "column", "description"],
    )
    with pd.ExcelWriter(p, engine="openpyxl") as xw:
        guide.to_excel(xw, sheet_name="guide", index=False)
        for t in TABLES:
            pd.DataFrame(columns=[c for c, _ in COLUMNS[t]]).to_excel(xw, sheet_name=t, index=False)
        for ws in xw.book.worksheets:
            for col in ws.columns:
                width = max(len(str(c.value or "")) for c in col)
                ws.column_dimensions[col[0].column_letter].width = min(max(12, width + 2), 80)
    return p
