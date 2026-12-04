import math

import numpy as np
import pytest

from soillab import analyse_dataset, load_dataset
from soillab.hydrometer import analyse_hydrometer, stokes_diameter, to_divisions, water_viscosity
from soillab.psd import add_fine_points, from_fine_points, percent_passing


def test_water_viscosity():
    assert water_viscosity(20) == pytest.approx(1.002, abs=0.005)
    assert water_viscosity(25) == pytest.approx(0.890, abs=0.005)


def test_to_divisions():
    assert to_divisions(1.0215) == pytest.approx(21.5)
    assert to_divisions(21.5) == 21.5
    assert to_divisions(0.9990) == pytest.approx(-1.0)


def test_stokes_by_hand():
    # t = 60 min, Hr = 136.84 mm, 21.3 degC, rho_s = 2.70
    eta = water_viscosity(21.3)
    expected = 0.005531 * math.sqrt(eta * 136.84 / (1.7 * 60))
    assert stokes_diameter(136.84, 60, 21.3, 2.70) == pytest.approx(expected)
    assert expected == pytest.approx(0.0063, abs=0.0001)


def test_percent_finer_by_hand():
    r = analyse_hydrometer(
        [60], [1.0161], 21.3, dry_mass_g=50, particle_density=2.70, meniscus_correction=0.5,
        dispersant_reading=1.0010, calibration_a_mm=180, calibration_b_mm=2.6, fraction_pct=98.8,
    )
    k = 100 * 2.70 * (16.1 - 1.0) / (50 * 1.7)
    assert r.percent_finer[0] == pytest.approx(k * 0.988)
    assert r.diameter_mm[0] == pytest.approx(stokes_diameter(180 - 2.6 * 16.6, 60, 21.3, 2.70))


def test_effective_depth_given_directly():
    r = analyse_hydrometer([1, 2], [20, 18], 20, dry_mass_g=40, effective_depth_mm=[120, 125])
    assert r.diameter_mm[1] == pytest.approx(stokes_diameter(125, 2, 20, 2.65))


@pytest.mark.parametrize(
    "kwargs",
    [
        {"dry_mass_g": None},
        {"particle_density": 26.5},
        {"calibration_a_mm": None},
        {"fraction_pct": 120},
    ],
)
def test_hydrometer_input_errors(kwargs):
    base = dict(dry_mass_g=50, particle_density=2.65, calibration_a_mm=180, calibration_b_mm=2.6)
    base.update(kwargs)
    with pytest.raises(ValueError):
        analyse_hydrometer([1, 2], [20, 18], 20, **base)


def test_join_onto_sieve_curve():
    psd = percent_passing([2.0, 0.425, 0.063], [0, 20, 20], 100)  # 60 % fines
    joined = add_fine_points(psd, [0.05, 0.01, 0.002, 0.001], [55, 40, 25, 30])
    assert joined.has_hydrometer
    assert list(joined.hydrometer) == [False, False, False, True, True, True, True]
    assert joined.percent_passing[-1] == pytest.approx(25)  # rising point capped
    assert joined.clay == pytest.approx(25)
    assert joined.silt == pytest.approx(joined.fines - 25)  # fines at 0.075 mm minus clay
    assert joined.d10 is None and joined.d30 is not None


def test_join_flags_mismatch_and_drops_coarse_points():
    psd = percent_passing([2.0, 0.075], [0, 50], 100)  # 50 % passing 0.075
    joined = add_fine_points(psd, [0.1, 0.05, 0.01], [70, 70, 40])
    assert sum(joined.hydrometer) == 2
    assert any("exceed" in n for n in joined.notes)
    assert any("coarser than the finest sieve" in n for n in joined.notes)
    assert joined.percent_passing[2] == pytest.approx(50)


def test_hydrometer_only():
    p = from_fine_points([0.002, 0.06, 0.02], [20, 90, 50])
    assert list(np.round(p.sieves_mm, 3)) == [0.06, 0.02, 0.002]
    assert p.clay == pytest.approx(20)


def test_example_dataset_hydrometer():
    from pathlib import Path

    r = analyse_dataset(load_dataset(Path(__file__).resolve().parents[1] / "examples" / "data"))
    s = r.samples["BH1-1.0"]
    assert not s.errors
    assert s.hydrometer.fraction_pct == pytest.approx(98.8)
    assert s.psd.clay == pytest.approx(33, abs=1)
    assert s.psd.fines == pytest.approx(83.4)  # sieve value unchanged
    summary = r.summary().set_index("sample_id")
    assert summary.loc["BH1-1.0", "clay_pct"] == pytest.approx(s.psd.clay)


def test_separating_sieve_without_psd_is_error(tmp_path):
    (tmp_path / "hydrometer.csv").write_text(
        "sample_id,time_min,reading,temperature_C,specimen_dry_mass_g,hydrometer_a_mm,hydrometer_b_mm,separating_sieve_mm\n"
        "A,1,20,20,50,180,2.6,2\nA,4,15,20,,,,\n"
    )
    r = analyse_dataset(load_dataset(tmp_path))
    assert "no sieve results" in r.samples["A"].errors[0]
