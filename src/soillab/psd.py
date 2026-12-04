"""Particle size distribution by sieving (e.g. ASTM D6913, BS 1377-2 9.2)."""

from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np

# USCS (ASTM D2487) fraction boundaries, mm
GRAVEL_SAND_MM = 4.75
SAND_FINES_MM = 0.075
SILT_CLAY_MM = 0.002


@dataclass
class PSDResult:
    sieves_mm: np.ndarray  # particle sizes, descending (sieves, then any hydrometer diameters)
    percent_passing: np.ndarray
    total_dry_mass: float
    notes: list[str] = field(default_factory=list)
    hydrometer: np.ndarray | None = None  # True where the point comes from sedimentation

    @property
    def has_hydrometer(self) -> bool:
        return self.hydrometer is not None and bool(self.hydrometer.any())

    @property
    def clay(self) -> float | None:
        """Percentage finer than 0.002 mm (needs sedimentation results)."""
        return self.passing_at(SILT_CLAY_MM) if self.has_hydrometer else None

    @property
    def silt(self) -> float | None:
        f, c = self.fines, self.clay
        return None if f is None or c is None else f - c

    def passing_at(self, size_mm: float) -> float | None:
        return passing_at(self.sieves_mm, self.percent_passing, size_mm)

    def d(self, percent: float) -> float | None:
        return d_value(self.sieves_mm, self.percent_passing, percent)

    @property
    def fines(self) -> float | None:
        return self.passing_at(SAND_FINES_MM)

    @property
    def gravel(self) -> float | None:
        p = self.passing_at(GRAVEL_SAND_MM)
        return None if p is None else 100.0 - p

    @property
    def sand(self) -> float | None:
        p, f = self.passing_at(GRAVEL_SAND_MM), self.fines
        return None if p is None or f is None else p - f

    @property
    def d10(self):
        return self.d(10)

    @property
    def d30(self):
        return self.d(30)

    @property
    def d60(self):
        return self.d(60)

    @property
    def cu(self) -> float | None:
        d10, d60 = self.d10, self.d60
        return None if not d10 or not d60 else d60 / d10

    @property
    def cc(self) -> float | None:
        d10, d30, d60 = self.d10, self.d30, self.d60
        return None if not d10 or not d30 or not d60 else d30**2 / (d10 * d60)


def percent_passing(sieves_mm, retained_g, total_dry_mass_g: float | None = None) -> PSDResult:
    """Compute cumulative percent passing from masses retained on each sieve.

    A sieve size of 0 denotes the pan. If ``total_dry_mass_g`` is not given the
    total is the sum of all retained masses including the pan. When the sample
    was washed over the 0.075 mm sieve, give the total dry mass before washing.
    """
    sizes = np.asarray(sieves_mm, dtype=float)
    mass = np.asarray(retained_g, dtype=float)
    if sizes.shape != mass.shape or sizes.size == 0:
        raise ValueError("sieve sizes and retained masses must be non-empty and the same length")
    if np.any(mass < 0) or np.any(sizes < 0):
        raise ValueError("sieve sizes and retained masses must not be negative")

    pan = sizes == 0
    notes: list[str] = []
    on_sieves = mass[~pan]
    sizes = sizes[~pan]
    if sizes.size == 0:
        raise ValueError("no sieves (only a pan) given")
    if len(np.unique(sizes)) != len(sizes):
        raise ValueError("duplicate sieve sizes")

    if total_dry_mass_g is None or np.isnan(total_dry_mass_g):
        total = float(mass.sum())
        if not pan.any():
            notes.append("No pan mass or total dry mass given; total taken as the sum retained.")
    else:
        total = float(total_dry_mass_g)
        if on_sieves.sum() > total * 1.001:
            raise ValueError(
                f"mass retained on sieves ({on_sieves.sum():.1f} g) exceeds total dry mass ({total:.1f} g)"
            )
        if pan.any():
            loss = total - mass.sum()
            if abs(loss) > 0.01 * total:
                notes.append(
                    f"Sum of retained masses incl. pan differs from total by {loss:.1f} g "
                    "(expected if washed fines were not collected)."
                )
    if total <= 0:
        raise ValueError("total dry mass must be positive")

    order = np.argsort(sizes)[::-1]
    sizes = sizes[order]
    cum = np.cumsum(on_sieves[order])
    passing = np.clip(100.0 * (1.0 - cum / total), 0.0, 100.0)
    return PSDResult(sieves_mm=sizes, percent_passing=passing, total_dry_mass=total, notes=notes)


