'use strict';
/* Dose — offline caffeine tracker. Data lives in localStorage; optional sync to a private GitHub repo. */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const LS_STATE = 'dose.state.v1', LS_SYNC = 'dose.sync.v1', LS_UI = 'dose.ui.v1';
const H = 3600e3, D = 86400e3;
const now = () => Date.now();
const uid = () => now().toString(36) + Math.random().toString(36).slice(2, 8);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const fmt = n => Math.round(n).toLocaleString('en-CA');
const fmt1 = n => (Math.round(n * 10) / 10).toLocaleString('en-CA');
const plural = (n, w, p) => `${n} ${n === 1 ? w : (p || w + 's')}`;
const money = n => '$' + (Math.round(n * 100) / 100).toFixed(2);

/* ---------------- defaults ---------------- */
const CARD_IDS = ['hero', 'system', 'quick', 'entries', 'insights', 'stock'];
const CARD_NAMES = { hero: 'Today total', system: 'In your system', quick: 'Quick add', entries: "Today's log", insights: 'Insights', stock: 'Pill bottle' };
const DEFAULT_SETTINGS = { limit: 400, pillMg: 100, bottleSize: 100, bottlePrice: null, halfLife: 5, bedtime: '23:30', sleepMg: 50, dayStart: 4 };
const BRAND_TINT = { 'Monster': 'green', 'Reign': 'yellow', 'Ghost': 'lavender', 'Alani Nu': 'pink', 'Celsius': 'sky', 'Bang': 'red', 'Rockstar': 'peach', 'C4': 'blue', 'Red Bull': 'sapphire', 'McDonald’s': 'maroon', 'Kirkland': 'peach', 'Tea': 'teal' };
const tintOf = brand => 'b-' + (BRAND_TINT[brand] || 'mauve');
const SUGAR_LABEL = { full: 'Full sugar', zero: 'Zero sugar', low: 'Low sugar' };
const SIZE_PRESETS = [250, 355, 444, 458, 473, 500, 710];
/* Catalog — Canadian-market caffeine (Health Canada caps energy drinks at 180 mg per can; coffee drinks are exempt).
   [id, brand, line, flavour, sugar, [[mL, mg], ...], favourite, note] */
const MINI = 'mini 355 mL value scaled from the 473 mL label';
const BIG = '710 mL resealable can — same caffeine as the 473 (Canadian cap)';
/* Keurig brew sizes 4/6/8/10/12 oz, stored as mL (12 oz = 354 so it never collides with a 355 mL can) */
const KOZ = { 118: '4 oz', 119: 'Iced', 177: '6 oz', 237: '8 oz', 296: '10 oz', 354: '12 oz' };
const KSIZES = mg => [[118, mg], [119, mg], [177, mg], [237, mg], [296, mg], [354, mg]];
/* the brew buttons, drawn like the K-Elite panel (top row 4 oz · 6 oz · Iced, bottom row 8 · 10 · 12 oz) */
const KH = 'fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"';
const KICON = {
  118: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7.5 9.5h8v3.2a4 4 0 0 1-4 4 4 4 0 0 1-4-4z"/><path ${KH} d="M15.5 10.6h1a1.7 1.7 0 0 1 0 3.4h-1.2"/></svg>`,
  177: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6 8h10.5v3.6a5.25 5.25 0 0 1-10.5 0z"/><path ${KH} d="M16.5 9.2h1.1a1.9 1.9 0 0 1 0 3.8h-1.4M3.5 18.2h16.5"/></svg>`,
  119: `<span class="kiced">ICED</span>`,
  237: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6.5 6.5h9.5v10.8a2.2 2.2 0 0 1-2.2 2.2H8.7a2.2 2.2 0 0 1-2.2-2.2z"/><path ${KH} d="M16 9h1.3a2.4 2.4 0 0 1 0 4.8H16"/></svg>`,
  296: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M5.5 4.5h11v13.3a2.2 2.2 0 0 1-2.2 2.2H7.7a2.2 2.2 0 0 1-2.2-2.2z"/><path ${KH} d="M16.5 7.5h1.3a2.6 2.6 0 0 1 0 5.2h-1.3"/></svg>`,
  354: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7.5 2.5h8.2l-1 18.3a1 1 0 0 1-1 .9H9.5a1 1 0 0 1-1-.9z"/><path ${KH} d="M15.6 5.5h1.2a1.7 1.7 0 0 1 1.7 1.7v3.3a1.7 1.7 0 0 1-1.7 1.7h-1.6"/></svg>`,
};
const KROWS = [[118, 177, 119], [237, 296, 354]];
const isK = d => d && d.id && d.id.startsWith('c-kc-');
const sizeHTML = ml => KICON[ml] ? `<span class="kic">${KICON[ml]}</span><span class="koz">${KOZ[ml]}</span>` : esc(fmtMl(ml));
let kStrong = (() => { try { return localStorage.getItem('kairos.kstrong') === '1'; } catch (e) { return false; } })();
const KNOTE = 'Kirkland doesn\u2019t publish a number. Keurig puts K-Cups at 75\u2013150 mg and dark roasts sit lower, so ~100 mg is an estimate. Brew size only changes how much water goes through the same pod: same caffeine, just weaker or stronger tasting.';
/* loose-leaf jasmine (green) tea: caffeine follows the dry leaf, not the cup.
   ~12.5 mg per gram on the first steep (2 g ≈ 25 mg, the usual jasmine cup), a refill on the same leaves ≈ 80%, then it drops off. Estimates. */
const TEA_RATE = [12.5, 10, 6, 3];
const teaMg = (g, steep) => Math.round(g * TEA_RATE[Math.min(steep, TEA_RATE.length) - 1]);
let teaG = (() => { try { return Number(localStorage.getItem('kairos.teag')) || 3; } catch (e) { return 3; } })();
function teaLast() { // the latest jasmine entry in the last 12 h (for "refill")
  const es = liveEntries().filter(e => e.drinkId === 'c-tea-jasmine' && now() - e.ts < 12 * 3600e3 && e.g);
  return es[es.length - 1] || null;
}
const CATALOG = [
  ['c-tea-jasmine', 'Tea', 'Loose leaf', 'Jasmine', 'zero', [[null, 38]], 1, 'Logged by dry grams in Quick add: ~12.5 mg per gram first steep, refills on the same leaves less. Estimate.'],
  ['c-kc-pacific', 'Kirkland', 'K-Cup', 'Pacific Bold', 'zero', KSIZES(100), 1, KNOTE],
  ['c-kc-pacific-strong', 'Kirkland', 'K-Cup', 'Pacific Bold · Strong', 'zero', KSIZES(110), 1, 'Strong button: slower brew pulls a bit more out of the pod, about +10% (estimate). ' + KNOTE],
  ['c-m-og', 'Monster', '', 'Original', 'full', [[355, 125], [473, 160], [710, 160]], 1, 'Regular Monster (green can)'],
  ['c-m-zero', 'Monster', '', 'Zero Sugar', 'zero', [[473, 158], [710, 160]], 0, ''],
  ['c-m-white', 'Monster', 'Ultra', 'White', 'zero', [[355, 105], [473, 140], [710, 140]], 1, 'Zero Ultra a.k.a. the White Monster. ' + MINI + '. ' + BIG],
  ['c-mu-strawberry', 'Monster', 'Ultra', 'Strawberry Dreams', 'zero', [[355, 124], [473, 165]], 1, '165 mg checked on the can. ' + MINI],
  ['c-mu-paradise', 'Monster', 'Ultra', 'Paradise', 'zero', [[355, 113], [473, 150], [710, 150]], 1, MINI + '. ' + BIG],
  ['c-mu-fiesta', 'Monster', 'Ultra', 'Fiesta Mango', 'zero', [[473, 150]], 1, ''],
  ['c-mu-red', 'Monster', 'Ultra', 'Red', 'zero', [[473, 150]], 1, ''],
  ['c-mu-rosa', 'Monster', 'Ultra', 'Rosá', 'zero', [[473, 150]], 1, ''],
  ['c-mu-violet', 'Monster', 'Ultra', 'Violet', 'zero', [[473, 140]], 1, 'Monster Canada lists 140 mg (150 elsewhere)'],
  ['c-mu-watermelon', 'Monster', 'Ultra', 'Watermelon', 'zero', [[473, 150]], 1, ''],
  ['c-mu-ruby', 'Monster', 'Ultra', 'Fantasy Ruby Red', 'zero', [[473, 150]], 1, ''],
  ['c-mu-peachy', 'Monster', 'Ultra', 'Peachy Keen', 'zero', [[355, 113], [473, 150]], 1, ''],
  ['c-mu-guava', 'Monster', 'Ultra', 'Vice Guava', 'zero', [[473, 150]], 1, ''],
  ['c-mu-sunrise', 'Monster', 'Ultra', 'Sunrise', 'zero', [[473, 150]], 0, ''],
  ['c-mu-blue', 'Monster', 'Ultra', 'Blue Hawaiian', 'zero', [[473, 150]], 0, ''],
  ['c-mp-mango', 'Monster', '', 'Mango Loco', 'full', [[355, 120], [473, 160]], 1, MINI],
  ['c-mp-pacific', 'Monster', '', 'Pacific Punch', 'full', [[473, 160]], 1, ''],
  ['c-mp-khaotic', 'Monster', '', 'Khaotic', 'full', [[473, 160]], 1, 'Older Canadian Khaos label: ~154 mg'],
  ['c-mp-aussie', 'Monster', '', 'Aussie Lemonade', 'full', [[473, 160]], 1, ''],
  ['c-mp-pipeline', 'Monster', '', 'Pipeline Punch', 'full', [[473, 160]], 0, ''],
  ['c-m-reserve', 'Monster', 'Reserve', 'Orange Dreamsicle', 'full', [[473, 168]], 0, ''],
  ['c-mj-mocha', 'Monster', 'Java', 'Triple Dose Mocha', 'full', [[444, 300]], 1, 'Coffee drink — not under the 180 mg cap'],
  ['c-mj-vanilla', 'Monster', 'Java', 'Triple Dose French Vanilla', 'full', [[444, 300]], 1, 'Coffee drink — not under the 180 mg cap'],
  ['c-mj-loca', 'Monster', 'Java', 'Loca Moca', 'full', [[444, 170]], 0, ''],
  ['c-mr-berry', 'Monster', 'Rehab', 'Wild Berry Tea', 'low', [[458, 170]], 1, 'Non-carbonated tea'],
  ['c-reign-orange', 'Reign', '', 'Orange Dreamsicle', 'zero', [[473, 180]], 1, 'Canadian version (US is 300 mg)'],
  ['c-reign-cherry', 'Reign', '', 'Cherry Limeade', 'zero', [[473, 180]], 1, 'Canadian version'],
  ['c-reign-sherbet', 'Reign', '', 'Reignbow Sherbet', 'zero', [[473, 180]], 1, 'Canadian version'],
  ['c-reign-gummy', 'Reign', '', 'White Gummy Bear', 'zero', [[473, 180]], 1, 'Canadian version'],
  ['c-reign-razzle', 'Reign', '', 'Razzle Berry', 'zero', [[473, 180]], 0, ''],
  ['c-ghost-warheads', 'Ghost', '', 'Sour Watermelon Warheads', 'zero', [[473, 180]], 1, 'Canadian version (US is 200 mg)'],
  ['c-ghost-cherry', 'Ghost', '', 'Cherry Limeade', 'zero', [[473, 180]], 0, ''],
  ['c-ghost-orange', 'Ghost', '', 'Orange Cream', 'zero', [[473, 180]], 0, ''],
  ['c-alani-pink', 'Alani Nu', '', 'Pink Slush', 'zero', [[355, 140]], 1, 'Canadian version'],
  ['c-alani-orange', 'Alani Nu', '', 'Orange Kiss', 'zero', [[355, 140]], 1, 'Canadian version'],
  ['c-celsius-peach', 'Celsius', '', 'Peach Vibe', 'zero', [[355, 200]], 1, 'Canadian stores list 200 mg'],
  ['c-celsius-kiwi', 'Celsius', '', 'Kiwi Guava', 'zero', [[355, 200]], 1, 'Canadian stores list 200 mg'],
  ['c-celsius-orange', 'Celsius', '', 'Sparkling Orange', 'zero', [[355, 200]], 1, 'Canadian stores list 200 mg'],
  ['c-celsius-arctic', 'Celsius', '', 'Arctic Vibe', 'zero', [[355, 200]], 1, 'Canadian stores list 200 mg'],
  ['c-celsius-watermelon', 'Celsius', '', 'Watermelon Lemonade', 'zero', [[355, 200]], 1, 'Canadian stores list 200 mg'],
  ['c-bang-bcv', 'Bang', '', 'Black Cherry Vanilla', 'zero', [[473, 180]], 1, 'Canadian version (US is 300 mg)'],
  ['c-bang-peach', 'Bang', '', 'Peach Mango', 'zero', [[473, 180]], 1, 'Canadian version (US is 300 mg)'],
  ['c-bang-razz', 'Bang', '', 'Blue Razz', 'zero', [[473, 180]], 1, 'Canadian version (US is 300 mg)'],
  ['c-rs-lime', 'Rockstar', '', 'Strawberry Lime', 'zero', [[473, 160]], 1, 'Canadian Rockstar cans list 160 mg'],
  ['c-rs-punch', 'Rockstar', 'Punched', 'Fruit Punch', 'full', [[473, 160]], 1, 'Canadian version (US is 240 mg)'],
  ['c-c4-grape', 'C4', '', 'Popsicle Grape', 'zero', [[473, 200]], 1, 'C4 Performance Energy'],
  ['c-rb-og', 'Red Bull', '', 'Original', 'full', [[250, 80], [355, 114], [473, 151]], 0, ''],
  ['c-rb-zero', 'Red Bull', '', 'Sugarfree', 'zero', [[250, 80], [355, 114], [473, 151]], 0, ''],
  ['c-mcd-dragon', 'McDonald’s', 'Red Bull', 'Dragonberry Energizer', 'full', [[0, 80]], 1, 'One 250 mL can of Red Bull inside (Zero version too)'],
  ['c-mcd-tropic', 'McDonald’s', 'Red Bull', 'Tropicberry Energizer', 'full', [[0, 80]], 0, 'One 250 mL can of Red Bull inside'],
];
const CAT_FAVS = CATALOG.filter(r => r[6]).map(r => r[0]);
const DEFAULT_QUICK = ['c-kc-pacific', 'c-tea-jasmine', 'c-m-og', 'c-m-white', 'c-mu-strawberry', 'c-mp-mango', 'c-reign-orange', 'c-ghost-warheads'];
const LEGACY_IDS = ['monster', 'monster-zero', 'monster-ultra', 'monster-white', 'monster-reserve', 'monster-juice', 'reign', 'ghost', 'mcd-energizer', 'redbull-250', 'redbull-473', 'celsius', 'alani'];
const EXTRA_KW = {
  'c-mcd-dragon': ['energizer', 'mcdonalds', 'mcd', 'dragonberry', 'dragon berry'], 'c-mcd-tropic': ['tropicberry'],
  'c-m-og': ['regular', 'og', 'green', 'original'], 'c-reign-sherbet': ['sherbet', 'strawberry sherbet'], 'c-m-white': ['white'], 'c-mu-fiesta': ['feastia', 'fiesta', 'mango fiesta'],
  'c-mj-mocha': ['mocha'], 'c-tea-jasmine': ['tea', 'jasmine', 'green tea', 'loose leaf'], 'c-kc-pacific': ['coffee', 'keurig', 'kcup', 'k cup', 'pod', 'costco', 'kirkland'], 'c-kc-pacific-strong': ['coffee', 'keurig', 'strong', 'kcup', 'pod'], 'c-mj-vanilla': ['vanilla'], 'c-mu-guava': ['guava'], 'c-mu-ruby': ['ruby'],
};
function catDef(row, i) {
  const [id, brand, line, flavor, sugar, sizes, , note] = row;
  return { id, brand, line, flavor, sugar, sizes: sizes.map(([ml, mg]) => ({ ml: ml || null, mg })), note, price: null, order: i, cat: true, u: 1 };
}

