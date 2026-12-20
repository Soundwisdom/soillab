/* ---------- Send feedback (the last tab) ----------
   Inlined into the page script by build.js (at the FEEDBACKUI marker in app.html). Testers write their feedback here and either
   open a pre-filled issue on the public GitHub repository (a free GitHub account is needed) or copy the text to send by
   WhatsApp or email. Nothing is sent by the app itself, and no project data is included: only the page, the app version,
   the specification in use and the browser, when the tester ticks that box. */
const FB_REPO = 'https://github.com/Soundwisdom/soillab/issues/new';
const FB_KINDS = { result: 'Wrong result or calculation', bug: 'Error or something not working', idea: 'Suggestion or new feature', layout: 'Layout, wording or report format', question: 'Question' };
function blankFeedback() { return { kind: 'result', module: '', title: '', what: '', expected: '', ref: '', name: '', tech: true }; }
function normaliseFeedback(o) { o.feedback = Object.assign(blankFeedback(), o.feedback || {}); }
let FB_VERSION = null;
function fbVersion() {
  if (FB_VERSION !== null) return FB_VERSION;
  FB_VERSION = location.protocol === 'file:' ? 'single file (geolab.html)' : 'web app';
  try { if (window.caches) caches.keys().then((ks) => { const k = ks.find((x) => /^geolab-app-/.test(x)); if (k) { FB_VERSION = `web app ${k.replace('geolab-app-', '')}`; const el = document.getElementById('fbText'); if (el) el.textContent = fbText(); } }).catch(() => {}); } catch (e) { /* no cache storage */ }
  return FB_VERSION;
}
const fbModules = () => Object.fromEntries([['', 'General / whole app'], ...TABS.filter(([id]) => id !== 'feedback').map(([id, n]) => [id, n])]);
function fbTech() {
  const F = S.feedback, mod = fbModules()[F.module] || 'General';
  let sp = ''; try { sp = spec().name; } catch (e) { sp = ''; }
  return [`App: GeoLab, ${fbVersion()}`, `Page: ${mod}`, sp ? `Specification in use: ${sp}` : '', `Browser: ${navigator.userAgent.replace(/\s*\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140)}`, `Screen: ${window.innerWidth} × ${window.innerHeight}`, `Date: ${new Date().toISOString().slice(0, 10)}`].filter(Boolean);
}
function fbTitle() { const F = S.feedback; return `[${FB_KINDS[F.kind] || 'Feedback'}] ${F.module ? `${fbModules()[F.module]}: ` : ''}${F.title.trim() || 'Feedback from testing'}`; }
function fbText() {
  const F = S.feedback, L = [];
  L.push(`Type: ${FB_KINDS[F.kind]}`, `Page: ${fbModules()[F.module] || 'General'}`, '');
  L.push('What happened / my feedback:', F.what.trim() || '(not given)', '');
  if (F.expected.trim()) L.push('What I expected / suggested change:', F.expected.trim(), '');
  if (F.ref.trim()) L.push(`Standard or clause: ${F.ref.trim()}`, '');
  if (F.name.trim()) L.push(`From: ${F.name.trim()}`, '');
  if (F.tech) L.push('Technical details:', ...fbTech().map((x) => `- ${x}`));
  return L.join('\n').trim();
}
function fbIssueUrl() {
  let body = fbText(); const max = 6000; if (body.length > max) body = `${body.slice(0, max)}\n\n(shortened: the full text was copied to the clipboard; paste it here)`;
  return `${FB_REPO}?title=${encodeURIComponent(fbTitle())}&body=${encodeURIComponent(body)}`;
}
function renderFeedback() {
  const F = S.feedback, P = 'feedback', ta = (k, label, ph, rows) => `<div class="field wide"><label for="f-${P}.${k}">${label}</label><textarea id="f-${P}.${k}" data-bind="${P}.${k}" rows="${rows || 4}" placeholder="${esc(ph)}">${esc(F[k])}</textarea></div>`;
  return `<section class="panel"><div class="sheet"><h2>Send feedback</h2><p class="sub">GeoLab is under trial. Report a wrong result, an error, a layout problem or an idea. Write it here, then open it as an issue on GitHub (a free GitHub account is needed) or copy it and send it by WhatsApp or email.</p>
      <p class="note info">GitHub issues on this repository are <b>public</b>. Do not include client names, confidential project data or personal contact details; describe the inputs in general terms, or copy the feedback and send it privately instead.</p>
      <div class="fields">${sel(`${P}.kind`, FB_KINDS, F.kind, 'Type', true)}${sel(`${P}.module`, fbModules(), F.module, 'Page', true)}${field('Short title', `${P}.title`, { wide: true, ph: 'e.g. CBR at 95% looks too high for BP-3' })}</div>
      <div class="fields">${ta('what', 'What happened, or your feedback', 'What you did, what you entered and what the app showed.', 5)}${ta('expected', 'What you expected, or the change you suggest', 'The value you expected and where it comes from, or how it should work.', 3)}</div>
      <div class="fields">${field('Standard or clause (optional)', `${P}.ref`, { wide: true, ph: 'e.g. GHA 2007 Table 2.4, BS 1377-4 cl. 7' })}${field('Your name or organisation (optional)', `${P}.name`, { wide: true, ph: 'shown in the issue' })}</div>
      <div class="fields">${chk(`${P}.tech`, 'Include the page, app version, specification and browser (helps to reproduce the problem; no project data)')}</div>
      <div class="btns"><button class="btn primary" data-act="fbissue">Open GitHub issue</button><button class="btn" data-act="fbcopy">Copy feedback</button><button class="btn" data-act="fbclear">Clear</button></div></div>
    <div class="sheet"><h2>Preview</h2><p class="sub"><b id="fbTitle">${esc(fbTitle())}</b></p><pre id="fbText" style="white-space:pre-wrap;font:12px var(--f-mono);background:var(--sunk);border:1px solid var(--line);border-radius:4px;padding:10px;margin:0">${esc(fbText())}</pre>
      <textarea id="fbbox" class="hidden-box" aria-label="Feedback text" readonly></textarea></div></section>`;
}
function refreshFeedback() { const t = document.getElementById('fbText'), h = document.getElementById('fbTitle'); if (t) t.textContent = fbText(); if (h) h.textContent = fbTitle(); }
function feedbackClick(a) {
  switch (a) {
    case 'fbissue': {
      if (!S.feedback.what.trim() && !S.feedback.title.trim()) { toast('Write your feedback first.'); return 'handled'; }
      const url = fbIssueUrl(); if (fbText().length > 6000) copy(fbText(), 'The full text is on the clipboard: paste it into the issue.', document.getElementById('fbbox'));
      const link = document.createElement('a'); link.href = url; link.target = '_blank'; link.rel = 'noopener'; document.body.appendChild(link); link.click(); link.remove();
      toast('GitHub opens with your feedback filled in: sign in and choose "Submit new issue".'); return 'handled';
    }
    case 'fbcopy': copy(`${fbTitle()}\n\n${fbText()}`, 'Feedback copied: paste it into WhatsApp or an email.', document.getElementById('fbbox')); return 'handled';
    case 'fbclear': { const name = S.feedback.name; S.feedback = Object.assign(blankFeedback(), { name, module: S.feedback.module }); return true; }
    default: return false;
  }
}