def passing_at(sieves_desc, passing_desc, size_mm: float) -> float | None:
    """Percent passing at an arbitrary size by log-linear interpolation."""
    s = np.asarray(sieves_desc, dtype=float)[::-1]
    p = np.asarray(passing_desc, dtype=float)[::-1]
    if size_mm > s[-1]:
        return 100.0 if p[-1] >= 100.0 - 1e-9 else None
    if size_mm < s[0]:
        return 0.0 if p[0] <= 1e-9 else None
    return float(np.interp(np.log10(size_mm), np.log10(s), p))


def d_value(sieves_desc, passing_desc, percent: float) -> float | None:
    """Particle size (mm) at which ``percent`` passes, by log-linear interpolation.

    Returns None when the percentage lies outside the measured range.
    """
    s = np.asarray(sieves_desc, dtype=float)[::-1]  # ascending size
    p = np.asarray(passing_desc, dtype=float)[::-1]  # ascending passing
    if percent < p[0] or percent > p[-1]:
        return None
    i = int(np.argmax(p >= percent))
    if p[i] == percent or i == 0:
        return float(s[i])
    frac = (percent - p[i - 1]) / (p[i] - p[i - 1])
    return float(10 ** (np.log10(s[i - 1]) + frac * (np.log10(s[i]) - np.log10(s[i - 1]))))


def add_fine_points(psd: PSDResult, diameters_mm, percent_finer) -> PSDResult:
    """Return a new PSD with sedimentation (hydrometer) points joined below the sieves."""
    d = np.asarray(diameters_mm, dtype=float)
    f = np.asarray(percent_finer, dtype=float)
    notes = list(psd.notes)
    sieve_mask = ~psd.hydrometer if psd.hydrometer is not None else np.ones(len(psd.sieves_mm), bool)
    sizes, passing = psd.sieves_mm[sieve_mask], psd.percent_passing[sieve_mask]
    finest = sizes.min()

    keep = d < finest
    if not keep.all():
        notes.append(f"{int((~keep).sum())} hydrometer point(s) coarser than the finest sieve were ignored.")
    d, f = d[keep], f[keep]
    order = np.argsort(d)[::-1]
    d, f = d[order], f[order]
    if len(f) and f.max() > passing[-1] + 2.0:
        notes.append(
            f"Hydrometer results ({f.max():.0f} %) exceed % passing the finest sieve "
            f"({passing[-1]:.0f} %); check dry mass, particle density or separating sieve."
        )
    # the curve must not rise as size decreases
    capped = np.minimum.accumulate(np.concatenate([[passing[-1]], f]))[1:]
    all_sizes = np.concatenate([sizes, d])
    all_pass = np.concatenate([passing, capped])
    mask = np.concatenate([np.zeros(len(sizes), bool), np.ones(len(d), bool)])
    return PSDResult(all_sizes, all_pass, psd.total_dry_mass, notes, mask)


def from_fine_points(diameters_mm, percent_finer) -> PSDResult:
    """PSD from sedimentation results alone (no sieving)."""
    d = np.asarray(diameters_mm, dtype=float)
    f = np.asarray(percent_finer, dtype=float)
    order = np.argsort(d)[::-1]
    d, f = d[order], np.minimum.accumulate(f[order])
    return PSDResult(d, f, float("nan"), ["Grading from hydrometer only; no sieve results."], np.ones(len(d), bool))
