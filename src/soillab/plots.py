"""Charts for test results (matplotlib)."""

from __future__ import annotations

import base64
import io

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402

from .atterberg import CASAGRANDE_BLOWS, CONE_PENETRATION_MM, AtterbergResult  # noqa: E402
from .compaction import CompactionResult, air_voids_line  # noqa: E402
from .psd import GRAVEL_SAND_MM, SAND_FINES_MM, SILT_CLAY_MM, PSDResult  # noqa: E402

INK = "#1f2933"
ACCENT = "#2b6cb0"
MUTED = "#8a94a3"
GRID = "#e3e7ec"


def _style(ax):
    ax.grid(True, which="both", color=GRID, linewidth=0.6)
    for s in ("top", "right"):
        ax.spines[s].set_visible(False)
    ax.tick_params(colors=INK, labelsize=8)
    ax.xaxis.label.set_color(INK)
    ax.yaxis.label.set_color(INK)


def to_base64_png(fig) -> str:
    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=150, bbox_inches="tight")
    plt.close(fig)
    return base64.b64encode(buf.getvalue()).decode("ascii")


def psd_chart(psd: PSDResult, title: str = ""):
    fig, ax = plt.subplots(figsize=(7, 3.8))
    ax.semilogx(psd.sieves_mm, psd.percent_passing, "-", color=ACCENT, lw=1.6)
    hyd = psd.hydrometer if psd.hydrometer is not None else np.zeros(len(psd.sieves_mm), bool)
    ax.semilogx(psd.sieves_mm[~hyd], psd.percent_passing[~hyd], "o", color=ACCENT, ms=4,
                label="Sieve" if hyd.any() else None)
    if hyd.any():
        ax.semilogx(psd.sieves_mm[hyd], psd.percent_passing[hyd], "o", mfc="white", mec=ACCENT, ms=4,
                    label="Hydrometer")
        ax.legend(fontsize=7, frameon=False, loc="lower right")
    ax.set_xlim(0.001, 100)
    ax.set_ylim(0, 100)
    ax.set_xticks([0.001, 0.01, 0.1, 1, 10, 100])
    ax.xaxis.set_major_formatter(matplotlib.ticker.FuncFormatter(lambda v, _: f"{v:g}"))
    for x in (SAND_FINES_MM, GRAVEL_SAND_MM):
        ax.axvline(x, color=MUTED, lw=0.8, ls="--")
    if hyd.any():
        ax.axvline(SILT_CLAY_MM, color=MUTED, lw=0.8, ls=":")
        labels = ((0.0014, "CLAY"), (0.012, "SILT"), (0.6, "SAND"), (22, "GRAVEL"))
    else:
        labels = ((0.008, "FINES"), (0.6, "SAND"), (22, "GRAVEL"))
    for x, label in labels:
        ax.text(x, 103, label, ha="center", fontsize=8, color=MUTED)
    for p, d in ((10, psd.d10), (30, psd.d30), (60, psd.d60)):
        if d:
            ax.plot([d], [p], "s", color=INK, ms=4)
            ax.annotate(f"D{p}={d:.3g}", (d, p), xytext=(6, -10), textcoords="offset points", fontsize=7)
    ax.set_xlabel("Particle size (mm)")
    ax.set_ylabel("Percent passing (%)")
    if title:
        ax.set_title(title, fontsize=10, color=INK, pad=16)
    _style(ax)
    return fig


def flow_curve_chart(att: AtterbergResult, title: str = ""):
    fig, ax = plt.subplots(figsize=(5, 3.4))
    x = np.array(att.ll_x)
    w = np.array(att.ll_moisture)
    a, b = att.ll_fit
    if att.method == "casagrande":
        xs = np.geomspace(min(x.min(), 15), max(x.max(), 35), 50)
        ax.semilogx(xs, a * np.log10(xs) + b, color=ACCENT, lw=1.4)
        ax.semilogx(x, w, "o", color=INK, ms=5)
        target, label = CASAGRANDE_BLOWS, "Number of blows"
        ax.set_xticks([10, 15, 20, 25, 30, 40, 50])
        ax.get_xaxis().set_major_formatter(matplotlib.ticker.ScalarFormatter())
    else:
        xs = np.linspace(min(x.min(), 15), max(x.max(), 25), 50)
        ax.plot(xs, a * xs + b, color=ACCENT, lw=1.4)
        ax.plot(x, w, "o", color=INK, ms=5)
        target, label = CONE_PENETRATION_MM, "Cone penetration (mm)"
    ax.axvline(target, color=MUTED, ls="--", lw=0.8)
    ax.axhline(att.liquid_limit, color=MUTED, ls="--", lw=0.8)
    ax.annotate(f"LL = {att.liquid_limit:.0f}", (target, att.liquid_limit), xytext=(6, 6),
                textcoords="offset points", fontsize=8)
    ax.set_xlabel(label)
    ax.set_ylabel("Moisture content (%)")
    if title:
        ax.set_title(title, fontsize=10, color=INK)
    _style(ax)
    return fig


