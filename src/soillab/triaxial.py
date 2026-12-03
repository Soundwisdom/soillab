"""Triaxial compression tests.

* UU - unconsolidated undrained (BS 1377-7, ASTM D2850): undrained shear
  strength cu = (sigma1 - sigma3)_f / 2 for each specimen.
* CU - consolidated undrained with pore pressure (BS 1377-8, ASTM D4767)
* CD - consolidated drained (BS 1377-8, ASTM D7181)
  Effective strength parameters c' and phi' from a best-fit line through the
  failure points in s'-t space (t = q/2, s' = sigma3' + q/2):
  sin(phi') = slope, c' = intercept / cos(phi').
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field

import numpy as np


@dataclass
class TriaxialResult:
    test_type: str
    cell_pressure_kPa: np.ndarray
    deviator_kPa: np.ndarray
    pore_pressure_kPa: np.ndarray | None = None
    cu_kPa: np.ndarray | None = None  # UU, per specimen
    c_kPa: float | None = None  # c' (or total c for CU without pore pressure)
    phi_deg: float | None = None
    effective: bool = True
    notes: list[str] = field(default_factory=list)

    @property
    def cu_mean(self) -> float | None:
        return None if self.cu_kPa is None else float(np.mean(self.cu_kPa))

    @property
    def sigma3_eff(self) -> np.ndarray:
        u = self.pore_pressure_kPa if self.pore_pressure_kPa is not None else 0.0
        return self.cell_pressure_kPa - u

    @property
    def sigma1_eff(self) -> np.ndarray:
        return self.sigma3_eff + self.deviator_kPa


def mohr_coulomb_fit(sigma3, deviator) -> tuple[float, float]:
    """Return (c, phi in degrees) from failure stresses, fitted in s-t space."""
    s3 = np.asarray(sigma3, dtype=float)
    q = np.asarray(deviator, dtype=float)
    if len(s3) < 2:
        raise ValueError("at least two specimens are needed for c' and phi'")
    if np.ptp(s3) == 0:
        raise ValueError("specimens need different effective confining stresses")
    t = q / 2.0
    s = s3 + t
    slope, intercept = np.polyfit(s, t, 1)
    if not 0 <= slope < 1:
        raise ValueError(f"failure points give an impossible envelope (slope {slope:.2f})")
    phi = math.asin(slope)
    return float(intercept / math.cos(phi)), math.degrees(phi)


def analyse_triaxial(test_type: str, cell_pressure_kPa, deviator_kPa, pore_pressure_kPa=None) -> TriaxialResult:
    tt = str(test_type).strip().upper()
    s3 = np.asarray(cell_pressure_kPa, dtype=float)
    q = np.asarray(deviator_kPa, dtype=float)
    if len(s3) == 0:
        raise ValueError("no specimens")
    if np.any(q <= 0):
        raise ValueError("deviator stress at failure must be positive")
    u = None
    if pore_pressure_kPa is not None:
        u = np.asarray(pore_pressure_kPa, dtype=float)
        if np.isnan(u).all():
            u = None
        elif np.isnan(u).any():
            raise ValueError("pore pressure given for some specimens but not others")

    res = TriaxialResult(tt, s3, q, u)
    if tt == "UU":
        res.cu_kPa = q / 2.0
        res.effective = False
        if len(q) > 1 and np.ptp(res.cu_kPa) > 0.25 * res.cu_mean:
            res.notes.append("Undrained strengths vary by more than 25 % between specimens.")
        return res
    if tt not in ("CU", "CD"):
        raise ValueError(f"unknown triaxial test type {test_type!r}; use UU, CU or CD")
    if tt == "CU" and u is None:
        res.effective = False
        res.notes.append("No pore pressures given: c and phi are total-stress values.")
    if res.sigma3_eff.min() < 0:
        raise ValueError("pore pressure exceeds cell pressure")
    res.c_kPa, res.phi_deg = mohr_coulomb_fit(res.sigma3_eff, q)
    if res.c_kPa < 0:
        res.notes.append("Fitted cohesion intercept is negative; consider c' = 0 and refitting phi'.")
    if len(q) < 3:
        res.notes.append("Fewer than 3 specimens.")
    return res
