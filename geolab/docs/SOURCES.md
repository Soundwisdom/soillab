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
| GHA test methods | GHA Standard Methods of Test for Soils, draft March 1996: S1 (compaction, cl. 1.3 and 3.4 stone correction), S2 (CBR, cl. 4.3, 5.1), S5 (sand replacement with funnel and ring), S6 (limits, cl. 6.2, 7.3), S7 (sieving, cl. 2.2, 5), S4 (vibrating hammer, cl. 3.4, 4.1, 4.2, 5.3), S9 (hydrometer, cl. 4, 5, Tables 4.1 and 4.2) |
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

## Gravel roads
| Topic | Reference |
|---|---|
| Wearing course material | GHA Standard Specification for Road and Bridge Works (2007) Section 10: Table 10.1 gradings Class 1 and 2 (the printed "0.75" sieve taken as 0.075 mm), grading coefficient Gc = (P26.5 − P2) × P4.75 / 100, shrinkage product Sp = LS × P0.425 on the grading normalised to 100% passing 37.5 mm, max. 5% over 37.5 mm, soaked CBR ≥ 20 at 95% MDD (cl. 10.4); Figure 10.1 zones A erodible (Gc < 16), B corrugates and ravels (Sp < 100), C ravels (Gc > 34), D slippery (Sp > 365), E good; mechanical stabilisation (cl. 10.8) |
| Construction | GHA 2007 cl. 10.5 (selected layer over swelling soils), 10.7 (layers 100–200 mm, 80–105% OMC, 95% MDD, final trim), 10.9 (proof rolling), 10.11 (tolerances); testing frequencies Section 2 (gravel wearing course) |
| Gravel loss | TRRL Laboratory Report LR 1111 (Jones, 1984), *The Kenya maintenance study on unpaved roads: research on deterioration*, eqn 4.1: GLA = f · TA² / (TA² + 50) · (4.2 + 0.092 TA + 3.50 RL² + 1.88 VC); f lateritic 0.94, quartzitic 1.1, volcanic 0.7, coral 1.5, raised to 1.29, 1.51, 0.96 and sandstone 1.38 to fit the 1979–81 measurements (para 4.1.6); range 10–30 mm a year per 100 vehicles a day (para 4.1.7); rates hold for the first two or three years (para 4.1.8); gullies on gradients over about 5% (para 4.1.3) |
| Thickness | Minimum thickness to remain at re-gravelling (default 100 mm, the minimum compacted layer of cl. 10.7) plus the gravel lost over the re-gravelling interval, rounded up to 25 mm; the life of an adopted thickness is the time for it to wear down to the minimum. The minimum and the interval are the engineer's (or the client's) choice |
| Drainage | Ghana Road Design Guide (2023) Table 6.4 (gravel carriageway 4%), Table 6.5 (gravel shoulders 4–6%), cl. 13.5.6.2.2 and Table 13.34 (turnout spacing by side drain gradient; the printed 500 m at 6% and 400 m at 8% are taken as 50 m and 40 m, as the spacing falls with gradient) |

TRL publishes LR 1111 on its website; it is cited, not kept in this repository.

