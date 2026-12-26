/* ---------- paste a block of cells from Excel (or any spreadsheet) into a table ----------
   Inlined into the page script by build.js (at the PASTEUI marker in app.html). Works on every table of inputs:
   the values fill down and across from the box pasted into, in the order of the boxes in each row. When the block has
   more rows than the table, the table's "Add …" button below it is pressed for each missing row, but only while each
   press really adds a row to that table. */
function pasteCells(text) {
  const rows = String(text).replace(/\r/g, '').split('\n'); while (rows.length && rows[rows.length - 1].trim() === '') rows.pop();
  return rows.map((r) => r.split('\t').map((v) => {
    let s = v.trim().replace(/^"|"$/g, '').replace(/\u00a0/g, ' ').trim();
    if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, ''); // 1,234.5
    else if (/^-?\d+,\d+$/.test(s)) s = s.replace(',', '.'); // decimal comma
    return s;
  }));
}
function pasteGrid(table) {
  return [...table.querySelectorAll('tbody tr, tr')].filter((tr, i, all) => all.indexOf(tr) === i && !tr.closest('thead'))
    .map((tr) => [...tr.querySelectorAll('input[data-bind], select[data-key]')].filter((el) => el.closest('tr') === tr && el.type !== 'checkbox'))
    .filter((r) => r.length);
}
const pasteFind = (bind) => { const el = document.querySelector(`[data-bind="${CSS.escape(bind)}"]`); return el ? el.closest('table') : null; };
/* the first "Add …" button after the table, in the same sheet */
function pasteAdder(table) {
  const sheet = table.closest('.sheet') || document.body, btns = [...sheet.querySelectorAll('button[data-act]')];
  return btns.find((b) => /add/i.test(b.dataset.act) && (table.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) && !b.disabled) || null;
}
document.addEventListener('paste', (e) => {
  const t = e.target; if (!t || !t.matches || !t.matches('input[data-bind]')) return;
  const table = t.closest('table'), text = e.clipboardData && e.clipboardData.getData('text/plain'); if (!table || !text || !/[\t\n]/.test(text.trim())) return;
  e.preventDefault();
  const data = pasteCells(text); if (!data.length) return;
  const anchor = t.dataset.bind; let grid = pasteGrid(table), r0 = grid.findIndex((r) => r.includes(t)), c0 = r0 >= 0 ? grid[r0].indexOf(t) : -1; if (r0 < 0) return;
  // add rows if the table can grow
  let need = r0 + data.length - grid.length, added = 0;
  if (need > 0) { let tb = table;
    for (let k = 0; k < need; k++) { const btn = pasteAdder(tb); if (!btn) break; const before = pasteGrid(tb).length; btn.click(); tb = pasteFind(anchor); if (!tb || pasteGrid(tb).length !== before + 1) break; added++; }
    grid = pasteGrid(pasteFind(anchor) || table); }
  let cells = 0, skipped = 0;
  data.forEach((row, i) => { const g = grid[r0 + i]; if (!g) { skipped++; return; }
    row.forEach((v, j) => { const el = g[c0 + j]; if (!el) return;
      if (el.tagName === 'SELECT') { const o = [...el.options].find((op) => op.value.toLowerCase() === v.toLowerCase() || op.textContent.trim().toLowerCase() === v.toLowerCase() || (v && op.textContent.trim().toLowerCase().startsWith(v.toLowerCase()))); if (o) { setPath(el.dataset.key, o.value); cells++; } return; }
      setPath(el.dataset.bind, v); cells++; }); });
  save(); render();
  const rowsIn = data.length - skipped;
  toast(`Pasted ${cells} value${cells === 1 ? '' : 's'} in ${rowsIn} row${rowsIn === 1 ? '' : 's'}${added ? ` (${added} row${added === 1 ? '' : 's'} added)` : ''}.${skipped ? ` ${skipped} row${skipped === 1 ? '' : 's'} did not fit in the table.` : ''}`);
});
