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

## Boreholes and foundations
| Topic | Reference |
|---|---|
| Logging and description | BS 5930:2015 Code of practice for ground investigations |
| SPT | BS EN ISO 22476-3:2005 (rod length factors, Annex A); Skempton (1986) borehole diameter factors and (N1)60/Dr²; Liao & Whitman (1986) overburden factor, limited to 1.7 |
| Sands | Peck, Hanson & Thornburn as fitted by Wolff (1989); Hatanaka & Uchida (1996) |
| Clays | Stroud (1974) cu = f1 N60; Stroud & Butler (1975) mv = 1/(f2 N60); BS 8002:1994 φ'crit = 42 − 12.5 log PI |
| Characteristic values | Cautious estimate of the mean, Xm − 0.5 s (Schneider 1999), as BS EN 1997-1 cl. 2.4.5.2 |
| Bearing resistance | BS EN 1997-1:2004 Annex D; UK National Annex partial factors for DA1; BS 8004 for the global factor |
| Settlement | Burland & Burbidge (1985) for sands and gravels; one-dimensional mv method, Boussinesq stresses (Newmark rectangle, strip and circle) for clays |
| Bored piles | FHWA-IF-99-025, O'Neill & Reese (1999): α = 0.55 in clay, β method in sand, base 9 cu or 57.5 N60 |
| Driven piles | API RP 2A-WSD (2000): α by cu/σ'v, sand table 6.4.3-1 |

The f1 and f2 factors are read from published charts and are approximate. Results of the laboratory tests on the
Lab strength tab take precedence over the SPT correlations for the stratum the sample is in; values typed on the
Boreholes tab take precedence over both.

## Asphalt mix design (Marshall)
| Topic | Reference |
|---|---|
| Mix types and gradings | GHA Standard Specification for Road and Bridge Works (2007) Section 17: asphaltic concrete envelopes Table 17.3 (Type I wearing course 14, 10, 6 mm; Type I base course 20, 14, 10 mm; Type II wearing course 14, 10 mm), dense bitumen macadam Table 17.8 (40, 30 mm); active filler not more than 1% of the aggregate (cl. 17.3.2(c)) |
| Design criteria | GHA 2007 Table 17.5 (stability, flow, air voids, VFB, 75 blows) and Table 17.9 (DBM, with loss of stability after soaking not more than 35%); minimum VMA Table 17.6, interpolated for the nominal maximum particle size and design air voids |
| Alternative criteria | Asphalt Institute MS-2 *Asphalt Mix Design Methods*, 7th edition (2014): Table 7.2 light, medium and heavy traffic criteria, Table 7.3 minimum VMA, dust proportion 0.6–1.2, section 7.5 large-stone (6-inch) moulds (stability × 2.25, flow × 1.5, 112 blows for heavy traffic) |
| Test methods | AASHTO T 245 (Marshall stability and flow), T 166 (bulk specific gravity Gmb = A/(B − C)), T 209 (maximum specific gravity Gmm); stability correlation ratios by specimen volume MS-2 Table 7.1 (4-inch) and Table 7.4 (6-inch) |
| Volumetrics | MS-2 Chapter 5: combined Gsb of the blend, effective specific gravity Gse from T 209, Gmm at other binder contents from Gse, Va, VMA, VFA, absorbed and effective binder (Pba, Pbe), dust proportion; checked against the MS-2 Table 5.1 worked example in `test/asphalt.test.js` |
| Optimum binder content | Binder content at the design air voids (4%, 6% for DBM) from the fitted curves, or the average of the binder contents at maximum stability, maximum density and the design air voids (MS-2 section 7.4); range of binder content meeting all criteria |
| Temperatures and compaction | GHA 2007 cl. 17.3.5 and 17.4.4 (AC-20: mixing 150–170 °C, start of compaction ≥ 130 °C, end ≥ 100 °C); cl. 17.3.6 (cores ≥ 93% of Gmm); Table 2.8 (asphalt: (97 − design voids)% of maximum theoretical density, or 97% of Marshall density) |

Curves through the set means are least-squares quadratics. The MS-2 PDF is not kept in this public repository: only
clauses, tables and equation numbers are cited. The example mix in the app is made up; replace it with laboratory results.