## Pavement rehabilitation
| Topic | Reference |
|---|---|
| Evaluation procedure | TRL Overseas Road Note 18 (1999), *A guide to the pavement evaluation and maintenance of bitumen-surfaced roads in tropical and sub-tropical countries*, Figure 2.1; surveys after the wettest period of the year (paras 7.1, 9.12) |
| Condition survey | ORN 18 ch. 4: blocks of 10–100 m (para 4.3), crack type, intensity 0–5, position, width 1–4 and extent (paras 4.14–4.18, Table 3), rut depth by 2 m straight-edge and shoving (paras 4.20–4.22), potholes and patching, edge failures (F over 150 mm, S step over 50 mm), drainage (paras 4.25–4.27); performance charts (ch. 6) |
| Localised defects | ORN 18 Tables 6 (thin seals) and 7 (asphalt surfacings), by extent below or above 10% |
| Deflection beam | ORN 18 Appendix C: 6350 kg rear axle (62.3 kN), transient deflection as the mean of the loading and recovery deflections, duplicate tests within Table C1, plastic flow, standard temperature 35 °C at 40 mm with a project correction; scaling to the standard axle (para 7.3) |
| Homogeneous sections | ORN 18 Appendix D: cumulative sums of deviations from the mean, CoV below 0.2 good, 0.2–0.3 moderate, above 0.3 poor; representative deflection = mean + 1.3 standard deviations (90th percentile). Boundaries are found by splitting at the largest cumulative sum where the two parts differ significantly (t test at 5%, over 15% of the mean), or entered |
| Deflection approach | ORN 18 paras 9.11–9.14 and Figure 9.1: rut depth against deflection, best fit and one-sided 90% limit, critical rut 10 mm (asphalt) or 15 mm (thin seal), criterion line through the traffic to date, capacity and remaining life, overlay T = (0.036 + 0.818 Dr − Dd) / (0.0027 Dr) (eq. 3, Dr 0.25–1.2 mm, T 40–150 mm). Default criterion slope −0.2438 on log–log axes, the form of the Asphalt Institute MS-17 (1983) curve that para 9.11 cites; replace it with a local criterion where one exists |
| Structural approach | ORN 18 paras 7.11 and 9.8–9.9: SN = 0.0394 Σ ai di (eq. 1), SNC = SN + 3.51 log CBR − 0.85 (log CBR)² − 1.43 (eq. 2, Hodges et al. 1975); required SN by the AASHTO 1993 flexible pavement equation on the 10th percentile in situ CBR; overlay = (SNf − SNeff) / (0.0394 a), a = 0.44 for dense asphalt; existing layer coefficients for condition, AASHTO 1993 Part III Table 5.2 |
| Design basis | ORN 18 para 9.2: check the pavement by at least two methods and design with the one that predicts its present performance. The calibrated deflection approach is used where available, with the structural approach as a check |
| Causes and treatments | ORN 18 ch. 8, Figures 8.1–8.8 (rutting without and with shoving, wheelpath and non-wheelpath cracking in asphalt and thin seals, paras 8.4–8.29); treatments Tables 10 (thin seal) and 11 (asphalt); reflection cracking, patching of intensity 3 or more before an overlay (para 9.16) |

ORN 18 is published by TRL and is not kept in this repository: only paragraphs, tables, figures and equation numbers are cited.
The example road in the app is made up.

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

## Borrow pits
The borrow pit report groups the saved samples by pit and applies the specification checks of each sample (GHA 2007 tables on the Specification tab): a pit is suitable for a layer only when every sample from it passes. Volumes are area × depth (in place), × a bulking factor (loose, default 1.25), and area × overburden thickness to strip. No external method beyond the specification is used.

