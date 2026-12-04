"""Sedimentation by hydrometer (BS 1377-2:1990 clause 9.5, ASTM D7928).

For each reading:

* true reading            Rh = Rh' + Cm               (meniscus correction)
* effective depth         Hr from the hydrometer calibration, Hr = a - b * Rh  (mm)
* particle diameter       D = 0.005531 * sqrt(eta * Hr / ((rho_s - 1) * t))   (mm)
  with eta the viscosity of water (mPa s) at the test temperature, t in minutes
  and rho_s the particle density (Mg/m3)
* modified reading        Rd = Rh' - R0'              (R0' = reading in dispersant only)
* percent finer           K = 100 * rho_s * Rd / (m * (rho_s - 1))
  for m grams of dry soil in 1000 ml of suspension.

Readings are in hydrometer divisions, 1000 x (density - 1): a reading of
1.0215 is entered as 21.5 (either form is accepted).

When the specimen is only part of the sample (for example the material
passing 2 mm), K is multiplied by the percentage of the whole sample that
passes the separating sieve, so the result joins onto the sieve curve.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field

import numpy as np

CLAY_SILT_MM = 0.002
SUSPENSION_ML = 1000.0


def water_viscosity(temperature_c: float) -> float:
    """Dynamic viscosity of water in mPa s (Vogel equation, ~0.5 % over 0-40 degC)."""
    return 0.02414 * 10 ** (247.8 / (temperature_c + 133.15))


def to_divisions(reading: float) -> float:
    """Accept a hydrometer reading as 1.0215 or 21.5; return divisions (21.5)."""
    return (reading - 1.0) * 1000.0 if 0.9 <= reading <= 1.1 else reading


def stokes_diameter(effective_depth_mm: float, time_min: float, temperature_c: float, particle_density: float) -> float:
    eta = water_viscosity(temperature_c)
    return 0.005531 * math.sqrt(eta * effective_depth_mm / ((particle_density - 1.0) * time_min))


@dataclass
class HydrometerResult:
    time_min: np.ndarray
    diameter_mm: np.ndarray
    percent_finer: np.ndarray  # of the whole sample
    particle_density: float
    dry_mass_g: float
    fraction_pct: float  # % of whole sample represented by the specimen
    notes: list[str] = field(default_factory=list)


def analyse_hydrometer(
    time_min,
    reading,
    temperature_c,
    dry_mass_g: float,
    particle_density: float = 2.65,
    meniscus_correction: float = 0.5,
    dispersant_reading: float = 0.0,
    effective_depth_mm=None,
    calibration_a_mm: float | None = None,
    calibration_b_mm: float | None = None,
    fraction_pct: float = 100.0,
) -> HydrometerResult:
    """Particle diameters and percentages finer from hydrometer readings.

    Give either ``effective_depth_mm`` for every reading, or the hydrometer
    calibration ``Hr = calibration_a_mm - calibration_b_mm * Rh``.
    """
    t = np.asarray(time_min, dtype=float)
    r = np.array([to_divisions(float(x)) for x in np.atleast_1d(reading)], dtype=float)
    temp = np.broadcast_to(np.asarray(temperature_c, dtype=float), t.shape)
    if len(t) == 0 or len(r) != len(t):
        raise ValueError("hydrometer needs matching times and readings")
    if np.any(t <= 0):
        raise ValueError("elapsed times must be positive")
    if dry_mass_g is None or dry_mass_g <= 0:
        raise ValueError("dry mass of soil in suspension (dry_mass_g) must be given and positive")
    if not 1.5 < particle_density < 4.0:
        raise ValueError(f"particle density {particle_density} looks wrong; give Mg/m3 such as 2.65")
    if not 0 < fraction_pct <= 100:
        raise ValueError("percentage passing the separating sieve must be between 0 and 100")

    notes: list[str] = []
    rh = r + meniscus_correction
    if effective_depth_mm is not None:
        hr = np.asarray(effective_depth_mm, dtype=float)
        if hr.shape != t.shape or np.isnan(hr).any():
            raise ValueError("give effective_depth_mm for every reading")
    elif calibration_a_mm is not None and calibration_b_mm is not None:
        hr = calibration_a_mm - calibration_b_mm * rh
    else:
        raise ValueError(
            "give effective_depth_mm for each reading, or hydrometer_a_mm and hydrometer_b_mm "
            "(calibration Hr = a - b x Rh)"
        )
    if np.any(hr <= 0):
        raise ValueError("effective depth must be positive; check the hydrometer calibration")

    d = np.array([stokes_diameter(h, ti, te, particle_density) for h, ti, te in zip(hr, t, temp)])
    rd = r - to_divisions(dispersant_reading) if dispersant_reading else r
    k = 100.0 * particle_density * rd / (dry_mass_g * (particle_density - 1.0))
    finer = np.clip(k * fraction_pct / 100.0, 0.0, None)

    order = np.argsort(t)
    d, finer, t = d[order], finer[order], t[order]
    if np.any(np.diff(finer) > 1.0):
        notes.append("Percent finer increases between some readings; check readings and temperatures.")
    if np.any(temp < 10) or np.any(temp > 35):
        notes.append("Temperatures outside 10-35 degC; check the readings.")
    return HydrometerResult(t, d, finer, particle_density, dry_mass_g, fraction_pct, notes)