## Pavement design
| Topic | Reference |
|---|---|
| Design traffic | TRL Overseas Road Note 40 (2004): cumulative standard axles, equivalence factor (P/8.16)^4.5 per axle, growth, directional and lane factors |
| Classes | TRL Overseas Road Note 31, 4th edition (1993): equivalence factors (Table 2.1), traffic classes T1–T8 (Table 2.2), subgrade classes S1–S6 (Table 3.1), lower 10th percentile design CBR (Section 3.2), estimated class from soil type and water table (Table 3.2) |
| Catalogue design | ORN 31 (1993) structure catalogue, Charts 1–8 (granular, composite, bituminous and cemented roadbases under surface dressing, semi-structural or structural surfacings); material summary Table 10.1; sub-base to selected fill substitution (Note 1 of Charts 1, 3, 5, 7: up to 100 mm, 25 mm : 32 mm, sub-base not less than the roadbase or 200 mm) |
| Material requirements | ORN 31 Tables 6.1 (unbound materials GB1–GB3, GS, GC), 6.2–6.5 (roadbase gradings, ten per cent fines), 6.6–6.7 (sub-base plasticity and grading), Sections 6.2, 6.3 (sub-base CBR ≥ 30, capping CBR ≥ 15), Tables 7.1–7.3 (stabilised CB1, CB2, CS strengths and parent material) |
| Structural design and check | AASHTO Guide for Design of Pavement Structures (1993), Part II ch. 3: flexible pavement equation, reliability (Table 4.1 ZR), layered design (Figure 3.2), layer coefficients (Figures 2.5–2.7), drainage coefficients (Table 2.4), minimum thicknesses (3.6.2) |
| Resilient modulus | MR = 1500 × CBR psi (Heukelom & Klomp, as AASHTO 1993) or 2555 × CBR^0.64 psi (NCHRP 1-37A) |
| Road classes and widths | MRH Standard Details (1991) MRH/SD/3 and SD/4: classes A–F by average daily traffic; structural layers to the edge of construction; prime 0.15 m beyond the surfacing |
| Subgrade moisture | Ghana Road Design Guide (2023) cl. 13.9.2: subgrade about 1.2 m above the water table, otherwise design on soaked conditions |
| Uniform sections | AASHTO 1993 Appendix J cumulative difference method, applied to the DCP band used for the design CBR |

The default layer coefficients and moduli are typical values: replace them with values for the materials used.
The Road Note 31 catalogue is the design basis by default (the 4th edition, 1993, as used in Ghana); the AASHTO 1993 structural number of the catalogue structure is shown as an independent check. The ORN 31 PDF is not kept in this public repository: only clauses, tables and chart numbers are cited.

## Laboratory strength and consolidation
| Test | Reference |
|---|---|
| Oedometer | BS 1377-5:1990 cl. 3; ASTM D2435. cv = 0.112 H̄²/t90 (Taylor root time) or 0.026 H̄²/t50 (Casagrande log time), two-way drainage, H̄ mean height in the stage; k = cv mv γw; σ'p by the bilinear (two-line) construction on e–log p, a simplification of Casagrande's method |
| Triaxial UU | BS 1377-7:1990 cl. 8; ASTM D2850. Area correction A = A0/(1 − εa) |
| Triaxial CU, CD | BS 1377-8:1990 cl. 7 and 8; ASTM D4767, D7181. Height and area after consolidation from the volume change (Hc = H0(1 − εvc/3), Ac = A0(1 − 2εvc/3)); envelope fitted in s'–t space, sin φ' = slope, c' = intercept / cos φ'. Membrane and filter drain corrections are not applied |
| Shear box | BS 1377-7:1990 cl. 4; ASTM D3080. Peak and final (end of test) envelopes by least squares |
| Unconfined compression | BS 1377-7:1990 cl. 7; ASTM D2166. cu = qu/2; failure at peak or at 20% strain |
| Design values from tests | Characteristic value per stratum as for the SPT (mean − 0.5 s, lowest with fewer than three); mv over σ'v0 to σ'v0 + 100 kPa at the sample depth, the higher (cautious) value where there are several |

The example tests in the app are made up from chosen parameters (for example c' = 5 kPa, φ' = 26° for the CU test);
`test/lab.test.js` checks that the calculations recover them.

## Example output
`example-report.pdf` is the full project report GeoLab produces for its built-in example job
(made-up data). It shows the report layout: sample register, results per sample, charts,
specification compliance, DCP survey and surface dressing design.