## Retaining walls
| Topic | Reference |
|---|---|
| Earth pressure | Rankine active pressure on the vertical plane through the heel (virtual back), Ka for a backfill sloping at β with the thrust parallel to the surface; Coulomb Ka on a vertical wall back with wall friction δ (default 2/3 φ′) for gravity walls; σa = Ka σ′v + u integrated over the height, uniform surcharge, optional water level behind the wall; Rankine Kp in front (ignored, half or full) |
| Stability | Sliding (V tan δb + ca B′, or cu B′ on undrained clay, + passive) ÷ horizontal force ≥ 1.5; overturning about the toe ≥ 2.0; resultant within the middle third; bearing pressure V/B (1 ± 6e/B) against an allowable value, or the bearing resistance of BS EN 1997-1 Annex D (drained D.4 or undrained D.3, strip, load inclination) on B′ = B − 2e with a factor of 3. Surcharge on the heel is counted only for bearing. These are the global factors of BS 8002 practice; CIRIA C760 and BS EN 1997-1 give limit-state alternatives |
| Reinforcement (cantilever walls) | BS EN 1992-1-1:2004 with the UK National Annex. Actions: ULS STR by BS EN 1997-1 Design Approach 1 (cl. 2.4.7.3.4.2), Combination 1 (γG 1.35, γQ 1.5) and Combination 2 (γG 1.0, γQ 1.3, tan φ′/1.25), UK NA Tables A.NA.3 and A.NA.4; one factor on all permanent actions (BS EN 1990 Table A1.2(B) note 3); surcharge on the heel present and absent; passive ignored. Sections: stem at the top of the base, toe and heel at the faces of the stem, under a linear (or triangular) factored bearing pressure. Bending cl. 6.1 and 3.1.7 (αcc 0.85, K′ 0.167, z = d/2[1 + √(1 − 3.53K)] ≤ 0.95d, γs 1.15); minimum steel eq. 9.1N and crack control minimum eq. 7.1; main and secondary spacing cl. 9.3.1.1(2)–(3); stem vertical ≥ 0.002 Ac (cl. 9.6.2(1)) and horizontal ≥ 25% or 0.001 Ac (cl. 9.6.3, UK NA); crack width 0.3 mm (UK NA Table NA.4) by the spacing of Table 7.3N with σs from the quasi-permanent load; shear eq. 6.2a/b without links; anchorage cl. 8.4.2–8.4.4, laps cl. 8.7.3 (α6 1.5); stem span/depth cl. 7.4.2 eq. 7.16 with K 0.4 and eq. 7.17 (capped at 1.5); curtailment with al = d (cl. 9.2.1.3); fctm Table 3.1; cover rule for concrete cast on soil cl. 4.4.1.3(4). Bars B500 to BS 4449 in 25 mm spacing steps, notation BS 8666. The bending calculation reproduces Example 3.1 of *Worked Examples to Eurocode 2: Volume 1* (The Concrete Centre, CCIP-041; MEd 35.4 kNm, d 144 mm, K 0.057, As,req ≈ 595 mm², As,min 216 mm², H12 @ 175) in `test/wall.test.js` |
| Reinforcement to BS 8110 (alternative) | BS 8110-1:1997 with Amendment 3 (2005, γm 1.15 for reinforcement), chosen per job. Loads Table 2.1: earth and water pressure 1.4, dead 1.4 or 1.0, imposed (surcharge) 1.6, φ′ unfactored. Bending cl. 3.4.4.4 (K′ 0.156, z = d[0.5 + √(0.25 − K/0.9)] ≤ 0.95d, 0.87 fy); minimum 0.13% bh both ways (Table 3.25); clear bar spacing ≤ 3d and 750 mm (cl. 3.12.11.2.7) and, for h over 250 mm, ≤ 47 000/fs ≤ 300 mm with fs = 2/3 fy As,req/As,prov (cl. 3.12.11.2.4); shear vc by Table 3.8 (100As/bd ≤ 3, 400/d ≥ 1, fcu ≤ 40), no links (Table 3.16), v ≤ 0.8√fcu and 5 N/mm²; span/depth 7 for a cantilever (Table 3.9) × Table 3.10, advisory as cl. 3.4.6.1 allows a calculation instead; anchorage lb = 0.87 fy φ/(4 β √fcu), β 0.5 (cl. 3.12.8.4, Table 3.26), laps ≥ 15φ and 300 mm, top bars × 1.4 (cl. 3.12.8.13); curtailment d or 12φ past the theoretical cut-off (cl. 3.12.9.1); cover 75 mm against earth, 40 mm on blinding (cl. 3.3.1.4). `test/wall.test.js` checks vc against the published Table 3.8 values (fcu 25, d 125 and ≥ 400 mm) and the bending, anchorage and stem moment by hand |
| Not included | Global (overall) stability of the slope through the wall (use the Slopes tab), compaction pressures, early-age thermal cracking (BS EN 1992-3, CIRIA C766), shear reinforcement, plain concrete design of gravity walls |

