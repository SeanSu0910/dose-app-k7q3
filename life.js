/* Kairos — life store.
   Everything that isn't caffeine lives in life.json in the same private repo Dose syncs to
   (routine runs + settings, check-in answers, plan taps, bring-list ticks), and the briefs the
   scheduled runs write live under brief/. Uses Dose's sync settings (SYNC, ghFetch, b64enc/dec). */
(function () {
  const LS = 'daily.life.v1', LS_BRIEF = 'daily.brief.v1', LS_ST = 'daily.lifesync.v1';
  const DAY = 86400e3;
  const t0 = () => Date.now();
  const blank = () => ({ v: 1, routine: { settings: null, runs: {} }, answers: {}, bring: {}, prefs: {} });

  function normalize(d) {
    d = d && typeof d === 'object' ? d : blank();
    d.v = 1;
    d.routine = d.routine || {};
    d.routine.runs = d.routine.runs || {};
    if (d.routine.settings === undefined) d.routine.settings = null;
    d.answers = d.answers || {};
    d.bring = d.bring || {};
    d.prefs = d.prefs || {};
    prune(d);
    return d;
  }
  // same rules as the scheduled runs, so both sides drop the same things
  function prune(d) {
    const cut = t0() - 21 * DAY;
    for (const [id, a] of Object.entries(d.answers)) if (a && a.status === 'applied' && (a.appliedAt ? Date.parse(a.appliedAt) : a.u) < cut) delete d.answers[id];
    const keep = ymd(new Date(t0() - 14 * DAY));
    for (const k of Object.keys(d.bring)) if (k < keep) delete d.bring[k];
  }
  function ymd(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }

  let D = normalize(load(LS));
  let brief = load(LS_BRIEF) || { latest: null, fetchedAt: 0, archive: {} };
  const st = Object.assign({ status: 'off', error: null, lastSync: 0, briefError: null }, load(LS_ST) || {});
  const subs = new Set();

  function load(k) { try { const r = localStorage.getItem(k); return r ? JSON.parse(r) : null; } catch (e) { return null; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  const persist = () => save(LS, D);
  const persistBrief = () => save(LS_BRIEF, brief);
  const persistSt = () => save(LS_ST, st);
  function emit(what) { subs.forEach(f => { try { f(what); } catch (e) { console.error(e); } }); }

  /* ---------- merge (last write wins per record, by u) ---------- */
  function lww(a, b) { const o = { ...(a || {}) }; for (const [k, r] of Object.entries(b || {})) { const x = o[k]; if (!x || (r && (r.u || 0) > (x.u || 0))) o[k] = r; } return o; }
  function merge(a, b) {
    if (!b) return a;
    const o = blank();
    o.routine.runs = lww(a.routine.runs, b.routine && b.routine.runs);
    const sa = a.routine.settings, sb = b.routine && b.routine.settings;
    o.routine.settings = !sa ? (sb || null) : !sb ? sa : ((sb.u || 0) > (sa.u || 0) ? sb : sa);
    o.answers = lww(a.answers, b.answers);
    o.bring = lww(a.bring, b.bring);
    o.prefs = lww(a.prefs, b.prefs);
    return normalize(o);
  }
  // order-independent fingerprint, so key order never causes a pointless write
  const canon = x => Array.isArray(x) ? x.map(canon) : (x && typeof x === 'object') ? Object.keys(x).sort().reduce((o, k) => (o[k] = canon(x[k]), o), {}) : x;
  const stamp = x => JSON.stringify(canon(x));

  /* ---------- GitHub ---------- */
  const ready = () => typeof SYNC !== 'undefined' && SYNC && SYNC.token && SYNC.owner && SYNC.repo;
  const path = p => `/repos/${encodeURIComponent(SYNC.owner)}/${encodeURIComponent(SYNC.repo)}/contents/${p}`;
  async function getJSON(p) {
    const r = await ghFetch(path(p));
    if (r.status === 404) return { json: null, sha: null };
    if (!r.ok) { let j = null; try { j = await r.json(); } catch (e) { } throw new Error(ghError(r, j)); }
    const j = await r.json();
    return { json: j.content ? JSON.parse(b64dec(j.content)) : null, sha: j.sha };
  }

  let timer = null, busy = false, again = false, fails = 0;
  function schedule(ms = 1500) { if (!ready()) return; clearTimeout(timer); timer = setTimeout(sync, ms); }
  async function sync() {
    if (!ready()) { st.status = 'off'; return; }
    let retry = false;
    if (busy) { again = true; return; }
    if (!navigator.onLine) { st.status = 'offline'; emit('status'); return; }
    busy = true; st.status = 'busy'; emit('status');
    const started = t0();
    try {
      for (let i = 0; i < 4; i++) {
        const { json: remote, sha } = await getJSON('life.json');
        const before = stamp(D);
        const rem = remote ? normalize(JSON.parse(JSON.stringify(remote))) : null;
        const merged = merge(D, rem);
        if (stamp(merged) !== before) { D = merged; persist(); emit('data'); }
        if (rem && stamp(rem) === stamp(D)) break;
        const body = JSON.stringify({ message: `life sync ${new Date().toISOString()}`, content: b64enc(JSON.stringify(D)), ...(sha ? { sha } : {}) });
        const p = await ghFetch(path('life.json'), { method: 'PUT', body, keepalive: body.length < 60000 });
        if (p.status === 200 || p.status === 201) break;
        if (p.status === 409 || p.status === 422) continue;
        let j = null; try { j = await p.json(); } catch (e) { }
        throw new Error(ghError(p, j));
      }
      await fetchBrief();
      st.status = 'ok'; st.error = null; st.lastSync = t0(); st.upTo = started; fails = 0;
    } catch (e) {
      st.status = navigator.onLine ? 'err' : 'offline'; st.error = e.message || String(e);
      fails++; retry = true;
    } finally {
      busy = false; persistSt(); emit('status');
      if (again) { again = false; schedule(400); }
      else if (retry) { retry = false; schedule(Math.min(60e3, 4e3 * 2 ** Math.min(fails - 1, 4))); }
    }
  }
  async function fetchBrief() {
    try {
      const { json } = await getJSON('brief/latest.json');
      if (json && (!brief.latest || stamp(json) !== stamp(brief.latest))) {
        brief.latest = json;
        if (json.id) brief.archive[json.id] = json;
        trimArchive();
        brief.fetchedAt = t0(); persistBrief(); emit('brief');
      } else { brief.fetchedAt = t0(); persistBrief(); }
      if (json && json.recent) for (const r of json.recent) if (r.id && !brief.archive[r.id]) brief.archive[r.id] = null;
      st.briefError = null;
    } catch (e) { st.briefError = e.message || String(e); }
  }
  function trimArchive() {
    const ids = Object.keys(brief.archive).sort().reverse();
    ids.slice(10).forEach(id => delete brief.archive[id]);
  }
  async function loadArchived(id) {
    if (brief.archive[id]) return brief.archive[id];
    if (!ready()) return null;
    const { json } = await getJSON(`brief/archive/${id}.json`);
    if (json) { brief.archive[id] = json; trimArchive(); persistBrief(); }
    return json;
  }

  /* ---------- public API ---------- */
  function commit(what) { persist(); emit(what || 'data'); schedule(250); }
  window.LIFE = {
    on(fn) { subs.add(fn); return () => subs.delete(fn); },
    get data() { return D; },
    get status() { return st; },
    get brief() { return brief.latest; },
    get archiveIds() { return Object.keys(brief.archive).sort().reverse(); },
    archived: id => brief.archive[id] || null,
    loadArchived,
    ready,
    sync, schedule,
    uploaded(a) { return !!(a && (a.status === 'applied' || (st.upTo && a.u < st.upTo))); },
    // routine
    runsArray() { return Object.values(D.routine.runs).filter(r => r && !r.del && r.id); },
    putRun(r) { const c = JSON.parse(JSON.stringify(r)); c.u = t0(); delete c.del; D.routine.runs[c.id] = c; commit('routine'); },
    delRun(id) { const r = D.routine.runs[id]; if (r) { D.routine.runs[id] = { id, del: true, u: t0() }; commit('routine'); } },
    routineSettings() { return D.routine.settings; },
    setRoutineSettings(s) { const c = JSON.parse(JSON.stringify(s)); c.u = t0(); D.routine.settings = c; commit('routine'); },
    // answers (check-ins, plan taps, undo, outfit picks, test prep)
    answer(id) { return D.answers[id] || null; },
    setAnswer(rec) { const c = { ...rec, status: 'new', u: t0(), ts: rec.ts || new Date().toISOString() }; delete c.result; delete c.appliedAt; D.answers[c.id] = c; commit('answers'); },
    clearAnswer(id) { if (D.answers[id]) { D.answers[id] = { id, kind: D.answers[id].kind, ref: D.answers[id].ref, value: 'cleared', status: 'new', u: t0() }; commit('answers'); } },
    // bring list ticks, per day
    bringFor(date) { return (D.bring[date] && D.bring[date].items) || {}; },
    setBring(date, items) { D.bring[date] = { items, u: t0() }; commit('bring'); },
    pref(k) { return D.prefs[k] ? D.prefs[k].v : undefined; },
    setPref(k, v) { D.prefs[k] = { v, u: t0() }; commit('prefs'); },
    // whole-file import (Settings › Import backup): merge, last write wins per record, never deletes
    importData(d) { D = merge(D, normalize(JSON.parse(JSON.stringify(d)))); commit('data'); },
    ymd,
  };

  window.addEventListener('online', () => schedule(300));
  const unsent = () => Object.values(D.answers).some(a => a && a.status === 'new' && !(st.upTo && a.u < st.upTo));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') schedule(200); else if (unsent()) { clearTimeout(timer); sync(); } });
  window.addEventListener('pagehide', () => { if (unsent()) { clearTimeout(timer); sync(); } });
  setInterval(() => { if (document.visibilityState === 'visible') schedule(0); }, 120e3);
  setTimeout(() => schedule(50), 300);
})();
