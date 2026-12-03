"""Report branding and document details, read from a TOML file.

``soillab report`` looks for ``soillab.toml`` next to the input data (inside a
data folder, or beside a workbook) unless ``--config`` is given. Create one with
``soillab init-config``.
"""

from __future__ import annotations

import base64
import re
import tomllib
from dataclasses import dataclass, fields
from pathlib import Path

from .io import DataError

CONFIG_NAME = "soillab.toml"

EXAMPLE_CONFIG = '''# soillab report settings. All entries are optional.

[company]
name = "Example Geotechnical Ltd"
address = "1 Example Street, Example Town, EX1 2AB"
phone = "01234 567890"
email = "lab@example.com"
website = "www.example.com"
# Logo image (PNG, JPG or SVG). Relative paths are relative to this file.
logo = ""
# Main colour for headings, charts and highlights (hex).
accent_colour = "#2b6cb0"

[report]
title = "Laboratory and field test results"
project = "Example project"
job_number = "J1234"
client = "Example Client"
report_number = "R001"
revision = "0"
prepared_by = ""
checked_by = ""
approved_by = ""
# Text printed at the foot of the report. Leave empty for the default.
footer = ""
'''


@dataclass
class Branding:
    company: str | None = None
    address: str | None = None
    phone: str | None = None
    email: str | None = None
    website: str | None = None
    logo_data_uri: str | None = None
    accent_colour: str = "#2b6cb0"
    title: str = "Soil test report"
    project: str | None = None
    job_number: str | None = None
    client: str | None = None
    report_number: str | None = None
    revision: str | None = None
    prepared_by: str | None = None
    checked_by: str | None = None
    approved_by: str | None = None
    footer: str | None = None

    @property
    def document_fields(self) -> list[tuple[str, str]]:
        items = [
            ("Project", self.project),
            ("Job no.", self.job_number),
            ("Client", self.client),
            ("Report no.", self.report_number),
            ("Revision", self.revision),
        ]
        return [(k, v) for k, v in items if v]

    @property
    def signoff(self) -> list[tuple[str, str]]:
        items = [("Prepared by", self.prepared_by), ("Checked by", self.checked_by), ("Approved by", self.approved_by)]
        return items if any(v for _, v in items) else []

    @property
    def contact(self) -> str:
        return " · ".join(v for v in (self.phone, self.email, self.website) if v)


_MIME = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".gif": "image/gif"}
_HEX = re.compile(r"^#(?:[0-9a-fA-F]{3}){1,2}$")


def logo_data_uri(path: Path) -> str:
    mime = _MIME.get(path.suffix.lower())
    if mime is None:
        raise DataError(f"logo {path.name}: use a PNG, JPG, GIF or SVG image")
    if not path.exists():
        raise DataError(f"logo file not found: {path}")
    return f"data:{mime};base64," + base64.b64encode(path.read_bytes()).decode("ascii")


def _str(v) -> str | None:
    if v is None:
        return None
    s = str(v).strip()
    return s or None


def load_branding(path: str | Path) -> Branding:
    p = Path(path)
    try:
        cfg = tomllib.loads(p.read_text(encoding="utf-8"))
    except FileNotFoundError:
        raise DataError(f"config file not found: {p}") from None
    except tomllib.TOMLDecodeError as e:
        raise DataError(f"{p.name}: {e}") from None

    company = cfg.get("company", {})
    report = cfg.get("report", {})
    known = {f.name for f in fields(Branding)}
    b = Branding()
    b.company = _str(company.get("name"))
    for key in ("address", "phone", "email", "website"):
        setattr(b, key, _str(company.get(key)))
    colour = _str(company.get("accent_colour"))
    if colour:
        if not _HEX.match(colour):
            raise DataError(f"{p.name}: accent_colour must be a hex colour such as #2b6cb0")
        b.accent_colour = colour
    logo = _str(company.get("logo"))
    if logo:
        lp = Path(logo)
        b.logo_data_uri = logo_data_uri(lp if lp.is_absolute() else p.parent / lp)
    for key, value in report.items():
        if key in known and key not in ("logo_data_uri", "accent_colour"):
            v = _str(value)
            if v is not None:
                setattr(b, key, v)
    return b


def find_config(input_path: str | Path) -> Path | None:
    p = Path(input_path)
    folder = p if p.is_dir() else p.parent
    c = folder / CONFIG_NAME
    return c if c.exists() else None


def write_example_config(path: str | Path) -> Path:
    p = Path(path)
    if p.exists():
        raise DataError(f"{p} already exists")
    p.write_text(EXAMPLE_CONFIG, encoding="utf-8")
    return p
