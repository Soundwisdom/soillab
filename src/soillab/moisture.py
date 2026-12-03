"""Moisture (water) content, e.g. ASTM D2216 / BS 1377-2 / ISO 17892-1."""

from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np


def moisture_content(wet_mass: float, dry_mass: float, container_mass: float = 0.0) -> float:
    """Return moisture content in percent of dry mass.

    ``wet_mass`` and ``dry_mass`` include the container; ``container_mass`` is
    the empty container (0 if masses are of soil only).
    """
    water = wet_mass - dry_mass
    solids = dry_mass - container_mass
    if solids <= 0:
        raise ValueError(
            f"dry mass ({dry_mass}) must be greater than container mass ({container_mass})"
        )
    if water < 0:
        raise ValueError(f"wet mass ({wet_mass}) is less than dry mass ({dry_mass})")
    return 100.0 * water / solids


@dataclass
class MoistureResult:
    values: list[float]
    notes: list[str] = field(default_factory=list)

    @property
    def mean(self) -> float:
        return float(np.mean(self.values))

    @property
    def range(self) -> float:
        return float(np.max(self.values) - np.min(self.values))


def analyse_moisture(values: list[float]) -> MoistureResult:
    vals = [float(v) for v in values]
    if not vals:
        raise ValueError("no moisture content determinations")
    result = MoistureResult(values=vals)
    if len(vals) > 1 and result.range > 2.0:
        result.notes.append(
            f"Moisture determinations differ by {result.range:.1f} percentage points; check results."
        )
    return result
