from pathlib import Path

import pandas as pd
import pytest

from soillab import DataError, analyse_dataset, load_dataset, write_template
from soillab.cli import main
from soillab.report import render_html, write_excel

EXAMPLES = Path(__file__).resolve().parents[1] / "examples" / "data"


@pytest.fixture(scope="module")
def results():
    return analyse_dataset(load_dataset(EXAMPLES))


def test_example_dataset(results):
    s = results.samples
    assert set(s) == {"BH1-1.0", "BH1-3.0", "TP2-0.5"}
    assert all(not x.errors for x in s.values())

    clay = s["BH1-1.0"]
    assert clay.moisture.mean == pytest.approx(25.3, abs=0.1)
    assert clay.atterberg.liquid_limit == pytest.approx(44.8, abs=0.2)
    assert clay.classification.symbol == "CL"

    sand = s["BH1-3.0"]
    assert sand.atterberg.non_plastic
    assert sand.classification.symbol == "SW-SM"
    assert sand.compaction.max_dry_density == pytest.approx(1.915, abs=0.01)
    assert sand.compaction.optimum_moisture == pytest.approx(10.2, abs=0.3)

    assert s["TP2-0.5"].classification.symbol == "GP-GC"


def test_field_assessment(results):
    f = results.field.set_index("test_id")
    assert list(f["result"]) == ["PASS", "FAIL", "PASS", "FAIL", "PASS"]
    assert "Moisture outside" in f.loc["FD-04", "notes"]


def test_excel_workbook_matches_csv_folder(tmp_path):
    xlsx = tmp_path / "data.xlsx"
    with pd.ExcelWriter(xlsx) as xw:
        for f in EXAMPLES.glob("*.csv"):
            pd.read_csv(f).to_excel(xw, sheet_name=f.stem.upper(), index=False)
    a = analyse_dataset(load_dataset(xlsx)).summary()
    b = analyse_dataset(load_dataset(EXAMPLES)).summary()
    pd.testing.assert_frame_equal(a, b)


def test_missing_column_message(tmp_path):
    (tmp_path / "psd.csv").write_text("sample_id,sieve_mm\nA,2.0\n")
    with pytest.raises(DataError, match="psd.csv: missing required column.*mass_retained_g"):
        load_dataset(tmp_path)


def test_non_numeric_value_message(tmp_path):
    (tmp_path / "moisture.csv").write_text("sample_id,moisture_pct\nA,12\nB,abc\n")
    with pytest.raises(DataError, match="row 3"):
        load_dataset(tmp_path)


def test_bad_sample_recorded_not_raised(tmp_path):
    (tmp_path / "compaction.csv").write_text("sample_id,bulk_density_Mgm3,moisture_pct\nA,2.0,10\nA,2.1,12\n")
    r = analyse_dataset(load_dataset(tmp_path))
    assert r.samples["A"].compaction is None
    assert "three compaction points" in r.samples["A"].errors[0]


def test_numeric_sample_ids_from_excel(tmp_path):
    xlsx = tmp_path / "d.xlsx"
    pd.DataFrame({"sample_id": [101.0], "moisture_pct": [12.0]}).to_excel(xlsx, sheet_name="moisture", index=False)
    assert list(analyse_dataset(load_dataset(xlsx)).samples) == ["101"]


def test_template_roundtrip(tmp_path):
    p = write_template(tmp_path / "t.xlsx")
    sheets = pd.read_excel(p, sheet_name=None)
    assert {"guide", "samples", "moisture", "atterberg", "psd", "compaction", "field"} <= set(sheets)


def test_reports(results, tmp_path):
    html = render_html(results, title="T", project="P")
    assert "GP-GC" in html and "data:image/png;base64," in html and "FD-04" in html
    x = write_excel(results, tmp_path / "s.xlsx")
    sheets = pd.read_excel(x, sheet_name=None)
    assert {"Summary", "Grading (% passing)", "Compaction", "Field density"} <= set(sheets)


def test_cli(tmp_path, capsys):
    out = tmp_path / "r.html"
    assert main(["report", str(EXAMPLES), "-o", str(out), "--excel", str(tmp_path / "s.xlsx")]) == 0
    assert out.exists()
    assert main(["summary", str(EXAMPLES)]) == 0
    assert "SW-SM" in capsys.readouterr().out
    assert main(["summary", str(tmp_path / "nope")]) == 2
