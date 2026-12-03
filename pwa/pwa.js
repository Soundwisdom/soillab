/* GeoLab app shell: offline support, install button, update notice. Only included in the installable build (dist/). */
(function () {
  'use strict';
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const css = document.createElement('style');
  css.textContent = `
.pwa-bar { position: fixed; z-index: 50; left: 50%; transform: translateX(-50%); bottom: calc(16px + env(safe-area-inset-bottom, 0px));
  display: flex; gap: 10px; align-items: center; max-width: calc(100vw - 32px); background: var(--surface); color: var(--ink);
  border: 1px solid var(--line-strong); border-radius: 8px; padding: 10px 12px; box-shadow: 0 6px 24px rgb(0 0 0 / .18); font: 13px var(--f-body); }
.pwa-bar img { width: 28px; height: 28px; border-radius: 6px; flex: none; }
.pwa-bar button { font: 600 13px var(--f-body); border-radius: 4px; padding: 6px 12px; cursor: pointer; border: 1px solid var(--line-strong); background: var(--surface); color: var(--ink); white-space: nowrap; }
.pwa-bar button.go { background: var(--accent); border-color: var(--accent); color: var(--accent-ink); }
@media print { .pwa-bar { display: none; } }`;
  document.head.appendChild(css);

  function bar(html, buttons) {
    const old = document.querySelector('.pwa-bar'); if (old) old.remove();
    const d = document.createElement('div'); d.className = 'pwa-bar'; d.setAttribute('role', 'status');
    d.innerHTML = `<img src="icons/icon-192.png" alt=""><span>${html}</span>`;
    buttons.forEach(([label, cls, fn]) => { const b = document.createElement('button'); b.textContent = label; if (cls) b.className = cls; b.onclick = () => { fn(); d.remove(); }; d.appendChild(b); });
    document.body.appendChild(d);
    return d;
  }
  const dismissed = (k) => { try { return localStorage.getItem(k) === '1'; } catch (_) { return false; } };
  const dismiss = (k) => { try { localStorage.setItem(k, '1'); } catch (_) { /* storage unavailable */ } };

  // Install: Chrome, Edge and Android offer a prompt we can trigger from our own button
  let deferred = null;
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); deferred = e;
    if (dismissed('geolab-install-dismissed')) return;
    bar('Install GeoLab on this device. It then opens like an app and works offline.', [
      ['Install', 'go', async () => { deferred.prompt(); await deferred.userChoice; deferred = null; }],
      ['Not now', '', () => dismiss('geolab-install-dismissed')],
    ]);
  });
  addEventListener('appinstalled', () => { const b = document.querySelector('.pwa-bar'); if (b) b.remove(); });

  // iPhone and iPad have no install prompt: explain Add to Home Screen once
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios && !standalone && !dismissed('geolab-ios-hint')) {
    setTimeout(() => bar('To install GeoLab, tap <b>Share</b>, then <b>Add to Home Screen</b>.', [['OK', 'go', () => dismiss('geolab-ios-hint')]]), 1500);
  }

  // Ask the browser to keep this site's data (projects live in local storage)
  if (navigator.storage && navigator.storage.persist) navigator.storage.persisted().then((p) => { if (!p) navigator.storage.persist(); }).catch(() => {});

  // Offline support and updates
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController) return; // first install, nothing to reload
      bar('A new version of GeoLab is ready. Your data is kept.', [['Reload', 'go', () => location.reload()], ['Later', '', () => {}]]);
    });
  }
})();
