"""Soil descriptions in the style of BS 5930 / BS EN ISO 14688.

Builds a laboratory-based description such as
"Stiff brown slightly sandy CLAY of intermediate plasticity" from grading,
Atterberg limits, natural moisture content, SPT N and undrained strength.

The secondary-constituent thresholds below follow BS 5930 Table 13 as commonly
applied. Editions and company practice differ, so the values are kept in one
place and can be changed. Colour and structure (fissures, laminations etc.)
cannot come from tests; give a ``colour`` column in the samples table.
"""

from __future__ import annotations

from dataclasses import dataclass, field

from .atterberg import AtterbergResult
from .classification import a_line
from .psd import PSDResult

# BS EN ISO 14688-1 particle size boundaries, mm
BS_GRAVEL_SAND_MM = 2.0
BS_SAND_FINES_MM = 0.063

# Soil is described as fine (CLAY/SILT) at or above this fines content, %
FINE_SOIL_FINES_PCT = 35.0

# Secondary constituent terms: (upper limit %, prefix). Applied to % of whole sample.
FINES_IN_COARSE = [(1.0, None), (5.0, "slightly"), (15.0, ""), (35.0, "very")]
COARSE_IN_COARSE = [(5.0, None), (20.0, "slightly"), (40.0, ""), (101.0, "very")]
COARSE_IN_FINE = [(5.0, None), (20.0, "slightly"), (40.0, ""), (101.0, "very")]

# BS 5930 plasticity ranges on the liquid limit: (upper LL, letter, term)
PLASTICITY = [
    (35.0, "L", "low"),
    (50.0, "I", "intermediate"),
    (70.0, "H", "high"),
    (90.0, "V", "very high"),
    (float("inf"), "E", "extremely high"),
]

# BS EN ISO 14688-2 consistency from consistency index Ic = (LL - w) / PI
CONSISTENCY = [
    (0.25, "very soft"),
    (0.50, "soft"),
    (0.75, "firm"),
    (1.00, "stiff"),
    (float("inf"), "very stiff"),
]

# BS EN ISO 14688-2 / BS 5930 undrained shear strength terms, kPa
STRENGTH = [
    (10, "extremely low"),
    (20, "very low"),
    (40, "low"),
    (75, "medium"),
    (150, "high"),
    (300, "very high"),
    (float("inf"), "extremely high"),
]

# BS EN ISO 14688-2 relative density from SPT N (uncorrected)
DENSITY = [
    (4, "very loose"),
    (10, "loose"),
    (30, "medium dense"),
    (50, "dense"),
    (float("inf"), "very dense"),
]


def _band(value: float, table):
    for upper, *rest in table:
        if value < upper:
            return rest[0] if len(rest) == 1 else tuple(rest)
    return table[-1][1] if len(table[-1]) == 2 else tuple(table[-1][1:])


def plasticity_term(ll: float) -> tuple[str, str]:
    """Return (letter, term), e.g. (``"I"``, ``"intermediate"``)."""
    return _band(ll, PLASTICITY)


def bs_plasticity_class(ll: float | None, pi: float | None, non_plastic: bool = False) -> str | None:
    """BS 5930 plasticity chart class, e.g. CI (clay, intermediate) or MH (silt, high)."""
    if non_plastic:
        return "NP"
    if ll is None or pi is None:
        return None
    letter, _ = plasticity_term(ll)
    return ("C" if pi >= a_line(ll) else "M") + letter


def consistency_index(ll: float, pl: float, w: float) -> float:
    return (ll - w) / (ll - pl)


def consistency_term(ic: float) -> str:
    return _band(ic, CONSISTENCY)


def strength_term(cu_kpa: float) -> str:
    return _band(cu_kpa, STRENGTH)


def density_term(spt_n: float) -> str:
    return _band(spt_n, DENSITY)


def _secondary(pct: float, table, word: str) -> str | None:
    prefix = _band(pct, table)
    if prefix is None:
        return None
    return f"{prefix} {word}".strip()


@dataclass
class BSDescription:
    text: str
    principal: str
    plasticity_class: str | None = None
    consistency: str | None = None
    consistency_index: float | None = None
    strength: str | None = None
    density: str | None = None
    gravel_pct: float | None = None
    sand_pct: float | None = None
    fines_pct: float | None = None
    notes: list[str] = field(default_factory=list)