/* ---------------- state ---------------- */
let S, SYNC, ui;
let dragging = false;

function blank() {
  return { v: 2, entries: {}, drinks: {}, stock: {}, settings: { ...DEFAULT_SETTINGS, u: 1 }, layout: { today: [...CARD_IDS], quick: [...DEFAULT_QUICK], fav: [...CAT_FAVS], sz: {}, autoRank: false, qv: 2, u: 1 } };
}
function convertOldDrink(r) {
  return { id: r.id, brand: r.brand || 'Custom', line: '', flavor: r.name || '', sugar: /zero|ultra|sugar.?free/i.test(r.name || '') ? 'zero' : 'full',
    sizes: [{ ml: r.ml || null, mg: Number(r.mg) || 0 }], note: r.note || '', price: r.price ?? null, order: r.order ?? 90, u: r.u || 1, ...(r.del ? { del: true } : {}) };
}
function normalize(s) {
  s = s || blank();
  for (const c of ['entries', 'drinks', 'stock']) s[c] = s[c] || {};
  s.settings = { ...DEFAULT_SETTINGS, ...(s.settings || {}) };
  s.settings.u = s.settings.u || 1;
  // retire the v1 built-in drinks (unless edited), convert any custom v1 drinks to the sizes model
  for (const r of Object.values(s.drinks)) {
    if (r.sizes) continue;
    if (LEGACY_IDS.includes(r.id) && (r.u || 1) <= 1) s.drinks[r.id] = { ...convertOldDrink(r), del: true, u: 2 };
    else s.drinks[r.id] = convertOldDrink(r);
  }
  // catalog: add new drinks; refresh untouched ones so corrected values roll out with app updates
  CATALOG.forEach((row, i) => {
    const def = catDef(row, i), cur = s.drinks[def.id];
    if (!cur || (!cur.del && (cur.u || 1) <= 1)) s.drinks[def.id] = def;
  });
  const L = { ...(s.layout || { u: 1 }) };
  if (L.qv !== 2) { L.quick = [...DEFAULT_QUICK]; L.fav = [...CAT_FAVS]; L.sz = {}; L.autoRank = false; L.qv = 2; L.u = (L.u || 1) + 1; }
  if (!L.kc) { L.quick = ['c-kc-pacific', ...(L.quick || []).filter(x => x !== 'c-kc-pacific')]; L.fav = [...new Set([...(L.fav || []), 'c-kc-pacific', 'c-kc-pacific-strong'])]; L.sz = { 'c-kc-pacific': 237, 'c-kc-pacific-strong': 237, ...(L.sz || {}) }; L.kc = 1; L.u = (L.u || 1) + 1; }
  if (!L.tea) { L.quick = [...(L.quick || []).filter(x => x !== 'c-tea-jasmine')]; L.quick.splice(L.quick.indexOf('c-kc-pacific') + 1, 0, 'c-tea-jasmine'); L.fav = [...new Set([...(L.fav || []), 'c-tea-jasmine'])]; L.tea = 1; L.u = (L.u || 1) + 1; }
  let t = (L.today || []).filter(x => CARD_IDS.includes(x));
  CARD_IDS.forEach(x => { if (!t.includes(x)) t.push(x); });
  const live = id => s.drinks[id] && !s.drinks[id].del;
  s.layout = { today: [...new Set(t)], quick: [...new Set(L.quick || [])].filter(live), fav: [...new Set(L.fav || [])].filter(live),
    sz: L.sz || {}, autoRank: !!L.autoRank, qv: 2, kc: 1, tea: 1, u: L.u || 1 };
  s.v = 2;
  return s;
}
function loadState() {
  try { const raw = localStorage.getItem(LS_STATE); if (raw) return normalize(JSON.parse(raw)); } catch (e) { }
  return normalize(blank());
}
function persist() { try { localStorage.setItem(LS_STATE, JSON.stringify(S)); } catch (e) { toast('Storage full — export a backup'); } }
function commit(silent) { persist(); scheduleSync(); if (!silent) render(); }
function put(coll, rec) { rec.u = now(); S[coll][rec.id] = rec; }
function del(coll, id) { const r = S[coll][id]; if (r) S[coll][id] = { ...r, del: true, u: now() }; }
function setSetting(k, v) { S.settings = { ...S.settings, [k]: v, u: now() }; }
function setLayout(k, v) { S.layout = { ...S.layout, [k]: v, u: now() }; }

