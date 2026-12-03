import math

import numpy as np
import pytest

from soillab.atterberg import analyse_atterberg, liquid_limit_casagrande, liquid_limit_cone
from soillab.classification import classify, plasticity_chart_symbol
from soillab.compaction import air_voids_line, analyse_compaction, dry_density
from soillab.field import relative_compaction
from soillab.moisture import analyse_moisture, moisture_content
from soillab.psd import d_value, percent_passing


# ---------- moisture ----------
def test_moisture_content():
    assert moisture_content(75.30, 64.10, 20.00) == pytest.approx(11.2 / 44.1 * 100)
    assert moisture_content(120, 100) == pytest.approx(20.0)


@pytest.mark.parametrize("wet,dry,c", [(50, 60, 10), (50, 40, 40)])
def test_moisture_content_rejects_bad_masses(wet, dry, c):
    with pytest.raises(ValueError):
        moisture_content(wet, dry, c)


def test_moisture_spread_note():
    assert analyse_moisture([10.0, 10.5]).notes == []
    assert analyse_moisture([10.0, 13.0]).notes


# ---------- Atterberg ----------
def test_casagrande_exact_line():
    # w = -20*log10(N) + 70  -> LL = 70 - 20*log10(25)
    n = [15, 22, 30, 35]
    w = [-20 * math.log10(x) + 70 for x in n]
    ll, a, b = liquid_limit_casagrande(n, w)
    assert ll == pytest.approx(70 - 20 * math.log10(25))
    assert a == pytest.approx(-20)


def test_cone_exact_line():
    p = [15, 18, 22, 25]
    w = [0.6 * x + 20 for x in p]
    ll, _, _ = liquid_limit_cone(p, w)
    assert ll == pytest.approx(32.0)


def test_atterberg_pi_and_np():
    r = analyse_atterberg("cone", [15, 25], [30, 40], [20, 21])
    assert r.liquid_limit == pytest.approx(35)
    assert r.plastic_limit == pytest.approx(20.5)
    assert r.plasticity_index == pytest.approx(14.5)

    r = analyse_atterberg("cone", [15, 25], [30, 40], [36])
    assert r.non_plastic and r.plasticity_index is None


def test_atterberg_unknown_method():
    with pytest.raises(ValueError):
        analyse_atterberg("thumb", [1, 2], [30, 40], [])


# ---------- PSD ----------
def test_percent_passing_with_total_and_pan():
    r = percent_passing([4.75, 2.0, 0.075, 0], [10, 20, 30, 40])
    assert r.total_dry_mass == 100
    np.testing.assert_allclose(r.percent_passing, [90, 70, 40])
    assert r.fines == pytest.approx(40)
    assert r.gravel == pytest.approx(10)
    assert r.sand == pytest.approx(50)


def test_percent_passing_unsorted_input():
    r = percent_passing([0.075, 4.75, 2.0], [30, 10, 20], total_dry_mass_g=100)
    np.testing.assert_allclose(r.sieves_mm, [4.75, 2.0, 0.075])
    np.testing.assert_allclose(r.percent_passing, [90, 70, 40])


def test_percent_passing_mass_exceeds_total():
    with pytest.raises(ValueError):
        percent_passing([2.0, 1.0], [60, 60], total_dry_mass_g=100)


def test_d_value_log_interpolation():
    sizes = [1.0, 0.1]
    passing = [100.0, 0.0]
    assert d_value(sizes, passing, 50) == pytest.approx(10**-0.5)
    assert d_value([1.0, 0.1], [80.0, 20.0], 10) is None  # below finest result


def test_cu_cc_example_sand():
    r = percent_passing(
        [9.5, 4.75, 2.36, 1.18, 0.6, 0.3, 0.15, 0.075],
        [0, 15, 60, 85, 100, 95, 70, 45],
        500,
    )
    assert r.fines == pytest.approx(6)
    assert r.d10 == pytest.approx(0.102, abs=0.001)
    assert r.d60 == pytest.approx(0.900, abs=0.002)
    assert r.cu == pytest.approx(8.8, abs=0.05)
    assert r.cc == pytest.approx(1.05, abs=0.01)