def bs_fractions(psd: PSDResult) -> tuple[float | None, float | None, float | None, list[str]]:
    """Gravel, sand and fines (%) using BS boundaries (2 mm, 0.063 mm)."""
    notes = []
    p2 = psd.passing_at(BS_GRAVEL_SAND_MM)
    fines = psd.passing_at(BS_SAND_FINES_MM)
    if fines is None:
        fines = psd.passing_at(0.075)  # common where 0.075 mm is the finest sieve
    if p2 is None or fines is None:
        return None, None, None, notes
    return 100.0 - p2, p2 - fines, fines, notes


def describe(
    psd: PSDResult | None,
    att: AtterbergResult | None,
    moisture_pct: float | None = None,
    cu_kpa: float | None = None,
    spt_n: float | None = None,
    colour: str | None = None,
) -> BSDescription | None:
    """Build a BS 5930 style description. Returns None if there is too little data."""
    notes: list[str] = []
    gravel = sand = fines = None
    if psd is not None:
        gravel, sand, fines, n = bs_fractions(psd)
        notes += n

    has_limits = att is not None and (
        att.non_plastic or (att.liquid_limit is not None and att.plastic_limit is not None)
    )
    ll = att.liquid_limit if att else None
    pl = att.plastic_limit if att else None
    pi = att.plasticity_index if att else None
    non_plastic = bool(att and att.non_plastic)

    if fines is None and not has_limits:
        return None
    if fines is None:
        notes.append("No grading: described from plasticity only, secondary constituents unknown.")

    fine_soil = fines is None or fines >= FINE_SOIL_FINES_PCT
    pclass = bs_plasticity_class(ll, pi, non_plastic) if has_limits else None
    # fines behaviour: clay if plastic and on/above the A-line
    clayey = None
    if has_limits:
        clayey = (not non_plastic) and pi is not None and pi >= a_line(ll)

    terms: list[str] = []
    consistency = ic = density = strength = None
    plasticity_phrase = ""

    if fine_soil:
        principal = "CLAY" if clayey else "SILT" if clayey is not None else "CLAY/SILT"
        if clayey is None:
            notes.append("Atterberg limits needed to say whether the soil is a CLAY or a SILT.")
        if gravel is not None:
            coarse = gravel + sand
            major, minor = ("sandy", "gravelly") if sand >= gravel else ("gravelly", "sandy")
            minor_pct = min(gravel, sand)
            if minor_pct >= 5:
                terms.append(f"slightly {minor}")
            t = _secondary(coarse, COARSE_IN_FINE, major)
            if t:
                terms.append(t)
        if has_limits and not non_plastic:
            plasticity_phrase = f" of {plasticity_term(ll)[1]} plasticity"
            if moisture_pct is not None and pi and pi > 0:
                ic = consistency_index(ll, pl, moisture_pct)
                consistency = consistency_term(ic)
        if cu_kpa is not None:
            strength = strength_term(cu_kpa)
    else:
        principal = "GRAVEL" if gravel > sand else "SAND"
        fines_word = "clayey" if clayey else "silty"
        if clayey is None and fines >= 5:
            fines_word = "silty/clayey"
            notes.append("Atterberg limits needed to say whether the fines are clay or silt.")
        t = _secondary(fines, FINES_IN_COARSE, fines_word)
        if t:
            terms.append(t)
        other_pct, other_word = (sand, "sandy") if principal == "GRAVEL" else (gravel, "gravelly")
        t = _secondary(other_pct, COARSE_IN_COARSE, other_word)
        if t:
            terms.append(t)
        if spt_n is not None:
            density = density_term(spt_n)

    lead = consistency or density
    words = [w for w in (lead, colour, *terms, principal) if w]
    text = " ".join(words) + plasticity_phrase
    text = text[:1].upper() + text[1:]
    return BSDescription(
        text=text,
        principal=principal,
        plasticity_class=pclass,
        consistency=consistency,
        consistency_index=ic,
        strength=strength,
        density=density,
        gravel_pct=gravel,
        sand_pct=sand,
        fines_pct=fines,
        notes=notes,
    )
