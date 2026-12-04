"""HTML and Excel reports."""

from __future__ import annotations

import datetime as dt
import math
from pathlib import Path

import pandas as pd
from jinja2 import Environment, PackageLoader, select_autoescape

from dataclasses import replace

from . import __version__
from . import plots
from .analysis import ProjectResults
from .branding import Branding

DEFAULT_ACCENT = plots.ACCENT


def fmt(v, digits: int = 1) -> str:
    if v is None:
        return "–"
    if isinstance(v, str):
        return v
    try:
        if math.isnan(v):
            return "–"
    except TypeError:
        return str(v)
    return f"{v:.{digits}f}"


def fmt_sig(v, sig: int = 3) -> str:
    if v is None:
        return "–"
    return f"{v:.{sig}g}"


def _env() -> Environment:
    env = Environment(loader=PackageLoader("soillab", "templates"), autoescape=select_autoescape(["html", "j2"]))
    env.filters["f"] = fmt
    env.filters["g"] = fmt_sig
    return env


def render_html(
    results: ProjectResults,
    title: str | None = None,
    project: str | None = None,
    branding: Branding | None = None,
) -> str:
    """Render the HTML report. ``title``/``project`` override values in ``branding``."""
    b = replace(branding) if branding else Branding()
    if title:
        b.title = title
    if project:
        b.project = project
    plots.set_accent(b.accent_colour)
    try:
        return _render(results, b)
    finally:
        plots.set_accent(DEFAULT_ACCENT)


def _render(results: ProjectResults, b: Branding) -> str:
    samples = []
    chart_points = []
    for s in results.samples.values():
        entry = {"s": s, "charts": {}}
        if s.psd is not None:
            entry["charts"]["psd"] = plots.to_base64_png(plots.psd_chart(s.psd))
        a = s.atterberg
        if a is not None and a.liquid_limit is not None and a.ll_fit is not None:
            entry["charts"]["flow"] = plots.to_base64_png(plots.flow_curve_chart(a))
        if a is not None and a.plasticity_index is not None:
            chart_points.append((s.sample_id, a.liquid_limit, a.plasticity_index))
        if s.compaction is not None:
            entry["charts"]["compaction"] = plots.to_base64_png(plots.compaction_chart(s.compaction))
        if s.cbr is not None:
            entry["charts"]["cbr"] = plots.to_base64_png(plots.cbr_chart(s.cbr))
        entry["mohr"] = [plots.to_base64_png(plots.mohr_chart(t)) for t in s.triaxial]
        samples.append(entry)

    plasticity = plots.to_base64_png(plots.plasticity_chart(chart_points)) if chart_points else None
    has = {
        "bs": any(s.bs_description for s in results.samples.values()),
        "cbr": any(s.cbr for s in results.samples.values()),
        "strength": any(s.triaxial for s in results.samples.values()),
        "compaction": any(s.compaction for s in results.samples.values()),
        "clay": any(s.psd is not None and s.psd.has_hydrometer for s in results.samples.values()),
    }

    field = None
    if results.field is not None and not results.field.empty:
        f = results.field
        field = {
            "rows": f.to_dict("records"),
            "has": {c: c in f.columns for c in ("date", "location", "method")},
            "passed": int((f["result"] == "PASS").sum()),
            "failed": int((f["result"] == "FAIL").sum()),
            "na": int((f["result"] == "N/A").sum()),
        }

    return _env().get_template("report.html.j2").render(
        b=b,
        title=b.title,
        has=has,
        report_date=dt.date.today().strftime("%d %B %Y").lstrip("0"),
        generated=dt.datetime.now().strftime("%Y-%m-%d %H:%M"),
        version=__version__,
        samples=samples,
        plasticity=plasticity,
        field=field,
    )


def write_html(results: ProjectResults, path: str | Path, **kwargs) -> Path:
    p = Path(path)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(render_html(results, **kwargs), encoding="utf-8")
    return p


def write_excel(results: ProjectResults, path: str | Path) -> Path:
    """Summary workbook: one row per sample, plus grading, compaction and field sheets."""
    p = Path(path)
    p.parent.mkdir(parents=True, exist_ok=True)
    with pd.ExcelWriter(p, engine="openpyxl") as xw:
        results.summary().round(4).to_excel(xw, sheet_name="Summary", index=False)

        grading = {}
        for sid, s in results.samples.items():
            if s.psd is not None:
                grading[sid] = pd.Series(s.psd.percent_passing, index=s.psd.sieves_mm)
        if grading:
            g = pd.DataFrame(grading).sort_index(ascending=False).round(2)
            g.index.name = "sieve_mm"
            g.to_excel(xw, sheet_name="Grading (% passing)")

        comp = []
        for sid, s in results.samples.items():
            if s.compaction is not None:
                for w, d in zip(s.compaction.moisture, s.compaction.dry_density):
                    comp.append({"sample_id": sid, "moisture_pct": w, "dry_density_Mgm3": d})
        if comp:
            pd.DataFrame(comp).round(4).to_excel(xw, sheet_name="Compaction", index=False)

        hyd = []
        for sid, s in results.samples.items():
            h = s.hydrometer
            if h is not None:
                for t, d, f in zip(h.time_min, h.diameter_mm, h.percent_finer):
                    hyd.append({"sample_id": sid, "time_min": t, "diameter_mm": d, "percent_finer": f})
        if hyd:
            pd.DataFrame(hyd).round(5).to_excel(xw, sheet_name="Hydrometer", index=False)

        cbr = []
        for sid, s in results.samples.items():
            if s.cbr is not None:
                for f in s.cbr.faces:
                    cbr.append({
                        "sample_id": sid, "face": f.face, "zero_correction_mm": f.zero_correction_mm,
                        "CBR_2.5mm_pct": f.cbr_2_5, "CBR_5.0mm_pct": f.cbr_5_0, "CBR_pct": f.cbr,
                        "moisture_pct": s.cbr.moisture_pct, "dry_density_Mgm3": s.cbr.dry_density_Mgm3,
                    })
        if cbr:
            pd.DataFrame(cbr).round(3).to_excel(xw, sheet_name="CBR", index=False)

        tx = []
        for sid, s in results.samples.items():
            for t in s.triaxial:
                for i in range(len(t.deviator_kPa)):
                    tx.append({
                        "sample_id": sid, "test_type": t.test_type, "specimen": i + 1,
                        "cell_pressure_kPa": t.cell_pressure_kPa[i], "deviator_stress_kPa": t.deviator_kPa[i],
                        "pore_pressure_kPa": None if t.pore_pressure_kPa is None else t.pore_pressure_kPa[i],
                        "cu_kPa": None if t.cu_kPa is None else t.cu_kPa[i],
                        "c_kPa": t.c_kPa, "phi_deg": t.phi_deg,
                        "effective_stress": t.effective if t.test_type != "UU" else None,
                    })
        if tx:
            pd.DataFrame(tx).round(3).to_excel(xw, sheet_name="Triaxial", index=False)

        if results.field is not None and not results.field.empty:
            results.field.round(4).to_excel(xw, sheet_name="Field density", index=False)

        notes = [
            {"sample_id": sid, "note": n}
            for sid, s in results.samples.items()
            for n in s.errors + s.notes
        ]
        if notes:
            pd.DataFrame(notes).to_excel(xw, sheet_name="Notes", index=False)

        for ws in xw.book.worksheets:
            for col in ws.columns:
                width = max(len(str(c.value if c.value is not None else "")) for c in col)
                ws.column_dimensions[col[0].column_letter].width = min(max(10, width + 2), 60)
    return p
