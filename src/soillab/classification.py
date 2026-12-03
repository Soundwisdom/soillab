"""Unified Soil Classification System (ASTM D2487) group symbols and names.

Organic soils (OL/OH/PT) are not identified: they need visual description
or oven-dried liquid limit tests, which are outside this tool.
"""

from __future__ import annotations

from dataclasses import dataclass, field

from .atterberg import AtterbergResult
from .psd import PSDResult


def a_line(ll: float) -> float:
    return 0.73 * (ll - 20.0)


def u_line(ll: float) -> float:
    return 0.9 * (ll - 8.0)


def plasticity_chart_symbol(ll: float | None, pi: float | None, non_plastic: bool = False) -> str:
    """Fine-grained soil symbol from the Casagrande plasticity chart."""
    if non_plastic or ll is None or pi is None:
        return "ML"
    if ll < 50:
        if pi > 7 and pi >= a_line(ll):
            return "CL"
        if 4 <= pi <= 7 and pi >= a_line(ll):
            return "CL-ML"
        return "ML"
    return "CH" if pi >= a_line(ll) else "MH"


FINE_NAMES = {
    "CL": "lean clay",
    "CH": "fat clay",
    "ML": "silt",
    "MH": "elastic silt",
    "CL-ML": "silty clay",
}


@dataclass
class Classification:
    symbol: str
    name: str
    notes: list[str] = field(default_factory=list)


def _cap(s: str) -> str:
    return s[:1].upper() + s[1:]


def classify(psd: PSDResult | None, att: AtterbergResult | None) -> Classification | None:
    if psd is None and att is None:
        return None

    has_plasticity = att is not None and (
        att.non_plastic or (att.liquid_limit is not None and att.plastic_limit is not None)
    )
    ll = att.liquid_limit if att else None
    pi = att.plasticity_index if att else None
    np_ = bool(att and att.non_plastic)

    if psd is None:
        sym = plasticity_chart_symbol(ll, pi, np_) if has_plasticity else None
        if sym is None:
            return None
        return Classification(
            sym,
            _cap(FINE_NAMES[sym]),
            ["Fines plasticity only - no grading available, so the full USCS group is not determined."],
        )

    fines, gravel, sand = psd.fines, psd.gravel, psd.sand
    if fines is None or gravel is None or sand is None:
        return Classification(
            "-", "Not classified", ["Grading does not cover 4.75 mm and 0.075 mm sieves."]
        )
    notes: list[str] = []

    # ---- fine-grained (>= 50 % fines) ----
    if fines >= 50:
        if not has_plasticity:
            return Classification(
                "ML/CL", "Fine-grained soil", ["Atterberg limits needed to classify fine-grained soil."]
            )
        sym = plasticity_chart_symbol(ll, pi, np_)
        base = FINE_NAMES[sym]
        coarse = 100.0 - fines
        sandy = sand >= gravel
        if coarse < 15:
            name = _cap(base)
        elif coarse < 30:
            name = _cap(base) + (" with sand" if sandy else " with gravel")
        else:
            main, other = ("sandy", gravel) if sandy else ("gravelly", sand)
            name = f"{_cap(main)} {base}"
            if other >= 15:
                name += " with gravel" if sandy else " with sand"
        return Classification(sym, name, notes)

    # ---- coarse-grained ----
    is_gravel = gravel > sand
    prefix = "G" if is_gravel else "S"
    noun = "gravel" if is_gravel else "sand"
    other_noun, other_pct = ("sand", sand) if is_gravel else ("gravel", gravel)
    cu, cc = psd.cu, psd.cc
    cu_min = 4.0 if is_gravel else 6.0
    well_graded = cu is not None and cc is not None and cu >= cu_min and 1.0 <= cc <= 3.0
    grade = "W" if well_graded else "P"
    grade_name = "Well-graded" if well_graded else "Poorly graded"

    fines_kind: str | None = None  # 'M', 'C' or 'CM'
    if fines >= 5:
        if has_plasticity:
            fs = plasticity_chart_symbol(ll, pi, np_)
            fines_kind = {"CL": "C", "CH": "C", "ML": "M", "MH": "M", "CL-ML": "CM"}[fs]
        else:
            notes.append("Atterberg limits needed to determine whether fines are silt or clay.")

    if fines < 5:
        if cu is None or cc is None:
            notes.append("D10 could not be determined; grading taken as poorly graded.")
        sym = prefix + grade
        name = f"{grade_name} {noun}"
        if other_pct >= 15:
            name += f" with {other_noun}"
    elif fines <= 12:
        if fines_kind is None:
            sym = f"{prefix}{grade}-{prefix}M/{prefix}C"
            fines_word = "silt or clay"
        else:
            k = "C" if fines_kind in ("C", "CM") else "M"
            sym = f"{prefix}{grade}-{prefix}{k}"
            fines_word = "clay" if k == "C" else "silt"
        name = f"{grade_name} {noun} with {fines_word}"
        if other_pct >= 15:
            name += f" and {other_noun}"
    else:
        if fines_kind is None:
            sym = f"{prefix}M/{prefix}C"
            name = f"Silty or clayey {noun}"
        elif fines_kind == "CM":
            sym = f"{prefix}C-{prefix}M"
            name = f"Silty, clayey {noun}"
        else:
            sym = prefix + fines_kind
            name = ("Clayey " if fines_kind == "C" else "Silty ") + noun
        if other_pct >= 15:
            name += f" with {other_noun}"
    return Classification(sym, name, notes)
