/* Example datasets: two borrow-pit samples. Generated for demonstration only. */
(function (root) {
  const r2 = (x) => Math.round(x * 100) / 100;
  const shape = [0, 0.10, 0.27, 0.50, 0.75, 1.0, 1.12, 1.30, 1.45, 1.70];
  const pens = [0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 4.0, 5.0, 7.5];
  function make(o) {
    const spec = ([label, blows, rd, f25, swellFinal]) => ({
      label, blows, mouldMass: 6200, mouldVol: 2305, w: o.cbrW,
      mouldSoil: r2(6200 + rd * (1 + o.cbrW / 100) * 2305), swellInitial: 0, swellFinal, height: 127, correction: true,
      readings: pens.map((p, k) => ({ pen: p, top: r2(f25 * shape[k]), bottom: r2(f25 * 0.95 * shape[k]) })),
    });
    return {
      project: { name: 'Example: Feeder road rehabilitation, km 4+200 to 9+800', client: 'Example client', testedBy: '', checkedBy: '', date: '', ...o.project },
      compaction: { method: 'BS-4.5', mouldMass: 4520, mouldVol: 1000, Gs: o.Gs, fitOrder: 2,
        points: o.comp.map(([w, rd], i) => ({ mouldSoil: r2(4520 + rd * (1 + w / 100) * 1000), tinNo: `T${i + 1}`, tin: 30, tinWet: r2(230 + 2 * w), tinDry: 230 })) },
      cbr: { method: 'BS', specimens: o.cbr.map(spec) },
      grading: { set: 'BS', totalDry: 2500, rows: o.grading.map(([size, p], i, P) => ({ size, retained: i ? r2((P[i - 1][1] - p) * 25) : 0 })) },
      limits: { method: 'cone', nonPlastic: false, lsInitial: 140, lsFinal: o.lsFinal,
        llPoints: [15.2, 18.4, 21.3, 24.1].map((x, i) => { const w = o.LL + 0.6 * (x - 20); return { x, tinNo: `L${i + 1}`, tin: 15, tinWet: r2(35 + 0.2 * w), tinDry: 35 }; }),
        plPoints: o.PL.map((w, i) => ({ tinNo: `P${i + 1}`, tin: 15, tinWet: r2(25 + 0.1 * w), tinDry: 25 })) },
    };
  }
  const SIZES = [75, 63, 50, 37.5, 28, 20, 14, 10, 6.3, 5, 3.35, 2, 1.18, 0.6, 0.425, 0.3, 0.212, 0.15, 0.063];
  const zip = (p) => SIZES.map((s, i) => [s, p[i]]);
  const SAMPLE = make({
    project: { sampleId: 'BP-3 / S-12', location: 'Borrow pit BP-3, ch. 6+450, 120 m RHS', depth: '0.5 – 1.5', description: 'Reddish-brown clayey sandy lateritic GRAVEL' },
    Gs: 2.72, comp: [[5.8, 1.99], [7.6, 2.07], [9.3, 2.11], [11.0, 2.06], [12.7, 1.98]], cbrW: 9.3,
    cbr: [['A', 62, 2.10, 11.0, 0.25], ['B', 30, 2.03, 7.4, 0.45], ['C', 10, 1.93, 3.4, 0.9]],
    grading: zip([100, 100, 100, 100, 96, 88, 78, 70, 60, 56, 50, 44, 39, 34, 31, 28, 25, 22, 17]),
    LL: 28, PL: [21.2, 20.9], lsFinal: 133,
  });
  const SAMPLE2 = make({
    project: { sampleId: 'BP-5 / S-20', location: 'Borrow pit BP-5, ch. 8+100, 60 m LHS', depth: '0.3 – 1.2', description: 'Brown silty clayey sandy GRAVEL' },
    Gs: 2.68, comp: [[8.0, 1.90], [9.8, 1.96], [11.6, 1.99], [13.4, 1.95], [15.2, 1.88]], cbrW: 11.6,
    cbr: [['A', 62, 1.99, 6.2, 0.55], ['B', 30, 1.92, 3.9, 0.8], ['C', 10, 1.83, 1.8, 1.3]],
    grading: zip([100, 100, 100, 100, 98, 94, 88, 83, 76, 72, 67, 61, 56, 50, 47, 43, 39, 35, 28]),
    LL: 38, PL: [22.3, 21.8], lsFinal: 130,
  });
  const out = { SAMPLE, SAMPLE2 };
  if (typeof module !== 'undefined' && module.exports) module.exports = Object.assign(SAMPLE, { SAMPLE2 }); else { root.GEO_SAMPLE = SAMPLE; root.GEO_SAMPLE2 = SAMPLE2; }
})(typeof window !== 'undefined' ? window : globalThis);
