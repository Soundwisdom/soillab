"""Atterberg limits: liquid limit, plastic limit and plasticity index.

Liquid limit can be determined by:
* ``casagrande`` - percussion cup (ASTM D4318 multipoint, BS 1377-2 4.5):
  moisture content plotted against log10(blows), LL read at 25 blows.
* ``cone`` - fall cone (BS 1377-2 4.3, ISO 17892-12): moisture content
  plotted against cone penetration, LL read at 20 mm.
"""

from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np

CASAGRANDE_BLOWS = 25.0
CONE_PENETRATION_MM = 20.0


@dataclass
class AtterbergResult:
    liquid_limit: float | None = None
    plastic_limit: float | None = None
    non_plastic: bool = False
    method: str | None = None
    ll_x: list[float] = field(default_factory=list)  # blows or penetration (mm)
    ll_moisture: list[float] = field(default_factory=list)
    ll_fit: tuple[float, float] | None = None  # slope, intercept
    pl_moisture: list[float] = field(default_factory=list)
    notes: list[str] = field(default_factory=list)

    @property
    def plasticity_index(self) -> float | None:
        if self.non_plastic or self.liquid_limit is None or self.plastic_limit is None:
            return None
        return self.liquid_limit - self.plastic_limit


def liquid_limit_casagrande(blows, moisture) -> tuple[float, float, float]:
    """Fit w = a*log10(N) + b. Returns (LL, slope, intercept)."""
    n = np.asarray(blows, dtype=float)
    w = np.asarray(moisture, dtype=float)
    if len(n) < 2:
        raise ValueError("at least two liquid limit points are needed")
    if np.any(n <= 0):
        raise ValueError("blow counts must be positive")
    if np.ptp(n) == 0:
        raise ValueError("liquid limit points need different blow counts")
    slope, intercept = np.polyfit(np.log10(n), w, 1)
    return float(slope * np.log10(CASAGRANDE_BLOWS) + intercept), float(slope), float(intercept)


def liquid_limit_cone(penetration_mm, moisture) -> tuple[float, float, float]:
    """Fit w = a*penetration + b. Returns (LL, slope, intercept)."""
    p = np.asarray(penetration_mm, dtype=float)
    w = np.asarray(moisture, dtype=float)
    if len(p) < 2:
        raise ValueError("at least two liquid limit points are needed")
    if np.ptp(p) == 0:
        raise ValueError("liquid limit points need different penetrations")
    slope, intercept = np.polyfit(p, w, 1)
    return float(slope * CONE_PENETRATION_MM + intercept), float(slope), float(intercept)


def analyse_atterberg(
    method: str | None,
    ll_x: list[float],
    ll_moisture: list[float],
    pl_moisture: list[float],
    non_plastic: bool = False,
) -> AtterbergResult:
    res = AtterbergResult(
        method=method,
        ll_x=[float(x) for x in ll_x],
        ll_moisture=[float(w) for w in ll_moisture],
        pl_moisture=[float(w) for w in pl_moisture],
        non_plastic=non_plastic,
    )
    if non_plastic:
        return res

    if res.ll_x:
        m = (method or "").strip().lower()
        if m in ("casagrande", "cup", "percussion"):
            res.method = "casagrande"
            ll, a, b = liquid_limit_casagrande(res.ll_x, res.ll_moisture)
            lo, hi = min(res.ll_x), max(res.ll_x)
            if not (lo <= CASAGRANDE_BLOWS <= hi):
                res.notes.append("Liquid limit extrapolated: 25 blows is outside the tested range.")
            if lo < 15 or hi > 35:
                res.notes.append("Some blow counts are outside the recommended 15-35 range.")
        elif m in ("cone", "fall cone", "fallcone"):
            res.method = "cone"
            ll, a, b = liquid_limit_cone(res.ll_x, res.ll_moisture)
            lo, hi = min(res.ll_x), max(res.ll_x)
            if not (lo <= CONE_PENETRATION_MM <= hi):
                res.notes.append("Liquid limit extrapolated: 20 mm is outside the tested range.")
            if lo < 15 or hi > 25:
                res.notes.append("Some penetrations are outside the recommended 15-25 mm range.")
        else:
            raise ValueError(f"unknown liquid limit method {method!r}; use 'casagrande' or 'cone'")
        if len(res.ll_x) < 3:
            res.notes.append("Liquid limit based on fewer than 3 points.")
        res.liquid_limit = ll
        res.ll_fit = (a, b)

    if res.pl_moisture:
        res.plastic_limit = float(np.mean(res.pl_moisture))
        if len(res.pl_moisture) > 1 and np.ptp(res.pl_moisture) > 1.4:
            res.notes.append(
                f"Plastic limit trials differ by {np.ptp(res.pl_moisture):.1f} percentage points."
            )

    if (
        res.liquid_limit is not None
        and res.plastic_limit is not None
        and res.plastic_limit >= res.liquid_limit
    ):
        res.non_plastic = True
        res.notes.append("Plastic limit is not less than liquid limit: reported as non-plastic.")
    return res
