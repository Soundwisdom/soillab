/* Example dataset: lateritic gravel, borrow pit BP-3. Generated for demonstration only. */
(function (root) {
  const r2 = (x) => Math.round(x * 100) / 100;
  const compactionPts = [[5.8, 1.99], [7.6, 2.07], [9.3, 2.11], [11.0, 2.06], [12.7, 1.98]];
  const shape = [0, 0.10, 0.27, 0.50, 0.75, 1.0, 1.12, 1.30, 1.45, 1.70];
  const pens = [0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 4.0, 5.0, 7.5];
  const spec = (label, blows, rd, f25, swellFinal) => ({
    label, blows, mouldMass: 6200, mouldVol: 2305, w: 9.3,
    mouldSoil: r2(6200 + rd * 1.093 * 2305), swellInitial: 0, swellFinal, height: 127, correction: true,
    readings: pens.map((p, k) => ({ pen: p, top: r2(f25 * shape[k]), bottom: r2(f25 * 0.95 * shape[k]) })),
  });
  const SAMPLE = {
    project: { name: 'Example: Feeder road rehabilitation, km 4+200 to 9+800', client: 'Example client', sampleId: 'BP-3 / S-12',
      location: 'Borrow pit BP-3, ch. 6+450, 120 m RHS', depth: '0.5 – 1.5', description: 'Reddish-brown clayey sandy lateritic GRAVEL',
      testedBy: '', checkedBy: '', date: '' },
    compaction: { method: 'BS-4.5', mouldMass: 4520, mouldVol: 1000, Gs: 2.72, fitOrder: 2,
      points: compactionPts.map(([w, rd], i) => ({ mouldSoil: r2(4520 + rd * (1 + w / 100) * 1000), tinNo: `T${i + 1}`, tin: 30, tinWet: r2(230 + 2 * w), tinDry: 230 })) },
    cbr: { method: 'BS', specimens: [spec('A', 62, 2.10, 11.0, 0.25), spec('B', 30, 2.03, 7.4, 0.45), spec('C', 10, 1.93, 3.4, 0.9)] },
    grading: { set: 'BS', totalDry: 2500, rows: (() => {
      const P = [[75,100],[63,100],[50,100],[37.5,100],[28,96],[20,88],[14,78],[10,70],[6.3,60],[5,56],[3.35,50],[2,44],[1.18,39],[0.6,34],[0.425,31],[0.3,28],[0.212,25],[0.15,22],[0.063,17]];
      return P.map(([size, p], i) => ({ size, retained: i ? r2((P[i - 1][1] - p) * 25) : 0 }));
    })() },
    limits: { method: 'cone', nonPlastic: false, lsInitial: 140, lsFinal: 133,
      llPoints: [15.2, 18.4, 21.3, 24.1].map((x, i) => { const w = 28 + 0.6 * (x - 20); return { x, tinNo: `L${i + 1}`, tin: 15, tinWet: r2(35 + 0.2 * w), tinDry: 35 }; }),
      plPoints: [21.2, 20.9].map((w, i) => ({ tinNo: `P${i + 1}`, tin: 15, tinWet: r2(25 + 0.1 * w), tinDry: 25 })) },
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = SAMPLE; else root.GEO_SAMPLE = SAMPLE;
})(typeof window !== 'undefined' ? window : globalThis);
