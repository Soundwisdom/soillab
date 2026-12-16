# Sources used by GeoLab

GeoLab's calculations follow the standards and manuals below. This repository is public, so the
documents themselves are **not stored here** (they are copyright of their publishers). Keep your own
copies in a private location, such as your company drive. The code cites clauses and table numbers so
each value can be checked against the original.

## Laboratory and field tests
| Topic | Reference |
|---|---|
| Sieve grading | BS 1377-2:1990 cl. 9.2–9.3; ASTM D6913 |
| Hydrometer | BS 1377-2:1990 cl. 9.5; ASTM D7928 (152H hydrometer) |
| Liquid and plastic limits, linear shrinkage | BS 1377-2:1990 cl. 4.3, 5.3, 6.5; ASTM D4318 |
| Compaction | BS 1377-4:1990 cl. 3.3–3.6; ASTM D698, D1557 |
| CBR | BS 1377-4:1990 cl. 7; ASTM D1883 |
| Classification | ASTM D2487 (USCS); AASHTO M 145 |
| Field density | BS 1377-9:1990 cl. 2.1, 2.2 (sand replacement), 2.4 (core cutter), 2.5 (nuclear); ASTM D1556, D6938 |
| Aggregate tests | BS 812-110 (ACV), BS 812-111 (10% fines); AASHTO T 96 / ASTM C131, C535 (LAA); BS EN 933-3 (flakiness); BS EN 1097-6, ASTM C127 (density, absorption); ASTM C88 (soundness) |
| Stabilised materials | BS 1924-2 cl. 4.1, 4.3, 4.5; GHA Specification cl. 2.9.3 (gravel ICL) |
| Dynamic Cone Penetrometer | ASTM D6951; TRL Overseas Road Note 8 / Kleyn correlations; AASHTO 1993 cumulative-difference method for uniform sections |

## Ghana Highway Authority
| Topic | Reference |
|---|---|
| Material requirements (fill, subgrade, G60 subbase, G80 base, etc.) | GHA Standard Specification for Road and Bridge Works, 2007 (GSSRB), Series 1600–3600 |
| Field density, aggregate and stabilisation requirements | GSSRB cl. 2.4.2(c), Table 2.2, Tables 12.1, 13.1, 16.6, 17.1, Section 14 (cl. 14.3.1, 14.5, 14.8.2) |
| Chipping requirements | GHA Surface Dressing Manual, Table 3.1 |
| Surface dressing and prime coat design | GHA Surface Dressing Manual, May 2005, Chapters 5–6 |

### Surface dressing chart readings
Figures 5.1 (basic voids factor) and 5.2 (embedment allowance) of the Surface Dressing Manual are
charts. GeoLab uses values read from them (see `src/seal.js`) and reproduces the manual's worked
examples in cl. 6.6 (`test/seal.test.js`). Each reading can be overridden on the page.

## Example output
`example-report.pdf` is the full project report GeoLab produces for its built-in example job
(made-up data). It shows the report layout: sample register, results per sample, charts,
specification compliance, DCP survey and surface dressing design.