## Concrete
| Topic | Reference |
|---|---|
| Classes and limits | GHA Standard Specification (2007) Table 18.3 (C20/25 to C50/60, maximum w/c for moderate (A) and severe (B) exposure, minimum cement content), cl. 18.5.2; Table 18.4 nominal prescribed mixes NS 10, NS 15, NS 20 |
| Trial mixes | GHA cl. 2.10.1(v) target mean fcm = fck + 12 (or about twice the standard deviation, 6–12 N/mm²); cl. 18.5.3 three trial batches, mean of the nine 28-day results ≥ fck + 4 and none below fck − 4 |
| Sampling and testing | GHA cl. 2.10.2: one sample per 50 m³ (three times as often until compliance is shown), six specimens (two at 7 days, four at 28), results to 0.5 N/mm², specimens disregarded where the range exceeds 15% of the mean; Table 2.10 minimum sample sizes per lot; BS EN 12390-2 (making and curing), BS EN 12390-3 (compressive strength f = F/Ac), BS EN 12390-7 (density) |
| Consistence | BS EN 12350-2 slump; GHA cl. 18.5.5 target 75 mm unless specified, Table 18.5 tolerances; slump classes S1–S5 of BS EN 206 |
| Conformity | GHA Table 2.4 (BS EN 206): initial production mean of three consecutive results ≥ fck + 4, continuous (more than 15 results) ≥ fck + 1.48 σ, any result ≥ fck − 4; Table 2.5 minimum current margins; cl. 2.10.3 non-complying batches |
| Mix design | DoE method (Teychenné, Franklin and Erntroy, BRE, *Design of normal concrete mixes*, 2nd edition 1997, BR 331): Table 2 approximate compressive strengths at w/c 0.5, Table 3 free-water contents (mixed aggregates 2/3 fine + 1/3 coarse), Figure 3 standard deviation (line A for fewer than 20 results, line B the minimum), Figure 4 strength against free w/c, Figure 5 wet density, Figure 6 proportion of fine aggregate by percentage passing 600 µm, coarse split 1:2 and 1:1.5:3, rounding of the form (target to two significant figures, quantities to the nearest 5 kg). Figures 4–6 are digitised from the booklet: ten Figure 4 curves at w/c 0.30–0.90 (interpolated on log strength between curves), Figure 5 lines for relative densities 2.4–2.9, Figure 6 lines for 15–100% passing in the twelve panels. Checked in `test/concrete.test.js` against the worked example (section 7.1, Table 4: w/c 0.47, cement 340, density 2400, fines 27%, fine 515 and coarse 1385 kg/m³) and the two Figure 7 examples. The booklet is cited, not kept in this repository |

