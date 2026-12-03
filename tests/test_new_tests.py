import math
from pathlib import Path

import numpy as np
import pandas as pd
import pytest

from soillab import DataError, analyse_dataset, load_dataset
from soillab.atterberg import analyse_atterberg
from soillab.branding import find_config, load_branding, write_example_config
from soillab.bs5930 import (
    bs_plasticity_class,
    consistency_index,
    consistency_term,
    density_term,
    describe,
    plasticity_term,
    strength_term,
)
from soillab.cbr import analyse_cbr, analyse_cbr_face, zero_correction
from soillab.cli import main
from soillab.psd import percent_passing
from soillab.report import render_html, write_excel
from soillab.triaxial import analyse_triaxial, mohr_coulomb_fit

EXAMPLES = Path(__file__).resolve().parents[1] / "examples" / "data"


# ---------- BS 5930 ----------
@pytest.mark.parametrize("ll,letter", [(20, "L"), (34.9, "L"), (35, "I"), (49, "I"), (55, "H"), (75, "V"), (95, "E")])
def test_plasticity_term(ll, letter):
    assert plasticity_term(ll)[0] == letter


def test_bs_plasticity_class():
    assert bs_plasticity_class(45, 23) == "CI"
    assert bs_plasticity_class(60, 15) == "MH"
    assert bs_plasticity_class(None, None, non_plastic=True) == "NP"


@pytest.mark.parametrize(
    "fn,value,term",
    [
        (consistency_term, 0.1, "very soft"), (consistency_term, 0.6, "firm"), (consistency_term, 1.2, "very stiff"),
        (strength_term, 30, "low"), (strength_term, 93, "high"), (strength_term, 400, "extremely high"),
        (density_term, 3, "very loose"), (density_term, 18, "medium dense"), (density_term, 55, "very dense"),
    ],
)
def test_terms(fn, value, term):
    assert fn(value) == term


def test_consistency_index():
    assert consistency_index(50, 20, 35) == pytest.approx(0.5)


def _psd(sizes, retained, total):
    return percent_passing(sizes, retained, total)


def test_describe_fine_soil():
    psd = _psd([20, 2.0, 0.063], [0, 5, 12], 100)  # 83 % fines, 12 % sand, 5 % gravel
    att = analyse_atterberg("cone", [15, 25], [40, 50], [22])  # LL 45, PI 23
    d = describe(psd, att, moisture_pct=30, colour="grey")
    assert d.principal == "CLAY"
    assert d.text == "Firm grey slightly gravelly slightly sandy CLAY of intermediate plasticity"
    assert d.plasticity_class == "CI"


def test_describe_coarse_soil():
    # 60 % gravel, 30 % sand, 10 % fines, non-plastic, SPT N 35
    psd = _psd([63, 2.0, 0.063], [0, 60, 30], 100)
    np_att = analyse_atterberg(None, [], [], [], non_plastic=True)
    d = describe(psd, np_att, spt_n=35)
    assert d.text == "Dense silty sandy GRAVEL"


def test_describe_without_limits_flags_uncertainty():
    d = describe(_psd([2.0, 0.063], [10, 20], 100), None)
    assert d.principal == "CLAY/SILT"
    assert d.notes


# ---------- CBR ----------
def test_cbr_linear_no_correction():
    p = np.arange(0, 8, 0.5)
    f = 1.0 * p  # 1 kN/mm
    r = analyse_cbr_face(p, f)
    assert r.zero_correction_mm == 0
    assert r.cbr_2_5 == pytest.approx(100 * 2.5 / 13.24)
    assert r.cbr_5_0 == pytest.approx(100 * 5.0 / 19.96)
    assert r.cbr == r.cbr_5_0
    assert r.governing == "5.0 mm"


def test_cbr_zero_correction():
    # straight line of slope 2 kN/mm that starts at 0.5 mm, with a soft toe
    p = np.array([0, 0.25, 0.5, 1.0, 1.5, 2.0, 3.0, 4.0, 5.0, 6.0])
    f = np.where(p <= 0.5, 0.2 * p, 2.0 * (p - 0.5) + 0.1)
    x0 = zero_correction(p, f)
    assert x0 == pytest.approx(0.45)
    r = analyse_cbr_face(p, f)
    assert r.cbr_2_5 == pytest.approx(100 * np.interp(2.95, p, f) / 13.24)


def test_cbr_short_curve_and_faces():
    r = analyse_cbr_face([0, 1, 2, 3], [0, 1, 2, 3])
    assert r.cbr_5_0 is None and r.cbr_2_5 is not None
    res = analyse_cbr({"top": ([0, 2.5, 5, 6], [0, 2.5, 4, 4.5]), "bottom": ([0, 2.5, 5, 6], [0, 2.0, 3.5, 4])})
    assert res.cbr == pytest.approx(np.mean([f.cbr for f in res.faces]))
    with pytest.raises(ValueError):
        analyse_cbr_face([0, 1], [0, 1])


# ---------- triaxial ----------
def test_mohr_coulomb_fit_exact():
    c, phi = 10.0, 30.0
    s3 = np.array([50.0, 100.0, 200.0])
    sp, cp = math.sin(math.radians(phi)), math.cos(math.radians(phi))
    t = (c * cp + s3 * sp) / (1 - sp)
    fc, fphi = mohr_coulomb_fit(s3, 2 * t)
    assert fc == pytest.approx(c)
    assert fphi == pytest.approx(phi)


