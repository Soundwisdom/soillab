"""Run all analyses for a loaded dataset."""

from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np
import pandas as pd

from .atterberg import AtterbergResult, analyse_atterberg
from .bs5930 import BSDescription, describe
from .cbr import CBRResult, analyse_cbr
from .classification import Classification, classify
from .compaction import CompactionResult, analyse_compaction, dry_density
from .field import assess_field_tests
from .moisture import MoistureResult, analyse_moisture
from .psd import PSDResult, percent_passing
from .triaxial import TriaxialResult, analyse_triaxial


@dataclass
class SampleResults:
    sample_id: str
    info: dict = field(default_factory=dict)
    moisture: MoistureResult | None = None
    atterberg: AtterbergResult | None = None
    psd: PSDResult | None = None
    compaction: CompactionResult | None = None
    classification: Classification | None = None
    bs_description: BSDescription | None = None
    cbr: CBRResult | None = None
    triaxial: list[TriaxialResult] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)

    @property
    def undrained_strength(self) -> float | None:
        """Mean cu (kPa) from UU triaxial tests, if any."""
        vals = [t.cu_mean for t in self.triaxial if t.cu_mean is not None]
        return float(np.mean(vals)) if vals else None

    @property
    def effective_strength(self) -> TriaxialResult | None:
        for t in self.triaxial:
            if t.phi_deg is not None:
                return t
        return None

    @property
    def notes(self) -> list[str]:
        out = []
        for name, r in (
            ("Moisture", self.moisture),
            ("Atterberg", self.atterberg),
            ("PSD", self.psd),
            ("Compaction", self.compaction),
            ("Classification", self.classification),
            ("BS 5930 description", self.bs_description),
            ("CBR", self.cbr),
        ):
            if r is not None:
                out += [f"{name}: {n}" for n in r.notes]
        if self.cbr is not None:
            for f in self.cbr.faces:
                label = f"CBR ({f.face})" if f.face else "CBR"
                out += [f"{label}: {n}" for n in f.notes]
        for t in self.triaxial:
            out += [f"Triaxial {t.test_type}: {n}" for n in t.notes]
        return out


@dataclass
class ProjectResults:
    samples: dict[str, SampleResults]
    field: pd.DataFrame | None = None

    def summary(self) -> pd.DataFrame:
        rows = []
        for s in self.samples.values():
            a, p, c = s.atterberg, s.psd, s.compaction
            eff = s.effective_strength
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
                    "CBR_pct": s.cbr.cbr if s.cbr else None,
                    "cu_kPa": s.undrained_strength,
                    "c_eff_kPa": eff.c_kPa if eff else None,
                    "phi_eff_deg": eff.phi_deg if eff else None,
                    "USCS": s.classification.symbol if s.classification else None,
                    "group_name": s.classification.name if s.classification else None,
                    "BS_plasticity_class": s.bs_description.plasticity_class if s.bs_description else None,
                    "BS5930_description": s.bs_description.text if s.bs_description else None,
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
    for t in ("samples", "moisture", "atterberg", "psd", "compaction", "cbr", "triaxial"):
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

    if "cbr" in data:
        for sid, g in data["cbr"].groupby("sample_id", sort=False):
            _run(samples[sid], "CBR", lambda g=g: _cbr(g), "cbr")

    if "triaxial" in data:
        for sid, g in data["triaxial"].groupby("sample_id", sort=False):
            for tt, gg in g.groupby(g["test_type"].astype(str).str.strip().str.upper(), sort=False):
                pore = gg["pore_pressure_kpa"] if "pore_pressure_kpa" in gg else None
                try:
                    samples[sid].triaxial.append(
                        analyse_triaxial(tt, gg["cell_pressure_kpa"], gg["deviator_stress_kpa"], pore)
                    )
                except ValueError as e:
                    samples[sid].errors.append(f"Triaxial {tt}: {e}")

    for s in samples.values():
        if s.psd is not None or s.atterberg is not None:
            _run(s, "Classification", lambda s=s: classify(s.psd, s.atterberg), "classification")
            _run(
                s,
                "BS 5930 description",
                lambda s=s: describe(
                    s.psd,
                    s.atterberg,
                    moisture_pct=s.moisture.mean if s.moisture else None,
                    cu_kpa=s.undrained_strength,
                    spt_n=_num(s.info.get("spt_n")),
                    colour=_text(s.info.get("colour")),
                ),
                "bs_description",
            )

    results = ProjectResults(samples)
    if "field" in data:
        results.field = assess_field_tests(data["field"], results.compaction_references)
    return results


def _run(sample: SampleResults, label: str, fn, attr: str) -> None:
    try:
        setattr(sample, attr, fn())
    except (ValueError, KeyError) as e:
        sample.errors.append(f"{label}: {e}")


def _num(v) -> float | None:
    try:
        f = float(v)
    except (TypeError, ValueError):
        return None
    return None if np.isnan(f) else f


def _text(v) -> str | None:
    if v is None or (isinstance(v, float) and np.isnan(v)):
        return None
    t = str(v).strip().lower()
    return t or None


def _cbr(g: pd.DataFrame) -> CBRResult:
    if "face" in g and g["face"].notna().any():
        keys = g["face"].fillna("").astype(str).str.strip().str.lower()
    else:
        keys = pd.Series("", index=g.index)
    faces = {}
    for k, gg in g.groupby(keys, sort=False):
        faces[k or None] = (gg["penetration_mm"].to_numpy(float), gg["force_kn"].to_numpy(float))
    w = _first(g["moisture_pct"]) if "moisture_pct" in g else None
    rho = _first(g["dry_density_mgm3"]) if "dry_density_mgm3" in g else None
    return analyse_cbr(faces, w, rho)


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