/* ---------------- dates ---------------- */
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const keyToDate = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = keyToDate(k); d.setDate(d.getDate() + n); return ymd(d); };
const dayKey = ts => ymd(new Date(ts - S.settings.dayStart * H));
const todayKey = () => dayKey(now());
const daysBetween = (a, b) => Math.round((keyToDate(b) - keyToDate(a)) / D);
const weekStart = k => { const d = keyToDate(k); return addDays(k, -((d.getDay() + 6) % 7)); };
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmtTime = ts => { const d = new Date(ts); let h = d.getHours(); const m = d.getMinutes(); const ap = h < 12 ? 'AM' : 'PM'; h = h % 12 || 12; return `${h}:${pad(m)} ${ap}`; };
const fmtDayShort = k => { const d = keyToDate(k); return `${MON[d.getMonth()]} ${d.getDate()}`; };
const fmtDayLong = k => { const d = keyToDate(k); return `${DOW[d.getDay()]}, ${MON[d.getMonth()]} ${d.getDate()}`; };
function relDay(k) { const t = todayKey(); if (k === t) return 'Today'; if (k === addDays(t, -1)) return 'Yesterday'; return fmtDayLong(k); }
const toLocalInput = ts => { const d = new Date(ts); return `${ymd(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const minutesToClock = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; const d = new Date(2000, 0, 1, Math.floor(m / 60), m % 60); return fmtTime(d.getTime()); };

/* ---------------- derived data ---------------- */
const mgOf = e => Math.round((Number(e.count) || 1) * (Number(e.mgEach) || 0));
const liveEntries = () => Object.values(S.entries).filter(e => !e.del).sort((a, b) => a.ts - b.ts);
const liveDrinks = () => Object.values(S.drinks).filter(d => !d.del).sort((a, b) => (a.order ?? 99) - (b.order ?? 99) || a.brand.localeCompare(b.brand) || a.flavor.localeCompare(b.flavor));
const drinkLabel = d => [d.brand, d.line, d.flavor].filter(Boolean).join(' ');
const drinkName = d => [d.line, d.flavor].filter(Boolean).join(' ') || d.brand;
const fmtMl = ml => ml ? (KOZ[ml] || `${ml} mL`) : 'one size';
function sizeOf(d, ml) {
  const sz = d.sizes || [];
  return sz.find(x => (x.ml || null) === (ml || null)) || sz.find(x => x.ml === 473) || sz[0] || { ml: null, mg: 0 };
}
const defaultSize = d => sizeOf(d, S.layout.sz[d.id]);
/* how many times each drink was logged (all time) — used for "most drunk first" ranking */
function drinkCounts() {
  const c = {};
  for (const e of data().es) if (e.drinkId) c[e.drinkId] = (c[e.drinkId] || 0) + (Number(e.count) || 1);
  return c;
}
function quickList() {
  const ids = S.layout.quick.filter(id => S.drinks[id] && !S.drinks[id].del);
  if (!S.layout.autoRank) return ids;
  const c = drinkCounts();
  return ids.map((id, i) => [id, i]).sort((a, b) => (c[b[0]] || 0) - (c[a[0]] || 0) || a[1] - b[1]).map(x => x[0]);
}

let _cache = null;
function data() {
  if (_cache && _cache.at === _cacheKey()) return _cache;
  const es = liveEntries();
  const daily = {};
  for (const e of es) {
    const k = dayKey(e.ts);
    const r = daily[k] || (daily[k] = { mg: 0, pills: 0, drinkMg: 0, pillMg: 0, n: 0, first: null, last: null, spend: 0, biggest: 0 });
    const m = mgOf(e);
    r.mg += m; r.n++;
    if (e.kind === 'pill') { r.pills += Number(e.count) || 0; r.pillMg += m; } else r.drinkMg += m;
    r.first = r.first == null ? e.ts : Math.min(r.first, e.ts);
    r.last = r.last == null ? e.ts : Math.max(r.last, e.ts);
    r.biggest = Math.max(r.biggest, m);
    r.spend += entryCost(e);
  }
  const first = es.length ? dayKey(es[0].ts) : todayKey();
  _cache = { at: _cacheKey(), es, daily, first };
  return _cache;
}
let _ver = 0; const _cacheKey = () => _ver + '|' + todayKey();
function bump() { _ver++; }
function entryCost(e) {
  if (e.kind === 'pill') { const p = S.settings.bottlePrice; return p ? p / S.settings.bottleSize * (Number(e.count) || 0) : 0; }
  return (Number(e.price) || 0) * (Number(e.count) || 1);
}
function dayVal(k) { return data().daily[k] || { mg: 0, pills: 0, drinkMg: 0, pillMg: 0, n: 0, spend: 0, biggest: 0 }; }
function rangeKeys(start, end) { const out = []; for (let k = start; k <= end; k = addDays(k, 1)) out.push(k); return out; }
/* average over a span, counting only days since tracking began (zero days count) */
function spanStats(start, end) {
  const { first } = data();
  const s = start < first ? first : start;
  const keys = s > end ? [] : rangeKeys(s, end);
  let mg = 0, pills = 0, pillMg = 0, drinkMg = 0, spend = 0, over = 0, free = 0, maxV = 0, maxK = null;
  for (const k of keys) {
    const v = dayVal(k); mg += v.mg; pills += v.pills; pillMg += v.pillMg; drinkMg += v.drinkMg; spend += v.spend;
    if (v.mg > S.settings.limit) over++; if (v.mg === 0) free++;
    if (v.mg > maxV) { maxV = v.mg; maxK = k; }
  }
  const n = keys.length || 1;
  return { keys, days: keys.length, mg, pills, pillMg, drinkMg, spend, over, free, avg: mg / n, avgPills: pills / n, maxV, maxK };
}

/* ---------------- pharmacokinetics ----------------
   One-compartment model: absorption half-life ~15 min (peak ~45–60 min), elimination half-life from settings. */
function amountAt(t) {
  const ke = Math.LN2 / S.settings.halfLife, ka = Math.LN2 / 0.25;
  let a = 0;
  for (const e of data().es) {
    const dt = (t - e.ts) / H; if (dt < 0 || dt > 60) continue;
    a += mgOf(e) * ka / (ka - ke) * (Math.exp(-ke * dt) - Math.exp(-ka * dt));
  }
  return Math.max(0, a);
}
function clearTime(t, thr = S.settings.sleepMg) {
  const step = 5 * 60e3; let lastAbove = null;
  for (let x = t; x < t + 48 * H; x += step) if (amountAt(x) >= thr) lastAbove = x;
  return lastAbove == null ? null : lastAbove + step;
}
function peakAhead(t) { let best = amountAt(t), bt = t; for (let x = t; x < t + 3 * H; x += 5 * 60e3) { const a = amountAt(x); if (a > best) { best = a; bt = x; } } return { mg: best, ts: bt }; }
function bedtimeNear(t = now()) {
  const [h, m] = S.settings.bedtime.split(':').map(Number);
  const d = new Date(t);
  const cands = [-1, 0, 1].map(o => new Date(d.getFullYear(), d.getMonth(), d.getDate() + o, h, m).getTime());
  return cands.find(b => b >= t - 3 * H) ?? cands[2];
}

/* ---------------- pills ---------------- */
function pillStock() {
  const ev = Object.values(S.stock).filter(x => !x.del).sort((a, b) => a.ts - b.ts);
  let si = -1; ev.forEach((e, i) => { if (e.type === 'set') si = i; });
  if (si < 0) return null;
  const base = ev[si]; let n = base.n;
  for (const e of ev.slice(si + 1)) n += e.n;
  const used = data().es.filter(e => e.kind === 'pill' && e.ts > base.ts).reduce((s, e) => s + (Number(e.count) || 0), 0);
  return { left: n - used, since: base.ts, used };
}
function pillRate(days = 14) {
  const t = todayKey(); const st = spanStats(addDays(t, -(days - 1)), t);
  return st.days ? st.pills / st.days : 0;
}
function runOut() {
  const stk = pillStock(); if (!stk) return null;
  const rate = pillRate(14);
  if (stk.left <= 0) return { left: stk.left, rate, days: 0, date: now() };
  if (!rate) return { left: stk.left, rate, days: null, date: null };
  const days = stk.left / rate;
  return { left: stk.left, rate, days, date: now() + days * D };
}

/* ---------------- insights ---------------- */
function insights(all) {
  const st = S.settings, t = now(), { es, daily, first } = data(), tk = todayKey();
  const out = [];
  if (!es.length) return [{ tone: 'n', t: 'Nothing logged yet', b: 'Tap −1 when you take a pill and everything here starts filling in.' }];
  const today = dayVal(tk);
  if (today.mg > st.limit) out.push({ tone: 'w', t: `${fmt(today.mg - st.limit)} mg over your ${st.limit} mg limit today`, b: 'Health Canada’s guideline for adults is a max of 400 mg a day from all sources.' });
  else if (today.mg > 0) { const left = st.limit - today.mg; out.push({ tone: 'g', t: `${fmt(left)} mg left under your limit today`, b: left >= st.pillMg ? `That’s room for ${plural(Math.floor(left / st.pillMg), 'more pill')}, or one ${left >= 180 ? 'Reign / Ghost' : left >= 160 ? 'Monster' : 'Red Bull Energizer'}.` : 'Basically at your limit for the day.' }); }

  const amt = amountAt(t), bed = bedtimeNear(t), atBed = amountAt(bed), clr = clearTime(t);
  if (bed > t && atBed >= st.sleepMg) out.push({ tone: 'w', t: `~${fmt(atBed)} mg still active at bedtime (${fmtTime(bed)})`, b: `Should drop under ${st.sleepMg} mg around ${clr ? fmtTime(clr) : '—'}. Caffeine within ~6 h of bed cuts sleep quality even when you still fall asleep fine.` });
  else if (amt >= st.sleepMg && clr) out.push({ tone: 'n', t: `~${fmt(amt)} mg active right now`, b: `Drops under ${st.sleepMg} mg around ${fmtTime(clr)}.` });
  else if (today.mg > 0) out.push({ tone: 'g', t: 'Mostly cleared for sleep', b: `Under ${st.sleepMg} mg left in your system by ${fmtTime(bed)}.` });

  const bigToday = es.filter(e => dayKey(e.ts) === tk && mgOf(e) > 200);
  if (bigToday.length) out.push({ tone: 'w', t: `${mgOf(bigToday[0])} mg in one go today`, b: 'Europe’s food-safety agency (EFSA) puts the comfortable single-dose level at 200 mg for healthy adults. Spacing doses out flattens the spike.' });

  if (daysBetween(first, tk) >= 13) {
    const a = spanStats(addDays(tk, -6), tk).avg, p = spanStats(addDays(tk, -13), addDays(tk, -7)).avg;
    if (p > 0) { const ch = (a - p) / p * 100; out.push({ tone: ch > 10 ? 'w' : ch < -10 ? 'g' : 'n', t: `This week: ${fmt(a)} mg/day (${ch >= 0 ? '+' : '−'}${fmt(Math.abs(ch))}% vs last week)`, b: `Last week averaged ${fmt(p)} mg/day.` }); }
  } else {
    const s7 = spanStats(addDays(tk, -6), tk);
    out.push({ tone: s7.avg > st.limit ? 'w' : 'n', t: `Averaging ${fmt(s7.avg)} mg/day so far`, b: `Over ${plural(s7.days, 'day')} tracked. Week-over-week comparisons unlock after 2 weeks of logs.` });
  }
  const s30 = spanStats(addDays(tk, -29), tk);
  if (s30.over) out.push({ tone: 'w', t: `${plural(s30.over, 'day')} over ${st.limit} mg in the last ${s30.days}`, b: `That’s ${fmt(s30.over / s30.days * 100)}% of tracked days.` });

  let streak = 0; for (let k = dayVal(tk).mg > 0 ? tk : addDays(tk, -1); k >= first && dayVal(k).mg > 0; k = addDays(k, -1)) streak++;
  if (streak >= 5) out.push({ tone: 'n', t: `${streak} days in a row with caffeine`, b: 'Daily use builds tolerance within about a week, so the same dose feels weaker. Skipping a day after a long streak can bring a withdrawal headache 12–24 h later.' });

  const ro = runOut();
  if (ro && ro.date) out.push({ tone: ro.days < 10 ? 'w' : 'n', t: `Pills run out around ${fmtDayLong(dayKey(ro.date))}`, b: `${plural(ro.left, 'pill')} left at ${fmt1(ro.rate)}/day (14-day pace) ≈ ${fmt(ro.days)} days.` });

  const sAll = spanStats(first, tk);
  if (sAll.mg > 0) out.push({ tone: 'n', t: `${fmt(sAll.pillMg / sAll.mg * 100)}% of your caffeine comes from pills`, b: `${fmt(sAll.pillMg)} mg from pills, ${fmt(sAll.drinkMg)} mg from drinks since ${fmtDayShort(first)}.` });

  const lasts = s30.keys.map(k => dayVal(k).last).filter(Boolean);
  if (lasts.length >= 3) {
    const avgLast = avgClock(lasts);
    const [bh, bm] = st.bedtime.split(':').map(Number);
    let gap = ((bh * 60 + bm) - avgLast + 1440) % 1440; if (gap > 1200) gap -= 1440;
    out.push({ tone: gap < 360 ? 'w' : 'n', t: `Last dose usually around ${minutesToClock(avgLast)}`, b: gap < 360 ? `That’s about ${fmt1(gap / 60)} h before your ${fmtTime(new Date(2000, 0, 1, bh, bm).getTime())} bedtime. Keeping it 6+ h out helps deep sleep.` : `About ${fmt1(gap / 60)} h before bedtime — good spacing for sleep.` });
  }
  return all ? out : out.slice(0, 4);
}
/* average clock time (minutes after midnight), shifted so the day boundary sits at dayStart */
function avgClock(tsList) {
  const ds = S.settings.dayStart * 60;
  const mins = tsList.map(ts => { const d = new Date(ts); return ((d.getHours() * 60 + d.getMinutes()) - ds + 1440) % 1440; });
  return mins.reduce((a, b) => a + b, 0) / mins.length + ds;
}

/* ---------------- Keep-note import ---------------- */
const MONTHS3 = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const norm = s => s.toLowerCase().replace(/[’'`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
function matchDrink(text, s = S) {
  const t = ' ' + norm(text) + ' ';
  let best = null, bs = 0;
  const list = Object.values(s.drinks).filter(d => !d.del && d.sizes).sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  for (const d of list) {
    const brand = norm(d.brand), bfirst = brand.split(' ')[0];
    let sc = 0;
    if (t.includes(' ' + brand + ' ') || (bfirst.length >= 4 && t.includes(' ' + bfirst))) sc += 10;
    for (const kw of (EXTRA_KW[d.id] || [])) if (t.includes(' ' + kw)) sc += 4;
    for (const w of norm([d.line, d.flavor].join(' ')).split(' ')) if (w.length > 2 && t.includes(' ' + w)) sc += 3;
    if (sc > bs) { bs = sc; best = d; }
  }
  return bs >= 10 ? best : null;
}
function parseKeep(text, refNow = now(), s = S) {
  const items = [], skipped = [];
  let day = null; const perDay = {};
  const refDate = new Date(refNow);
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim().replace(/[’‘]/g, "'");
    if (!line) continue;
    const h = line.match(/^(?:(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?,?\s+)?([a-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s*(\d{4}))?\s*:?\s*$/i);
    if (h && MONTHS3.includes(h[1].slice(0, 3).toLowerCase())) {
      const mo = MONTHS3.indexOf(h[1].slice(0, 3).toLowerCase()), dd = +h[2];
      let y = h[3] ? +h[3] : refDate.getFullYear();
      if (!h[3] && new Date(y, mo, dd).getTime() > refNow + 2 * D) y--;
      day = ymd(new Date(y, mo, dd)); perDay[day] = perDay[day] || 0; continue;
    }
    const m = line.match(/^[-−–—]\s*(\d+(?:\.\d+)?)\s*(?:x\s+)?(.*)$/i);
    if (m && day) {
      const idx = perDay[day]++;
      const rest = m[2].trim();
      const isPill = !rest || /^(pills?|caps?|tabs?|caffeine pills?)\b/i.test(rest);
      const drink = isPill ? null : matchDrink(rest, s);
      items.push({ day, idx, count: +m[1], text: rest, isPill, drink, raw: line, id: 'k' + hash(`${day}|${idx}|${norm(rest)}|${m[1]}`) });
    } else skipped.push(line);
  }
  // spread times through the day (exact times unknown)
  const counts = {}; items.forEach(i => counts[i.day] = (counts[i.day] || 0) + 1);
  for (const it of items) {
    const n = counts[it.day], step = n > 1 ? Math.min(4, 12 / (n - 1)) : 0;
    const d = keyToDate(it.day); it.ts = d.getTime() + (9 + it.idx * step) * H;
  }
  return { items, skipped };
}
function itemToEntry(it, s = S, customMg) {
  const base = { id: it.id, ts: it.ts, count: it.count, note: 'imported · time approx', approx: true };
  if (it.isPill) return { ...base, kind: 'pill', mgEach: s.settings.pillMg, label: 'Caffeine pill' };
  if (it.drink) { const z = it.drink.sizes.find(x => x.ml === 473) || it.drink.sizes[0]; return { ...base, kind: 'drink', drinkId: it.drink.id, ml: z.ml, mgEach: z.mg, price: it.drink.price || null, label: drinkLabel(it.drink) }; }
  return { ...base, kind: 'custom', mgEach: Number(customMg) || 0, label: it.text || 'Custom' };
}

/* ---------------- adding ---------------- */
function addEntry(e, msg) {
  e = { id: uid(), ts: now(), count: 1, ...e };
  put('entries', e); bump(); commit();
  try { navigator.vibrate && navigator.vibrate(12); } catch (x) { }
  toast(msg || `Logged ${e.label} · ${fmt(mgOf(e))} mg`, () => { del('entries', e.id); bump(); commit(); });
}
function addPills(n) { addEntry({ kind: 'pill', count: n, mgEach: S.settings.pillMg, label: 'Caffeine pill' }, `−${n} · ${fmt(n * S.settings.pillMg)} mg logged`); }
function addDrink(id, ml) {
  const d = S.drinks[id]; if (!d) return;
  const z = ml !== undefined ? sizeOf(d, ml) : defaultSize(d);
  addEntry({ kind: 'drink', drinkId: id, ml: z.ml, mgEach: z.mg, price: d.price || null, label: drinkLabel(d) }, `Logged ${drinkName(d)}${z.ml ? ' · ' + fmtMl(z.ml) : ''} · ${z.mg} mg`);
}

/* ---------------- charts (hand-rolled SVG) ---------------- */
const CHARTS = {};
function niceStep(x) { const p = Math.pow(10, Math.floor(Math.log10(x || 1))); const f = x / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; }
function barChart(el, o) {
  const W = Math.max(240, el.clientWidth), Hh = +el.dataset.h || 160, pl = 34, pr = 4, pt = 8, pb = 22;
  const n = o.vals.length, iw = W - pl - pr, ih = Hh - pt - pb;
  const top = Math.max(o.limit || 0, ...o.vals, o.min || 1) * 1.08;
  const step = niceStep(top / 3), max = Math.ceil(top / step) * step;
  const y = v => pt + ih - v / max * ih, bw = iw / n, gap = Math.min(bw * .3, 5);
  let g = '';
  for (let v = 0; v <= max + 1e-9; v += step) g += `<line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" stroke-width="1"/><text x="${pl - 6}" y="${y(v) + 3}" text-anchor="end">${o.yfmt ? o.yfmt(v) : fmt(v)}</text>`;
  let bars = '';
  o.vals.forEach((v, i) => {
    const x = pl + i * bw + gap / 2, w = Math.max(1, bw - gap), hh = Math.max(v > 0 ? 2 : 0, ih - (y(v) - pt));
    const col = o.color ? o.color(v, i) : (o.limit && v > o.limit ? 'var(--warn)' : 'var(--acc)');
    bars += `<rect data-i="${i}" x="${x}" y="${pt + ih - hh}" width="${w}" height="${hh}" rx="${Math.min(3, w / 3)}" fill="${col}" opacity="${o.dim && o.dim(i) ? .25 : 1}"/>`;
  });
  let lim = o.limit ? `<line x1="${pl}" x2="${W - pr}" y1="${y(o.limit)}" y2="${y(o.limit)}" stroke="var(--warn)" stroke-dasharray="3 4" stroke-width="1.2"/><text x="${W - pr}" y="${y(o.limit) - 5}" text-anchor="end" style="fill:var(--warn)">${o.limit} limit</text>` : '';
  let line = '';
  if (o.line) { const pts = o.line.map((v, i) => v == null ? null : `${pl + i * bw + bw / 2},${y(v)}`).filter(Boolean); if (pts.length > 1) line = `<polyline points="${pts.join(' ')}" fill="none" stroke="var(--ink)" stroke-width="1.6" stroke-linejoin="round" opacity=".85"/>`; }
  let xl = ''; const want = Math.min(n, Math.max(2, Math.floor(iw / 58)));
  for (let j = 0; j < want; j++) { const i = want === 1 ? 0 : Math.round(j * (n - 1) / (want - 1)); xl += `<text x="${pl + i * bw + bw / 2}" y="${Hh - 6}" text-anchor="${j === 0 ? 'start' : j === want - 1 ? 'end' : 'middle'}">${o.labels[i]}</text>`; }
  el.innerHTML = `<svg viewBox="0 0 ${W} ${Hh}" height="${Hh}">${g}${bars}${lim}${line}<rect class="hl" x="0" y="${pt}" width="0" height="${ih}" fill="var(--ink)" opacity=".07"/>${xl}</svg>`;
  const ro = el.closest('.card')?.querySelector('.readout');
  const svg = el.firstChild, hl = svg.querySelector('.hl');
  const pick = ev => {
    const r = svg.getBoundingClientRect(); const x = (ev.clientX - r.left) * W / r.width; const i = Math.floor((x - pl) / bw);
    if (i < 0 || i >= n) return;
    hl.setAttribute('x', pl + i * bw); hl.setAttribute('width', bw);
    if (ro) ro.textContent = o.tip(i);
  };
  svg.addEventListener('pointermove', pick); svg.addEventListener('pointerdown', pick);
  svg.addEventListener('pointerleave', () => { hl.setAttribute('width', 0); if (ro) ro.textContent = o.defaultTip || ''; });
  if (ro) ro.textContent = o.defaultTip || '';
}
function curveChart(el) {
  const W = Math.max(240, el.clientWidth), Hh = +el.dataset.h || 150, pl = 34, pr = 6, pt = 14, pb = 22;
  const t = now(), t0 = t - 10 * H, t1 = t + 14 * H, step = 10 * 60e3, thr = S.settings.sleepMg, bed = bedtimeNear(t);
  const pts = []; let mx = 0;
  for (let x = t0; x <= t1; x += step) { const a = amountAt(x); pts.push([x, a]); mx = Math.max(mx, a); }
  const top = Math.max(mx * 1.12, thr * 2.5, 120), st = niceStep(top / 3), max = Math.ceil(top / st) * st;
  const iw = W - pl - pr, ih = Hh - pt - pb;
  const X = x => pl + (x - t0) / (t1 - t0) * iw, Y = v => pt + ih - v / max * ih;
  let g = ''; for (let v = 0; v <= max + 1e-9; v += st) g += `<line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${pl - 6}" y="${Y(v) + 3}" text-anchor="end">${fmt(v)}</text>`;
  const path = pts.map(([x, a], i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)},${Y(a).toFixed(1)}`).join('');
  const past = pts.filter(p => p[0] <= t), fut = pts.filter(p => p[0] >= t);
  const area = p => p.length ? `M${X(p[0][0])},${Y(0)}` + p.map(([x, a]) => `L${X(x).toFixed(1)},${Y(a).toFixed(1)}`).join('') + `L${X(p[p.length - 1][0])},${Y(0)}Z` : '';
  let xl = ''; const s0 = new Date(t0); s0.setMinutes(0, 0, 0);
  for (let x = s0.getTime(); x <= t1; x += H) { const hr = new Date(x).getHours(); if (hr % 6 === 0 && x >= t0) xl += `<text x="${X(x)}" y="${Hh - 6}" text-anchor="middle">${hr === 0 ? '12a' : hr === 12 ? '12p' : hr < 12 ? hr + 'a' : (hr - 12) + 'p'}</text><line x1="${X(x)}" x2="${X(x)}" y1="${pt}" y2="${pt + ih}" stroke="var(--line)" stroke-dasharray="1 3"/>`; }
  const dotsE = data().es.filter(e => e.ts >= t0 && e.ts <= t1).map(e => `<circle cx="${X(e.ts)}" cy="${Y(0)}" r="3.2" fill="var(--ink)"/>`).join('');
  const bedL = bed >= t0 && bed <= t1 ? `<line x1="${X(bed)}" x2="${X(bed)}" y1="${pt}" y2="${pt + ih}" stroke="var(--ink2)" stroke-dasharray="4 3"/><text x="${X(bed) - 4}" y="${pt + 9}" text-anchor="end" style="fill:var(--ink2)">bed</text>` : '';
  const now_ = amountAt(t);
  el.innerHTML = `<svg viewBox="0 0 ${W} ${Hh}" height="${Hh}">
    <defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--acc)" stop-opacity=".38"/><stop offset="1" stop-color="var(--acc)" stop-opacity="0"/></linearGradient></defs>
    ${g}${xl}
    <path d="${area(past)}" fill="url(#cg)"/><path d="${area(fut)}" fill="url(#cg)" opacity=".35"/>
    <path d="${path}" fill="none" stroke="var(--acc)" stroke-width="2" stroke-linejoin="round"/>
    <line x1="${pl}" x2="${W - pr}" y1="${Y(thr)}" y2="${Y(thr)}" stroke="var(--ink2)" stroke-dasharray="2 4" opacity=".7"/>
    <text x="${pl + 4}" y="${Y(thr) - 5}" style="fill:var(--ink2)">${thr} mg sleep line</text>
    ${bedL}${dotsE}
    <line x1="${X(t)}" x2="${X(t)}" y1="${pt - 6}" y2="${pt + ih}" stroke="var(--ink)" stroke-width="1.2"/>
    <circle cx="${X(t)}" cy="${Y(now_)}" r="5" fill="var(--bg)" stroke="var(--acc)" stroke-width="2.4"/>
    <text x="${X(t)}" y="${pt - 8}" text-anchor="middle" style="fill:var(--ink)">now</text>
  </svg>`;
}
function heatmap(el) {
  const W = Math.max(240, el.clientWidth), weeks = W > 600 ? 26 : 17, tk = todayKey(), first = data().first;
  const start = addDays(weekStart(tk), -(weeks - 1) * 7), lim = S.settings.limit;
  const lw = 22, gap = 3, cs = Math.min(18, Math.floor((W - lw - gap * weeks) / weeks)), Hh = 7 * (cs + gap) + 18;
  let cells = '', months = '';
  for (let w = 0; w < weeks; w++) {
    const wk = addDays(start, w * 7), wd = keyToDate(wk);
    if (wd.getDate() <= 7) months += `<text x="${lw + w * (cs + gap)}" y="10">${MON[wd.getMonth()]}</text>`;
    for (let d = 0; d < 7; d++) {
      const k = addDays(wk, d); if (k > tk) continue;
      const v = dayVal(k).mg, r = v / lim;
      const fill = k < first ? 'transparent' : v === 0 ? 'var(--card2)' : r > 1 ? 'var(--warn)' : `rgba(183,162,201,${(.2 + .8 * Math.min(1, r)).toFixed(2)})`;
      cells += `<rect data-k="${k}" x="${lw + w * (cs + gap)}" y="${16 + d * (cs + gap)}" width="${cs}" height="${cs}" rx="3" fill="${fill}" stroke="${k === tk ? 'var(--ink)' : k < first ? 'var(--line)' : 'none'}" stroke-width="${k === tk ? 1.4 : 1}"/>`;
    }
  }
  const lbl = ['M', '', 'W', '', 'F', '', 'S'].map((l, d) => l ? `<text x="0" y="${16 + d * (cs + gap) + cs - 3}">${l}</text>` : '').join('');
  el.innerHTML = `<svg viewBox="0 0 ${W} ${Hh}" height="${Hh}">${months}${lbl}${cells}</svg>`;
  const ro = el.closest('.card')?.querySelector('.readout');
  el.firstChild.addEventListener('pointerdown', ev => { const k = ev.target.dataset?.k; if (k && ro) { const v = dayVal(k); ro.textContent = `${fmtDayLong(k)} · ${fmt(v.mg)} mg${v.pills ? ` · ${v.pills} pills` : ''}`; } });
}
function drawCharts() { $$('[data-chart]').forEach(el => { const f = CHARTS[el.dataset.chart]; if (f) try { f(el); } catch (e) { console.error(e); } }); }

/* ---------------- views ---------------- */
const VIEWS = {};
const handle = id => `<div class="handle">⠿ drag to move · ${esc(CARD_NAMES[id] || '')}</div>`;

VIEWS.today = () => {
  const st = S.settings, tk = todayKey(), v = dayVal(tk);
  const cards = {
    hero: () => {
      const pct = v.mg / st.limit * 100, over = v.mg > st.limit;
      return `<section class="card hero" data-id="hero">${handle('hero')}
        <div class="eyebrow">${esc(fmtDayLong(tk))}</div>
        <div class="bignum"><span class="num">${fmt(v.mg)}</span><span class="unit">mg</span>
          <div class="of">of ${st.limit}<br>limit</div></div>
        <div class="gauge ${over ? 'over' : ''}"><i style="width:${Math.min(100, pct)}%"></i><b style="left:calc(${Math.min(100, st.limit / Math.max(st.limit, v.mg) * 100)}% - 1px)"></b></div>
        <div class="gauge-meta"><span>${fmt(pct)}%</span><span class="${over ? 'warn' : ''}">${over ? `${fmt(v.mg - st.limit)} mg over` : `${fmt(st.limit - v.mg)} mg left`}</span></div>
        <div class="chips">
          <span class="chip"><b>${v.pills}</b> pills</span>
          <span class="chip"><b>${fmt(v.drinkMg)}</b> mg drinks</span>
          <span class="chip"><b>${v.n}</b> doses</span>
          ${v.first ? `<span class="chip">first <b>${fmtTime(v.first)}</b></span>` : ''}
        </div></section>`;
    },
    system: () => {
      const t = now(), a = amountAt(t), clr = clearTime(t), bed = bedtimeNear(t), pk = peakAhead(t);
      CHARTS.curve = curveChart;
      return `<section class="card" data-id="system">${handle('system')}
        <div class="card-h"><h3>In your system</h3><span class="side">${st.halfLife} h half-life</span></div>
        <div class="chart" data-chart="curve" data-h="150"></div>
        <div class="trio">
          <div><div class="eyebrow">Now</div><div class="v">${fmt(a)}<small>mg</small></div></div>
          <div><div class="eyebrow">${pk.ts > t + 10 * 60e3 ? 'Peak ' + fmtTime(pk.ts).replace(' ', ' ') : 'At bed'}</div><div class="v">${fmt(pk.ts > t + 10 * 60e3 ? pk.mg : amountAt(bed))}<small>mg</small></div></div>
          <div><div class="eyebrow">&lt; ${st.sleepMg} mg</div><div class="v" style="font-size:${clr ? 20 : 24}px;white-space:nowrap">${clr ? fmtTime(clr) : 'Clear'}</div></div>
        </div></section>`;
    },
    quick: () => {
      const tiles = quickList().map(id => S.drinks[id]).map(d => {
        if (d.id === 'c-tea-jasmine') {
          const last = teaLast(), nx = last ? (last.steep || 1) + 1 : 0;
          return `<div class="tile ktile ttile ${tintOf(d.brand)}" data-id="${d.id}">
            <div class="tile-main"><span class="t-brand">Tea · loose leaf</span><span class="t-name">Jasmine</span>
              <span class="ksub">Log the dry leaf when you steep. Cups don't matter: the caffeine comes from the grams. Add a refill each time you top up the same leaves.</span></div>
            <div class="tpanel">
              <div class="tstep"><button data-act="tea-g" data-d="-0.5" aria-label="Less tea">−</button><span class="tg"><b>${teaG}</b> g dry</span><button data-act="tea-g" data-d="0.5" aria-label="More tea">+</button></div>
              <button class="tbtn main" data-act="tea-log" data-k="new">New leaves · ~${teaMg(teaG, 1)} mg</button>
              ${last ? `<button class="tbtn" data-act="tea-log" data-k="refill">Refill #${nx - 1} (${last.g} g) · ~${teaMg(last.g, nx)} mg</button>` : ''}
            </div></div>`;
        }
        if (d.id === 'c-kc-pacific') {
          const sd = kStrong ? (S.drinks['c-kc-pacific-strong'] || d) : d, last = defaultSize(d).ml;
          return `<div class="tile ktile ${tintOf(d.brand)}" data-id="${d.id}">
            <div class="tile-main"><span class="t-brand">${esc(d.brand)} · K-Cup</span><span class="t-name">Pacific Bold</span>
              <span class="ksub">~${sizeOf(sd, last).mg} mg${kStrong ? ' · Strong' : ''} · same at any size. Tap the button you pressed.</span></div>
            <div class="kpanel"><button class="kstrong" data-act="k-strong" aria-pressed="${kStrong}">STRONG</button>
              ${KROWS.map(r => `<div class="krow">${r.map(ml => `<button class="kbtn ${ml === last ? 'last' : ''}" data-act="k-log" data-ml="${ml}" aria-label="Log ${KOZ[ml]} brew">${KICON[ml]}</button>`).join('')}</div>`).join('')}
            </div></div>`;
        }
        const z = defaultSize(d), multi = d.sizes.length > 1;
        return `<div class="tile ${tintOf(d.brand)}" data-id="${d.id}" data-act="quick-drink" role="button" tabindex="0">
          <div class="tile-main">
            <span class="t-brand">${esc(d.brand)}</span><span class="t-name">${esc(drinkName(d))}</span></div>
          <div class="t-foot"><span class="t-mg">${z.mg}<small>mg</small></span>
          <button class="size-chip ${multi ? 'multi' : ''}" data-act="cycle-size" data-id="${d.id}" ${multi ? '' : 'tabindex="-1"'}>${fmtMl(z.ml)}</button></div></div>`;
      }).join('');
      return `<section class="card" data-id="quick">${handle('quick')}
        <div class="card-h"><h3>Quick add</h3><button class="side" data-act="rank">${ui.arrange ? 'drag tiles ↕' : S.layout.autoRank ? 'most drunk first ⚙' : 'reorder ⚙'}</button></div>
        <div class="pillrow">
          ${[1, 2, 3].map(n => `<button class="pbtn" data-act="quick-pill" data-n="${n}"><span class="n">−${n}</span><span class="m">${n * st.pillMg} mg</span></button>`).join('')}
          <button class="pbtn alt" data-act="add" data-kind="pill"><span class="n">−n</span><span class="m">custom</span></button>
        </div>
        <div class="tiles" id="quick-tiles">${tiles}
          <button class="tile other" data-act="add" data-kind="drink" data-static="1"><span class="plus">+</span><span class="s">Other drink<br>or custom</span></button>
        </div></section>`;
    },
    entries: () => {
      const list = data().es.filter(e => dayKey(e.ts) === tk).reverse();
      return `<section class="card" data-id="entries">${handle('entries')}
        <div class="card-h"><h3>Today’s log</h3><span class="side">${plural(list.length, 'entry', 'entries')}</span></div>
        <div class="list">${list.length ? list.map(rowHTML).join('') : '<div class="empty">Nothing yet today.</div>'}</div></section>`;
    },
    insights: () => `<section class="card" data-id="insights">${handle('insights')}
        <div class="card-h"><h3>Worth knowing</h3><button class="side" data-act="nav" data-view="stats">all →</button></div>
        <div class="ins">${insights(false).map(insHTML).join('')}</div></section>`,
    stock: () => {
      const s = pillStock(), ro = runOut();
      if (!s) return `<section class="card" data-id="stock">${handle('stock')}<div class="card-h"><h3>Pill bottle</h3></div><button class="btn" data-act="set-stock">Set pill count</button></section>`;
      const pct = Math.max(0, Math.min(1, s.left / st.bottleSize));
      return `<section class="card" data-id="stock">${handle('stock')}
        <div class="card-h"><h3>Pill bottle</h3><button class="side" data-act="nav" data-view="pills">details →</button></div>
        <div style="display:flex;align-items:baseline;gap:10px"><span style="font:800 46px/1 var(--font)">${s.left}</span><span class="muted" style="font-size:14px;font-weight:800">of ${st.bottleSize} left</span>
        <span class="ink2" style="margin-left:auto;font-size:13.5px;font-weight:800;text-align:right">${ro && ro.date ? 'empty ≈ ' + fmtDayShort(dayKey(ro.date)) : ''}</span></div>
        <div class="gauge" style="margin-top:12px"><i style="width:${pct * 100}%"></i></div></section>`;
    },
  };
  const body = S.layout.today.map(id => cards[id] ? cards[id]() : '').join('');
  return `<div class="arrange-bar"><span class="eyebrow">${ui.arrange ? 'Drag the handles to rearrange' : ''}</span>
    <button class="ghost-btn ${ui.arrange ? 'on' : ''}" data-act="arrange">${ui.arrange ? 'Done' : 'Arrange'}</button></div>
    <div id="today-cards" class="${ui.arrange ? 'arranging' : ''}">${body}</div>`;
};

function rowHTML(e) {
  const m = mgOf(e);
  const sub = [e.kind === 'drink' && e.ml ? fmtMl(e.ml) : '', e.note].filter(Boolean).join(' · ');
  const lbl = e.kind === 'pill' ? `<span class="tag">−${e.count}</span>${e.count === 1 ? 'Pill' : 'Pills'}` : `${e.count > 1 ? `<span class="tag d">×${e.count}</span>` : ''}${esc(e.label)}`;
  return `<button class="row" data-act="edit" data-id="${e.id}"><span class="t">${fmtTime(e.ts)}</span>
    <span class="l">${lbl}${sub ? `<small>${esc(sub)}</small>` : ''}</span><span class="mg">${fmt(m)}<small>mg</small></span></button>`;
}
const insHTML = i => `<div class="in ${i.tone}"><div><div class="tt">${esc(i.t)}</div><div class="bb">${esc(i.b)}</div></div></div>`;

VIEWS.log = () => {
  const { es } = data(); const st = S.settings;
  const groups = {}; for (const e of es) (groups[dayKey(e.ts)] = groups[dayKey(e.ts)] || []).push(e);
  const keys = Object.keys(groups).sort().reverse();
  const shown = keys.slice(0, ui.logDays);
  const html = shown.map(k => {
    const v = dayVal(k);
    return `<div class="day-h"><h4>${esc(relDay(k))}${relDay(k) !== fmtDayLong(k) ? `<em>${fmtDayShort(k)}</em>` : ''}</h4>
      <span class="sum ${v.mg > st.limit ? 'over' : ''}">${fmt(v.mg)} mg${v.pills ? ` · ${v.pills} pills` : ''}</span></div>
      <div class="card" style="padding:4px 16px;animation:none"><div class="list">${groups[k].slice().reverse().map(rowHTML).join('')}</div></div>`;
  }).join('');
  return `<div class="page-h"><h1>Log</h1><div style="display:flex;gap:8px"><button class="ghost-btn" data-act="import">Import</button><button class="ghost-btn on" data-act="add" data-kind="pill">+ Add</button></div></div>
    ${html || '<div class="card"><div class="empty">No entries yet. Tap + Add, or import your Keep note.</div></div>'}
    ${keys.length > shown.length ? `<button class="btn block" data-act="more-log">Show older days (${keys.length - shown.length})</button>` : ''}`;
};

VIEWS.stats = () => {
  const st = S.settings, tk = todayKey(), { first } = data();
  const R = ui.range, end = tk;
  const start = R === 'all' ? first : addDays(tk, -(R - 1));
  const chartStart = R === 'all' ? first : start;
  const keys = rangeKeys(chartStart <= end ? chartStart : end, end);
  const s = spanStats(start, end);
  const vals = keys.map(k => dayVal(k).mg);
  const roll = keys.map((k, i) => { if (k < first) return null; const w = rangeKeys(addDays(k, -6) < first ? first : addDays(k, -6), k); return w.reduce((a, x) => a + dayVal(x).mg, 0) / w.length; });
  const lbl = keys.map(fmtDayShort);
  CHARTS.daily = el => barChart(el, { vals, labels: lbl, limit: st.limit, line: keys.length > 6 ? roll : null, dim: i => keys[i] < first, tip: i => `${fmtDayLong(keys[i])} · ${fmt(vals[i])} mg${roll[i] != null && keys.length > 6 ? ` · 7d avg ${fmt(roll[i])}` : ''}`, defaultTip: 'tap a bar' });
  const pv = keys.map(k => dayVal(k).pills);
  CHARTS.pills = el => barChart(el, { vals: pv, labels: lbl, min: 4, dim: i => keys[i] < first, yfmt: v => fmt1(v), tip: i => `${fmtDayLong(keys[i])} · ${plural(pv[i], 'pill')}`, defaultTip: 'tap a bar' });
  // time of day (avg mg per hour, over tracked days in range)
  const hours = Array(24).fill(0);
  for (const e of data().es) { const k = dayKey(e.ts); if (k >= s.keys[0] && k <= end) hours[new Date(e.ts).getHours()] += mgOf(e); }
  const hv = hours.map(x => x / (s.days || 1));
  const hl = hours.map((_, h) => h === 0 ? '12a' : h === 12 ? '12p' : h < 12 ? h + 'a' : (h - 12) + 'p');
  CHARTS.hours = el => barChart(el, { vals: hv, labels: hl, color: () => 'var(--blue)', tip: i => `${hl[i]}–${hl[(i + 1) % 24]} · avg ${fmt(hv[i])} mg/day`, defaultTip: 'avg mg per day by hour' });
  // weekday
  const wd = Array(7).fill(0), wc = Array(7).fill(0);
  for (const k of s.keys) { const d = (keyToDate(k).getDay() + 6) % 7; wd[d] += dayVal(k).mg; wc[d]++; }
  const wv = wd.map((x, i) => wc[i] ? x / wc[i] : 0), wl = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  CHARTS.weekday = el => barChart(el, { vals: wv, labels: wl, limit: st.limit, tip: i => `${wl[i]} · avg ${fmt(wv[i])} mg (${plural(wc[i], 'day')})`, defaultTip: 'tap a bar' });
  // weekly totals (12 weeks)
  const wk0 = weekStart(tk), wks = Array.from({ length: 12 }, (_, i) => addDays(wk0, -(11 - i) * 7));
  const wkv = wks.map(w => rangeKeys(w, addDays(w, 6)).reduce((a, k) => a + dayVal(k).mg, 0));
  CHARTS.weekly = el => barChart(el, { vals: wkv, labels: wks.map(fmtDayShort), color: (v, i) => i === 11 ? 'var(--acc)' : 'var(--lavender)', dim: i => addDays(wks[i], 6) < first, tip: i => `Week of ${fmtDayShort(wks[i])} · ${fmt(wkv[i])} mg · ${fmt(wkv[i] / 7)}/day`, defaultTip: 'mg per week (Mon–Sun)' });
  CHARTS.heat = heatmap;

  // by source
  const src = {};
  for (const e of data().es) { const k = dayKey(e.ts); if (k < s.keys[0] || k > end) continue; const key = e.kind === 'pill' ? 'Caffeine pills' : e.label; const r = src[key] || (src[key] = { mg: 0, n: 0 }); r.mg += mgOf(e); r.n += Number(e.count) || 1; }
  const srcRows = Object.entries(src).sort((a, b) => b[1].mg - a[1].mg);
  const srcMax = srcRows[0]?.[1].mg || 1;

  // records (all time)
  const all = spanStats(first, tk);
  let longest = 0, cur = 0; for (const k of all.keys) { if (dayVal(k).mg <= st.limit) { cur++; longest = Math.max(longest, cur); } else cur = 0; }
  let useStreak = 0; for (let k = tk; k >= first; k = addDays(k, -1)) { if (dayVal(k).mg > 0) useStreak++; else if (k !== tk) break; }
  const firsts = s.keys.map(k => dayVal(k).first).filter(Boolean), lasts = s.keys.map(k => dayVal(k).last).filter(Boolean);
  const anyPrice = all.spend > 0;

  const rangeBtns = [[7, '7D'], [30, '30D'], [90, '90D'], ['all', 'All']].map(([v, l]) => `<button class="${R === v ? 'on' : ''}" data-act="range" data-v="${v}">${l}</button>`).join('');
  return `<div class="page-h"><h1>Stats</h1><div class="seg">${rangeBtns}</div></div>
  <div class="cols">
    <section class="card span2"><div class="quad">
      <div class="stat"><div class="eyebrow">Avg / day</div><div class="v">${fmt(s.avg)}<small>mg</small></div><div class="s">${plural(s.days, 'day')} tracked</div></div>
      <div class="stat"><div class="eyebrow">Total</div><div class="v">${fmt(s.mg)}<small>mg</small></div><div class="s">≈ ${fmt(s.mg / 95)} cups of coffee</div></div>
      <div class="stat"><div class="eyebrow">Pills / day</div><div class="v">${fmt1(s.avgPills)}</div><div class="s">${plural(s.pills, 'pill')} total</div></div>
      <div class="stat"><div class="eyebrow">Peak day</div><div class="v">${fmt(s.maxV)}<small>mg</small></div><div class="s">${s.maxK ? fmtDayLong(s.maxK) : '—'}</div></div>
      <div class="stat"><div class="eyebrow">Over ${st.limit}</div><div class="v ${s.over ? 'warn' : ''}">${s.over}<small>days</small></div><div class="s">${s.days ? fmt(s.over / s.days * 100) : 0}% of days</div></div>
      <div class="stat"><div class="eyebrow">Caffeine-free</div><div class="v">${s.free}<small>days</small></div><div class="s">${s.days ? fmt(s.free / s.days * 100) : 0}% of days</div></div>
    </div></section>

    <section class="card span2"><div class="card-h"><h3>Daily total</h3><span class="readout"></span></div>
      <div class="chart" data-chart="daily" data-h="190"></div>
      <div class="legend"><span><i style="background:var(--acc)"></i>under limit</span><span><i style="background:var(--warn)"></i>over</span>${keys.length > 6 ? '<span><i style="background:var(--ink);height:2px;vertical-align:3px"></i>7-day average</span>' : ''}</div></section>

    <section class="card"><div class="card-h"><h3>Insights</h3></div><div class="ins">${insights(true).map(insHTML).join('')}</div></section>

    <section class="card"><div class="card-h"><h3>Calendar</h3><span class="readout"></span></div>
      <div class="chart" data-chart="heat"></div>
      <div class="legend"><span><i style="background:var(--card2)"></i>none</span><span><i style="background:rgba(183,162,201,.4)"></i>low</span><span><i style="background:var(--acc)"></i>near limit</span><span><i style="background:var(--warn)"></i>over</span></div></section>

    <section class="card"><div class="card-h"><h3>Pills vs drinks</h3><span class="side">${fmt(s.mg ? s.pillMg / s.mg * 100 : 0)}% pills</span></div>
      <div class="split"><i style="width:${s.mg ? s.pillMg / s.mg * 100 : 0}%;background:var(--acc)"></i><i style="flex:1;background:var(--peach)"></i></div>
      <div class="legend" style="margin:0 0 14px"><span><i style="background:var(--acc)"></i>pills ${fmt(s.pillMg)} mg</span><span><i style="background:var(--peach)"></i>drinks ${fmt(s.drinkMg)} mg</span></div>
      <table class="tbl">${srcRows.map(([k, r]) => `<tr><td>${esc(k)}<div class="bar-mini" style="width:${r.mg / srcMax * 100}%;${k === 'Caffeine pills' ? '' : 'background:var(--peach)'}"></div></td><td class="r">${r.n}× · ${fmt(r.mg)} mg</td></tr>`).join('') || '<tr><td class="muted">No data in range</td></tr>'}</table></section>

    <section class="card"><div class="card-h"><h3>Pills per day</h3><span class="readout"></span></div><div class="chart" data-chart="pills" data-h="140"></div></section>

    <section class="card"><div class="card-h"><h3>Time of day</h3><span class="readout"></span></div><div class="chart" data-chart="hours" data-h="140"></div>
      <div class="legend">${firsts.length ? `<span>avg first dose <b class="ink2">${minutesToClock(avgClock(firsts))}</b></span><span>avg last dose <b class="ink2">${minutesToClock(avgClock(lasts))}</b></span>` : ''}</div></section>

    <section class="card"><div class="card-h"><h3>By weekday</h3><span class="readout"></span></div><div class="chart" data-chart="weekday" data-h="140"></div></section>

    <section class="card"><div class="card-h"><h3>Weekly totals</h3><span class="readout"></span></div><div class="chart" data-chart="weekly" data-h="140"></div></section>

    <section class="card"><div class="card-h"><h3>Records</h3><span class="side">all time</span></div><div class="kv">
      <div>Days tracked</div><div>${all.days}</div>
      <div>Lifetime caffeine</div><div>${fmt(all.mg)} mg <small>(${fmt1(all.mg / 1000)} g)</small></div>
      <div>Lifetime pills</div><div>${all.pills}</div>
      <div>Highest day</div><div>${fmt(all.maxV)} mg <small>${all.maxK ? fmtDayShort(all.maxK) : ''}</small></div>
      <div>Longest run ≤ ${st.limit} mg</div><div>${plural(longest, 'day')}</div>
      <div>Daily-use streak</div><div>${plural(useStreak, 'day')}</div>
      <div>Days over limit</div><div>${all.over}</div>
      ${anyPrice ? `<div>Spent (range)</div><div>${money(s.spend)}</div><div>Spent per day</div><div>${money(s.spend / (s.days || 1))}</div><div>Lifetime spend</div><div>${money(all.spend)}</div>` : ''}
    </div>${anyPrice ? '' : '<p class="muted" style="font-size:12.5px;margin:12px 0 0">Add prices in More → Drinks / Pills to track spending.</p>'}</section>

    <section class="card span2"><div class="card-h"><h3>Good to know</h3></div><ul class="facts">
      <li><b>400<small> mg</small></b><span>Health Canada’s daily max for adults, from all sources combined (coffee, tea, pop, pills, energy drinks).</span></li>
      <li><b>180<small> mg</small></b><span>Max caffeine allowed in one energy-drink serving in Canada — why Reign, Ghost and Bang here have less caffeine than the US cans.</span></li>
      <li><b>~5<small> h</small></b><span>Typical half-life. It varies a lot person to person (roughly 2–10 h), so adjust it in More if the sleep estimates feel off.</span></li>
      <li><b>45<small> min</small></b><span>Roughly how long until a dose peaks in your blood — the curve on Today models this.</span></li>
      <li><b>6<small> h</small></b><span>Caffeine taken 6 hours before bed still measurably cut sleep in a controlled study (Drake et al., 2013).</span></li>
      <li><b>1–2<small> wk</small></b><span>Daily use builds tolerance fast. Cutting back suddenly can cause headaches and fatigue for 2–9 days; tapering avoids most of it.</span></li>
    </ul></section>
  </div>`;
};

VIEWS.pills = () => {
  const st = S.settings, s = pillStock(), ro = runOut(), tk = todayKey();
  const w7 = spanStats(addDays(tk, -6), tk), w30 = spanStats(addDays(tk, -29), tk), all = spanStats(data().first, tk);
  const left = s ? s.left : 0, pct = s ? Math.max(0, Math.min(1, left / st.bottleSize)) : 0;
  const C = 2 * Math.PI * 64;
  const hist = Object.values(S.stock).filter(x => !x.del).sort((a, b) => b.ts - a.ts);
  const keys = rangeKeys(addDays(tk, -29), tk), pv = keys.map(k => dayVal(k).pills);
  CHARTS.pills30 = el => barChart(el, { vals: pv, labels: keys.map(fmtDayShort), min: 4, dim: i => keys[i] < data().first, yfmt: fmt1, tip: i => `${fmtDayLong(keys[i])} · ${plural(pv[i], 'pill')}`, defaultTip: 'last 30 days' });
  const costPer = st.bottlePrice ? st.bottlePrice / st.bottleSize : null;
  return `<div class="page-h"><h1>Pills</h1><span class="eyebrow">${st.pillMg} mg each</span></div>
  <div class="cols">
  <section class="card"><div class="ring-wrap">
      <div class="ring"><svg viewBox="0 0 150 150"><circle cx="75" cy="75" r="64" fill="none" stroke="var(--card2)" stroke-width="12"/>
        ${s && pct > 0 ? `<circle cx="75" cy="75" r="64" fill="none" stroke="${left <= 10 ? 'var(--warn)' : 'var(--acc)'}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${C * pct} ${C}"/>` : ''}</svg>
        <div class="c"><div class="v">${s ? left : '—'}</div><div class="s">of ${st.bottleSize} left</div></div></div>
      <div class="runout"><div class="eyebrow">${s ? 'Bottle empty' : 'Pill count'}</div>
        <div class="d">${ro && ro.date ? esc(fmtDayLong(dayKey(ro.date))) : s ? 'No recent use' : 'Set a count'}</div>
        <div class="s">${ro && ro.date ? `≈ ${fmt(ro.days)} days at ${fmt1(ro.rate)} pills/day<br>(14-day pace)` : ''}</div></div>
    </div>
    ${ro && ro.date && ro.days < 10 ? `<div class="lowstock">Under 10 days of pills left — time to restock.</div>` : ''}
    <div class="btns"><button class="btn pri" data-act="new-bottle">New bottle (${st.bottleSize})</button><button class="btn" data-act="set-stock">Set count</button></div>
  </section>
  <section class="card"><div class="quad">
      <div class="stat"><div class="eyebrow">Today</div><div class="v">${dayVal(tk).pills}</div><div class="s">${fmt(dayVal(tk).pillMg)} mg</div></div>
      <div class="stat"><div class="eyebrow">Last 7 days</div><div class="v">${w7.pills}</div><div class="s">${fmt1(w7.avgPills)} / day</div></div>
      <div class="stat"><div class="eyebrow">Last 30 days</div><div class="v">${w30.pills}</div><div class="s">${fmt1(w30.avgPills)} / day</div></div>
      <div class="stat"><div class="eyebrow">All time</div><div class="v">${all.pills}</div><div class="s">${fmt1(all.avgPills)} / day avg</div></div>
      <div class="stat"><div class="eyebrow">Pill mg / day</div><div class="v">${fmt(w30.pillMg / (w30.days || 1))}<small>mg</small></div><div class="s">30-day avg</div></div>
      <div class="stat"><div class="eyebrow">Bottle lasts</div><div class="v">${w30.avgPills ? fmt(st.bottleSize / w30.avgPills) : '—'}<small>days</small></div><div class="s">${costPer ? `${money(costPer)}/pill` : 'at 30-day pace'}</div></div>
  </div></section>
  <section class="card span2"><div class="card-h"><h3>Pills per day</h3><span class="readout"></span></div><div class="chart" data-chart="pills30" data-h="150"></div></section>
  <section class="card span2"><div class="card-h"><h3>Bottle history</h3></div><div class="list">
    ${hist.map(h => `<div class="row" style="grid-template-columns:1fr auto auto"><span class="l">${h.type === 'set' ? `Count set to ${h.n}` : `Added ${h.n}`}<small>${esc(fmtDayLong(dayKey(h.ts)))} · ${fmtTime(h.ts)}${h.note ? ' · ' + esc(h.note) : ''}</small></span><span></span><button class="small-btn" data-act="del-stock" data-id="${h.id}">Remove</button></div>`).join('') || '<div class="empty">No bottle events yet.</div>'}
  </div></section></div>`;
};

VIEWS.more = () => {
  const st = S.settings, sy = SYNC;
  const syncBlock = sy.token ? `
      <div class="${sy.status === 'err' ? 'err-box' : 'ok-box'}">${sy.status === 'err' ? esc(sy.error || 'Sync failed') : `Syncing with <b>${esc(sy.owner)}/${esc(sy.repo)}</b> (private)`}</div>
      <div class="kv"><div>Last synced</div><div>${sy.lastSync ? relDay(dayKey(sy.lastSync)) + ', ' + fmtTime(sy.lastSync) : 'never'}</div></div>
      <div class="btns"><button class="btn pri" data-act="sync-now">Sync now</button><button class="btn danger" data-act="sync-off">Disconnect</button></div>`
    : `<p class="help" style="margin-top:0">Logs save on this device and work offline. Connect a <b>private</b> GitHub repo to keep your phone and computer in sync.</p>
      <button class="btn pri block" data-act="sync-setup">Set up sync</button>`;
  const num = (k, label, sub, stepv = 1) => `<div class="set-row"><div class="lbl">${label}${sub ? `<small>${sub}</small>` : ''}</div><input class="inp" type="number" inputmode="decimal" step="${stepv}" data-set="${k}" value="${st[k] ?? ''}"></div>`;
  return `<div class="page-h"><h1>More</h1></div>
  <div class="cols">
  <section class="card"><div class="card-h"><h3>Sync</h3></div>${syncBlock}</section>
  <section class="card"><div class="card-h"><h3>Limits & body</h3></div>
    ${num('limit', 'Daily limit (mg)', 'Health Canada adult max is 400')}
    ${num('halfLife', 'Half-life (hours)', 'Typical 5 h · range ~2–10', 0.5)}
    ${num('sleepMg', 'Sleep line (mg)', 'Below this counts as cleared for sleep')}
    <div class="set-row"><div class="lbl">Bedtime<small>Used for the sleep estimates</small></div><input class="inp" type="time" data-set="bedtime" value="${st.bedtime}"></div>
    ${num('dayStart', 'New day starts at (hour)', 'Doses before this count as the previous day', 1)}
  </section>
  <section class="card"><div class="card-h"><h3>Pills</h3></div>
    ${num('pillMg', 'mg per pill')}
    ${num('bottleSize', 'Pills per bottle')}
    ${num('bottlePrice', 'Bottle price ($)', 'Optional — for cost tracking', 0.01)}
  </section>
  <section class="card"><div class="card-h"><h3>Drinks</h3><span class="side">${liveDrinks().length} drinks</span></div>
    <p class="help" style="margin:-4px 0 4px">${S.layout.fav.length} favourites · ${S.layout.quick.length} in Quick add. Values are from Canadian cans. Tap any drink to fix its caffeine or add sizes.</p>
    <div class="btns"><button class="btn pri" data-act="library">Browse & edit drinks</button><button class="btn" data-act="rank">Quick add order</button><button class="btn" data-act="drink-new">+ New drink</button></div>
  </section>
  <section class="card"><div class="card-h"><h3>Your data</h3></div>
    <div class="btns" style="margin-top:0"><button class="btn" data-act="export-json">Backup (.json)</button><button class="btn" data-act="import-json">Restore backup</button><button class="btn" data-act="export-csv">Export CSV</button><button class="btn" data-act="import">Import Keep note</button></div>
    <p class="muted" style="font-size:12.5px;margin:14px 0 0">${data().es.length} entries · restoring merges, it never deletes newer data.</p>
    <div class="btns"><button class="btn danger" data-act="wipe">${ui.wipeArmed ? 'Tap again to delete ALL entries' : 'Delete all entries…'}</button></div>
  </section>
  <section class="card"><div class="card-h"><h3>About</h3></div><p class="help" style="margin:0">Dose v2 · works fully offline once opened. Drink values from Canadian product labels (Nov 2026) — edit any that don’t match your can. Estimates of caffeine in your system are a model, not a measurement.</p></section>
  </div>`;
};

/* ---------------- render ---------------- */
function render() {
  if (!VIEWS[ui.view]) ui.view = 'today';
  const v = $('#view');
  const animate = ui._lastView !== ui.view;
  v.classList.toggle('no-anim', !animate);
  v.innerHTML = VIEWS[ui.view]();
  ui._lastView = ui.view;
  $$('.tab').forEach(t => t.classList.toggle('on', t.dataset.view === ui.view));
  drawCharts();
  if (ui.view === 'today' && ui.arrange) bindSortables();
  syncPill();
  saveUI();
}
function saveUI() { try { localStorage.setItem(LS_UI, JSON.stringify({ view: ui.view, range: ui.range })); } catch (e) { } }

/* ---------------- drag to reorder ---------------- */
function sortable(container, itemSel, { handleSel, grid, onEnd }) {
  container.addEventListener('pointerdown', e => {
    if (!ui.arrange) return;
    const h = handleSel ? e.target.closest(handleSel) : e.target.closest(itemSel);
    if (!h || !container.contains(h)) return;
    const item = h.closest(itemSel); if (!item || item.parentElement !== container || item.dataset.static) return;
    e.preventDefault(); dragging = true; item.classList.add('dragging');
    let scrollV = 0, raf = null;
    const tick = () => { if (scrollV) { window.scrollBy(0, scrollV); raf = requestAnimationFrame(tick); } else raf = null; };
    const move = ev => {
      ev.preventDefault();
      const items = [...container.children].filter(x => x !== item && x.matches(itemSel) && !x.dataset.static);
      let best = null, bd = Infinity;
      for (const it of items) { const r = it.getBoundingClientRect(); const d = Math.hypot(ev.clientX - (r.left + r.width / 2), ev.clientY - (r.top + r.height / 2)); if (d < bd) { bd = d; best = it; } }
      if (best) {
        const r = best.getBoundingClientRect();
        const before = grid ? (ev.clientY < r.top || (ev.clientY <= r.bottom && ev.clientX < r.left + r.width / 2)) : ev.clientY < r.top + r.height / 2;
        const ref = before ? best : best.nextElementSibling;
        if (ref !== item && item.nextElementSibling !== ref) container.insertBefore(item, ref);
      }
      scrollV = ev.clientY < 90 ? -10 : ev.clientY > innerHeight - 120 ? 10 : 0;
      if (scrollV && !raf) raf = requestAnimationFrame(tick);
    };
    const up = () => {
      scrollV = 0; dragging = false; item.classList.remove('dragging');
      document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up);
      onEnd([...container.children].filter(x => x.matches(itemSel) && !x.dataset.static).map(x => x.dataset.id));
    };
    document.addEventListener('pointermove', move, { passive: false });
    document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
  });
}
function bindSortables() {
  const tc = $('#today-cards'); if (tc) sortable(tc, '.card', { handleSel: '.handle', onEnd: ids => { setLayout('today', ids); commit(true); } });
  const qt = $('#quick-tiles'); if (qt) sortable(qt, '.tile', { grid: true, onEnd: ids => { setLayout('quick', ids); commit(true); } });
}

/* ---------------- sheet / toast ---------------- */
function openSheet(html, onMount) {
  const w = $('#sheet'); const ob = $('.sheet-body', w), body = ob.cloneNode(false); ob.replaceWith(body); // drop old listeners
  body.innerHTML = html; w.hidden = false; ui.sheet = true; $('#toast').hidden = true; $('.sheet', w).scrollTop = 0;
  document.body.style.overflow = 'hidden';
  onMount && onMount(body);
}
function closeSheet() { const was = ui.sheet; $('#sheet').hidden = true; ui.sheet = false; document.body.style.overflow = ''; if (was) render(); }
let toastT;
function toast(msg, undo) {
  const t = $('#toast'); $('.toast-msg', t).textContent = msg; const b = $('.toast-btn', t);
  b.hidden = !undo; b.textContent = 'Undo'; b.onclick = () => { t.hidden = true; undo && undo(); };
  t.hidden = false; t.style.animation = 'none'; t.offsetHeight; t.style.animation = '';
  clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, undo ? 5000 : 2800);
}

/* ---------------- drink picker (shared by Add entry + Library) ---------------- */
function filteredDrinks(ps) {
  let list = liveDrinks();
  if (ps.filter === 'fav') list = list.filter(d => S.layout.fav.includes(d.id));
  else if (ps.filter === 'zero') list = list.filter(d => d.sugar === 'zero');
  else if (ps.filter === 'full') list = list.filter(d => d.sugar !== 'zero');
  else if (ps.filter.startsWith('b:')) list = list.filter(d => d.brand === ps.filter.slice(2));
  const q = norm(ps.q || '');
  if (q) { const ws = q.split(' '); list = liveDrinks().filter(d => { const t = norm(drinkLabel(d) + ' ' + SUGAR_LABEL[d.sugar]); return ws.every(w => t.includes(w)); }); }
  return list;
}
function filterChips(ps) {
  const brands = [...new Set(liveDrinks().map(d => d.brand))];
  const chips = [['fav', '♥ Favourites'], ['all', 'All'], ['zero', 'Zero sugar'], ['full', 'Sugar'], ...brands.map(b => ['b:' + b, b])];
  return chips.map(([v, l]) => `<button class="fchip ${ps.filter === v && !ps.q ? 'on' : ''}" data-filter="${esc(v)}">${esc(l)}</button>`).join('');
}
function groupedHTML(list, rowFn) {
  const groups = {}; list.forEach(d => (groups[d.brand] = groups[d.brand] || []).push(d));
  return Object.entries(groups).map(([b, ds]) => `<div class="dgroup ${tintOf(b)}"><h5>${esc(b)} <span style="color:var(--ov1)">${ds.length}</span></h5>${ds.map(rowFn).join('')}</div>`).join('')
    || '<div class="empty">No drinks match. Try “All”, or make it with + New drink.</div>';
}
const sugarBadge = d => `<span class="sug ${d.sugar}">${SUGAR_LABEL[d.sugar] || ''}</span>`;
function sizeBtns(d, selMl, attr) {
  return d.sizes.map(z => `<button class="szb ${selMl !== undefined && (z.ml || null) === (selMl || null) ? 'on' : ''}" ${attr}="${d.id}" data-ml="${z.ml || ''}"><span class="ml">${sizeHTML(z.ml)}</span><span class="mg">${z.mg}<small>mg</small></span></button>`).join('');
}
function pickerTop(ps) {
  return `<input class="inp" data-q type="search" placeholder="Search drinks, e.g. “mango” or “reign”" value="${esc(ps.q)}" autocomplete="off">
    <div class="filters">${filterChips(ps)}</div>`;
}
function wirePicker(root, ps, redrawList) {
  root.addEventListener('input', ev => { if (ev.target.matches('[data-q]')) { ps.q = ev.target.value; redrawList(); root.querySelector('.filters').innerHTML = filterChips(ps); } });
  root.addEventListener('click', ev => {
    const fc = ev.target.closest('[data-filter]'); if (!fc) return;
    ps.filter = fc.dataset.filter; ps.q = ''; const qi = root.querySelector('[data-q]'); if (qi) qi.value = '';
    root.querySelector('.filters').innerHTML = filterChips(ps); redrawList();
  });
}

/* ---------------- entry sheet ---------------- */
function entrySheet(e, kind) {
  const isNew = !e; const st = S.settings;
  const first = S.drinks[quickList()[0]] || liveDrinks()[0];
  const f = e ? { ...e } : { kind: kind || 'pill', count: 1, ts: now(), mgEach: st.pillMg, drinkId: first.id, ml: defaultSize(first).ml, label: '', note: '' };
  if (isNew && f.kind === 'drink') f.mgEach = defaultSize(first).mg;
  const ps = { q: '', filter: S.layout.fav.length ? 'fav' : 'all' };
  const sel = () => S.drinks[f.drinkId];
  const listHTML = () => groupedHTML(filteredDrinks(ps), d => `<div class="drow ${f.drinkId === d.id ? 'sel' : ''}">
      <div class="drow-top"><div class="drow-name">${esc(drinkName(d))}</div>${sugarBadge(d)}</div>
      <div class="dsizes">${sizeBtns(d, f.drinkId === d.id ? f.ml : undefined, 'data-pick')}</div></div>`);
  const totalTxt = () => `= <b>${fmt((Number(f.count) || 0) * (Number(f.mgEach) || 0))} mg</b>${f.kind === 'pill' ? ` · logged as −${f.count}` : f.kind === 'drink' && sel() ? ` · ${esc(drinkName(sel()))}${f.ml ? ' · ' + fmtMl(f.ml) : ''}` : ''}`;
  const draw = () => `<h2>${isNew ? 'Add entry' : 'Edit entry'}</h2>
    <div class="seg" style="margin-bottom:14px">${['pill', 'drink', 'custom'].map(k => `<button class="${f.kind === k ? 'on' : ''}" data-k="${k}">${k === 'pill' ? 'Pills' : k === 'drink' ? 'Drink' : 'Custom'}</button>`).join('')}</div>
    ${f.kind === 'drink' ? `<div class="field"><span>Pick a drink & size</span>${pickerTop(ps)}
      <div class="dlist" style="max-height:44vh;overflow-y:auto;overflow-x:hidden;padding-right:2px">${listHTML()}</div></div>` : ''}
    ${f.kind === 'custom' ? `<label class="field"><span>What</span><input class="inp" data-f="label" value="${esc(f.label)}" placeholder="e.g. Tim Hortons large coffee"></label>` : ''}
    <div class="two">
      <label class="field"><span>${f.kind === 'pill' ? 'Pills' : 'How many'}</span><div class="stepper"><button data-step="-1">−</button><input data-f="count" type="number" inputmode="decimal" step="0.5" min="0" value="${f.count}"><button data-step="1">+</button></div></label>
      <label class="field"><span>mg each</span><input class="inp" data-f="mgEach" type="number" inputmode="numeric" value="${f.mgEach ?? ''}"></label>
    </div>
    <div class="preview-total">${totalTxt()}</div>
    <label class="field"><span>When</span><input class="inp" data-f="ts" type="datetime-local" value="${toLocalInput(f.ts)}"></label>
    <label class="field"><span>Note (optional)</span><input class="inp" data-f="note" value="${esc(f.note || '')}" placeholder="before gym, studying…"></label>
    <div class="btns"><button class="btn pri" data-save style="flex:1">${isNew ? 'Log it' : 'Save'}</button>${isNew ? '' : '<button class="btn danger" data-del>Delete</button>'}<button class="btn" data-act="close-sheet">Cancel</button></div>`;
  let root;
  const redrawList = () => { const l = root.querySelector('.dlist'); if (l) { const y = l.scrollTop; l.innerHTML = listHTML(); l.scrollTop = y; } };
  const refreshTotals = () => { root.querySelector('.preview-total').innerHTML = totalTxt(); };
  const mount = r => {
    root = r; root.innerHTML = draw();
    if (!root._wired) { root._wired = true; wirePicker(root, ps, redrawList); }
    root.onclick = ev => {
      const k = ev.target.closest('[data-k]'); if (k) { f.kind = k.dataset.k; if (f.kind === 'pill') f.mgEach = st.pillMg; if (f.kind === 'drink') { const d = sel() || first; f.drinkId = d.id; const z = defaultSize(d); f.ml = z.ml; f.mgEach = z.mg; } return mount(root); }
      const pk = ev.target.closest('[data-pick]'); if (pk) {
        const d = S.drinks[pk.dataset.pick], z = sizeOf(d, Number(pk.dataset.ml) || null);
        f.drinkId = d.id; f.ml = z.ml; f.mgEach = z.mg;
        root.querySelector('[data-f="mgEach"]').value = z.mg; redrawList(); refreshTotals(); return;
      }
      const sp = ev.target.closest('[data-step]'); if (sp) { f.count = Math.max(0, (Number(f.count) || 0) + Number(sp.dataset.step)); root.querySelector('[data-f="count"]').value = f.count; refreshTotals(); return; }
      if (ev.target.closest('[data-save]')) {
        if (!(Number(f.count) > 0)) return toast('Amount must be more than 0');
        const rec = { ...(e || { id: uid() }), kind: f.kind, count: Number(f.count), mgEach: Number(f.mgEach) || 0, ts: f.ts, note: (f.note || '').trim() };
        if (f.kind === 'pill') { rec.label = 'Caffeine pill'; delete rec.drinkId; delete rec.ml; }
        else if (f.kind === 'drink') { const d = sel(); rec.drinkId = d.id; rec.ml = f.ml || null; rec.label = drinkLabel(d); if (isNew || e.drinkId !== d.id) rec.price = d.price || null; if (f.ml) setLayout('sz', { ...S.layout.sz, [d.id]: f.ml }); }
        else { rec.label = (f.label || '').trim() || 'Custom'; delete rec.drinkId; delete rec.ml; }
        if (rec.approx && e && rec.ts !== e.ts) { rec.approx = false; rec.note = rec.note.replace('imported · time approx', '').trim(); }
        put('entries', rec); bump(); closeSheet(); commit();
        toast(isNew ? `Logged · ${fmt(mgOf(rec))} mg` : 'Saved');
        return;
      }
      if (ev.target.closest('[data-del]')) { const id = e.id; del('entries', id); bump(); closeSheet(); commit(); toast('Entry deleted', () => { put('entries', { ...S.entries[id], del: false }); bump(); commit(); }); }
    };
    root.oninput = ev => {
      const k = ev.target.dataset.f; if (!k) return;
      if (k === 'ts') { const v = new Date(ev.target.value).getTime(); if (!isNaN(v)) f.ts = v; }
      else f[k] = ev.target.value;
      refreshTotals();
    };
  };
  openSheet('', mount);
}

/* ---------------- drink library ---------------- */
function librarySheet() {
  const ps = { q: '', filter: 'all' };
  let root;
  const listHTML = () => groupedHTML(filteredDrinks(ps), d => {
    const fav = S.layout.fav.includes(d.id), pin = S.layout.quick.includes(d.id);
    return `<div class="drow">
      <div class="drow-top"><button class="drow-name" style="text-align:left" data-edit="${d.id}">${esc(drinkName(d))}<small>${SUGAR_LABEL[d.sugar]}${d.price ? ' · ' + money(d.price) : ''}${d.cat ? '' : ' · edited'}</small></button>
        <button class="icon-btn heart ${fav ? 'on' : ''}" data-fav="${d.id}" aria-label="Favourite">${fav ? '♥' : '♡'}</button>
        <button class="icon-btn pin ${pin ? 'on' : ''}" data-pin="${d.id}" aria-label="Quick add">⚡</button></div>
      <div class="dsizes">${d.sizes.map(z => `<span class="szb"><span class="ml">${sizeHTML(z.ml)}</span><span class="mg">${z.mg}<small>mg</small></span></span>`).join('')}</div>
      ${d.note ? `<div class="muted" style="font-size:12.5px;font-weight:700;margin-top:8px">${esc(d.note)}</div>` : ''}</div>`;
  });
  const redrawList = () => { const l = root.querySelector('.dlist'); if (l) l.innerHTML = listHTML(); };
  openSheet(`<h2>Drinks</h2>
    <p class="help" style="margin:-6px 0 10px">♥ = favourite (shown first when logging) · ⚡ = on Quick add. Tap a name to edit caffeine, sizes or price.</p>
    <div class="btns" style="margin:0 0 12px"><button class="btn pri" data-new style="flex:1">+ New drink</button><button class="btn" data-act="rank">Quick add order</button></div>
    ${pickerTop(ps)}<div class="dlist"></div>`, r => {
    root = r; redrawList(); wirePicker(root, ps, redrawList);
    root.onclick = ev => {
      const fv = ev.target.closest('[data-fav]'); if (fv) { const id = fv.dataset.fav, a = S.layout.fav; setLayout('fav', a.includes(id) ? a.filter(x => x !== id) : [...a, id]); commit(true); redrawList(); return; }
      const pn = ev.target.closest('[data-pin]'); if (pn) { const id = pn.dataset.pin, a = S.layout.quick, on = a.includes(id); setLayout('quick', on ? a.filter(x => x !== id) : [...a, id]); commit(true); redrawList(); toast(on ? 'Removed from Quick add' : 'Added to Quick add'); return; }
      const ed = ev.target.closest('[data-edit]'); if (ed) return drinkSheet(S.drinks[ed.dataset.edit], librarySheet);
      if (ev.target.closest('[data-new]')) return drinkSheet(null, librarySheet);
    };
  });
}

/* ---------------- quick add order ---------------- */
function rankSheet() {
  let root;
  const draw = () => {
    const auto = S.layout.autoRank, ids = quickList(), c = drinkCounts();
    return `<h2>Quick add order</h2>
    <button class="toggle" data-auto style="width:100%;text-align:left"><div>Most drunk first<small>Sorts by how often you've logged each drink. Turn off to set your own order.</small></div><span class="sw ${auto ? 'on' : ''}"></span></button>
    <div class="rank">${ids.map((id, i) => { const d = S.drinks[id], z = defaultSize(d); return `<div class="rank-row">
      <span class="n">${i + 1}</span><div class="nm">${esc(drinkName(d))}<small>${esc(d.brand)} · ${fmtMl(z.ml)} · ${c[id] || 0}× logged</small></div>
      <button class="icon-btn" data-up="${i}" ${auto || i === 0 ? 'disabled' : ''} aria-label="Move up">↑</button>
      <button class="icon-btn" data-down="${i}" ${auto || i === ids.length - 1 ? 'disabled' : ''} aria-label="Move down">↓</button>
      <button class="icon-btn" data-rm="${id}" aria-label="Remove">✕</button></div>`; }).join('') || '<div class="empty">Nothing on Quick add yet.</div>'}</div>
    <div class="btns"><button class="btn pri" data-act="library" style="flex:1">+ Add drinks</button><button class="btn" data-act="close-sheet">Done</button></div>
    <p class="muted" style="font-size:12.5px;font-weight:700;margin:12px 2px 0">Tip: on Today, tap Arrange and drag tiles around too.</p>`;
  };
  const move = (i, dir) => { const a = [...S.layout.quick]; const j = i + dir; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; setLayout('quick', a); commit(true); root.innerHTML = draw(); };
  openSheet('', r => {
    root = r; root.innerHTML = draw();
    root.onclick = ev => {
      if (ev.target.closest('[data-auto]')) { setLayout('autoRank', !S.layout.autoRank); commit(true); root.innerHTML = draw(); return; }
      const up = ev.target.closest('[data-up]'); if (up) return move(+up.dataset.up, -1);
      const dn = ev.target.closest('[data-down]'); if (dn) return move(+dn.dataset.down, 1);
      const rm = ev.target.closest('[data-rm]'); if (rm) { setLayout('quick', S.layout.quick.filter(x => x !== rm.dataset.rm)); commit(true); root.innerHTML = draw(); }
    };
  });
}

/* ---------------- drink editor ---------------- */
function drinkSheet(d, back) {
  const isNew = !d;
  const f = d ? JSON.parse(JSON.stringify(d)) : { id: 'd-' + uid(), brand: '', line: '', flavor: '', sugar: 'zero', sizes: [{ ml: 473, mg: '' }], price: '', note: '', order: 80 };
  let fav = isNew ? true : S.layout.fav.includes(f.id), pin = isNew ? true : S.layout.quick.includes(f.id);
  const brands = [...new Set(liveDrinks().map(x => x.brand))];
  let root;
  const sizesHTML = () => f.sizes.map((z, i) => `<div class="size-row">
      <div class="unit-wrap" data-u="mL"><input class="inp" type="number" inputmode="numeric" placeholder="size" data-zml="${i}" value="${z.ml ?? ''}"></div>
      <div class="unit-wrap" data-u="mg"><input class="inp" type="number" inputmode="numeric" placeholder="caffeine" data-zmg="${i}" value="${z.mg ?? ''}"></div>
      <button class="icon-btn" data-zrm="${i}" ${f.sizes.length === 1 ? 'disabled' : ''} aria-label="Remove size">✕</button></div>`).join('');
  const draw = () => `<h2>${isNew ? 'New drink' : 'Edit drink'}</h2>
    <div class="field"><span>Brand</span><div class="brand-chips" style="margin-bottom:8px">${brands.map(b => `<button class="fchip ${f.brand === b ? 'on' : ''}" data-brand="${esc(b)}">${esc(b)}</button>`).join('')}</div>
      <input class="inp" data-f="brand" value="${esc(f.brand)}" placeholder="or type a new brand"></div>
    <div class="two"><label class="field"><span>Line (optional)</span><input class="inp" data-f="line" value="${esc(f.line)}" placeholder="Ultra, Java…"></label>
      <label class="field"><span>Flavour</span><input class="inp" data-f="flavor" value="${esc(f.flavor)}" placeholder="Mango Loco"></label></div>
    <div class="field"><span>Sugar</span><div class="seg">${Object.entries(SUGAR_LABEL).map(([k, l]) => `<button class="${f.sugar === k ? 'on' : ''}" data-sugar="${k}">${l}</button>`).join('')}</div></div>
    <div class="field"><span>Sizes & caffeine</span><div class="size-rows">${sizesHTML()}</div>
      <div class="presets">${SIZE_PRESETS.map(ml => `<button data-addsize="${ml}">+ ${ml} mL</button>`).join('')}<button data-addsize="0">+ one size</button></div>
      <div class="muted" style="font-size:12.5px;font-weight:700">New sizes guess the caffeine from your first size — check the can.</div></div>
    <div class="two"><label class="field"><span>Price per can ($)</span><input class="inp" data-f="price" type="number" inputmode="decimal" step="0.01" value="${f.price ?? ''}" placeholder="optional"></label>
      <label class="field"><span>Note</span><input class="inp" data-f="note" value="${esc(f.note || '')}" placeholder="optional"></label></div>
    <button class="toggle" data-tg="fav" style="width:100%;text-align:left"><div>♥ Favourite<small>Shown first when you log a drink</small></div><span class="sw ${fav ? 'on' : ''}"></span></button>
    <button class="toggle" data-tg="pin" style="width:100%;text-align:left"><div>⚡ On Quick add<small>A one-tap tile on Today</small></div><span class="sw ${pin ? 'on' : ''}"></span></button>
    <div class="btns"><button class="btn pri" data-save style="flex:1">Save</button>${isNew ? '' : '<button class="btn danger" data-del>Delete</button>'}<button class="btn" data-cancel>Cancel</button></div>`;
  const done = () => back ? back() : closeSheet();
  const mount = r => {
    root = r; root.innerHTML = draw();
    root.oninput = ev => {
      const t = ev.target;
      if (t.dataset.f) f[t.dataset.f] = t.value;
      if (t.dataset.zml !== undefined) f.sizes[+t.dataset.zml].ml = t.value === '' ? null : Number(t.value);
      if (t.dataset.zmg !== undefined) f.sizes[+t.dataset.zmg].mg = t.value === '' ? '' : Number(t.value);
      if (t.dataset.f === 'brand') root.querySelectorAll('[data-brand]').forEach(b => b.classList.toggle('on', b.dataset.brand === t.value));
    };
    root.onclick = ev => {
      const b = ev.target.closest('[data-brand]'); if (b) { f.brand = b.dataset.brand; root.querySelector('[data-f="brand"]').value = f.brand; root.querySelectorAll('[data-brand]').forEach(x => x.classList.toggle('on', x === b)); return; }
      const sg = ev.target.closest('[data-sugar]'); if (sg) { f.sugar = sg.dataset.sugar; root.querySelectorAll('[data-sugar]').forEach(x => x.classList.toggle('on', x === sg)); return; }
      const as = ev.target.closest('[data-addsize]'); if (as) {
        const ml = Number(as.dataset.addsize) || null; const ref = f.sizes.find(z => z.ml && Number(z.mg) > 0);
        const mg = ml && ref ? Math.round(ref.mg / ref.ml * ml) : '';
        if (f.sizes.length === 1 && !f.sizes[0].mg && f.sizes[0].mg !== 0) f.sizes[0] = { ml, mg }; else f.sizes.push({ ml, mg });
        f.sizes.sort((a, b) => (a.ml || 0) - (b.ml || 0));
        root.querySelector('.size-rows').innerHTML = sizesHTML(); return;
      }
      const zr = ev.target.closest('[data-zrm]'); if (zr) { f.sizes.splice(+zr.dataset.zrm, 1); root.querySelector('.size-rows').innerHTML = sizesHTML(); return; }
      const tg = ev.target.closest('[data-tg]'); if (tg) { if (tg.dataset.tg === 'fav') fav = !fav; else pin = !pin; tg.querySelector('.sw').classList.toggle('on'); return; }
      if (ev.target.closest('[data-cancel]')) return done();
      if (ev.target.closest('[data-save]')) {
        const sizes = f.sizes.filter(z => z.mg !== '' && z.mg != null && !isNaN(z.mg)).map(z => ({ ml: z.ml || null, mg: Number(z.mg) }));
        if (!f.brand.trim()) return toast('Pick or type a brand');
        if (!f.flavor.trim() && !f.line.trim()) return toast('Add a flavour');
        if (!sizes.length) return toast('Add at least one size with caffeine');
        put('drinks', { ...f, brand: f.brand.trim(), line: f.line.trim(), flavor: f.flavor.trim(), sizes, price: f.price === '' || f.price == null ? null : Number(f.price), cat: isNew ? false : f.cat });
        const L = S.layout;
        setLayout('fav', fav ? [...new Set([...L.fav, f.id])] : L.fav.filter(x => x !== f.id));
        setLayout('quick', pin ? [...new Set([...S.layout.quick, f.id])] : S.layout.quick.filter(x => x !== f.id));
        bump(); commit(); done(); toast('Drink saved'); return;
      }
      if (ev.target.closest('[data-del]')) {
        del('drinks', f.id); setLayout('quick', S.layout.quick.filter(x => x !== f.id)); setLayout('fav', S.layout.fav.filter(x => x !== f.id));
        bump(); commit(); done(); toast('Drink removed (past logs keep their values)'); return;
      }
    };
  };
  openSheet('', mount);
}

/* ---------------- import sheet ---------------- */
const dmg = d => (d.sizes.find(x => x.ml === 473) || d.sizes[0]).mg;
function importSheet() {
  let parsed = null; const mgFix = {};
  const draw = text => {
    let prev = '';
    if (parsed) {
      const exist = parsed.items.filter(i => S.entries[i.id]).length;
      const fresh = parsed.items.filter(i => !S.entries[i.id]);
      const tot = fresh.reduce((a, i) => a + (i.isPill ? i.count * S.settings.pillMg : i.drink ? i.count * dmg(i.drink) : i.count * (Number(mgFix[i.id]) || 0)), 0);
      prev = `<div class="preview-total">${plural(fresh.length, 'new entry', 'new entries')} · ${fmt(tot)} mg${exist ? ` · ${exist} already in the app (skipped)` : ''}</div>
      <div class="list" style="margin-bottom:14px">${fresh.map(i => `<div class="row" style="grid-template-columns:70px 1fr auto"><span class="t">${fmtDayShort(i.day)}</span>
        <span class="l">${i.isPill ? `<span class="tag">−${i.count}</span>Pills` : i.drink ? `${i.count > 1 ? `<span class="tag d">×${i.count}</span>` : ''}${esc(drinkLabel(i.drink))}<small>“${esc(i.text)}”</small>` : `<span class="warn">Unknown:</span> ${esc(i.text)}<small>enter mg each →</small>`}</span>
        ${!i.isPill && !i.drink ? `<input class="inp" style="width:80px;height:36px" type="number" data-fix="${i.id}" value="${mgFix[i.id] ?? ''}" placeholder="mg">` : `<span class="mg">${fmt(i.isPill ? i.count * S.settings.pillMg : i.count * dmg(i.drink))}<small>mg</small></span>`}</div>`).join('') || '<div class="empty">Nothing new to import.</div>'}</div>
      ${parsed.skipped.length ? `<p class="muted" style="font-size:12px">Ignored lines: ${parsed.skipped.map(esc).join(' · ')}</p>` : ''}
      ${fresh.length ? `<button class="btn pri block" data-go>Import ${plural(fresh.length, 'entry', 'entries')}</button>` : ''}`;
    }
    return `<h2>Import from Keep</h2>
      <p class="help" style="margin-top:-6px">Paste your note as-is. Day lines like <code>Sat Nov 28</code>, then <code>-2</code> for pills or <code>-1 monster ultra</code> for drinks. Times get spread through the day. Re-importing the same note won’t duplicate anything.</p>
      <label class="field"><textarea class="inp" data-text placeholder="Wed Nov 25:\n-2\n-1 reign">${esc(text || '')}</textarea></label>
      <button class="btn block" data-parse style="margin-bottom:16px">Preview</button>${prev}`;
  };
  let text = '';
  const mount = root => {
    root.innerHTML = draw(text);
    root.oninput = ev => { if (ev.target.dataset.text != null) text = ev.target.value; if (ev.target.dataset.fix) mgFix[ev.target.dataset.fix] = ev.target.value; };
    root.onclick = ev => {
      if (ev.target.closest('[data-parse]')) { parsed = parseKeep(text); return mount(root); }
      if (ev.target.closest('[data-go]')) {
        let n = 0;
        for (const it of parsed.items) { if (S.entries[it.id]) continue; const e = itemToEntry(it, S, mgFix[it.id]); put('entries', e); n++; }
        bump(); closeSheet(); commit(); toast(`Imported ${plural(n, 'entry', 'entries')}`);
      }
    };
  };
  openSheet('', mount);
}

/* ---------------- stock sheet ---------------- */
function stockSheet() {
  const s = pillStock();
  openSheet(`<h2>Set pill count</h2><p class="help" style="margin-top:-6px">Count what’s in the bottle right now. Pills you log after this are subtracted automatically.</p>
    <label class="field"><span>Pills in bottle now</span><input class="inp" type="number" inputmode="numeric" data-n value="${s ? s.left : S.settings.bottleSize}"></label>
    <div class="btns"><button class="btn pri" data-save style="flex:1">Save</button><button class="btn" data-act="close-sheet">Cancel</button></div>`,
    root => root.onclick = ev => {
      if (!ev.target.closest('[data-save]')) return;
      const n = parseInt(root.querySelector('[data-n]').value, 10); if (isNaN(n) || n < 0) return toast('Enter a number');
      put('stock', { id: uid(), type: 'set', n, ts: now() }); bump(); closeSheet(); commit(); toast(`Bottle set to ${n}`);
    });
}

/* ---------------- sync (GitHub private repo) ---------------- */
const GH = 'https://api.github.com';
function loadSync() { try { return { status: 'off', ...(JSON.parse(localStorage.getItem(LS_SYNC)) || {}) }; } catch (e) { return { status: 'off' }; } }
function saveSync() { localStorage.setItem(LS_SYNC, JSON.stringify(SYNC)); }
const b64enc = str => { const bytes = new TextEncoder().encode(str); let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(bin); };
const b64dec = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), c => c.charCodeAt(0)));
function ghHeaders(token) { return { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }; }
async function ghFetch(path, opts = {}, cfg = SYNC) {
  const r = await fetch(GH + path, { ...opts, cache: 'no-store', headers: { ...ghHeaders(cfg.token), ...(opts.body ? { 'Content-Type': 'application/json' } : {}) } });
  return r;
}
function ghError(r, j) {
  if (r.status === 401) return 'Token rejected or expired — paste a new one in More → Sync.';
  if (r.status === 403) return 'Token lacks permission. It needs Contents: Read and write on this repo.';
  if (r.status === 404) return 'Repo not found. Check the username/repo name, and that the token can access it.';
  return `GitHub error ${r.status}${j && j.message ? ': ' + j.message : ''}`;
}
function merge(a, b) {
  if (!b) return a;
  const o = { v: 1 };
  for (const c of ['entries', 'drinks', 'stock']) {
    o[c] = { ...(a[c] || {}) };
    for (const [id, r] of Object.entries(b[c] || {})) { const x = o[c][id]; if (!x || (r.u || 0) > (x.u || 0)) o[c][id] = r; }
  }
  for (const c of ['settings', 'layout']) { const x = a[c], y = b[c]; o[c] = !x ? y : !y ? x : ((y.u || 0) > (x.u || 0) ? y : x); }
  return normalize(o);
}
function differs(a, b) {
  if (!b) return true;
  for (const c of ['entries', 'drinks', 'stock']) { const bb = b[c] || {}; for (const [id, r] of Object.entries(a[c])) if (!bb[id] || bb[id].u !== r.u) return true; }
  return (a.settings.u !== (b.settings || {}).u) || (a.layout.u !== (b.layout || {}).u);
}
let syncT = null, syncing = false, syncAgain = false;
function scheduleSync(ms = 2500) { if (!SYNC.token) return; clearTimeout(syncT); syncT = setTimeout(syncNow, ms); }
async function syncNow() {
  if (!SYNC.token) return;
  if (syncing) { syncAgain = true; return; }
  if (!navigator.onLine) { SYNC.status = 'offline'; syncPill(); return; }
  syncing = true; SYNC.status = 'busy'; syncPill();
  try {
    for (let attempt = 0; attempt < 4; attempt++) {
      const path = `/repos/${encodeURIComponent(SYNC.owner)}/${encodeURIComponent(SYNC.repo)}/contents/dose-data.json`;
      const r = await ghFetch(path);
      let remote = null, sha = null;
      if (r.status === 200) { const j = await r.json(); sha = j.sha; remote = j.content ? JSON.parse(b64dec(j.content)) : null; }
      else if (r.status !== 404) { let j = null; try { j = await r.json(); } catch (e) { } throw new Error(ghError(r, j)); }
      const before = JSON.stringify(S);
      const merged = merge(S, remote);
      if (JSON.stringify(merged) !== before) { S = merged; bump(); persist(); if (!ui.sheet && !dragging) render(); }
      if (!differs(S, remote)) break;
      const body = JSON.stringify({ message: `sync ${new Date().toISOString()}`, content: b64enc(JSON.stringify(S)), ...(sha ? { sha } : {}) });
      const p = await ghFetch(path, { method: 'PUT', body });
      if (p.status === 200 || p.status === 201) break;
      if (p.status === 409 || p.status === 422) continue; // someone else wrote first — re-merge
      let j = null; try { j = await p.json(); } catch (e) { }
      throw new Error(ghError(p, j));
    }
    SYNC.status = 'ok'; SYNC.error = null; SYNC.lastSync = now();
    if (window.LIFE) LIFE.schedule(200);
  } catch (e) {
    SYNC.status = navigator.onLine ? 'err' : 'offline'; SYNC.error = e.message || String(e);
  } finally {
    syncing = false; saveSync(); syncPill();
    if (ui.view === 'more' && !ui.sheet) render();
    if (syncAgain) { syncAgain = false; scheduleSync(500); }
  }
}
function syncPill() {
  const p = $('.sync-pill'); if (!p) return;
  const st = SYNC.token ? SYNC.status : 'off';
  p.className = 'sync-pill ' + ({ ok: 'ok', busy: 'busy', err: 'err', offline: 'off', off: 'off' }[st] || 'off');
  $('.sync-label', p).textContent = !SYNC.token ? 'Local' : st === 'busy' ? 'Syncing' : st === 'err' ? 'Sync error' : st === 'offline' ? 'Offline' : 'Synced';
}
function syncSheet() {
  const f = { owner: SYNC.owner || '', repo: SYNC.repo || 'dose-data', token: '' };
  const draw = (msg, ok) => `<h2>Set up sync</h2>
    ${msg ? `<div class="${ok ? 'ok-box' : 'err-box'}">${esc(msg)}</div>` : ''}
    <div class="help"><ol>
      <li>On GitHub, create a new <b>private</b> repo named <code>dose-data</code> (tick “Add a README”).</li>
      <li>Go to <b>Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token</b>.</li>
      <li>Repository access: <b>Only select repositories</b> → <code>dose-data</code>. Permissions → Repository permissions → <b>Contents: Read and write</b>.</li>
      <li>Generate, copy the token, paste it below. Do the same on each device (you can reuse the token).</li>
    </ol></div>
    <label class="field"><span>GitHub username</span><input class="inp" data-f="owner" autocapitalize="off" autocorrect="off" spellcheck="false" value="${esc(f.owner)}"></label>
    <label class="field"><span>Private repo name</span><input class="inp" data-f="repo" autocapitalize="off" autocorrect="off" spellcheck="false" value="${esc(f.repo)}"></label>
    <label class="field"><span>Access token</span><input class="inp" data-f="token" type="password" autocomplete="off" placeholder="github_pat_…"></label>
    <p class="muted" style="font-size:12px;margin:-4px 0 14px">The token is stored only on this device and only works on that one repo.</p>
    <div class="btns"><button class="btn pri" data-connect style="flex:1">Connect</button><button class="btn" data-act="close-sheet">Cancel</button></div>`;
  const mount = (root, msg, ok) => {
    root.innerHTML = draw(msg, ok);
    root.oninput = ev => { const k = ev.target.dataset.f; if (k) f[k] = ev.target.value.trim(); };
    root.onclick = async ev => {
      if (!ev.target.closest('[data-connect]')) return;
      if (!f.owner || !f.repo || !f.token) return mount(root, 'Fill in all three fields.');
      const btn = root.querySelector('[data-connect]'); btn.disabled = true; btn.textContent = 'Checking…';
      try {
        const cfg = { owner: f.owner, repo: f.repo, token: f.token };
        const r = await ghFetch(`/repos/${encodeURIComponent(f.owner)}/${encodeURIComponent(f.repo)}`, {}, cfg);
        let j = null; try { j = await r.json(); } catch (e) { }
        if (!r.ok) return mount(root, ghError(r, j));
        if (!j.private) return mount(root, 'That repo is PUBLIC — anyone could read your log. Make it private (repo Settings → Danger Zone → Change visibility), then try again.');
        if (j.permissions && !j.permissions.push) return mount(root, 'The token can read but not write. Give it Contents: Read and write.');
        Object.assign(SYNC, cfg, { status: 'busy', error: null }); saveSync();
        closeSheet(); render(); await syncNow(); if (window.LIFE) LIFE.sync();
        toast(SYNC.status === 'ok' ? 'Sync connected' : 'Connected, but sync failed — see More');
      } catch (e) { mount(root, navigator.onLine ? 'Could not reach GitHub: ' + e.message : 'You’re offline — connect to the internet to set up sync.'); }
    };
  };
  openSheet('', root => mount(root));
}

/* ---------------- files ---------------- */
function download(name, text, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
function exportCSV() {
  const rows = [['date', 'time', 'type', 'item', 'count', 'mg_each', 'mg_total', 'note']];
  for (const e of data().es) { const d = new Date(e.ts); rows.push([ymd(d), `${pad(d.getHours())}:${pad(d.getMinutes())}`, e.kind, e.label, e.count, e.mgEach, mgOf(e), e.note || '']); }
  download(`dose-${todayKey()}.csv`, rows.map(r => r.map(c => /[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c).join(',')).join('\n'), 'text/csv');
}
function importJSON() {
  const i = document.createElement('input'); i.type = 'file'; i.accept = 'application/json,.json';
  i.onchange = async () => {
    try { const s = JSON.parse(await i.files[0].text()); if (!s.entries) throw 0; S = merge(S, normalize(s)); bump(); commit(); toast('Backup merged in'); }
    catch (e) { toast('That file isn’t a Dose backup'); }
  };
  i.click();
}

/* ---------------- actions ---------------- */
const ACT = {
  nav: a => { ui.view = a.dataset.view; ui.arrange = false; ui.wipeArmed = false; closeSheet(); render(); window.scrollTo(0, 0); },
  'quick-pill': a => { if (!ui.arrange) addPills(+a.dataset.n); },
  'quick-drink': a => { if (!ui.arrange) addDrink(a.dataset.id); },
  add: a => { if (!ui.arrange) entrySheet(null, a.dataset.kind); },
  edit: a => entrySheet(S.entries[a.dataset.id]),
  arrange: () => { ui.arrange = !ui.arrange; render(); },
  range: a => { ui.range = a.dataset.v === 'all' ? 'all' : +a.dataset.v; render(); },
  'more-log': () => { ui.logDays += 30; render(); },
  import: () => importSheet(),
  'close-sheet': () => closeSheet(),
  'new-bottle': () => { const n = S.settings.bottleSize; put('stock', { id: uid(), type: 'set', n, ts: now(), note: 'New bottle' }); bump(); commit(); toast(`New bottle · ${n} pills`); },
  'set-stock': () => stockSheet(),
  'del-stock': a => { const id = a.dataset.id; del('stock', id); bump(); commit(); toast('Removed', () => { put('stock', { ...S.stock[id], del: false }); bump(); commit(); }); },
  'tea-g': a => { if (ui.arrange) return; teaG = Math.min(20, Math.max(0.5, Math.round((teaG + Number(a.dataset.d)) * 2) / 2)); try { localStorage.setItem('kairos.teag', teaG); } catch (e) { } render(); },
  'tea-log': a => {
    if (ui.arrange) return;
    const last = teaLast(), refill = a.dataset.k === 'refill' && last, g = refill ? last.g : teaG, steep = refill ? (last.steep || 1) + 1 : 1, mg = teaMg(g, steep);
    addEntry({ kind: 'drink', drinkId: 'c-tea-jasmine', ml: null, mgEach: mg, g, steep, label: 'Tea Jasmine', note: `${g} g · ${steep === 1 ? 'first steep' : 'refill ' + (steep - 1)}` }, `Logged jasmine tea · ${g} g · ${steep === 1 ? 'first steep' : 'refill ' + (steep - 1)} · ${mg} mg`);
  },
  'k-strong': () => { if (ui.arrange) return; kStrong = !kStrong; try { localStorage.setItem('kairos.kstrong', kStrong ? '1' : '0'); } catch (e) { } render(); },
  'k-log': a => {
    if (ui.arrange) return;
    const ml = +a.dataset.ml, id = kStrong && S.drinks['c-kc-pacific-strong'] ? 'c-kc-pacific-strong' : 'c-kc-pacific';
    setLayout('sz', { ...S.layout.sz, 'c-kc-pacific': ml, 'c-kc-pacific-strong': ml }); addDrink(id, ml);
  },
  'cycle-size': a => {
    if (ui.arrange) return;
    const d = S.drinks[a.dataset.id]; if (!d || d.sizes.length < 2) return;
    const cur = defaultSize(d), i = d.sizes.indexOf(cur), nx = d.sizes[(i + 1) % d.sizes.length];
    setLayout('sz', { ...S.layout.sz, [d.id]: nx.ml }); commit(); toast(`${drinkName(d)}: ${fmtMl(nx.ml)} · ${nx.mg} mg`);
  },
  rank: () => { if (ui.arrange) return; rankSheet(); },
  library: () => librarySheet(),
  'drink-edit': a => drinkSheet(S.drinks[a.dataset.id]),
  'drink-new': () => drinkSheet(null),
  'sync-setup': () => syncSheet(),
  'sync-now': () => { if (!SYNC.token) { window.SHELL && SHELL.go('caffeine'); ui.view = 'more'; render(); return syncSheet(); } syncNow(); window.LIFE && LIFE.schedule(0); },
  'sync-off': () => { SYNC = { status: 'off' }; saveSync(); render(); toast('Sync disconnected (data stays on this device)'); },
  'export-json': () => download(`dose-backup-${todayKey()}.json`, JSON.stringify(S), 'application/json'),
  'import-json': () => importJSON(),
  'export-csv': () => exportCSV(),
  wipe: () => {
    if (!ui.wipeArmed) { ui.wipeArmed = true; render(); setTimeout(() => { ui.wipeArmed = false; if (ui.view === 'more') render(); }, 4000); return; }
    ui.wipeArmed = false; for (const id of Object.keys(S.entries)) del('entries', id); bump(); commit(); toast('All entries deleted');
  },
};
document.addEventListener('click', e => { const a = e.target.closest('[data-act]'); if (a && ACT[a.dataset.act]) ACT[a.dataset.act](a, e); });
document.addEventListener('change', e => {
  const k = e.target.dataset.set; if (!k) return;
  let v = e.target.value;
  if (k !== 'bedtime') { v = v === '' ? (k === 'bottlePrice' ? null : DEFAULT_SETTINGS[k]) : Number(v); if (v != null && (isNaN(v) || v < 0)) return toast('Invalid number'); }
  if (k === 'halfLife' && v < 0.5) v = 0.5;
  if (k === 'dayStart') v = Math.min(12, Math.round(v));
  setSetting(k, v); bump(); commit(true); toast('Saved');
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && ui.sheet) closeSheet(); });

/* ---------------- boot ---------------- */
function boot() {
  S = loadState(); persist();
  SYNC = loadSync();
  let saved = {}; try { saved = JSON.parse(localStorage.getItem(LS_UI)) || {}; } catch (e) { }
  ui = { view: saved.view || 'today', range: saved.range || 30, arrange: false, logDays: 30, sheet: false };
  render();
  if (SYNC.token) syncNow();
  window.addEventListener('online', () => scheduleSync(300));
  window.addEventListener('offline', () => { if (SYNC.token) { SYNC.status = 'offline'; syncPill(); } });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { bump(); if (!ui.sheet && !dragging) render(); scheduleSync(300); } });
  setInterval(() => { if (document.visibilityState === 'visible' && !ui.sheet && !dragging && ui.view === 'today' && !ui.arrange) render(); }, 60e3);
  setInterval(() => { if (document.visibilityState === 'visible') scheduleSync(0); }, 90e3);
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(drawCharts, 150); });
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').then(reg => {
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing; if (!nw) return;
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) {
            toast('Update ready', () => nw.postMessage('skip'));
            $('.toast-btn').textContent = 'Reload';
          }
        });
      });
    }).catch(() => { });
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded) { reloaded = true; location.reload(); } });
  }
}
boot();
