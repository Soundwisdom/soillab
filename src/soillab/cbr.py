"""California Bearing Ratio (BS 1377-4:1990 clause 7, ASTM D1883).

CBR = 100 x force / standard force, at 2.5 mm and 5.0 mm plunger penetration.
The higher value is reported. Where the start of the force-penetration curve
is concave upwards, the zero point is corrected by drawing a tangent through
the steepest part of the curve.
"""

from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np

STANDARD_FORCE_KN = {2.5: 13.24, 5.0: 19.96}


@dataclass
class CBRFace:
    face: str | None
    penetration_mm: np.ndarray
    force_kN: np.ndarray
    zero_correction_mm: float
    cbr_2_5: float | None
    cbr_5_0: float | None
    notes: list[str] = field(default_factory=list)

    @property
    def cbr(self) -> float | None:
        vals = [v for v in (self.cbr_2_5, self.cbr_5_0) if v is not None]
        return max(vals) if vals else None

    @property
    def governing(self) -> str | None:
        if self.cbr is None:
            return None
        return "5.0 mm" if self.cbr_5_0 is not None and self.cbr == self.cbr_5_0 and self.cbr_5_0 != self.cbr_2_5 else "2.5 mm"


@dataclass
class CBRResult:
    faces: list[CBRFace]
    moisture_pct: float | None = None
    dry_density_Mgm3: float | None = None
    notes: list[str] = field(default_factory=list)

    @property
    def cbr(self) -> float | None:
        vals = [f.cbr for f in self.faces if f.cbr is not None]
        return float(np.mean(vals)) if vals else None


def zero_correction(penetration_mm, force_kN) -> float:
    """Penetration offset (mm) where the tangent at the steepest early slope meets zero force."""
    p = np.asarray(penetration_mm, dtype=float)
    f = np.asarray(force_kN, dtype=float)
    if len(p) < 3:
        return 0.0
    slopes = np.diff(f) / np.diff(p)
    # only look at the early part of the curve (up to 5 mm)
    early = p[1:] <= 5.0 + 1e-9
    if not early.any():
        return 0.0
    k = int(np.argmax(np.where(early, slopes, -np.inf)))
    if k == 0 or slopes[k] <= 0:
        return 0.0  # curve not concave upwards at the start
    offset = p[k] - f[k] / slopes[k]
    return float(offset) if offset > 0.01 else 0.0


def analyse_cbr_face(penetration_mm, force_kN, face: str | None = None) -> CBRFace:
    p = np.asarray(penetration_mm, dtype=float)
    f = np.asarray(force_kN, dtype=float)
    if len(p) < 3:
        raise ValueError("at least three force-penetration readings are needed")
    order = np.argsort(p)
    p, f = p[order], f[order]
    if np.any(np.diff(p) == 0):
        raise ValueError("duplicate penetration readings")
    if p[0] > 0:
        p, f = np.insert(p, 0, 0.0), np.insert(f, 0, 0.0)

    notes: list[str] = []
    x0 = zero_correction(p, f)
    if x0 > 0:
        notes.append(f"Zero correction of {x0:.2f} mm applied (curve concave upwards at start).")

    values = {}
    for target, std in STANDARD_FORCE_KN.items():
        at = target + x0
        if at > p.max():
            values[target] = None
            notes.append(f"Readings do not reach {target} mm (corrected); CBR at {target} mm not available.")
        else:
            values[target] = 100.0 * float(np.interp(at, p, f)) / std

    res = CBRFace(face, p, f, x0, values[2.5], values[5.0], notes)
    if res.cbr_2_5 is not None and res.cbr_5_0 is not None and res.cbr_5_0 > res.cbr_2_5:
        res.notes.append("CBR at 5.0 mm exceeds 2.5 mm value; standards advise a check test - higher value reported.")
    return res


def analyse_cbr(faces: dict[str | None, tuple], moisture_pct=None, dry_density_Mgm3=None) -> CBRResult:
    """``faces`` = {face name: (penetrations, forces)}."""
    out = [analyse_cbr_face(p, f, name) for name, (p, f) in faces.items()]
    res = CBRResult(out, moisture_pct, dry_density_Mgm3)
    vals = [f.cbr for f in out if f.cbr is not None]
    if len(vals) == 2 and min(vals) > 0 and max(vals) / min(vals) > 1.1:
        res.notes.append("Top and bottom CBR differ by more than 10 %; check specimen uniformity.")
    return res