# ---------- compaction ----------
def test_compaction_quadratic_peak():
    w = np.array([6, 8, 10, 12])
    rho = -0.005 * (w - 10) ** 2 + 1.95
    r = analyse_compaction(w, rho, 2.65)
    assert r.optimum_moisture == pytest.approx(10, abs=0.01)
    assert r.max_dry_density == pytest.approx(1.95, abs=1e-4)
    assert r.peak_bracketed


def test_compaction_unbracketed_peak_flagged():
    r = analyse_compaction([6, 8, 10], [1.80, 1.85, 1.88], 2.65)
    assert not r.peak_bracketed
    assert any("not bracketed" in n for n in r.notes)


def test_zero_air_voids_and_dry_density():
    assert air_voids_line(0, 2.65) == pytest.approx(2.65)
    assert air_voids_line(10, 2.70) == pytest.approx(2.70 / 1.27)
    assert dry_density(2.2, 10) == pytest.approx(2.0)
    r = analyse_compaction([10, 12, 14], [2.5, 2.6, 2.5], 2.65)
    assert any("zero air voids" in n for n in r.notes)


def test_relative_compaction():
    assert relative_compaction(1.90, 2.00) == pytest.approx(95.0)


# ---------- classification ----------
@pytest.mark.parametrize(
    "ll,pi,expected",
    [(45, 22.6, "CL"), (22, 5, "CL-ML"), (30, 5, "ML"), (30, 3, "ML"), (40, 8, "ML"), (60, 35, "CH"), (70, 20, "MH")],
)
def test_plasticity_chart(ll, pi, expected):
    assert plasticity_chart_symbol(ll, pi) == expected


def _psd(gravel, sand, fines, d10=None, d30=None, d60=None):
    """Build a PSD with the given fractions (and optionally D-values)."""
    class P:
        pass
    p = P()
    p.gravel, p.sand, p.fines = gravel, sand, fines
    p.d10, p.d30, p.d60 = d10, d30, d60
    p.cu = d60 / d10 if d10 and d60 else None
    p.cc = d30**2 / (d10 * d60) if d10 and d30 and d60 else None
    return p


def _att(ll, pl):
    return analyse_atterberg("cone", [15, 25], [ll - 5, ll + 5], [pl])


def test_classify_clean_well_graded_gravel():
    c = classify(_psd(70, 27, 3, 0.2, 1.5, 4.0), None)  # Cu 20, Cc 2.8
    assert c.symbol == "GW"
    assert c.name == "Well-graded gravel with sand"


def test_classify_poorly_graded_sand():
    c = classify(_psd(5, 93, 2, 0.2, 0.25, 0.3), None)
    assert c.symbol == "SP"
    assert c.name == "Poorly graded sand"


def test_classify_dual_symbol():
    c = classify(_psd(62.5, 28.5, 9, 0.106, 2.65, 12.8), _att(31, 19.7))
    assert c.symbol == "GP-GC"
    assert c.name == "Poorly graded gravel with clay and sand"


def test_classify_clayey_sand_and_silty_clayey():
    assert classify(_psd(10, 60, 30), _att(35, 18)).symbol == "SC"
    assert classify(_psd(10, 60, 30), _att(25, 20)).symbol == "SC-SM"
    assert classify(_psd(40, 30, 30), _att(40, 35)).symbol == "GM"


def test_classify_fine_grained_names():
    assert classify(_psd(0, 16.6, 83.4), _att(45, 22)).name == "Lean clay with sand"
    assert classify(_psd(5, 40, 55), _att(60, 25)).name == "Sandy fat clay"
    assert classify(_psd(20, 20, 60), _att(30, 27)).name == "Sandy silt with gravel"


def test_classify_needs_atterberg_for_fines():
    c = classify(_psd(10, 60, 30), None)
    assert c.symbol == "SM/SC"
    assert c.notes
