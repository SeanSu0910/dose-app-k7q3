/* Kairos — main Settings: app version + what's new, update check, sync status, export / import everything. */
const KAIROS_VERSION = '3.5.4'; // keep in step with sw.js VERSION (kairos-vX.Y.Z)
const KAIROS_NEW = {
  version: '3.5.4', date: 'Dec 2, 2026',
  items: [
    'Jasmine tea, logged by dry grams: set the grams with \u2212/+ (remembered) and tap New leaves (~12.5 mg per gram). Each time you top up the same leaves with hot water, tap Refill (about 80% of the first steep, then less). Cups and cup size don\u2019t matter.',
    'K-Cup tile now copies your Keurig panel: STRONG on top, then 4 oz, 6 oz, Iced, 8 oz, 10 oz and 12 oz as the same cup icons. One tap logs the brew. Strong stays on until you turn it off, and the last size you used gets a ring.',
    'Caffeine: Kirkland Pacific Bold K-Cup added, first in Quick add. Tap its size chip to switch between 4, 6, 8, 10 and 12 oz. It\u2019s ~100 mg at any size, since a bigger brew just means more water through the same pod. A separate "Pacific Bold · Strong" option (~110 mg) is in your favourites for when you press Strong.',
    'Night routine: pick Whenever (no finish time) or Done by a bedtime like 11:30 PM or 12 AM. You get a start-by time, and the timer shows how much spare time you have. The morning Leave by / Get there by picker no longer shows on Night.',
    'Minimize a running routine: tap the ⌄ at the top of the timer. A bar with the step and its timer sits above the bottom nav while you read the Brief. Tap Done or Start right from the bar, or tap the bar to open the full timer again.',
    'This Settings page (gear, top right): app version, update check, sync status, and one backup file with all your data.',
    'Briefs now ask "Did you finish …?" for your DO: blocks. Tapping Yes ticks off the DO and its DUE in your calendar.',
  ],
};

