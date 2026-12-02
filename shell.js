/* Kairos — app shell: three sections (Brief, Routine, Caffeine) behind one bottom nav. */
(function () {
  const NAMES = { brief: 'Brief', routine: 'Routine', caffeine: 'Caffeine', settings: 'Settings' };
  const LS = 'daily.shell.v1';
  let sec = 'brief', hiddenAt = 0;

  function dateLine() {
    return new Date().toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
  }
  function go(s, opts) {
    if (!NAMES[s]) s = 'brief';
    const changed = s !== sec;
    sec = s;
    document.querySelectorAll('.sec').forEach(el => el.classList.toggle('on', el.id === 'sec-' + s));
    document.querySelectorAll('.mnav button').forEach(b => { const on = b.dataset.sec === s; b.classList.toggle('on', on); b.setAttribute('aria-current', on ? 'page' : 'false'); });
    document.body.dataset.sec = s;
    document.getElementById('shell-name').textContent = NAMES[s];
    document.getElementById('shell-date').textContent = dateLine();
    if (s === 'caffeine' && typeof render === 'function') { try { render(); } catch (e) { console.error(e); } }
    if (s === 'routine' && window.RC) RC.refresh();
    if (s === 'brief' && window.BRIEF) BRIEF.render();
    if (s === 'settings' && window.SETTINGS) SETTINGS.render();
    if (window.RC && RC.mini) RC.mini();
    try { localStorage.setItem(LS, JSON.stringify({ sec: s })); } catch (e) { }
    if (changed && !(opts && opts.keepScroll)) window.scrollTo(0, 0);
  }
  window.SHELL = { go, get section() { return sec; } };

  document.getElementById('gear').addEventListener('click', () => go(sec === 'settings' ? 'brief' : 'settings'));
  document.querySelector('.mnav').addEventListener('click', e => {
    const b = e.target.closest('[data-sec]'); if (!b) return;
    if (b.dataset.sec === sec) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    go(b.dataset.sec);
  });

  // open on the Brief each fresh launch (or Routine if a run is in progress)
  const start = window.RC && RC.isRunning() ? 'routine' : 'brief';
  go(start, { keepScroll: true });
  if (window.BRIEF) BRIEF.render();

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); return; }
    document.getElementById('shell-date').textContent = dateLine();
    // coming back after a while: land on the Brief again, unless a routine is running
    if (hiddenAt && Date.now() - hiddenAt > 30 * 60e3 && !(window.RC && RC.isRunning())) { if (window.BRIEF) BRIEF.reset(); go('brief'); }
  });
})();