def plasticity_chart(points: list[tuple[str, float, float]]):
    """Casagrande plasticity chart. ``points`` = [(label, LL, PI), ...]."""
    fig, ax = plt.subplots(figsize=(6, 4))
    ll = np.linspace(0, 100, 200)
    a = np.where(ll >= 25.48, 0.73 * (ll - 20), np.nan)
    u = np.where(ll >= 16, 0.9 * (ll - 8), np.nan)
    ax.plot(ll, a, color=INK, lw=1.2)
    ax.plot(ll, u, color=MUTED, lw=1, ls="--")
    ax.plot([16, 16], [0, 7.2], color=MUTED, lw=1, ls="--")
    # CL-ML band: PI 4-7 between the U-line and the A-line
    ax.fill([12.44, 25.48, 29.59, 15.78], [4, 4, 7, 7], color=GRID)
    ax.plot([12.44, 25.48], [4, 4], color=INK, lw=1.2)
    ax.axvline(50, color=INK, lw=0.8)
    ax.text(90, 0.73 * 70 + 1.5, "A-line", fontsize=8, rotation=30, color=INK)
    ax.text(70, 0.9 * 62 + 1.5, "U-line", fontsize=8, rotation=35, color=MUTED)
    for txt, x, y in (("CL", 35, 18), ("CH", 70, 45), ("ML", 38, 5), ("MH", 75, 22), ("CL-ML", 18, 5.2)):
        ax.text(x, y, txt, fontsize=9, color=MUTED, ha="center")
    for label, x, y in points:
        ax.plot([x], [y], "o", color=ACCENT, ms=6, mec="white")
        ax.annotate(label, (x, y), xytext=(5, 4), textcoords="offset points", fontsize=7)
    ax.set_xlim(0, 100)
    ax.set_ylim(0, 60)
    ax.set_xlabel("Liquid limit, LL (%)")
    ax.set_ylabel("Plasticity index, PI (%)")
    _style(ax)
    return fig


def compaction_chart(c: CompactionResult, title: str = ""):
    fig, ax = plt.subplots(figsize=(6, 3.8))
    w_lo = max(0.0, c.moisture.min() - 2)
    w_hi = c.moisture.max() + 2
    ws = np.linspace(w_lo, w_hi, 100)
    for va, ls in ((0, "-"), (5, "--"), (10, ":")):
        ax.plot(ws, air_voids_line(ws, c.specific_gravity, va), color=MUTED, lw=0.9, ls=ls,
                label=f"{va}% air voids")
    cw, crho = c.curve()
    ax.plot(cw, crho, color=ACCENT, lw=1.6)
    ax.plot(c.moisture, c.dry_density, "o", color=INK, ms=5)
    ax.plot([c.optimum_moisture], [c.max_dry_density], "*", color="#c05621", ms=11)
    ax.annotate(f"MDD {c.max_dry_density:.3f} Mg/m³\nOMC {c.optimum_moisture:.1f}%",
                (c.optimum_moisture, c.max_dry_density), xytext=(10, 8), textcoords="offset points",
                fontsize=8)
    lo = c.dry_density.min() - 0.08
    hi = max(c.dry_density.max(), c.max_dry_density) + 0.12
    ax.set_ylim(lo, hi)
    ax.set_xlim(w_lo, w_hi)
    ax.set_xlabel("Moisture content (%)")
    ax.set_ylabel("Dry density (Mg/m³)")
    ax.legend(fontsize=7, frameon=False, loc="lower left")
    if title:
        ax.set_title(title, fontsize=10, color=INK)
    _style(ax)
    return fig


