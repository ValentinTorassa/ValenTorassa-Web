// The lab's switcher: ?hero=<version> picks the version before the first paint; a small bar at the
// bottom moves between them (or the ← → keys, when no field has the focus). &shot hides the bar.
(() => {
  const versions = [
    ['actual', 'Current'], ['fixed', 'Fixed'], ['session', 'Session'], ['dialog', 'Dialog'], ['keys', 'Keys'],
    ['scan', 'Scanlines'], ['matrix', 'Dot matrix'], ['label', 'Label'], ['screen', 'Screen'],
  ];
  const q = new URLSearchParams(location.search);
  const id = q.get('hero');
  if (!id) return;
  if (id !== 'actual') document.documentElement.dataset.hero = id;
  if (q.has('shot')) { document.documentElement.classList.add('lab-shot'); return; }
  const i = Math.max(0, versions.findIndex(([v]) => v === id));
  const go = (k) => {
    const next = new URLSearchParams(location.search);
    next.set('hero', versions[(k + versions.length) % versions.length][0]);
    location.search = next.toString();
  };
  addEventListener('keydown', (e) => {
    const t = document.activeElement;
    if (e.altKey || e.ctrlKey || e.metaKey || (t && /INPUT|TEXTAREA/.test(t.tagName))) return;
    if (e.key === 'ArrowLeft') go(i - 1);
    if (e.key === 'ArrowRight') go(i + 1);
  });
  addEventListener('DOMContentLoaded', () => {
    const bar = document.createElement('div');
    bar.setAttribute('style', 'position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:99999;display:flex;align-items:center;gap:4px;padding:4px;border-radius:999px;background:#0e1014;color:#f2f4f7;font:500 12.5px/1 "IBM Plex Mono",monospace;box-shadow:0 8px 24px -8px rgba(0,0,0,.5)');
    const btn = (label, fn, title) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.title = title;
      b.setAttribute('style', 'padding:8px 11px;border-radius:999px;background:none;color:inherit;font:inherit;cursor:pointer');
      b.onclick = fn;
      return b;
    };
    const name = document.createElement('span');
    name.textContent = `${i + 1}/${versions.length} · ${versions[i][1]}`;
    name.setAttribute('style', 'padding:0 6px;min-width:150px;text-align:center');
    const all = document.createElement('a');
    all.href = '/_lab/';
    all.textContent = 'all';
    all.setAttribute('style', 'padding:8px 12px;border-radius:999px;background:#2a2e36');
    bar.append(btn('←', () => go(i - 1), 'Previous (← key)'), name, btn('→', () => go(i + 1), 'Next (→ key)'), all);
    document.body.append(bar);
  });
})();
