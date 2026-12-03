"""Laboratory compaction (Proctor) - ASTM D698/D1557, BS 1377-4 3.3-3.6."""

from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np

WATER_DENSITY = 1.0  # Mg/m3


def dry_density(bulk_density, moisture_pct):
    return np.asarray(bulk_density, dtype=float) / (1.0 + np.asarray(moisture_pct, dtype=float) / 100.0)


def air_voids_line(moisture_pct, specific_gravity: float, air_voids_pct: float = 0.0):
    """Dry density for a given air voids content (0 % gives the zero air voids line)."""
    w = np.asarray(moisture_pct, dtype=float) / 100.0
    return (1.0 - air_voids_pct / 100.0) * specific_gravity * WATER_DENSITY / (1.0 + w * specific_gravity)


@dataclass
class CompactionResult:
    moisture: np.ndarray
    dry_density: np.ndarray
    specific_gravity: float
    max_dry_density: float
    optimum_moisture: float
    fit: np.ndarray  # polynomial coefficients, highest power first
    peak_bracketed: bool
    test_type: str | None = None
    notes: list[str] = field(default_factory=list)

    def curve(self, n: int = 100) -> tuple[np.ndarray, np.ndarray]:
        w = np.linspace(self.moisture.min(), self.moisture.max(), n)
        return w, np.polyval(self.fit, w)


def analyse_compaction(
    moisture_pct,
    dry_density_Mgm3,
    specific_gravity: float = 2.65,
    test_type: str | None = None,
) -> CompactionResult:
    """Fit a curve through the compaction points and find MDD and OMC.

    A quadratic is used for 3-4 points and a cubic for 5 or more. The maximum
    of the fitted curve within the tested moisture range gives MDD and OMC.
    """
    w = np.asarray(moisture_pct, dtype=float)
    rho = np.asarray(dry_density_Mgm3, dtype=float)
    if len(w) < 3:
        raise ValueError("at least three compaction points are needed")
    if np.ptp(w) == 0:
        raise ValueError("compaction points need different moisture contents")
    order = np.argsort(w)
    w, rho = w[order], rho[order]

    notes: list[str] = []
    degree = 3 if len(w) >= 5 else 2
    fit = np.polyfit(w, rho, degree)
    grid = np.linspace(w.min(), w.max(), 2001)
    fitted = np.polyval(fit, grid)
    i = int(np.argmax(fitted))
    mdd, omc = float(fitted[i]), float(grid[i])

    peak_bracketed = 0 < i < len(grid) - 1
    if not peak_bracketed:
        notes.append(
            "Peak is not bracketed by the test points (maximum at the "
            f"{'dry' if i == 0 else 'wet'} end); MDD/OMC are uncertain. Add more points."
        )
    if len(w) < 5:
        notes.append("Fewer than 5 compaction points.")

    zav = air_voids_line(w, specific_gravity)
    if np.any(rho > zav + 0.005):
        notes.append(
            "One or more points plot above the zero air voids line; check moisture, "
            "density or specific gravity."
        )
    return CompactionResult(
        moisture=w,
        dry_density=rho,
        specific_gravity=specific_gravity,
        max_dry_density=mdd,
        optimum_moisture=omc,
        fit=fit,
        peak_bracketed=peak_bracketed,
        test_type=test_type,
        notes=notes,
    )