(function () {
  const root = document.getElementById('kset');
  let cacheName = null, upd = null, msg = null;
  const e = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ago = t => { if (!t) return 'never'; const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };
  const stLabel = s => ({ ok: 'Synced', busy: 'Syncing…', err: 'Error', offline: 'Offline', off: 'Not connected' }[s] || 'Not connected');

  async function readCache() {
    try { const ks = await caches.keys(); cacheName = ks.filter(k => k.startsWith('kairos-')).sort().pop() || null; } catch (x) { cacheName = null; }
    if (window.SHELL && SHELL.section === 'settings') render();
  }

  function render() {
    if (!root) return;
    const dose = typeof SYNC !== 'undefined' && SYNC ? SYNC : { status: 'off' };
    const life = window.LIFE ? LIFE.status : { status: 'off' };
    const match = cacheName && cacheName === 'kairos-v' + KAIROS_VERSION;
    const runs = window.LIFE ? LIFE.runsArray().length : 0;
    const ents = typeof S !== 'undefined' && S && S.entries ? Object.values(S.entries).filter(x => x && !x.del).length : 0;
    root.innerHTML = `
    <div class="set-hero card-ish">
      <div class="set-mark">Kairos</div>
      <div class="set-ver"><span class="vchip">v${e(KAIROS_VERSION)}</span><span class="sub">${e(KAIROS_NEW.date)}</span></div>
      <p class="set-cache ${cacheName ? (match ? 'ok' : 'warn') : ''}">${cacheName ? (match ? `Up to date · offline copy <b>${e(cacheName)}</b>` : `Offline copy is <b>${e(cacheName)}</b>, so an update is still installing. Close and reopen the app.`) : 'Offline copy not installed yet (opens online only).'}</p>
      <div class="set-btns"><button class="btn" data-sact="update">${upd === 'busy' ? 'Checking…' : 'Check for update'}</button></div>
      ${upd && upd !== 'busy' ? `<p class="set-msg">${e(upd)}</p>` : ''}
    </div>

    <h2 class="set-h">What's new in v${e(KAIROS_NEW.version)}</h2>
    <ul class="set-new">${KAIROS_NEW.items.map(i => `<li>${e(i)}</li>`).join('')}</ul>

    <h2 class="set-h">Sync</h2>
    <div class="set-rows">
      <div class="set-row"><span>Caffeine data</span><b class="st-${e(dose.token ? dose.status : 'off')}">${stLabel(dose.token ? dose.status : 'off')}</b><small>${dose.token ? 'last ' + ago(dose.lastSync) : ''}</small></div>
      <div class="set-row"><span>Brief, routine and taps</span><b class="st-${e(life.status)}">${stLabel(life.status)}</b><small>${life.lastSync ? 'last ' + ago(life.lastSync) : ''}</small></div>
      ${life.error ? `<div class="set-row err"><small>${e(life.error)}</small></div>` : ''}
    </div>
    <div class="set-btns"><button class="btn" data-act="sync-now">${dose.token ? 'Sync now' : 'Connect sync'}</button></div>

    <h2 class="set-h">Your data</h2>
    <p class="set-p">One file with everything: ${ents} caffeine entries, ${runs} routine runs, routine settings, check-in and plan answers, bring-list ticks and the latest brief. Your GitHub token is never included.</p>
    <div class="set-btns"><button class="btn solid" data-sact="export">Export all data</button><button class="btn" data-sact="import">Import backup</button></div>
    <p class="set-p small">Importing merges into what's here. It never deletes anything or overwrites newer changes. It also accepts old Dose and Routine backup files.</p>
    ${msg ? `<p class="set-msg ${msg.ok ? '' : 'bad'}">${e(msg.text)}</p>` : ''}

    <h2 class="set-h">Other settings</h2>
    <div class="set-rows">
      <button class="set-row link" data-sact="go-routine"><span>Routine steps, pars, leave-by times</span><b>Routine ›</b></button>
      <button class="set-row link" data-sact="go-caffeine"><span>Caffeine limits, drinks, CSV, Keep import</span><b>Caffeine ›</b></button>
    </div>
    <p class="set-foot">Kairos v${e(KAIROS_VERSION)} · καιρός · the right moment</p>`;
  }

  function exportAll() {
    const out = {
      kind: 'kairos-backup', v: 1, app: KAIROS_VERSION, exportedAt: new Date().toISOString(),
      caffeine: typeof S !== 'undefined' ? S : null,
      life: window.LIFE ? LIFE.data : null,
      brief: window.LIFE ? LIFE.brief : null,
    };
    const d = new Date(), k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    download(`kairos-backup-${k}.json`, JSON.stringify(out), 'application/json');
    msg = { ok: true, text: 'Backup downloaded.' }; render();
  }

  function importAll() {
    const i = document.createElement('input'); i.type = 'file'; i.accept = 'application/json,.json';
    i.onchange = async () => {
      const done = [];
      try {
        const d = JSON.parse(await i.files[0].text());
        const caf = d.kind === 'kairos-backup' ? d.caffeine : (d.entries ? d : null);
        if (caf && caf.entries) { S = merge(S, normalize(caf)); bump(); commit(true); done.push('caffeine'); }
        if (d.kind === 'kairos-backup' && d.life && window.LIFE) { LIFE.importData(d.life); done.push('routine, answers and bring list'); }
        if (d.kind === 'daily-routine' && window.LIFE) {
          const have = new Set(LIFE.runsArray().map(r => r.id)); let n = 0;
          (d.runs || []).forEach(r => { if (r && r.id && Array.isArray(r.records) && !have.has(r.id)) { LIFE.putRun(Object.assign({ routine: 'morning' }, r)); n++; } });
          done.push(n + ' routine run' + (n === 1 ? '' : 's'));
        }
        if (!done.length) throw 0;
        msg = { ok: true, text: 'Imported ' + done.join(' + ') + '. Syncing now.' };
        if (window.RC) RC.refresh();
      } catch (x) { msg = { ok: false, text: "That file isn't a Kairos, Dose or Routine backup." }; }
      render();
    };
    i.click();
  }

  async function checkUpdate() {
    if (!('serviceWorker' in navigator)) { upd = 'Updates need the installed app.'; return render(); }
    upd = 'busy'; render();
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (!reg) { upd = 'No offline copy yet. Reload the page once.'; return render(); }
      await reg.update();
      const nw = reg.installing || reg.waiting;
      if (nw) {
        upd = 'Update found. Installing, then the app reloads…'; render();
        const go = () => nw.postMessage('skip');
        if (nw.state === 'installed') go(); else nw.addEventListener('statechange', () => { if (nw.state === 'installed') go(); });
      } else { upd = `You're on the latest version (v${KAIROS_VERSION}).`; render(); readCache(); }
    } catch (x) { upd = navigator.onLine ? "Couldn't check right now. Try again in a minute." : "You're offline. Connect to check."; render(); }
  }

  root && root.addEventListener('click', ev => {
    const b = ev.target.closest('[data-sact]'); if (!b) return;
    const a = b.dataset.sact;
    if (a === 'export') exportAll();
    else if (a === 'import') importAll();
    else if (a === 'update') checkUpdate();
    else if (a === 'go-routine') SHELL.go('routine');
    else if (a === 'go-caffeine') { SHELL.go('caffeine'); if (typeof ui !== 'undefined') { ui.view = 'more'; ui.arrange = false; render_(); window.scrollTo(0, 0); } }
  });
  function render_() { try { window.render && window.render(); } catch (x) { } }

  if (window.LIFE) LIFE.on(w => { if (w === 'status' && window.SHELL && SHELL.section === 'settings') render(); });
  window.SETTINGS = { render() { render(); readCache(); } };
})();
