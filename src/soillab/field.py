"""Field density tests (sand replacement, nuclear gauge, core cutter) checked
against laboratory compaction results."""

from __future__ import annotations

import numpy as np
import pandas as pd

DEFAULT_MIN_RELATIVE_COMPACTION = 95.0


def relative_compaction(field_dry_density: float, max_dry_density: float) -> float:
    return 100.0 * field_dry_density / max_dry_density


def _num(v) -> float | None:
    try:
        f = float(v)
    except (TypeError, ValueError):
        return None
    return None if np.isnan(f) else f


def assess_field_tests(df: pd.DataFrame, references: dict[str, tuple[float, float]]) -> pd.DataFrame:
    """Assess field density tests.

    ``df`` must contain ``test_id`` and ``moisture_pct`` plus either
    ``wet_density_Mgm3`` or ``dry_density_Mgm3``. The reference MDD/OMC comes
    from ``mdd_Mgm3``/``omc_pct`` columns, or from ``reference_sample`` looked up
    in ``references`` ({sample_id: (MDD, OMC)}).
    """
    rows = []
    for _, r in df.iterrows():
        notes: list[str] = []
        w = _num(r.get("moisture_pct"))
        wet = _num(r.get("wet_density_mgm3"))
        dry = _num(r.get("dry_density_mgm3"))
        if dry is None and wet is not None and w is not None:
            dry = wet / (1 + w / 100.0)

        mdd = _num(r.get("mdd_mgm3"))
        omc = _num(r.get("omc_pct"))
        ref = r.get("reference_sample")
        ref = None if ref is None or (isinstance(ref, float) and np.isnan(ref)) else str(ref).strip()
        if mdd is None and ref:
            if ref in references:
                mdd, ref_omc = references[ref]
                omc = omc if omc is not None else ref_omc
            else:
                notes.append(f"Reference sample {ref!r} has no compaction result.")

        spec = _num(r.get("min_relative_compaction_pct")) or DEFAULT_MIN_RELATIVE_COMPACTION
        tol = _num(r.get("moisture_tolerance_pct"))

        rc = relative_compaction(dry, mdd) if dry is not None and mdd else None
        dev = w - omc if w is not None and omc is not None else None

        if rc is None:
            result = "N/A"
            if dry is None:
                notes.append("Dry density could not be calculated.")
        else:
            ok = rc >= spec
            if not ok:
                notes.append(f"Relative compaction below {spec:g} %.")
            if tol is not None and dev is not None and abs(dev) > tol:
                ok = False
                notes.append(f"Moisture outside OMC ±{tol:g} %.")
            result = "PASS" if ok else "FAIL"

        rows.append(
            {
                "test_id": str(r.get("test_id")),
                "date": r.get("date"),
                "location": r.get("location"),
                "method": r.get("method"),
                "reference_sample": ref,
                "wet_density_Mgm3": wet,
                "moisture_pct": w,
                "dry_density_Mgm3": dry,
                "mdd_Mgm3": mdd,
                "omc_pct": omc,
                "relative_compaction_pct": rc,
                "moisture_deviation_pct": dev,
                "required_pct": spec,
                "moisture_tolerance_pct": tol,
                "result": result,
                "notes": " ".join(notes),
            }
        )
    out = pd.DataFrame(rows)
    for col in ("date", "location", "method"):
        if col in out and out[col].isna().all():
            out = out.drop(columns=col)
    return out
