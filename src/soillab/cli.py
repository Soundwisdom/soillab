"""Command-line interface: ``soillab report|summary|template``."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

import pandas as pd

from .analysis import analyse_dataset
from .io import DataError, load_dataset, write_template


def _load(path: str):
    return analyse_dataset(load_dataset(path))


def cmd_report(args) -> int:
    from .report import write_excel, write_html

    from .branding import find_config, load_branding

    results = _load(args.input)
    config = args.config or find_config(args.input)
    branding = load_branding(config) if config else None
    if config:
        print(f"Using report settings from {config}")
    out = write_html(results, args.output, title=args.title, project=args.project, branding=branding)
    print(f"HTML report written to {out}")
    if args.excel:
        x = write_excel(results, args.excel)
        print(f"Excel summary written to {x}")
    _print_problems(results)
    return 0


def cmd_summary(args) -> int:
    results = _load(args.input)
    df = results.summary()
    with pd.option_context("display.max_columns", None, "display.width", 200, "display.precision", 3):
        print(df.to_string(index=False))
        if results.field is not None:
            cols = [c for c in ("test_id", "dry_density_Mgm3", "relative_compaction_pct", "result")
                    if c in results.field]
            print("\nField density tests")
            print(results.field[cols].to_string(index=False))
    if args.csv:
        df.to_csv(args.csv, index=False)
        print(f"\nSummary written to {args.csv}")
    _print_problems(results)
    return 0


def cmd_init_config(args) -> int:
    from .branding import write_example_config

    p = write_example_config(args.output)
    print(f"Report settings written to {p}; edit it, then run soillab report")
    return 0


def cmd_template(args) -> int:
    p = write_template(args.output)
    print(f"Template workbook written to {p}")
    return 0


def _print_problems(results) -> None:
    errs = [(sid, e) for sid, s in results.samples.items() for e in s.errors]
    for sid, e in errs:
        print(f"ERROR {sid}: {e}", file=sys.stderr)


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="soillab", description="Analyse and report soil lab and field test results.")
    sub = p.add_subparsers(dest="command", required=True)

    r = sub.add_parser("report", help="analyse data and write an HTML report (and optional Excel summary)")
    r.add_argument("input", help="data folder of CSV files, or an Excel workbook")
    r.add_argument("-o", "--output", default="report.html", help="HTML output path (default report.html)")
    r.add_argument("--excel", help="also write an Excel summary to this path")
    r.add_argument("--config", help="report settings file (default: soillab.toml beside the data)")
    r.add_argument("--title", help="report title (overrides the settings file)")
    r.add_argument("--project", help="project name (overrides the settings file)")
    r.set_defaults(func=cmd_report)

    s = sub.add_parser("summary", help="print a summary table")
    s.add_argument("input", help="data folder of CSV files, or an Excel workbook")
    s.add_argument("--csv", help="also write the summary to this CSV file")
    s.set_defaults(func=cmd_summary)

    t = sub.add_parser("template", help="write a blank Excel input template")
    t.add_argument("output", nargs="?", default="soillab_template.xlsx")
    t.set_defaults(func=cmd_template)

    c = sub.add_parser("init-config", help="write an example report settings file (company, logo, colours)")
    c.add_argument("output", nargs="?", default="soillab.toml")
    c.set_defaults(func=cmd_init_config)
    return p


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        return args.func(args)
    except DataError as e:
        print(f"Data error: {e}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