def test_uu():
    r = analyse_triaxial("uu", [50, 100, 200], [100, 110, 90])
    assert list(r.cu_kPa) == [50, 55, 45]
    assert r.cu_mean == pytest.approx(50)


def test_cu_effective_and_total():
    r = analyse_triaxial("CU", [300, 400, 500], [109.7, 203.4, 297.0], [240, 280, 320])
    assert r.effective
    assert r.c_kPa == pytest.approx(5, abs=0.2)
    assert r.phi_deg == pytest.approx(26, abs=0.1)
    r2 = analyse_triaxial("CU", [100, 200], [80, 140])
    assert not r2.effective and r2.notes


def test_triaxial_errors():
    with pytest.raises(ValueError):
        analyse_triaxial("XX", [1, 2], [1, 2])
    with pytest.raises(ValueError):
        analyse_triaxial("CD", [100], [50])
    with pytest.raises(ValueError):
        analyse_triaxial("CU", [100, 200], [50, 60], [150, 100])


# ---------- dataset ----------
@pytest.fixture(scope="module")
def results():
    return analyse_dataset(load_dataset(EXAMPLES))


def test_example_new_results(results):
    clay = results.samples["BH1-1.0"]
    assert clay.bs_description.text == "Stiff brown slightly sandy CLAY of intermediate plasticity"
    assert clay.undrained_strength == pytest.approx(93)
    assert clay.bs_description.strength == "high"
    assert clay.effective_strength.phi_deg == pytest.approx(26, abs=0.1)

    sand = results.samples["BH1-3.0"]
    assert sand.bs_description.text == "Medium dense brown silty slightly gravelly SAND"
    assert sand.cbr.cbr == pytest.approx(25.4, abs=0.1)
    assert sand.cbr.faces[0].zero_correction_mm > 0

    assert results.samples["TP2-0.5"].bs_description.text == "Greyish brown clayey slightly sandy GRAVEL"
    s = results.summary()
    assert {"CBR_pct", "cu_kPa", "phi_eff_deg", "BS5930_description"} <= set(s.columns)


def test_triaxial_bad_rows_recorded(tmp_path):
    (tmp_path / "triaxial.csv").write_text(
        "sample_id,test_type,cell_pressure_kPa,deviator_stress_kPa\nA,ZZ,100,50\n"
    )
    r = analyse_dataset(load_dataset(tmp_path))
    assert "unknown triaxial test type" in r.samples["A"].errors[0]


# ---------- branding ----------
def test_branding_config(tmp_path):
    (tmp_path / "logo.png").write_bytes(b"\x89PNG\r\n\x1a\n")
    cfg = tmp_path / "soillab.toml"
    cfg.write_text(
        '[company]\nname = "Acme Geo"\nlogo = "logo.png"\naccent_colour = "#aa3300"\n'
        '[report]\ntitle = "Lab report"\njob_number = "J9"\nchecked_by = "B. Smith"\n'
    )
    b = load_branding(cfg)
    assert b.company == "Acme Geo" and b.title == "Lab report" and b.job_number == "J9"
    assert b.logo_data_uri.startswith("data:image/png;base64,")
    assert ("Checked by", "B. Smith") in b.signoff
    assert find_config(tmp_path) == cfg


def test_branding_errors(tmp_path):
    bad = tmp_path / "a.toml"
    bad.write_text('[company]\naccent_colour = "red"\n')
    with pytest.raises(DataError, match="hex colour"):
        load_branding(bad)
    bad.write_text('[company]\nlogo = "missing.png"\n')
    with pytest.raises(DataError, match="not found"):
        load_branding(bad)
    p = write_example_config(tmp_path / "s.toml")
    assert load_branding(p).company == "Example Geotechnical Ltd"
    with pytest.raises(DataError):
        write_example_config(p)


def test_branded_report(results):
    b = load_branding(EXAMPLES / "soillab.toml")
    html = render_html(results, branding=b)
    assert "Example Geotechnical Ltd" in html
    assert "--accent: #2f6b4f" in html
    assert "data:image/svg+xml;base64," in html
    assert "Stiff brown slightly sandy CLAY" in html
    html2 = render_html(results, title="Override", branding=b)
    assert "<h1>Override</h1>" in html2


def test_excel_new_sheets(results, tmp_path):
    sheets = pd.read_excel(write_excel(results, tmp_path / "x.xlsx"), sheet_name=None)
    assert {"CBR", "Triaxial"} <= set(sheets)
    assert len(sheets["Triaxial"]) == 6


def test_cli_init_config_and_autodetect(tmp_path, capsys):
    assert main(["init-config", str(tmp_path / "soillab.toml")]) == 0
    assert main(["report", str(EXAMPLES), "-o", str(tmp_path / "r.html")]) == 0
    assert "Using report settings" in capsys.readouterr().out


def test_company_name_shown_once_without_logo(results):
    from soillab.branding import Branding

    html = render_html(results, branding=Branding(company="Acme Geo", address="1 Road"))
    header = html.split("</header>")[0]
    assert header.count("Acme Geo") == 1