def set_accent(colour: str) -> None:
    """Use ``colour`` for the main line/marker colour in subsequent charts."""
    global ACCENT
    ACCENT = colour


def cbr_chart(cbr, title: str = ""):
    from .cbr import STANDARD_FORCE_KN

    fig, ax = plt.subplots(figsize=(6, 3.8))
    styles = ["-o", "--s", ":^"]
    for i, f in enumerate(cbr.faces):
        label = (f.face or "specimen").capitalize()
        if f.cbr is not None:
            label += f" – CBR {f.cbr:.0f}%"
        ax.plot(f.penetration_mm, f.force_kN, styles[i % 3], color=ACCENT if i == 0 else INK, ms=4,
                lw=1.4, label=label)
        x0 = f.zero_correction_mm
        if x0 > 0:
            # the tangent used for the zero correction, from (x0, 0) through the steepest segment
            d = np.diff(f.force_kN) / np.diff(f.penetration_mm)
            slope = d[np.argmax(np.where(f.penetration_mm[1:] <= 5.0, d, -np.inf))]
            xs = np.array([x0, x0 + 2.5])
            ax.plot(xs, slope * (xs - x0), color=MUTED, lw=0.8, ls="--")
        for target in STANDARD_FORCE_KN:
            at = target + x0
            if at <= f.penetration_mm.max():
                ax.plot([at], [np.interp(at, f.penetration_mm, f.force_kN)], "x", color="#c05621", ms=7)
    for target in STANDARD_FORCE_KN:
        ax.axvline(target, color=GRID, lw=1)
    ax.set_xlim(0, None)
    ax.set_ylim(0, None)
    ax.set_xlabel("Penetration (mm)")
    ax.set_ylabel("Force on plunger (kN)")
    ax.legend(fontsize=7, frameon=False, loc="lower right")
    if title:
        ax.set_title(title, fontsize=10, color=INK)
    _style(ax)
    return fig


def mohr_chart(tx, title: str = ""):
    """Mohr circles at failure with the fitted envelope (effective stresses where available)."""
    fig, ax = plt.subplots(figsize=(6, 3.8))
    s3 = tx.sigma3_eff if tx.test_type != "UU" else tx.cell_pressure_kPa
    s1 = s3 + tx.deviator_kPa
    theta = np.linspace(0, np.pi, 100)
    for a, b in zip(s3, s1):
        c, r = (a + b) / 2, (b - a) / 2
        ax.plot(c + r * np.cos(theta), r * np.sin(theta), color=INK, lw=1)
    smax = float(s1.max()) * 1.05
    if tx.test_type == "UU":
        ax.axhline(tx.cu_mean, color=ACCENT, lw=1.4)
        ax.text(smax * 0.02, tx.cu_mean * 1.04, f"cu = {tx.cu_mean:.0f} kPa", fontsize=8, color=ACCENT)
    elif tx.phi_deg is not None:
        xs = np.linspace(0, smax, 50)
        ax.plot(xs, tx.c_kPa + xs * np.tan(np.radians(tx.phi_deg)), color=ACCENT, lw=1.4)
        p = "′" if tx.effective else ""
        ax.text(smax * 0.02, (tx.c_kPa + smax * np.tan(np.radians(tx.phi_deg))) * 0.92,
                f"c{p} = {tx.c_kPa:.1f} kPa, φ{p} = {tx.phi_deg:.1f}°", fontsize=8, color=ACCENT)
    ax.set_xlim(0, smax)
    ax.set_ylim(0, max(float(tx.deviator_kPa.max()) / 2 * 1.6, ax.get_ylim()[1] if tx.test_type != "UU" else 0))
    ax.set_aspect("equal", adjustable="box")
    prime = "′" if tx.test_type != "UU" and tx.effective else ""
    ax.set_xlabel(f"Normal stress σ{prime} (kPa)")
    ax.set_ylabel("Shear stress τ (kPa)")
    ax.set_title(title or f"Triaxial {tx.test_type}", fontsize=10, color=INK)
    _style(ax)
    return fig