## Drainage and culverts
| Topic | Reference |
|---|---|
| Design frequency | Ghana Road Design Guide (2023) Table 13.2, design and check storm frequencies by structure type and design class |
| Peak flow | Rational method Q = C I A / 3.6 for catchments up to 1 km², Modified Rational method with ARF = 1 − 0.04 t^(−1/3) A^(1/2) above (eqs 13.3–13.5); weighted runoff coefficient (eq. 13.6); typical C as the middle of the ranges in Tables 13.4–13.6 |
| Time of concentration | Kirpich, Tc = 0.0195 L^0.77 / S^0.385 minutes (eq. 13.15), with the 1.3–1.5 factor for grassed channels (cl. 13.3.1.2.6); minimum 5 minutes |
| Rainfall intensity | Appendix C: intensity–duration–frequency tables for 71 stations (from the MRH 2016 review of the IDF curves); I(Tc, Tr) = I(0.4 h, Tr) / (Tc + 0.6)^0.96; return periods between the tabulated 5–100 years interpolated on log Tr. The 0.4 h values of each station are stored (2-year columns, where given, are not used) |
| Outlet control | Eqs 13.96–13.99: H = (1 + ke + 19.6 n² L / R^1.33) V²/2g, HW = H + ho − L So, ho = TW (TW > D) or the greater of TW and (dc + D)/2; entrance losses Table 13.49 |
| Inlet control | FHWA Hydraulic Design Series No. 5, *Hydraulic Design of Highway Culverts* (3rd edition, 2012), inlet control equations (unsubmerged form 1 and submerged, SI with Ku = 1.811, coefficients of Table C.1 for concrete and corrugated metal pipes and concrete boxes), which underlie the inlet control nomographs referred to in the Guide; checked against the Guide's worked example (cl. 13.6.14) |
| Side drains | Manning's equation at normal depth; flow Q = C I W L / 3.6×10⁶ collected along the drain, with I from Appendix C at the inlet time plus the travel time; side ditch frequency Table 13.2; unlined velocity limits Table 13.52; lined drains: typical n and permissible velocities (e.g. TRL Overseas Road Note 6); turn-outs Table 13.34 (and GSSRB 2007 Table 8.4); scour checks GSSRB cl. 8.21, spacing = check height ÷ (gradient − stable gradient); side slopes 1:2 GSSRB cl. 3.3.8. U-drain minimum depth 0.6 m and the standard sections (0.6 and 0.9 m U-drains, rectangular storm drains 1.2 to 3.0 m wide) follow the owner's practice on Ghana road jobs, not a published table |
| Bridge waterway | Ghana Road Design Guide (2023) section 13.7. Normal stage by Manning conveyance of the left floodplain, channel and right floodplain (eq. 13.117), α1 (eq. 13.120). Backwater by Bradley (1978), eqs 13.114–13.123: M = Kb/(Ka + Kb + Kc) (eq. 13.119), K* = Kb + ΔKp (+ ΔKe entered from Figures 13.83 and 13.85), A1 iterated at the backwater level. Kb from the three base curves of Figure 13.81 (the lower curve for bridges over 60 m), ΔK = slope × J for eight pier types and σ(M) from Figure 13.82 (A and B), α2 from Figure 13.80; all digitised from the Guide's figures to about ±0.02. Criteria cl. 13.7.5.4: backwater 0.5 m, freeboard 1.5 m (0.5 m small streams), no pressure flow. The design flood and the check flood are both run; backwater is judged at the check flood, freeboard at the design flood |
| Bridge scour and riprap | Live-bed contraction scour, modified Laursen y2/y1 = (Q2/Q1)^(6/7)(W1/W2)^k1, k1 Table 13.54 (eqs 13.142–13.143); clear-water y2 = [0.0077 Q²/(Dm^(2/3)W²)]^(3/7), Dm = 1.25 D50 ≥ 0.25 mm (eq. 13.144); the whole opening is treated as the contracted section (W2 = opening width less piers, y0 = mean depth in the opening). Live-bed or clear-water by the HEC-18 critical velocity Vc = 6.19 y^(1/6) D50^(1/3) (Arneson et al. 2012); fall velocity by Ferguson and Church (2004) in place of Figure 13.106. Pier scour HEC-18 (CSU) ys = 2.0 K1 K2 K3 a^0.65 y1^0.35 Fr^0.43 with Tables 13.55–13.56, K3 1.1–1.3 (HEC-18), 2.4a/3.0a limits (eqs 13.151–13.152; the Guide prints ys/ya, read as ys/y1); local depth and velocity at each pier (velocity in proportion to depth^(2/3)). Abutment scour Froehlich ys/ya = 2.27 K1 K2 (L′/ya)^0.43 Fr^0.61 + 1 (eq. 13.150) with K1 1.0 vertical wall, 0.82 wingwall, 0.55 spill-through (HEC-18), L′ taken as the blocked width. Total scour = degradation + contraction + local. Riprap eqs 13.156–13.160 |
| Catchments from elevation data | Elevation: AWS Terrain Tiles (Registry of Open Data on AWS; Mapzen terrarium encoding), which over Ghana are SRTM 1 arc-second (about 30 m) data, read at Web Mercator zoom 13 (about 19 m cells; 12 or 14 selectable). Depressions filled by Priority-Flood+ε (Barnes, Lehman and Mulla 2014, *Computers & Geosciences* 62); D8 flow directions (O'Callaghan and Mark 1984); flow accumulation; the outlet snapped to the largest accumulation within 60 m; the tile window grows (3, 5, 7 tiles, then coarser zooms) until the catchment is clear of its edge. Area from the cell areas at their latitude; longest flow path along D8 steps; slope S = H/L for Kirpich (Road Design Guide eq. 13.15), the 10–85 slope shown for reference. SRTM measures the tree canopy and built surface, not bare ground, so small and flat catchments and those changed by roads and drains should be checked on survey or 1:50 000 maps. Maps: Esri World Imagery (credit "Esri, Maxar, Earthstar Geographics and the GIS user community"), OpenStreetMap (© OpenStreetMap contributors), or shaded relief computed from the same elevation tiles |
| Offline use | Elevation tiles are kept in the browser's Cache Storage ("geolab-elevation", shared with the service worker) as they are read, and an area can be saved ahead: zooms 11–13 over the box around the sites widened by the chosen distance, plus the 3-tile margin the tracing window can grow into, and zoom 14 if sharper relief is asked for. Persistent storage is requested. Offline, shaded relief is drawn from the most detailed saved zoom (a coarser tile is enlarged when needed), and a satellite or street map background falls back to it. Satellite and street map tiles are not downloaded ahead: their providers' terms do not allow bulk downloading |
| Nearest rainfall station | Station positions are the longitudes and latitudes printed at the head of each Appendix C table (Ghana Road Design Guide 2023, pp. C-1 onwards), converted from degrees, minutes and seconds. Asamankese and Enchi have no position in the Guide, and Kpeve's printed latitude (0°20'1.18"E) repeats its longitude: for those three the town position is used and the app says so. Distances are great-circle (haversine) from the traced outlet, or from the entered position before tracing. The nearest station is used unless another is chosen for the site; the next two are shown, and a warning is given beyond 40 km |
| Flood methods for larger catchments | Ghana Road Design Guide (2023) cl. 13.3 and Table 13.3: Rational up to 1 km², Modified Rational without limit, NRCS curve number 0.5–65 km², statistical analysis of stream data without limit; the methods are shown side by side and one is chosen (by size, or a long enough gauge record, or by the user), never averaged. **NRCS**: eqs 13.20–13.31, curve numbers from Tables 13.14–13.16 for soil groups A–D (Table 13.13 relates them to CSIR/FAO soil classes), weighted by area (eq. 13.27), ARC I/III by eqs 13.25–13.26, 24-hour rainfall P = 24 × I(24 h, Tr) from Appendix C, unit peak by eq. 13.30 with the type II coefficients of Table 13.17 (linear in Ia/P, held at 0.1–0.5), pond factor Table 13.18; the tc is the Kirpich time used for the Rational method. Reproduces Example 13.1 (96 m³/s). **Stream data**: log-Pearson type III by moments (eqs 13.40–13.43), K from Tables 13.20–13.25 (all 41 skews, interpolated linearly in skew and in log exceedance probability), Weibull plotting positions, minimum record lengths Table 13.19, transposition Q1 = Q2 √(A1/A2) (eq. 13.44). Reproduces Example 13.2 (Q50 260 m³/s). Hydrograph methods (HEC-HMS) are not built in; above 65 km² without gauge data the app says so |
| Criteria | Allowable HW/D 1.5 and allowable headwater (cl. 13.6.12.2); minimum pipe 0.9 m (1.2 m on class A/B and multilane roads), box height 1.5 m (cl. 13.6.8); outlet end treatment Table 13.51; maximum channel velocities Table 13.52 |

## Slopes and embankments
| Topic | Reference |
|---|---|
| Methods of slices | Bishop A W (1955) The use of the slip circle in the stability analysis of slopes, *Géotechnique* 5(1): simplified method, moment equilibrium with vertical force equilibrium of each slice, F = Σ[c′b + (W − ub) tan φ′]/mα ÷ Σ W sin α, mα = cos α + sin α tan φ′ / F; Fellenius (1936) ordinary method as a check. Undrained (total stress) analysis with φ = 0 and cu for the end of construction; effective stress with pore pressures from the water table for the long term; pseudo-static earthquake load kh W |
| Checks of the analysis | Taylor D W (1948) *Fundamentals of Soil Mechanics*, stability numbers for φ = 0 slopes (toe circles with a firm base at the toe, and base failure in deep clay, Ns → 0.181), and the infinite slope F = tan φ′ / tan β for dry sand, in `test/slope.test.js` |
| Criteria | Global factors of safety, by default 1.3 at the end of construction and 1.5 in the long term (values commonly used, e.g. US Army Corps of Engineers EM 1110-2-1902 (2003) Table 3-1; set by the client or the engineer); or BS EN 1997-1 Design Approach 1 Combination 2 (γφ′ = γc′ = 1.25, γcu = 1.4, variable actions 1.3, F ≥ 1.0). Slopes steeper than 1:0.5 are flagged as approximate |
| Batters and benches | Ghana Road Design Guide (2023) Table 6.9 typical design batter slopes for cuts (earth, medium/hard, rock) and fills by height; cl. 6.7.1 benches on batters over 5–6 m, at least 2 m wide, crossfall up to 10%; roadside safety slopes cl. 6.7 |
| Stress under an embankment | Osterberg J O (1957) Influence values for vertical stresses in a semi-infinite mass due to an embankment loading, under the centre line |
| Consolidation | One-dimensional settlement from Cc, Cr, e0 and σ′p (or mv) of the oedometer test (Lab strength tab); Terzaghi time factor Tv = (π/4) U² (U < 60%), Tv = 1.781 − 0.933 log(100 − U%) |
| Fill height and staging | Undrained bearing of a strip on clay, H = Nc cu / (γ F) with Nc = 5.14; strength gain with consolidation Δcu = 0.22 U Δσ′ (cu/σ′v ≈ 0.22 for normally consolidated clay, Mesri 1975); each stage to be confirmed by the slope analysis and monitoring |

## Engineering defaults confirmed by the owner
Reviewed with the owner on 25 December 2026. All five defaults were kept as they are.

| Default | Value kept | Where it is used |
|---|---|---|
| Turnout (mitre drain) spacing, Road Design Guide (2023) Table 13.34 | 2% 200 m, 4% 100 m, 6% 50 m, 8% 40 m, 10% 25 m, 12% 20 m, interpolated between. The printed 500 m (6%) and 400 m (8%) are confirmed as misprints for 50 m and 40 m | Gravel roads report, Drainage tab turn-out tile (`src/gravel.js` `turnoutSpacing`) |
| Gravel wearing course thickness | Minimum to remain 100 mm (cl. 10.7) + TRRL LR 1111 gravel loss over the re-gravelling interval (default 5 years), rounded up to 25 mm, layers of 200 mm or less | Gravel roads tab (`src/gravel.js` `design`) |
| Slope factors of safety | 1.3 end of construction, 1.5 long term (editable per job) | Slopes tab and staged fill height (`src/slope.js`, `src/slope-ui.js`) |
| Asphalt retained stability after soaking | 75% for asphalt concrete, advisory warning only (no limit in GHA Table 17.5); DBM stays at the 65% of Table 17.9 | Asphalt mix design (`src/asphalt.js`) |
| Retaining wall base friction | δb = 2/3 φ′ (editable ratio, 1.0 for a base cast on the soil) | Retaining walls sliding check (`src/wall.js`) |

## Example output
`example-report.pdf` is the full project report GeoLab produces for its built-in example job
(made-up data). It shows the report layout: sample register, results per sample, charts,
specification compliance, DCP survey and surface dressing design.
