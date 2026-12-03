/* Kairos — main Settings: app version + what's new, update check, sync status, export / import everything. */
const KAIROS_VERSION = '3.7.1'; // keep in step with sw.js VERSION (kairos-vX.Y.Z)
const KAIROS_NEW = {
  version: '3.7.1', date: 'Dec 3, 2026',
  items: [
    'Plans are one-time only. A morning plan changes just that one morning, and a night plan (Start at / Finish by) just that one night. If you don\u2019t touch Plan, you get your usual times: it says "Usual time \u00b7 nothing planned". Tapping a tab on its own changes nothing.',
    'Late starts switch automatically: every brief now carries the next 14 days from your calendar, so Kairos knows a late start is coming (usual leave 10:40) before that day\u2019s brief even arrives. A plan you made still counts if the day turns out to be a late start.',
    'Plan, redone: every routine now opens on one Plan control. Mornings: pick Leave by, Get there by or Start at, then set one big time with \u22125 / +5 (or tap the time to type it). Underneath you always see all three: start, leave and when you\u2019ll get there. It only changes that day; Reset to usual puts it back.',
    'Night: the same Plan with Start at or Finish by (or no plan, start whenever). Below it, Plan tomorrow morning sits right on the Night screen with the alarm time.',
    'The Brief has a smaller Plan card too: Plan tomorrow morning on the evening brief, Plan this morning on the morning brief. Changes show up everywhere at once.',
    'Plan tomorrow the night before: the Night screen now has "Plan <day> morning" with Leave by, Get there by or Start at. It only changes that one morning (tap Reset to undo), and tomorrow\u2019s alarm time updates with it.',
    'Start at: pick when you\u2019ll start your morning routine instead of when you leave. Kairos works out your leave time from how long your mornings usually take. Works on the morning screen too.',
    'Hair-wash nights: the shower gets its own longer par that learns from your hair-wash nights, any step can have separate hair-wash start and done cues, and a step can be set to run on hair-wash nights only (Edit steps).',
    'Ask for a change (here in Settings): type what you want changed. Every night around 4:37 AM Claude builds what\u2019s queued, tests it and pushes the update. If anything\u2019s unclear it asks you here instead.',
    'Desktop and web: Kairos now fills the window and re-arranges as you resize it. Two columns on a laptop, three for the Brief on a big screen, and the Routine tab splits into plan on the left and stats on the right.',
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
    const ae = document.activeElement;
    if (ae && ae.tagName === 'TEXTAREA' && root.contains(ae)) { deferred = true; return; }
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

    ${reqHTML()}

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

  /* ---------- Ask for a change: a nightly run (~4:37 AM) builds these and pushes the update ---------- */
  const BUILD_AT = '4:37 AM';
  let draft = '', answer = {}, deferred = false;
  const reqs = () => {
    if (!window.LIFE) return [];
    const p = LIFE.data.prefs || {};
    return Object.keys(p).filter(k => k.startsWith('req:') && p[k] && p[k].v && typeof p[k].v === 'object')
      .map(k => Object.assign({ key: k, u: p[k].u }, p[k].v)).sort((a, b) => (b.at || '').localeCompare(a.at || ''));
  };
  const REQ_LBL = { new: 'Queued', working: 'Building', done: 'Done', question: 'Needs your answer', declined: "Can't do this one", cancelled: 'Cancelled' };
  function reqHTML() {
    const all = reqs().filter(r => r.status !== 'cancelled'), open = all.filter(r => r.status === 'new' || r.status === 'question' || r.status === 'working');
    const old = all.filter(r => !open.includes(r)).slice(0, 6);
    const up = r => !window.LIFE || LIFE.uploaded({ status: 'new', u: r.u });
    const when = d => { try { return new Date(d).toLocaleDateString([], { month: 'short', day: 'numeric' }); } catch (x) { return ''; } };
    const row = r => `<li class="req st-${e(r.status)}">
        <div class="req-top"><span class="req-chip">${e(REQ_LBL[r.status] || r.status)}</span><small>${e(when(r.at))}${r.version ? ' · v' + e(r.version) : ''}</small></div>
        <p class="req-text">${e(r.text)}</p>
        ${r.result ? `<p class="req-res">${e(r.result)}</p>` : ''}
        ${r.status === 'question' && r.question ? `<p class="req-q">${e(r.question)}</p>
          <div class="req-ans"><textarea rows="2" data-req-ans="${e(r.key)}" placeholder="Your answer">${e(answer[r.key] || '')}</textarea><button class="btn solid" data-sact="req-answer" data-k="${e(r.key)}">Send answer</button></div>` : ''}
        ${r.status === 'new' ? `<div class="req-foot"><small class="${up(r) ? '' : 'wait'}">${up(r) ? 'Uploaded · builds ~' + BUILD_AT : 'On your phone · uploads when synced'}</small><button class="linkbtn" data-sact="req-cancel" data-k="${e(r.key)}">Cancel</button></div>` : ''}
      </li>`;
    return `<h2 class="set-h">Ask for a change</h2>
    <div class="req-box card-ish">
      <p class="set-p">Type anything you want changed or added to Kairos. Every night around <b>${BUILD_AT}</b> Claude reads this list, builds what's queued, tests it and pushes the update, so it's ready when you wake up. If something's unclear it asks here instead of guessing.</p>
      <textarea id="req-new" rows="3" placeholder="e.g. make the bring list remember umbrella on rainy days">${e(draft)}</textarea>
      <div class="set-btns"><button class="btn solid" data-sact="req-send">Queue for tonight</button></div>
      ${open.length ? `<ul class="reqs">${open.map(row).join('')}</ul>` : ''}
      ${old.length ? `<details class="req-old"><summary>Past requests (${old.length})</summary><ul class="reqs">${old.map(row).join('')}</ul></details>` : ''}
    </div>`;
  }
  function reqSend() {
    const t = draft.trim(); if (!t || !window.LIFE) return;
    const now = new Date();
    LIFE.setPref('req:' + now.getTime(), { text: t.slice(0, 4000), at: now.toISOString(), status: 'new' });
    draft = ''; msg = null; render();
  }
  function reqCancel(k) { const v = window.LIFE && LIFE.pref(k); if (v) { LIFE.setPref(k, Object.assign({}, v, { status: 'cancelled' })); render(); } }
  function reqAnswer(k) {
    const v = window.LIFE && LIFE.pref(k), a = (answer[k] || '').trim(); if (!v || !a) return;
    LIFE.setPref(k, Object.assign({}, v, { status: 'new', text: v.text + '\n\nQ: ' + (v.question || '') + '\nA: ' + a, question: null }));
    delete answer[k]; render();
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
    else if (a === 'req-send') reqSend();
    else if (a === 'req-cancel') reqCancel(b.dataset.k);
    else if (a === 'req-answer') reqAnswer(b.dataset.k);
    else if (a === 'go-routine') SHELL.go('routine');
    else if (a === 'go-caffeine') { SHELL.go('caffeine'); if (typeof ui !== 'undefined') { ui.view = 'more'; ui.arrange = false; render_(); window.scrollTo(0, 0); } }
  });
  root && root.addEventListener('input', ev => {
    const t = ev.target;
    if (t.id === 'req-new') draft = t.value;
    else if (t.dataset && t.dataset.reqAns) answer[t.dataset.reqAns] = t.value;
  });
  root && root.addEventListener('focusout', () => { if (deferred) setTimeout(() => { const ae = document.activeElement; if (!(ae && ae.tagName === 'TEXTAREA' && root.contains(ae))) { deferred = false; render(); } }, 0); });
  function render_() { try { window.render && window.render(); } catch (x) { } }

  if (window.LIFE) LIFE.on(w => { if ((w === 'status' || w === 'prefs' || w === 'data') && window.SHELL && SHELL.section === 'settings') render(); });
  window.SETTINGS = { render() { render(); readCache(); } };
})();
