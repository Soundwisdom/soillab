"""Run all analyses for a loaded dataset."""

from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np
import pandas as pd

from .atterberg import AtterbergResult, analyse_atterberg
from .classification import Classification, classify
from .compaction import CompactionResult, analyse_compaction, dry_density
from .field import assess_field_tests
from .moisture import MoistureResult, analyse_moisture
from .psd import PSDResult, percent_passing


@dataclass
class SampleResults:
    sample_id: str
    info: dict = field(default_factory=dict)
    moisture: MoistureResult | None = None
    atterberg: AtterbergResult | None = None
    psd: PSDResult | None = None
    compaction: CompactionResult | None = None
    classification: Classification | None = None
    errors: list[str] = field(default_factory=list)

    @property
    def notes(self) -> list[str]:
        out = []
        for name, r in (
            ("Moisture", self.moisture),
            ("Atterberg", self.atterberg),
            ("PSD", self.psd),
            ("Compaction", self.compaction),
            ("Classification", self.classification),
        ):
            if r is not None:
                out += [f"{name}: {n}" for n in r.notes]
        return out


@dataclass
class ProjectResults:
    samples: dict[str, SampleResults]
    field: pd.DataFrame | None = None

    def summary(self) -> pd.DataFrame:
        rows = []
        for s in self.samples.values():
            a, p, c = s.atterberg, s.psd, s.compaction
            rows.append(
                {
                    "sample_id": s.sample_id,
                    "location": s.info.get("location"),
                    "depth_m": s.info.get("depth_m"),
                    "moisture_pct": s.moisture.mean if s.moisture else None,
                    "LL": a.liquid_limit if a and not a.non_plastic else None,
                    "PL": a.plastic_limit if a and not a.non_plastic else None,
                    "PI": ("NP" if a and a.non_plastic else (a.plasticity_index if a else None)),
                    "gravel_pct": p.gravel if p else None,
                    "sand_pct": p.sand if p else None,
                    "fines_pct": p.fines if p else None,
                    "D10_mm": p.d10 if p else None,
                    "D30_mm": p.d30 if p else None,
                    "D60_mm": p.d60 if p else None,
                    "Cu": p.cu if p else None,
                    "Cc": p.cc if p else None,
                    "MDD_Mgm3": c.max_dry_density if c else None,
                    "OMC_pct": c.optimum_moisture if c else None,
                    "USCS": s.classification.symbol if s.classification else None,
                    "group_name": s.classification.name if s.classification else None,
                }
            )
        df = pd.DataFrame(rows)
        return df.dropna(axis=1, how="all")

    @property
    def compaction_references(self) -> dict[str, tuple[float, float]]:
        return {
            sid: (s.compaction.max_dry_density, s.compaction.optimum_moisture)
            for sid, s in self.samples.items()
            if s.compaction is not None
        }


def _first(series: pd.Series):
    s = series.dropna()
    return None if s.empty else s.iloc[0]


def analyse_dataset(data: dict[str, pd.DataFrame]) -> ProjectResults:
    """Analyse every sample. Errors in one test are recorded, not raised."""
    ids: list[str] = []
    for t in ("samples", "moisture", "atterberg", "psd", "compaction"):
        if t in data:
            ids += [i for i in data[t]["sample_id"] if i not in ids]
    samples = {i: SampleResults(i) for i in ids}

    if "samples" in data:
        for _, r in data["samples"].iterrows():
            samples[r["sample_id"]].info = {
                k: v for k, v in r.items() if k != "sample_id" and not pd.isna(v)
            }

    if "moisture" in data:
        for sid, g in data["moisture"].groupby("sample_id", sort=False):
            _run(samples[sid], "Moisture", lambda g=g: analyse_moisture(g["moisture_pct"].tolist()), "moisture")

    if "atterberg" in data:
        for sid, g in data["atterberg"].groupby("sample_id", sort=False):
            _run(samples[sid], "Atterberg", lambda g=g: _atterberg(g), "atterberg")

    if "psd" in data:
        for sid, g in data["psd"].groupby("sample_id", sort=False):
            total = _first(g["total_dry_mass_g"]) if "total_dry_mass_g" in g else None
            _run(
                samples[sid],
                "PSD",
                lambda g=g, total=total: percent_passing(g["sieve_mm"], g["mass_retained_g"], total),
                "psd",
            )

    if "compaction" in data:
        for sid, g in data["compaction"].groupby("sample_id", sort=False):
            _run(samples[sid], "Compaction", lambda g=g: _compaction(g), "compaction")

    for s in samples.values():
        if s.psd is not None or s.atterberg is not None:
            _run(s, "Classification", lambda s=s: classify(s.psd, s.atterberg), "classification")

    results = ProjectResults(samples)
    if "field" in data:
        results.field = assess_field_tests(data["field"], results.compaction_references)
    return results


def _run(sample: SampleResults, label: str, fn, attr: str) -> None:
    try:
        setattr(sample, attr, fn())
    except (ValueError, KeyError) as e:
        sample.errors.append(f"{label}: {e}")


def _atterberg(g: pd.DataFrame) -> AtterbergResult:
    if (g["test"] == "NP").any():
        return analyse_atterberg(None, [], [], [], non_plastic=True)
    ll = g[g["test"] == "LL"]
    pl = g[g["test"] == "PL"]
    method = _first(ll["method"]) if "method" in ll and not ll.empty else None
    if not ll.empty and method is None:
        method = "cone" if "penetration_mm" in ll and ll["penetration_mm"].notna().all() else "casagrande"
    x: list[float] = []
    if not ll.empty:
        col = "penetration_mm" if str(method).strip().lower() in ("cone", "fall cone", "fallcone") else "blows"
        if col not in ll or ll[col].isna().any():
            raise ValueError(f"LL rows need a {col} value for the {method} method")
        x = ll[col].tolist()
    return analyse_atterberg(method, x, ll["moisture_pct"].tolist(), pl["moisture_pct"].tolist())


def _compaction(g: pd.DataFrame) -> CompactionResult:
    w = g["moisture_pct"].to_numpy(dtype=float)
    if "bulk_density_mgm3" in g and g["bulk_density_mgm3"].notna().all():
        bulk = g["bulk_density_mgm3"].to_numpy(dtype=float)
    else:
        need = ["mould_mass_g", "mould_soil_mass_g", "mould_volume_cm3"]
        missing = [c for c in need if c not in g or g[c].isna().any()]
        if missing:
            raise ValueError("give bulk_density_Mgm3 or " + ", ".join(need) + " for every point")
        vol = g["mould_volume_cm3"].to_numpy(dtype=float)
        if np.any(vol <= 0):
            raise ValueError("mould volume must be positive")
        bulk = (g["mould_soil_mass_g"] - g["mould_mass_g"]).to_numpy(dtype=float) / vol
    gs = _first(g["specific_gravity"]) if "specific_gravity" in g else None
    test_type = _first(g["test_type"]) if "test_type" in g else None
    res = analyse_compaction(w, dry_density(bulk, w), gs or 2.65, test_type)
    if gs is None:
        res.notes.append("Specific gravity not given; 2.65 assumed for air-voids lines.")
    return res
