/* Kairos — Brief tab. Renders the brief the scheduled runs write to brief/latest.json,
   and records every tap (check-ins, plans, undo, outfit refresh, test prep) into life.json
   so the next run can apply it. */
(function () {
  const root = document.getElementById('brief');
  const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const P2 = n => String(n).padStart(2, '0');
  const ymdOf = d => `${d.getFullYear()}-${P2(d.getMonth() + 1)}-${P2(d.getDate())}`;
  const keyDate = k => { const [y, m, d] = String(k).split('-').map(Number); return new Date(y, m - 1, d); };
  const DOWS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], DOWL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MONS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const clockOf = t => { const d = new Date(t); let h = d.getHours(); const m = d.getMinutes(); const ap = h < 12 ? 'AM' : 'PM'; h = h % 12 || 12; return `${h}:${P2(m)} ${ap}`; };
  const hm12 = v => { if (!v) return ''; const [h, m] = String(v).split(':').map(Number); return clockOf(new Date(2000, 0, 1, h, m)); };
  const todayKey = () => ymdOf(new Date());

  const ICO = {
    alert: '<svg viewBox="0 0 24 24"><path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.2M12 17.2v.1"/></svg>',
    info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8v.1"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    cal: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
    sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></svg>',
    shirt: '<svg viewBox="0 0 24 24"><path d="M8 3.5 3.5 6.5l2 4 2-1V20h9V9.5l2 1 2-4L16 3.5a4 4 0 0 1-8 0z"/></svg>',
    bag: '<svg viewBox="0 0 24 24"><path d="M5 8h14l-1 12H6z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/></svg>',
    clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
    mail: '<svg viewBox="0 0 24 24"><rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="m3.5 7 8.5 6 8.5-6"/></svg>',
    grid: '<svg viewBox="0 0 24 24"><rect x="3.5" y="4.5" width="17" height="16" rx="2.5"/><path d="M3.5 9.5h17M9 4.5v16M14.8 4.5v16"/></svg>',
    cap: '<svg viewBox="0 0 24 24"><path d="M2.5 9.5 12 5l9.5 4.5L12 14z"/><path d="M6.5 11.5v4.5c0 1.5 2.5 3 5.5 3s5.5-1.5 5.5-3v-4.5"/></svg>',
    book: '<svg viewBox="0 0 24 24"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5"/></svg>',
    bolt: '<svg viewBox="0 0 24 24"><path d="M13 2.5 5 13.5h6l-1 8 8-11h-6z"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
    refresh: '<svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4"/></svg>',
    cup: '<svg viewBox="0 0 24 24"><path d="M5 8.5h11v5.5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16"/></svg>',
    undo: '<svg viewBox="0 0 24 24"><path d="M9 7 4 12l5 5"/><path d="M4 12h10a6 6 0 0 1 0 12"/></svg>',
    edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
  };
  const TONE_IC = { bad: ICO.alert, warn: ICO.alert, info: ICO.info, good: ICO.check };

  /* ---------- day info for Routine (late start, assembly, no school) ---------- */
  function allBriefs() { const out = []; const l = LIFE.brief; if (l) out.push(l); for (const id of LIFE.archiveIds) { const b = LIFE.archived(id); if (b && (!l || b.id !== l.id)) out.push(b); } return out; }
  window.BRIEF_DAY = function (key) {
    const hits = allBriefs().filter(b => b && b.for === key && b.dayType).sort((a, b) => String(b.generatedAt).localeCompare(String(a.generatedAt)));
    let d = hits.length ? hits[0].dayType : null;
    if (!d) { // no brief for that day yet: use the 14-day look-ahead from the newest brief that covers it
      const ahead = allBriefs().filter(b => b && b.days && b.days[key]).sort((a, b) => String(b.generatedAt).localeCompare(String(a.generatedAt)));
      if (ahead.length) d = ahead[0].days[key];
    }
    if (!d) return null;
    return { routine: d.routine || null, leaveBy: d.leaveBy || null, school: d.school !== false, label: d.label || '', hairWash: typeof d.hairWash === 'boolean' ? d.hairWash : undefined };
  };

  /* ---------- state ---------- */
  let viewId = null;           // null = latest
  const drafts = {};           // note drafts by key
  const open = {};             // which note boxes are open
  let pending = false;

  const cur = () => viewId ? (LIFE.archived(viewId) || LIFE.brief) : LIFE.brief;
  const isLatest = b => !viewId || (LIFE.brief && b && b.id === LIFE.brief.id);

  function nextApply() {
    const d = new Date(), dow = d.getDay(), m = d.getHours() * 60 + d.getMinutes();
    const info = window.BRIEF_DAY(todayKey());
    const late = info && info.routine === 'late';
    const wk = dow >= 1 && dow <= 5;
    if (wk && m < (late ? 645 : 605)) return late ? '10:45 AM' : '10:05 AM';
    if (m < 22 * 60 + 24) return 'tonight';
    return wk || dow === 0 ? 'tomorrow morning' : 'tomorrow night';
  }
  function sentNote(a) {
    if (!a || !a.note || (a.value !== 'note' && a.value !== 'move')) return '';
    return `<div class="ci-sent">${E(a.note)}</div>`;
  }
  function stateLine(a) {
    if (!a) return '';
    if (a.status === 'applied') return `<div class="ci-state ok">${E(a.result || 'Done')}</div>`;
    const v = a.value === 'note' ? 'Note sent' : a.value === 'yes' ? 'Marked done' : a.value === 'no' ? 'Marked not yet' : a.value === 'keep' ? 'Keeping it' : a.value === 'move' ? 'Move requested' : a.value === 'drop' ? 'Dropping it' : a.value === 'undo' ? 'Undo requested' : 'Saved';
    if (!LIFE.uploaded(a)) {
      const st = LIFE.status, off = !LIFE.ready() || st.status === 'off';
      const msg = off ? 'only on this phone · set up Sync' : st.status === 'offline' ? 'on your phone · uploads when you\'re online' : st.status === 'err' ? 'on your phone · upload failed, retrying' : 'uploading…';
      return `<div class="ci-state wait">${v} · ${msg}</div>`;
    }
    return `<div class="ci-state">${v} · uploaded · applies ${nextApply()}</div>`;
  }

  /* ---------- outfit drawing ---------- */
  const COLORS = {
    black: '#17171f', 'off-black': '#25242e', charcoal: '#3a3944', grey: '#8f8c99', gray: '#8f8c99', 'light grey': '#bdbbc6', 'light gray': '#bdbbc6', 'heather grey': '#a3a1ad',
    white: '#ebe9f0', cream: '#e6dcc4', beige: '#d6c8a8', taupe: '#ada18c', brown: '#6b4f3a', tan: '#c19a6b',
    navy: '#232a43', 'dark blue': '#28345a', blue: '#4a6fb0', 'light blue': '#a3c4e6', denim: '#3e5378', 'dark denim': '#2c3a55',
    green: '#5f9470', 'light green': '#a9cfa6', olive: '#6b6e45', sage: '#9cb29a', yellow: '#e6cc62', mustard: '#c9a23a',
    burgundy: '#6e2436', maroon: '#6e2436', rust: '#a4532f', red: '#b23a48', purple: '#5a4685', lavender: '#b7a2c9', pink: '#e2a9c0', orange: '#d9813f',
  };
  const col = c => { if (!c) return '#8f8c99'; const k = String(c).toLowerCase().trim(); if (COLORS[k]) return COLORS[k]; if (/^#[0-9a-f]{3,6}$/i.test(k)) return k; for (const n of Object.keys(COLORS).sort((a, b) => b.length - a.length)) if (k.includes(n)) return COLORS[n]; return '#8f8c99'; };
  const dark = hex => { const h = hex.replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map(x => x + x).join('') : h, 16); const r = n >> 16, g = (n >> 8) & 255, b = n & 255; return (0.299 * r + 0.587 * g + 0.114 * b) < 70; };
  const stroke = hex => dark(hex) ? '#6e6889' : 'rgba(0,0,0,.28)';
  const detail = hex => dark(hex) ? '#58536f' : 'rgba(0,0,0,.22)';
  function sleeveTop(x, y, f, s, d, long, extra) {
    const body = long
      ? `M${x + 18} ${y} H${x + 72} L${x + 96} ${y + 14} L${x + 104} ${y + 82} H${x + 89} L${x + 82} ${y + 40} V${y + 112} H${x + 8} V${y + 40} L${x + 1} ${y + 82} H${x - 14} L${x - 6} ${y + 14} Z`
      : `M${x + 18} ${y} H${x + 72} L${x + 98} ${y + 16} L${x + 88} ${y + 38} L${x + 80} ${y + 33} V${y + 112} H${x + 10} V${y + 33} L${x + 2} ${y + 38} L${x - 8} ${y + 16} Z`;
    return `<path d="${body}" fill="${f}" stroke="${s}" stroke-width="2" stroke-linejoin="round"/>${extra || ''}`;
  }
  function drawTop(kind, x, y, c) {
    const f = col(c), s = stroke(f), d = detail(f);
    const neck = `<path d="M${x + 30} ${y} Q${x + 45} ${y + 12} ${x + 60} ${y}" fill="none" stroke="${d}" stroke-width="2"/>`;
    switch (kind) {
      case 'henley': return sleeveTop(x, y, f, s, d, true, neck + `<path d="M${x + 45} ${y + 8} V${y + 34}" stroke="${d}" stroke-width="2"/><circle cx="${x + 45}" cy="${y + 16}" r="2" fill="${d}"/><circle cx="${x + 45}" cy="${y + 26}" r="2" fill="${d}"/>`);
      case 'quarterzip': return sleeveTop(x, y, f, s, d, true, `<path d="M${x + 28} ${y - 6} H${x + 62} L${x + 60} ${y + 8} H${x + 30} Z" fill="${f}" stroke="${s}" stroke-width="2"/><path d="M${x + 45} ${y - 6} V${y + 34}" stroke="${d}" stroke-width="2.4"/>`);
      case 'turtleneck': return sleeveTop(x, y, f, s, d, true, `<rect x="${x + 29}" y="${y - 10}" width="32" height="15" rx="5" fill="${f}" stroke="${s}" stroke-width="2"/>`);
      case 'sweater': case 'wool': return sleeveTop(x, y, f, s, d, true, neck + `<path d="M${x + 8} ${y + 104} H${x + 82} M${x - 12} ${y + 76} H${x + 2} M${x + 88} ${y + 76} H${x + 102}" stroke="${d}" stroke-width="2"/>`);
      case 'hoodie': return sleeveTop(x, y, f, s, d, true, `<path d="M${x + 22} ${y + 2} Q${x + 45} ${y - 22} ${x + 68} ${y + 2} Q${x + 45} ${y + 16} ${x + 22} ${y + 2} Z" fill="${f}" stroke="${s}" stroke-width="2"/><path d="M${x + 24} ${y + 70} H${x + 66} L${x + 72} ${y + 96} H${x + 18} Z" fill="none" stroke="${d}" stroke-width="2"/>`);
      case 'longsleeve': return sleeveTop(x, y, f, s, d, true, neck);
      default: return sleeveTop(x, y, f, s, d, false, neck);
    }
  }
  function drawOuter(kind, x, y, c) {
    const f = col(c), s = stroke(f), d = detail(f);
    const body = `M${x + 20} ${y} H${x + 74} L${x + 102} ${y + 16} L${x + 110} ${y + 98} H${x + 92} L${x + 86} ${y + 50} V${y + 126} H${x + 8} V${y + 50} L${x + 2} ${y + 98} H${x - 16} L${x - 8} ${y + 16} Z`;
    let extra = `<path d="M${x + 47} ${y + 4} V${y + 126}" stroke="${d}" stroke-width="2.2"/>`;
    if (kind === 'puffer') extra += `<path d="M${x + 8} ${y + 52} H${x + 86} M${x + 8} ${y + 78} H${x + 86} M${x + 8} ${y + 104} H${x + 86} M${x - 4} ${y + 46} H${x + 8} M${x + 86} ${y + 46} H${x + 98} M${x - 8} ${y + 72} H${x + 6} M${x + 88} ${y + 72} H${x + 104}" stroke="${d}" stroke-width="2"/><rect x="${x + 28}" y="${y - 8}" width="38" height="14" rx="7" fill="${f}" stroke="${s}" stroke-width="2"/>`;
    else if (kind === 'tech') extra += `<path d="M${x + 16} ${y + 66} L${x + 34} ${y + 58} M${x + 78} ${y + 66} L${x + 60} ${y + 58} M${x + 8} ${y + 120} H${x + 86}" stroke="${d}" stroke-width="2"/><path d="M${x + 30} ${y - 6} H${x + 64} L${x + 62} ${y + 6} H${x + 32} Z" fill="${f}" stroke="${s}" stroke-width="2"/>`;
    else if (kind === 'zip' || kind === 'zipup') extra += `<path d="M${x + 24} ${y + 2} Q${x + 47} ${y - 22} ${x + 70} ${y + 2}" fill="${f}" stroke="${s}" stroke-width="2"/><path d="M${x + 18} ${y + 84} L${x + 30} ${y + 104} M${x + 76} ${y + 84} L${x + 64} ${y + 104}" stroke="${d}" stroke-width="2"/>`;
    return `<path d="${body}" fill="${f}" stroke="${s}" stroke-width="2" stroke-linejoin="round"/>${extra}`;
  }
  function drawBottom(kind, x, y, c) {
    const f = col(c), s = stroke(f), d = detail(f);
    if (kind === 'sweats') return `<path d="M${x + 2} ${y} H${x + 58} L${x + 62} ${y + 136} H${x + 36} L${x + 30} ${y + 40} L${x + 24} ${y + 136} H${x - 2} Z" fill="${f}" stroke="${s}" stroke-width="2" stroke-linejoin="round"/><path d="M${x + 2} ${y + 10} H${x + 58} M${x - 2} ${y + 128} H${x + 24} M${x + 36} ${y + 128} H${x + 62}" stroke="${d}" stroke-width="2"/><path d="M${x + 26} ${y + 4} l2 10 M${x + 34} ${y + 4} l-2 10" stroke="${d}" stroke-width="1.6"/>`;
    if (kind === 'cargos') return `<path d="M${x} ${y} H${x + 60} L${x + 66} ${y + 140} H${x + 38} L${x + 30} ${y + 38} L${x + 22} ${y + 140} H${x - 6} Z" fill="${f}" stroke="${s}" stroke-width="2" stroke-linejoin="round"/><rect x="${x - 2}" y="${y + 62}" width="16" height="22" rx="2" fill="none" stroke="${d}" stroke-width="2"/><rect x="${x + 46}" y="${y + 62}" width="16" height="22" rx="2" fill="none" stroke="${d}" stroke-width="2"/>`;
    return `<path d="M${x + 2} ${y} H${x + 58} L${x + 61} ${y + 140} H${x + 37} L${x + 30} ${y + 38} L${x + 23} ${y + 140} H${x - 1} Z" fill="${f}" stroke="${s}" stroke-width="2" stroke-linejoin="round"/><path d="M${x + 2} ${y + 8} H${x + 58} M${x + 8} ${y + 8} Q${x + 12} ${y + 22} ${x + 22} ${y + 22} M${x + 52} ${y + 8} Q${x + 48} ${y + 22} ${x + 38} ${y + 22} M${x + 30} ${y + 8} V${y + 34}" fill="none" stroke="${d}" stroke-width="1.8"/>`;
  }
  function drawShoes(kind, x, y, c) {
    const f = col(c), s = stroke(f);
    const one = dx => kind === 'clog'
      ? `<path d="M${x + dx} ${y + 22} Q${x + dx} ${y + 2} ${x + dx + 22} ${y + 2} H${x + dx + 40} Q${x + dx + 58} ${y + 4} ${x + dx + 58} ${y + 22} Z" fill="${f}" stroke="${s}" stroke-width="2"/><path d="M${x + dx + 18} ${y + 3} V${y + 14} M${x + dx + 12} ${y + 9} H${x + dx + 24}" stroke="#c5a46a" stroke-width="2"/><rect x="${x + dx - 2}" y="${y + 22}" width="62" height="6" rx="3" fill="#2a2420"/>`
      : `<path d="M${x + dx} ${y + 22} Q${x + dx + 2} ${y + 6} ${x + dx + 16} ${y + 5} L${x + dx + 30} ${y} Q${x + dx + 40} ${y + 8} ${x + dx + 52} ${y + 10} Q${x + dx + 62} ${y + 12} ${x + dx + 62} ${y + 22} Z" fill="${f}" stroke="${s}" stroke-width="2"/><path d="M${x + dx + 26} ${y + 6} l6 14 M${x + dx + 32} ${y + 4} l6 15 M${x + dx + 38} ${y + 6} l6 14" stroke="#f2f1f5" stroke-width="2"/><rect x="${x + dx - 1}" y="${y + 21}" width="64" height="6" rx="3" fill="#ece9e2"/>`;
    return one(0) + one(70);
  }
  function drawTank(x, y, c) {
    const f = col(c), s = stroke(f);
    return `<path d="M${x + 8} ${y} H${x + 16} Q${x + 19} ${y + 14} ${x + 27} ${y + 14} Q${x + 35} ${y + 14} ${x + 38} ${y} H${x + 46} V${y + 42} H${x} V${y} Z" fill="${f}" stroke="${s}" stroke-width="2"/>`;
  }
  function outfitSVG(o) {
    const L = o.layers || [];
    const get = slot => L.find(p => p.slot === slot);
    const outer = get('outer'), top = get('top'), base = get('base'), bottom = get('bottom'), shoes = get('shoes');
    let s = `<svg viewBox="0 0 360 210" role="img" aria-label="${E(L.map(p => [p.color, p.piece].filter(Boolean).join(' ')).join(', '))}">`;
    if (outer) s += drawOuter(outer.kind, 30, 22, outer.color);
    if (top) s += drawTop(top.kind, outer ? 168 : 60, 24, top.color);
    if (base) s += drawTank(outer ? 190 : 82, 158, base.color);
    if (bottom) s += drawBottom(bottom.kind, 280, 20, bottom.color);
    if (shoes) s += drawShoes(shoes.kind, outer ? 22 : 150, 170, shoes.color);
    return s + '</svg>';
  }

  /* ---------- caffeine (from Dose) ---------- */
  function caffeineCard() {
    try {
      if (typeof S === 'undefined' || !S) return '';
      const t = dayKey(Date.now()); const y = addDays(t, -1);
      const yv = dayVal(y).mg, tv = dayVal(t).mg;
      const ro = runOut();
      const lim = S.settings.limit;
      let stock = '';
      if (ro && ro.left != null) {
        const when = ro.date ? new Date(ro.date) : null;
        stock = `<div class="b-item ${ro.days != null && ro.days < 10 ? 'tone-warn' : ''}"><span class="ic">${ICO.bolt}</span><div><b>${ro.left} pills left</b><p>${when ? `At your pace they run out around <span style="color:var(--text);font-weight:700">${MONS[when.getMonth()]} ${when.getDate()}</span>.${ro.days < 10 ? ' Reorder this week.' : ''}` : 'Not enough recent data for a run-out date yet.'}</p></div></div>`;
      }
      return `<div class="b-card" style="--c:var(--peach)"><div class="b-t"><h2>${ICO.cup}Caffeine</h2><button class="b-btn sm" data-b="go-caffeine">Open</button></div>
        <div class="tl"><span class="tm">Yest.</span><span><b class="num">${Math.round(yv)} mg</b> <span class="s">of your ${lim} mg limit</span></span>
        <span class="tm">Today</span><span><b class="num">${Math.round(tv)} mg</b> <span class="s">so far</span></span></div>${stock}</div>`;
    } catch (e) { return ''; }
  }


  // wide windows get three columns; resizing the window re-lays the brief out live
  const WIDE = matchMedia('(min-width:1400px)');
  WIDE.addEventListener('change', () => render());

  /* ---------- landing title + daily quote ---------- */
  // Short lines from writers who've been dead a long time. One per day, same all day, rotates by date.
  const QUOTES = [
    ['Know the right moment.', 'Pittacus of Mytilene'],
    ['It is not that we have a short time to live, but that we waste a lot of it.', 'Seneca'],
    ['Waste no more time arguing about what a good man should be. Be one.', 'Marcus Aurelius'],
    ['Well begun is half done.', 'Aristotle'],
    ['Lost time is never found again.', 'Benjamin Franklin'],
    ['First say to yourself what you would be; and then do what you have to do.', 'Epictetus'],
    ['The journey of a thousand miles begins with a single step.', 'Lao Tzu'],
    ['Seize the day, trusting as little as possible in tomorrow.', 'Horace'],
    ['Do what you can, with what you have, where you are.', 'Theodore Roosevelt'],
    ['We suffer more often in imagination than in reality.', 'Seneca'],
    ['The impediment to action advances action. What stands in the way becomes the way.', 'Marcus Aurelius'],
    ['Knowing is not enough; we must apply. Willing is not enough; we must do.', 'Goethe'],
    ['No great thing is created suddenly.', 'Epictetus'],
    ['Well done is better than well said.', 'Benjamin Franklin'],
    ['The beginning is the most important part of the work.', 'Plato'],
    ['Fall seven times, stand up eight.', 'Japanese proverb'],
    ['While we are postponing, life speeds by.', 'Seneca'],
    ['Confine yourself to the present.', 'Marcus Aurelius'],
    ['Dare to be wise. Begin.', 'Horace'],
    ['The best way out is always through.', 'Robert Frost'],
    ['How long are you going to wait before you demand the best for yourself?', 'Epictetus'],
    ['Dripping water hollows out stone.', 'Ovid'],
    ['One today is worth two tomorrows.', 'Benjamin Franklin'],
    ['Character is destiny.', 'Heraclitus'],
    ['I am not afraid of storms, for I am learning how to sail my ship.', 'Louisa May Alcott'],
    ['Begin at once to live, and count each separate day as a separate life.', 'Seneca'],
    ['Be not afraid of growing slowly; be afraid only of standing still.', 'Chinese proverb'],
    ['Our doubts are traitors, and make us lose the good we oft might win by fearing to attempt.', 'Shakespeare'],
    ['Time is the most valuable thing a man can spend.', 'Theophrastus'],
    ['The soul becomes dyed with the colour of its thoughts.', 'Marcus Aurelius'],
    ['Diligence is the mother of good luck.', 'Benjamin Franklin'],
    ['A smooth sea never made a skilled sailor.', 'English proverb'],
    ['Every man is the architect of his own fortune.', 'Appius Claudius'],
    ['Associate with people who are likely to improve you.', 'Seneca'],
    ['Have patience with all things, but first of all with yourself.', 'Francis de Sales'],
    ['Arise, awake, and stop not till the goal is reached.', 'Swami Vivekananda'],
    ['Do every act of your life as though it were the very last act of your life.', 'Marcus Aurelius'],
    ['Genius is one per cent inspiration and ninety-nine per cent perspiration.', 'Thomas Edison'],
    ['Never leave that till tomorrow which you can do today.', 'Benjamin Franklin'],
    ['Fortune favours the bold.', 'Latin proverb'],
    ['Hope is a good breakfast, but it is a bad supper.', 'Francis Bacon'],
    ['Very little is needed to make a happy life.', 'Marcus Aurelius'],
    ['Act well your part; there all the honour lies.', 'Alexander Pope'],
    ['To be prepared is half the victory.', 'Cervantes'],
    ['As is a tale, so is life: not how long it is, but how good it is, is what matters.', 'Seneca'],
    ['Things do not change; we change.', 'Henry David Thoreau'],
    ['We are what we repeatedly do. Excellence, then, is not an act, but a habit.', 'Will Durant'],
    ['He conquers who endures.', 'Persius'],
    ['If it is not right, do not do it; if it is not true, do not say it.', 'Marcus Aurelius'],
    ['Rest is not idleness.', 'John Lubbock'],
    ['Do you love life? Then do not squander time, for that is the stuff life is made of.', 'Benjamin Franklin'],
    ['Nothing will come of nothing.', 'Shakespeare'],
  ];
  function quoteToday(b) {
    const tk = todayKey();
    if (b && b.quote && b.quote.text && b.for === tk) return [b.quote.text, b.quote.by || ''];
    const [y, m, d] = tk.split('-').map(Number);
    const day = Math.floor(Date.UTC(y, m - 1, d) / 864e5);
    return QUOTES[((day * 5) % QUOTES.length + QUOTES.length) % QUOTES.length];
  }
  // keep the last "· part" (usually a date) on one line
  function keepTail(t) { return E(t).replace(/ · /g, '&nbsp;· ').replace(/\b([A-Z][a-z]{2}) (\d{1,2})\b/g, '$1&nbsp;$2'); }
  function landHTML(b) {
    const [q, by] = quoteToday(b);
    return `<header class="k-land b-full"><div class="k-mark"><div class="k-word">Kairos</div><div class="k-greek"><span lang="el">καιρός</span> · the right moment</div></div>
      <div class="k-rule"><i></i></div>
      <figure class="k-quote"><blockquote>${E(q)}</blockquote>${by ? `<figcaption>${E(by)}</figcaption>` : ''}</figure></header>`;
  }

  /* ---------- sections ---------- */
  function headHTML(b) {
    const dt = b.dayType || {};
    const d = keyDate(b.for);
    const pills = [];
    if (dt.cycle) pills.push(`<span class="b-pill acc">Day ${E(dt.cycle)}</span>`);
    if (dt.label) pills.push(`<span class="b-pill">${E(dt.label)}</span>`);
    if (dt.leaveBy && dt.school !== false) pills.push(`<span class="b-pill">Leave by <b class="num">${E(hm12(dt.leaveBy))}</b></span>`);
    if (b.kind === 'evening') pills.unshift(`<span class="b-pill warn">Tomorrow's preview</span>`);
    return `<div class="b-head b-full"><h1>${E(b.greeting || (b.kind === 'evening' ? 'Tomorrow at a glance' : 'Morning, Sean.'))}</h1>
      <div class="b-small">${b.kind === 'evening' ? 'For ' : ''}${DOWL[d.getDay()]}, ${MONS[d.getMonth()]} ${d.getDate()}</div>
      <div class="b-meta">${pills.join('')}</div></div>`;
  }
  function doneHTML(d, extra) {
    const stats = d.dl
      ? `<div><b>${E(d.out)}</b><small>Out the door</small></div><div><b class="${d.ok ? 'good' : 'bad'}">${E(d.lateText)}</b><small>vs leave-by</small></div><div><b class="acc">+${E(d.xp)}</b><small>XP</small></div>`
      : `<div><b>${E(d.total)}</b><small>Took</small></div><div><b class="${d.ok ? 'good' : 'bad'}">${E(d.vsPar)}</b><small>vs par</small></div><div><b class="acc">+${E(d.xp)}</b><small>XP</small></div>`;
    return `<div class="b-card hl"><div class="b-hero"><div class="k">${E(d.label)} routine done${d.hairWash ? ' · hair wash' : ''}</div><div class="big num">${E(d.dl ? d.total : d.out)}</div>
      <div class="why">${d.dl ? 'Total time' : 'Finished at'}${d.golds ? ` · ${d.golds} new best split${d.golds > 1 ? 's' : ''}` : ''}</div></div>
      <div class="b-done">${stats}</div><p class="b-leak">${d.leak}</p>${extra || ''}
      <button class="b-btn block" data-b="open-run" data-id="${E(d.id)}">See splits</button></div>`;
  }
  const planBox = (r, base) => {
    if (!(window.RC && RC.plan)) return '';
    const d = new Date(base), t = new Date(), k = x => x.toDateString(), tm = new Date(t); tm.setDate(t.getDate() + 1);
    const label = k(d) === k(t) ? 'Plan this morning' : k(d) === k(tm) ? 'Plan tomorrow morning' : 'Plan ' + d.toLocaleDateString([], { weekday: 'long' }) + ' morning';
    return `<div class="b-plan"><div class="k">${label}</div>${RC.plan(r, base, true)}</div>`;
  };
  function heroHTML(b) {
    if (!window.RC) return '';
    const dt = b.dayType || {};
    const r = dt.routine || (dt.school === false ? 'free' : 'morning');
    const base = keyDate(b.for).getTime() + 12 * 3600e3;
    if (b.kind === 'evening') {
      const nd = RC.lastDone('night');
      if (nd) {
        let alarm = '';
        if (dt.school !== false && dt.leaveBy) { const sb = RC.startBy(r, base); if (sb) alarm = `<p class="b-leak">Tomorrow: alarm <b>${E(clockOf(sb.at - 5 * 60e3))}</b> · start by <b>${E(clockOf(sb.at))}</b> to leave at ${E(hm12(dt.leaveBy))}.</p>`; }
        else alarm = '<p class="b-leak">No school tomorrow, so no alarm needed.</p>';
        return doneHTML(nd, alarm + (dt.school !== false && dt.leaveBy ? planBox(r, base) : ''));
      }
      if (dt.school === false || !dt.leaveBy) return `<div class="b-card" style="--c:var(--lavender)"><div class="b-t"><h2>${ICO.clock}Tomorrow morning</h2></div><p class="b-muted">No school tomorrow, so no alarm needed. Your routine opens to No rush.</p><button class="b-btn vio block" data-b="night">${ICO.play}Start night routine</button></div>`;
      const sb = RC.startBy(r, base);
      if (!sb) return '';
      return `<div class="b-card hl"><div class="b-hero"><div><div class="k">Alarm for</div><div class="big num">${E(clockOf(sb.at - 5 * 60e3))}</div></div>
        <div class="why">Start by <b>${E(clockOf(sb.at))}</b>, leave ${E(clockOf(sb.L))}.${dt.hairWash ? ' Hair wash tonight, so the shower runs longer.' : ''}</div></div>
        ${planBox(r, base)}
        <button class="b-btn vio block" data-b="night">${ICO.play}Start night routine</button></div>`;
    }
    if (!isLatest(b) || b.for !== todayKey()) return '';
    const md = RC.lastDone('morning');
    if (md) return doneHTML(md);
    if (dt.school === false || r === 'free') {
      const ty = RC.typical('free');
      return `<div class="b-card hl"><div class="b-hero"><div><div class="k">No rush today</div><div class="big num">~${ty ? Math.round(ty.ms / 60000) : 30} min</div></div><div class="why">No deadline. Every split still counts toward your bests.</div></div>
        <button class="b-btn pri block" data-b="start" data-r="free">${ICO.play}Start no-rush run</button></div>`;
    }
    const sb = RC.startBy(r, Date.now());
    if (!sb) return '';
    const late = Date.now() > sb.at;
    return `<div class="b-card hl"><div class="b-hero"><div><div class="k">Start by</div><div class="big num">${E(clockOf(sb.at))}</div></div>
      <div class="why">${late ? '<b style="color:var(--red)">Behind already.</b> Skip the optional step. ' : ''}${E(sb.basis)}</div></div>
      ${planBox(r, Date.now())}
      <button class="b-btn pri block" data-b="start" data-r="${E(r)}">${ICO.play}Start ${E(RC.label(r).toLowerCase())} routine</button>
      ${b.routineNote ? `<p class="b-small">${E(b.routineNote)}</p>` : ''}</div>`;
  }
  function headsHTML(b) {
    const h = b.headsUp || []; if (!h.length) return '';
    return `<div class="b-card" style="--c:var(--yellow)"><div class="b-t"><h2>${ICO.alert}Heads up</h2></div><div class="b-list">${h.map(x => `<div class="b-item tone-${E(x.tone || 'info')}"><span class="ic">${TONE_IC[x.tone] || ICO.info}</span><div><b>${E(x.title)}</b>${x.body ? `<p>${E(x.body)}</p>` : ''}</div></div>`).join('')}</div></div>`;
  }
  function checkinsHTML(b) {
    const c = b.checkins || []; if (!c.length) return '';
    return `<div class="b-card" style="--c:var(--green)"><div class="b-t"><h2>${ICO.check}Check-ins</h2><span class="side">Did you do these?</span></div><div class="b-list">${c.map(x => {
      const id = 'ci-' + x.id, a = LIFE.answer(id), v = a && a.value;
      const showNote = open[id] === true;
      return `<div class="ci"><div><b>${E(x.title)}</b>${x.detail ? `<p>${E(x.detail)}</p>` : ''}</div>
        <div class="ci-btns">
          <button class="b-btn sm yes ${v === 'yes' ? 'on' : ''}" data-b="ci" data-id="${E(id)}" data-ref="${E(x.id)}" data-v="yes">Yes, done</button>
          <button class="b-btn sm no ${v === 'no' ? 'on' : ''}" data-b="ci" data-id="${E(id)}" data-ref="${E(x.id)}" data-v="no">Not yet</button>
          <button class="b-btn sm note ${v === 'note' || open[id] ? 'on' : ''}" data-b="ci-note" data-id="${E(id)}">${ICO.edit}Note</button></div>
        ${showNote ? `<div class="ci-note"><input class="b-input" data-draft="${E(id)}" placeholder="e.g. it got moved to Dec 12" value="${E(drafts[id] ?? (a && a.note) ?? '')}"><button class="b-btn sm pri" data-b="ci-send" data-id="${E(id)}" data-ref="${E(x.id)}">Send</button></div>` : ''}
        ${showNote ? '' : sentNote(a)}${stateLine(a)}</div>`;
    }).join('')}</div></div>`;
  }
  function weatherHTML(b) {
    const w = b.weather; if (!w) return '';
    const days = (w.days || []).slice(0, 7);
    return `<div class="b-card" style="--c:var(--sky)"><div class="b-t"><h2>${ICO.sun}Weather</h2><span class="side">${E(w.place || 'North York')}</span></div>
      <div class="wx-now"><div><div class="t num">${E(w.hi ?? w.now)}°</div><div class="c">Low ${E(w.lo)}° · ${E(w.cond || '')}</div></div>
      ${w.precip != null ? `<span class="b-pill ${w.precip >= 50 ? 'warn' : ''}">${w.precip >= 50 ? 'Rain likely' : 'Dry'} · ${E(w.precip)}%</span>` : ''}</div>
      ${days.length ? `<div class="wx-days">${days.map((d, i) => `<div class="wx-d ${i === 0 ? 'today' : ''} ${d.precip >= 40 ? (d.type === 'snow' ? 'snow' : 'rain') : ''}"><div class="dn">${E(d.d)}</div><div class="hi">${E(d.hi)}°</div><div class="lo">${d.precip >= 40 ? (d.type === 'snow' ? 'snow' : E(d.precip) + '%') : E(d.lo) + '°'}</div></div>`).join('')}</div>` : ''}
      ${w.summary ? `<p class="b-muted">${E(w.summary)}</p>` : ''}</div>`;
  }
  function outfitHTML(b) {
    const os = (b.outfits || []).filter(o => o && o.layers && o.layers.length); if (!os.length) return '';
    let i = Number(LIFE.pref('outfit:' + b.id) || 0); if (!(i >= 0 && i < os.length)) i = 0;
    const o = os[i];
    return `<div class="b-card" style="--c:var(--pink)"><div class="b-t"><h2>${ICO.shirt}${b.kind === 'evening' ? 'Wear tomorrow' : 'Wear today'}</h2><span class="side">${i + 1} of ${os.length}</span></div>
      <div class="of-art">${outfitSVG(o)}</div>
      <div class="of-pieces">${o.layers.map(p => `<span><i style="background:${col(p.color)}"></i>${E([p.color, p.piece].filter(Boolean).join(' '))}</span>`).join('')}</div>
      ${o.why ? `<p class="b-muted">${E(o.why)}</p>` : ''}
      ${os.length > 1 ? `<div class="of-foot"><span class="b-small">Not feeling it? Get another that still works with the weather.</span><button class="b-btn sm" data-b="outfit" data-n="${os.length}">${ICO.refresh}Refresh</button></div>` : ''}</div>`;
  }
  const BASE = ['Computer', 'Tablet', 'Pencil case', 'Water bottle', 'Phone', 'Earbuds', 'Chapstick', 'Keys'];
  function bringHTML(b) {
    const br = b.bring || {}; if (b.dayType && b.dayType.school === false && !(br.extra || []).length && !br.base) return '';
    const items = (br.base || BASE).map(l => ({ label: l })).concat((br.extra || []).map(x => typeof x === 'string' ? { label: x } : x));
    const ticks = LIFE.bringFor(b.for), n = items.filter(x => ticks[x.label]).length;
    const eve = b.kind === 'evening';
    return `<div class="b-card" style="--c:var(--teal)"><div class="b-t"><h2>${ICO.bag}${eve ? 'Bring tomorrow' : 'Bring'}</h2><span class="side num" style="color:${!eve && n === items.length ? 'var(--green)' : ''}">${eve ? 'Pack in the morning' : `${n}/${items.length} packed`}</span></div>
      <div class="br-grid">${items.map(x => eve
        ? `<div class="br view"><span class="bx dot"></span><span>${E(x.label)}${x.why ? `<small>${E(x.why)}</small>` : ''}</span></div>`
        : `<button class="br ${ticks[x.label] ? 'on' : ''}" data-b="bring" data-l="${E(x.label)}"><span class="bx">${ICO.check}</span><span>${E(x.label)}${x.why ? `<small>${E(x.why)}</small>` : ''}</span></button>`).join('')}</div></div>`;
  }
  function todayHTML(b) {
    const t = b.today || []; if (!t.length) return '';
    return `<div class="b-card" style="--c:var(--blue)"><div class="b-t"><h2>${ICO.clock}${b.kind === 'evening' ? 'Tomorrow' : 'Today'}</h2></div>
      <div class="tl">${t.map(x => `<span class="tm">${E(x.time || '')}</span><span><b class="${x.tone ? 'tone-' + E(x.tone) : ''}">${E(x.title)}</b>${x.sub ? ` <span class="s">· ${E(x.sub)}</span>` : ''}</span>`).join('')}</div></div>`;
  }
  function tonightHTML(b) {
    const t = b.tonight || []; if (!t.length) return '';
    return `<div class="b-card" style="--c:var(--mauve)"><div class="b-t"><h2>${ICO.check}Do tonight</h2></div><div class="b-list">${t.map(x => `<div class="b-item tone-${E(x.tone || 'info')}"><span class="ic">${TONE_IC[x.tone] || ICO.info}</span><div><b>${E(x.title)}</b>${x.body ? `<p>${E(x.body)}</p>` : ''}</div></div>`).join('')}</div></div>`;
  }
  function undoBtn(undoId) {
    if (!undoId) return '';
    const a = LIFE.answer('un-' + undoId);
    if (a && a.value === 'undo') return `<span class="ci-state ${a.status === 'applied' ? 'ok' : ''}">${a.status === 'applied' ? E(a.result || 'Undone') : 'Undo at ' + nextApply()}</span>`;
    return `<button class="b-btn sm" data-b="undo" data-ref="${E(undoId)}">${ICO.undo}Undo</button>`;
  }
  function inboxHTML(b) {
    const ib = b.inbox; if (!ib) return '';
    const sec = (cls, title, list) => list && list.length ? `<div class="ib-h ${cls}">${title}</div><div class="ib">${list.map(x => `<div>${x.url ? `<a href="${E(x.url)}" target="_blank" rel="noopener">` : ''}<b>${E(x.title)}</b>${x.body ? ` · <span style="color:var(--sub0)">${E(x.body)}</span>` : ''}${x.url ? '</a>' : ''}</div>`).join('')}</div>` : '';
    const cleaned = ib.cleaned && ib.cleaned.length ? `<div class="ib-h done">What I cleaned up</div><div class="ib">${ib.cleaned.map(x => `<div class="row ${LIFE.answer('un-' + x.undoId) ? '' : ''}"><span>${E(x.text)}</span>${undoBtn(x.undoId)}</div>`).join('')}</div>` : '';
    return `<div class="b-card" style="--c:var(--sapphire)"><div class="b-t"><h2>${ICO.mail}Inbox</h2><span class="side">${E(ib.summary || '')}</span></div>
      ${sec('todo', 'To do', ib.todo)}${sec('know', 'Good to know', ib.know)}${cleaned}
      ${!(ib.todo || []).length && !(ib.know || []).length && !(ib.cleaned || []).length ? '<p class="b-muted">Nothing new that matters.</p>' : ''}</div>`;
  }
  function changesHTML(b) {
    const c = b.changes || []; if (!c.length) return '';
    return `<div class="b-card" style="--c:var(--flamingo)"><div class="b-t"><h2>${ICO.cal}Changes I made</h2></div><div class="ib">${c.map(x => `<div class="row"><span>${E(x.text)}</span>${undoBtn(x.undoId)}</div>`).join('')}</div></div>`;
  }
  function next14HTML(b) {
    const n = b.next14 || [], t = b.tentative || [];
    if (!n.length && !t.length) return '';
    const plans = t.map(x => {
      const id = 'pl-' + x.id, a = LIFE.answer(id), v = a && a.value;
      return `<div class="pl"><div><b>${E(x.title)}</b><p>${E(x.when || '')}${x.why ? ' · ' + E(x.why) : ''}</p></div>
        <div class="ci-btns">${['keep', 'move', 'drop'].map(k => `<button class="b-btn sm ${k} ${v === k ? 'on' : ''}" data-b="${k === 'move' ? 'pl-move' : 'pl'}" data-id="${E(id)}" data-ref="${E(x.id)}" data-v="${k}">${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}</div>
        ${open[id] === true ? `<div class="ci-note"><input class="b-input" data-draft="${E(id)}" placeholder="Move to when? e.g. Wed 7pm" value="${E(drafts[id] ?? (a && a.note) ?? '')}"><button class="b-btn sm pri" data-b="pl-send" data-id="${E(id)}" data-ref="${E(x.id)}">Send</button></div>` : ''}
        ${open[id] === true ? '' : sentNote(a)}${stateLine(a)}</div>`;
    }).join('');
    return `<div class="b-card" style="--c:var(--lavender)"><div class="b-t"><h2>${ICO.grid}Next 14 days</h2></div>
      ${n.length ? `<div class="n14">${n.map(d => `<div class="d"><span class="dl">${E(d.label)}</span><div>${(d.items || []).map(i => `<div class="it ${i.tone ? 'tone-' + E(i.tone) : ''}">${E(i.title)}</div>`).join('')}</div></div>`).join('')}</div>` : ''}
      ${t.length ? `<div class="ib-h know" style="color:var(--mauve)">Tentative · tap to change</div><div class="b-list">${plans}</div>` : ''}</div>`;
  }
  function uniHTML(b) {
    const u = b.uni; if (!u || !(u.countdowns || []).length) return '';
    return `<div class="b-card" style="--c:var(--maroon)"><div class="b-t"><h2>${ICO.cap}Uni watch</h2></div>
      <div class="uni">${u.countdowns.map(c => `<div class="tone-${E(c.tone || 'info')}"><div class="n num">${E(c.days)}d</div><div class="l">${keepTail(c.label)}</div></div>`).join('')}</div>
      ${u.note ? `<p class="b-muted">${E(u.note)}</p>` : ''}</div>`;
  }
  function testPrepHTML(b) {
    const t = b.testPrep || []; if (!t.length) return '';
    return t.map(x => {
      const id = 'tp-' + x.id, a = LIFE.answer(id);
      return `<div class="b-card" style="--c:var(--red)"><div class="b-t"><h2>${ICO.book}Test prep</h2><span class="side">${E(x.dateLabel || x.date || '')}</span></div>
        <div><b style="font-size:16px">${E(x.course)} · ${E(x.assessment)}</b>${x.scope ? `<p class="b-muted" style="margin-top:4px">Scope from your calendar: ${E(x.scope)}</p>` : ''}</div>
        <textarea class="b-input" data-draft="${E(id)}" placeholder="Anything to add? e.g. also make an identities-only sheet, skip 4.3">${E(drafts[id] ?? (a && a.note) ?? '')}</textarea>
        <button class="b-btn pri block" data-b="tp" data-id="${E(id)}" data-ref="${E(x.id)}">${ICO.play}Start test prep</button>
        <p class="b-small">Copies the message and opens your class project. Paste, send, and put your phone away.${a && a.value === 'started' ? ' · Started ' + E(new Date(a.ts).toLocaleDateString([], { month: 'short', day: 'numeric' })) : ''}</p>
        <div id="tp-fallback-${E(x.id)}"></div></div>`;
    }).join('');
  }
  function aheadHTML(b) {
    const g = b.getAhead; if (!g || !g.body) return '';
    return `<div class="b-card" style="--c:var(--peach)"><div class="b-t"><h2>${ICO.bolt}Get ahead</h2></div>${g.title ? `<b style="font-size:15.5px">${E(g.title)}</b>` : ''}<p class="b-muted">${E(g.body)}</p></div>`;
  }
  function histHTML() {
    const ids = LIFE.archiveIds; if (ids.length < 2) return '';
    const lab = id => { const m = /^(\d{4}-\d{2}-\d{2})-(am|pm|wk)$/.exec(id); if (!m) return id; const d = keyDate(m[1]); return `${DOWS[d.getDay()]} ${m[2] === 'pm' ? 'evening' : 'morning'}`; };
    const curId = (cur() || {}).id;
    return `<div class="b-hist b-full">${ids.slice(0, 8).map(id => `<button class="${id === curId ? 'on' : ''}" data-b="hist" data-id="${E(id)}">${E(lab(id))}</button>`).join('')}</div>`;
  }
  function statusHTML(b) {
    const st = LIFE.status, out = [];
    if (!LIFE.ready()) out.push(`<div class="b-stale b-full">Sync isn't set up on this device, so briefs can't arrive. <button class="b-btn sm" data-b="sync-setup">Set up</button></div>`);
    else if (st.status === 'err' && st.error) out.push(`<div class="b-stale b-full">Couldn't sync: ${E(st.error)}</div>`);
    if (b && isLatest(b)) {
      const now = new Date(), tk = todayKey(), h = now.getHours() + now.getMinutes() / 60;
      const expectMorning = (now.getDay() >= 1 && now.getDay() <= 5) ? 9.1 : 10.1;
      const expAt = new Date(now); expAt.setHours(Math.floor(expectMorning), Math.round((expectMorning % 1) * 60), 0, 0);
      const freshEnough = b.generatedAt && Date.parse(b.generatedAt) >= expAt.getTime();
      const hasToday = allBriefs().some(x => x.for === tk && x.kind !== 'evening');
      if (!hasToday && !freshEnough && h >= expectMorning && h < 22.5) out.push(`<div class="b-stale b-full">Today's brief hasn't arrived yet. Showing the latest one I have${b.generatedAt ? ' (' + E(new Date(b.generatedAt).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })) + ')' : ''}. If this sticks, a connection may need reconnecting.</div>`);
    }
    return out.join('');
  }

  /* ---------- render ---------- */
  function render() {
    const ae = document.activeElement;
    if (ae && root.contains(ae) && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA')) { pending = true; return; }
    pending = false;
    const b = cur();
    if (!b) {
      root.innerHTML = `${landHTML(null)}${statusHTML(null)}<div class="b-head b-full"><h1>Your brief lands here</h1><div class="b-small">${E(DOWL[new Date().getDay()])}</div></div>
        <div class="b-empty b-full"><b>No brief yet.</b> Every weekday at 8:50 AM (and on weekends a little later) a fresh one arrives with your day, weather, outfit, inbox and the next two weeks. Every night around 10:30 you get tomorrow's preview here too.</div>${caffeineCard()}`;
      return;
    }
    root.innerHTML = `${landHTML(b)}${statusHTML(b)}${histHTML()}${headHTML(b)}
      ${WIDE.matches
        ? `<div class="b-col">${heroHTML(b)}${headsHTML(b)}${checkinsHTML(b)}${tonightHTML(b)}</div>
           <div class="b-col">${todayHTML(b)}${weatherHTML(b)}${outfitHTML(b)}${bringHTML(b)}</div>
           <div class="b-col">${testPrepHTML(b)}${inboxHTML(b)}${changesHTML(b)}${next14HTML(b)}${uniHTML(b)}${aheadHTML(b)}${caffeineCard()}</div>`
        : `<div class="b-col">${heroHTML(b)}${headsHTML(b)}${checkinsHTML(b)}${tonightHTML(b)}${weatherHTML(b)}${outfitHTML(b)}${bringHTML(b)}</div>
           <div class="b-col">${todayHTML(b)}${testPrepHTML(b)}${inboxHTML(b)}${changesHTML(b)}${next14HTML(b)}${uniHTML(b)}${aheadHTML(b)}${caffeineCard()}</div>`}
      <div class="b-foot b-full">${b.generatedAt ? 'Updated ' + E(new Date(b.generatedAt).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })) + ' · ' : ''}Saved on this phone, works offline</div>`;
  }

  /* ---------- actions ---------- */
  function promptFor(x, note) {
    const lines = [`Help me prep for my ${x.course} ${x.assessment}${x.dateLabel ? ' on ' + x.dateLabel : x.date ? ' on ' + x.date : ''}.`];
    if (x.scope) lines.push(`Scope from my calendar: ${x.scope}.`);
    if (note) lines.push(`Also: ${note}`);
    lines.push('Run my full test-prep loop. I started this from my phone and might be away: if you have questions, send me a notification and wait up to 30 minutes, then go with your best reading, say which one at the top, and build everything. Notify me when it\'s done.');
    return lines.join('\n');
  }
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { }
    try { const t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); const ok = document.execCommand('copy'); t.remove(); return ok; } catch (e) { return false; }
  }
  root.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.draft; if (k) drafts[k] = e.target.value; });
  root.addEventListener('focusout', () => setTimeout(() => { if (pending) render(); }, 50));
  root.addEventListener('click', async e => {
    const a = e.target.closest('[data-b]'); if (!a) return;
    const k = a.dataset.b, id = a.dataset.id, ref = a.dataset.ref;
    const b = cur();
    switch (k) {
      case 'start': SHELL.go('routine'); RC.start(a.dataset.r); break;
      case 'night': SHELL.go('routine'); RC.start('night'); break;
      case 'open-run': SHELL.go('routine'); RC.open(id); break;
      case 'go-caffeine': SHELL.go('caffeine'); break;
      case 'sync-setup': SHELL.go('caffeine'); syncSheet(); break;
      case 'hist': viewId = (LIFE.brief && id === LIFE.brief.id) ? null : id; if (!LIFE.archived(id)) { try { await LIFE.loadArchived(id); } catch (err) { toast('Couldn\'t load that brief'); } } render(); window.scrollTo(0, 0); break;
      case 'ci': { const cur0 = LIFE.answer(id); if (cur0 && cur0.value === a.dataset.v && cur0.status !== 'applied') { LIFE.clearAnswer(id); toast('Cleared'); } else { LIFE.setAnswer({ id, kind: 'checkin', ref, value: a.dataset.v, briefId: b && b.id }); open[id] = false; toast(a.dataset.v === 'yes' ? 'Marked done' : 'Marked not yet'); } render(); break; }
      case 'ci-note': open[id] = !open[id]; render(); setTimeout(() => { const i = root.querySelector(`[data-draft="${CSS.escape(id)}"]`); if (i) i.focus(); }, 30); break;
      case 'ci-send': { const v = (drafts[id] ?? (LIFE.answer(id) || {}).note ?? '').trim(); if (!v) { toast('Type a note first'); break; } LIFE.setAnswer({ id, kind: 'checkin', ref, value: 'note', note: v, briefId: b && b.id }); delete drafts[id]; open[id] = false; toast('Note sent'); render(); break; }
      case 'pl': LIFE.setAnswer({ id, kind: 'plan', ref, value: a.dataset.v, briefId: b && b.id }); open[id] = false; toast(a.dataset.v === 'keep' ? 'Keeping it' : 'Dropping it'); render(); break;
      case 'pl-move': open[id] = !open[id]; render(); setTimeout(() => { const i = root.querySelector(`[data-draft="${CSS.escape(id)}"]`); if (i) i.focus(); }, 30); break;
      case 'pl-send': { const v = (drafts[id] ?? (LIFE.answer(id) || {}).note ?? '').trim(); if (!v) { toast('Say when to move it'); break; } LIFE.setAnswer({ id, kind: 'plan', ref, value: 'move', note: v, briefId: b && b.id }); delete drafts[id]; open[id] = false; toast('Move requested'); render(); break; }
      case 'undo': LIFE.setAnswer({ id: 'un-' + ref, kind: 'undo', ref, value: 'undo', briefId: b && b.id }); toast('Undo requested'); render(); break;
      case 'bring': { const t = { ...LIFE.bringFor(b.for) }; const l = a.dataset.l; if (t[l]) delete t[l]; else t[l] = true; LIFE.setBring(b.for, t); render(); break; }
      case 'outfit': { const n = Number(a.dataset.n) || 1; const i = (Number(LIFE.pref('outfit:' + b.id) || 0) + 1) % n; LIFE.setPref('outfit:' + b.id, i); LIFE.setAnswer({ id: 'of-' + b.id, kind: 'outfit', ref: b.id, value: String(i), briefId: b.id }); render(); break; }
      case 'tp': {
        const x = (b.testPrep || []).find(t => t.id === ref); if (!x) break;
        const note = (drafts[id] || '').trim();
        const text = promptFor(x, note);
        const ok = await copy(text);
        LIFE.setAnswer({ id, kind: 'testprep', ref, value: 'started', note, briefId: b.id });
        if (ok) toast('Copied. Paste it in the chat that opens');
        else { const fb = document.getElementById('tp-fallback-' + ref); if (fb) fb.innerHTML = `<textarea class="b-input" readonly style="min-height:120px">${E(text)}</textarea><p class="b-small">Couldn't copy automatically. Select all, copy, then open your project.</p>`; }
        if (x.projectUrl) window.open(x.projectUrl, '_blank', 'noopener');
        break;
      }
    }
  });

  document.addEventListener('kairos:plan', () => render());
  LIFE.on(what => { if (what === 'brief' || what === 'answers' || what === 'bring' || what === 'status' || what === 'data' || what === 'prefs') render(); });
  window.BRIEF = { render, reset() { viewId = null; render(); } };
})();
