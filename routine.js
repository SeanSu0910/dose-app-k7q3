/* Routine Clock, ported into Kairos. Runs + steps sync through LIFE (life.json). */
(function(){
/* ---------- defaults (generic; your real steps and targets sync from life.json) ---------- */
const NIGHT=[["Brush teeth",150],["Shower",420],["PJs on",90],["Skincare",120]];
const MORNING=[["Bathroom",300,1],["Brush teeth",150],["Wash face",120],["Get dressed",240],["Breakfast",300],["Shoes + bag on",60]];
const CUES={};
const mk=(a,p)=>a.map(([n,t,o,m],i)=>{const s={id:p+i,name:n,target:t,optional:!!o};if(m)s.merged=m;return s});
const R={
  morning:{label:'Morning',fam:'morning',dl:true},
  late:{label:'Late start',fam:'morning',dl:true},
  free:{label:'No rush',fam:'morning',dl:false},
  night:{label:'Night',fam:'night',dl:false}
};
const ORDER=['morning','late','free','night'];
const TITLES=['Snooze Button','Half Awake','Getting There','On Schedule','Clockwork','Speedrunner','Machine'];
const ACH=[
  ['first','First Split','Finish any run'],
  ['ontime','Made It','Leave on time'],
  ['early5','Five to Spare','Leave 5+ min early'],
  ['streak3','Hat Trick','3 on-time in a row'],
  ['streak5','Full Week','5 on-time in a row'],
  ['gold3','Gold Rush','3 gold splits in one run'],
  ['clean','No Dead Air','No gap over 45 s'],
  ['sub35','Sub-35','Full morning under 35 min'],
  ['free','No Rush','Finish a no-rush run'],
  ['night','Lights Out','Night under 20 min']
];
const ICON={
  night:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.6A8.2 8.2 0 0 1 9.4 4a8.2 8.2 0 1 0 10.6 10.6z" fill="currentColor"/></svg>',
  morning:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.4" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></g></svg>',
  late:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 17a5.5 5.5 0 0 1 11 0z" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 20.5h18M12 4v2.4M4.6 9.6l1.7 1.2M19.4 9.6l-1.7 1.2"/></g></svg>',
  free:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z" fill="currentColor"/><path d="M16 10.5h1.5a2.5 2.5 0 0 1 0 5H16" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 3.5c0 1.3 1 1.3 1 2.6M12 3.5c0 1.3 1 1.3 1 2.6" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round"/></svg>',
  play:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/></svg>',
  flame:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c.6 3.2 5.5 6 5.5 11.2A5.5 5.5 0 0 1 12 19a5.5 5.5 0 0 1-5.5-5.6c0-2.6 1.5-4.3 2.6-5.2 0 1.8.7 3 1.9 3.4C10.4 9 11.8 5.6 12 2z" fill="currentColor"/><path d="M12 22a3 3 0 0 1-3-3c0-1.6 1.3-2.6 1.8-3.3.3 1 1 1.6 1.7 1.7-.2-1.2.3-2.3.9-3 .9 1.2 1.6 2.6 1.6 4.6a3 3 0 0 1-3 3z" fill="currentColor" opacity=".55"/></svg>',
  medal:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 2.5h3l1.5 4 1.5-4h3l-3 6.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="15" r="6.2" fill="currentColor"/><path d="M12 11.6l1 2.1 2.3.3-1.7 1.6.4 2.3-2-1.1-2 1.1.4-2.3-1.7-1.6 2.3-.3z" fill="var(--mantle)"/></svg>',
  door:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3.5 21h17" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="14.5" cy="12.5" r="1.4" fill="currentColor"/></svg>',
  leak:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3s6 6.6 6 11a6 6 0 0 1-12 0c0-4.4 6-11 6-11z" fill="currentColor"/></svg>',
  trend:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17l6-6 4 4 8-8M15 7h6v6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  check:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12.5l5 5 10-11" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  x:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
  pause:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor"/></svg>',
  star:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" fill="currentColor"/></svg>',
  alarm:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="7.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 9.5V13l2.4 1.6M4 5.5 6.5 3M20 5.5 17.5 3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
};
const DAYS=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

/* ---------- storage: LIFE store (life.json in the private repo) ---------- */
const ls={
  get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},
  set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
};
const clone=o=>JSON.parse(JSON.stringify(o));
function defaults(){return {steps:{night:mk(NIGHT,'n'),morning:mk(MORNING,'m')},leave:{morning:'10:00',late:'10:40'},lateDays:[],trackGaps:true,walk:20,freeWeekends:true}}
function okSteps(a){return Array.isArray(a)&&a.length&&a.every(s=>s&&typeof s.name==='string'&&typeof s.target==='number')}
function dkey(t){const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function pruneOv(o){const out={};if(o&&typeof o==='object'){const y=dkey(Date.now()-86400000);for(const k in o){if(k.slice(0,10)>=y&&typeof o[k]==='string')out[k]=o[k]}}return out}
function pruneNP(o){const out={};if(o&&typeof o==='object'){const y=dkey(Date.now()-86400000);for(const k in o){const p=o[k];if(k>=y&&p&&(p.mode==='by'||p.mode==='start')&&/^\d\d:\d\d$/.test(p.t||''))out[k]=p}}return out}
function addCues(st){for(const f of ['night','morning'])st[f].forEach(x=>{const c=CUES[f+'|'+x.name];if(typeof x.start!=='string')x.start=c?c[0]:'';if(typeof x.end!=='string')x.end=c?c[1]:''});return st}
function normalize(raw){
  const d=defaults(), s=raw?clone(raw):{};
  if(s.steps){s.steps.night=okSteps(s.steps.night)?s.steps.night:d.steps.night;s.steps.morning=okSteps(s.steps.morning)?s.steps.morning:d.steps.morning;addCues(s.steps)}
  addCues(d.steps);
  return {
    steps:{night:okSteps(s.steps&&s.steps.night)?s.steps.night:d.steps.night, morning:okSteps(s.steps&&s.steps.morning)?s.steps.morning:d.steps.morning},
    leave:Object.assign({},d.leave,s.leave||{}),
    lateDays:Array.isArray(s.lateDays)?s.lateDays:[],
    trackGaps:s.trackGaps!==false,
    walk:typeof s.walk==='number'?s.walk:20,
    freeWeekends:s.freeWeekends!==false,
    overrides:pruneOv(s.overrides),
    starts:pruneOv(s.starts),
    planModes:pruneOv(s.planModes),
    nightPlans:pruneNP(s.nightPlans),
    hairWashShower:typeof s.hairWashShower==='number'?s.hairWashShower:null,
    timeMode:['arrive','start'].includes(s.timeMode)?s.timeMode:'leave',
    nightMode:['by','start'].includes(s.nightMode)?s.nightMode:'any',
    nightStart:/^\d\d:\d\d$/.test(s.nightStart||'')?s.nightStart:null,
    nightBy:/^\d\d:\d\d$/.test(s.nightBy||'')?s.nightBy:'23:30'
  };
}
let settings=normalize(LIFE.routineSettings());
let runs=LIFE.runsArray();
let active=ls.get('daily.rc.active',null);
const sortRuns=a=>a.sort((x,y)=>y.date-x.date);
sortRuns(runs);
const saveRunsLocal=()=>{};
let settingsTimer=null, settingsPending=false, settingsLoaded=!!LIFE.routineSettings();
function persistSettings(user){
  if(user)settingsLoaded=true;
  if(!settingsLoaded)return;
  settingsPending=true; clearTimeout(settingsTimer);
  settingsTimer=setTimeout(()=>{settingsPending=false;LIFE.setRoutineSettings(settings)},600);
}
function pushRun(r){LIFE.putRun(r)}
let userSel=false;
LIFE.on(what=>{
  if(what==='data'||what==='routine'){
    const s2=LIFE.routineSettings();
    if(s2&&!editing&&!settingsPending){settings=normalize(s2);settingsLoaded=true}
    runs=sortRuns(LIFE.runsArray());
    if(!settingsPending)autoPars();
    if(view!=='run')refresh();
  }else if(what==='brief'){
    if(view==='home'&&!editing){if(!userSel)sel=autoPick();refresh()}
  }
});

/* ---------- helpers ---------- */
const app=document.getElementById('rv');
const now=()=>Date.now();
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function fmt(ms){const neg=ms<0;let s=Math.round(Math.abs(ms)/1000);const h=Math.floor(s/3600);s-=h*3600;const m=Math.floor(s/60);s-=m*60;const t=h?`${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`:`${m}:${String(s).padStart(2,'0')}`;return (neg?'-':'')+t}
const sgn=ms=>(ms>0?'+':ms<0?'−':'±')+fmt(Math.abs(ms));
const mins=ms=>{const m=Math.round(Math.abs(ms)/60000);return m>=60?`${Math.floor(m/60)} h ${m%60} min`:m+' min'};
const clock=t=>new Date(t).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});
const hhmm=t=>{const d=new Date(t);return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')};
const dayLabel=t=>new Date(t).toLocaleDateString([], {weekday:'short',month:'short',day:'numeric'});
const shortDay=t=>new Date(t).toLocaleDateString([], {month:'short',day:'numeric'});
const sameDay=(a,b)=>{const x=new Date(a),y=new Date(b);return x.getFullYear()===y.getFullYear()&&x.getMonth()===y.getMonth()&&x.getDate()===y.getDate()};
const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
function pct(a,p){if(!a.length)return null;const s=[...a].sort((x,y)=>x-y);const i=(s.length-1)*p,lo=Math.floor(i),hi=Math.ceil(i);return s[lo]+(s[hi]-s[lo])*(i-lo)}
const median=a=>pct(a,.5);
function atTime(base,v){const [h,m]=String(v||'08:40').split(':').map(Number);const d=new Date(base);d.setHours(h||0,m||0,0,0);return d.getTime()}
const fam=r=>R[r]?R[r].fam:'morning';
const stepsFor=r=>settings.steps[fam(r)];
/* the steps a run will actually have: hair-wash-only steps (e.g. Dry hair) appear on hair-wash nights only */
const runSteps=(r,t)=>{const w=fam(r)==='night'&&isHairWash(t||now());return stepsFor(r).filter(s=>!s.washOnly||w)};
const timed=r=>!!r&&!r.skipped&&r.dur>=5000;
const namesOf=s=>[s.name].concat(s.merged||[]);
function valOf(run,s){const n=namesOf(s);let v=0,any=false;for(const r of run.records)if(n.includes(r.name)&&timed(r)){v+=r.dur;any=true}return any?v:null}
function gapOf(run,s){const n=namesOf(s);const i=run.records.findIndex(r=>n.includes(r.name));if(i<1||!run.trackGaps)return null;const r=run.records[i];return timed(r)?(r.gapBefore||0):null}
const deadOf=run=>run.records.reduce((a,r,i)=>a+(i>0&&timed(r)?(r.gapBefore||0):0),0);
const parOf=run=>run.records.filter(timed).reduce((a,r)=>a+r.target*1000,0);
const isDl=run=>!!(R[run.routine]&&R[run.routine].dl&&run.leaveBy);
const outOf=run=>run.date+run.total;
const lateOf=run=>outOf(run)-atTime(run.date,run.leaveBy);
const washT=(r,s,t)=>fam(r)==='night'&&/shower/i.test(s.name)&&isHairWash(t||now())?hairShowerPar():s.target;
const reqMs=(r,t)=>runSteps(r,t).filter(s=>!s.optional).reduce((a,s)=>a+washT(r,s,t),0)*1000;
const allMs=(r,t)=>runSteps(r,t).reduce((a,s)=>a+washT(r,s,t),0)*1000;
function isClean(run){if(!run.trackGaps)return false;if(run.records.filter(timed).length<3)return false;return run.records.every((r,i)=>i===0||!timed(r)||(r.gapBefore||0)<45000)}

function briefDay(date){try{return window.BRIEF_DAY?window.BRIEF_DAY(dkey(date)):null}catch(e){return null}}
function routineFor(date){const b=briefDay(date);if(b&&b.routine&&R[b.routine])return b.routine;const d=new Date(date).getDay();if((d===0||d===6)&&settings.freeWeekends)return 'free';return settings.lateDays.includes(d)?'late':'morning'}
function autoPick(){const h=new Date().getHours();if(h>=17||h<4)return 'night';return routineFor(now())}
/* a past run's total, re-sized to today's steps: time on steps that no longer exist comes off, and any current
   required step the run didn't have goes in at its par (e.g. a smoothie swapped for a longer breakfast) */
function adjTotal(x){const st=settings.steps[fam(x.routine)]||[];const cur=new Set();st.forEach(s=>namesOf(s).forEach(n=>cur.add(n)));const have=new Set(x.records.map(r=>r.name));let t=x.total;for(const rec of x.records)if(!cur.has(rec.name)&&!rec.skipped)t-=(rec.dur||0);for(const s of st)if(!s.optional&&!s.washOnly&&!namesOf(s).some(n=>have.has(n)))t+=s.target*1000;return Math.max(0,t)}
function needFor(r){
  const own=runs.filter(x=>x.routine===r&&isDl(x)).map(adjTotal);
  if(own.length>=3)return {need:pct(own,.75),basis:`From your last ${own.length} ${R[r].label.toLowerCase()}s, planning for a slower-than-usual one.`};
  const famL=runs.filter(x=>fam(x.routine)===fam(r)&&isDl(x)).map(adjTotal);
  if(famL.length>=3)return {need:pct(famL,.75),basis:`From your ${famL.length} timed school mornings, planning for a slower-than-usual one.`};
  return {need:reqMs(r)+180000,basis:'Step pars plus 3 min of buffer. Gets smarter after 3 runs.'};
}
function planKey(r,base){const k=dkey(base)+'|'+r;if(settings.overrides[k]||settings.starts[k])return k;const alt=r==='late'?'morning':r==='morning'?'late':null;if(alt){const k2=dkey(base)+'|'+alt;if(settings.overrides[k2]||settings.starts[k2])return k2}return k}
function leaveFor(r,base){const k=planKey(r,base),o=settings.overrides[k];if(o)return o;const st=settings.starts[k];if(st&&R[r].dl)return hhmm(Math.ceil((atTime(base,st)+needFor(r).need)/60000)*60000);const b=briefDay(base);if(b&&b.leaveBy&&b.routine===r)return b.leaveBy;return settings.leave[r]}
function setLeave(r,base,v,mode){if(!v||!R[r])return;const k=planKey(r,base);delete settings.starts[k];if(v===settings.leave[r]){delete settings.overrides[k];delete settings.planModes[k]}else{settings.overrides[k]=v;settings.planModes[k]=mode||'leave'}persistSettings(true);refresh()}
function setStart(r,base,v){if(!v||!R[r])return;const k=planKey(r,base);delete settings.overrides[k];settings.planModes[k]='start';const usual=Math.floor((atTime(base,settings.leave[r])-needFor(r).need)/60000)*60000;if(v===hhmm(usual)){delete settings.starts[k];delete settings.planModes[k]}else settings.starts[k]=v;persistSettings(true);refresh()}
function resetDay(r,base){const k=planKey(r,base);delete settings.overrides[k];delete settings.starts[k];delete settings.planModes[k];persistSettings(true);refresh()}
function startByFor(r,base,lv){const L=atTime(base,lv||leaveFor(r,base));const n=needFor(r);return {L,need:n.need,basis:n.basis,at:Math.floor((L-n.need)/60000)*60000}}
/* night "done by": the time belongs to tonight (an after-midnight time means tomorrow's early hours) */
const nKey=t=>dkey(nightBase(t||now()));
function nPlan(t){return settings.nightPlans[nKey(t)]||null}           // one night only; no plan = start whenever
const nMode=t=>{const p=nPlan(t);return p?p.mode:'any'};
function nightTarget(t){const p=nPlan(t);return nightAt(p&&p.mode==='by'?p.t:settings.nightBy,t)}
function nightStartT(t){const p=nPlan(t);return p&&p.mode==='start'?nightAt(p.t,t):Math.floor((nightTarget(t)-typicalFor('night').ms)/60000)*60000}
function nightAt(v,t){
  t=t||now();const d=new Date(t),h=d.getHours(),[th]=String(v).split(':').map(Number);
  let T=atTime(t,v);
  if(h>=12&&th<12)T+=86400000;        // evening now, target after midnight
  else if(h<4&&th>=12)T-=86400000;    // after midnight now, target was last evening
  return T;
}
function washExtraMs(t){const sh=showerStep();return ((sh?hairShowerPar()-sh.target:0)+settings.steps.night.filter(s=>s.washOnly).reduce((a,s)=>a+s.target,0))*1000}
function typicalFor(r){
  if(r==='night'&&isHairWash(now())){const n=runs.filter(x=>x.routine==='night'&&!x.endedEarly&&!x.hairWash).map(adjTotal);if(n.length)return {ms:median(n)+washExtraMs(),from:`your ${n.length} usual night${n.length>1?'s':''} plus hair wash`}}
  const own=runs.filter(x=>x.routine===r&&!x.endedEarly).map(adjTotal);
  if(own.length)return {ms:median(own),from:`your ${own.length} ${R[r].label.toLowerCase()} run${own.length>1?'s':''}`};
  const fm=runs.filter(x=>fam(x.routine)===fam(r)&&!x.endedEarly).map(adjTotal);
  if(fm.length)return {ms:median(fm),from:`your ${fm.length} timed mornings`};
  return {ms:allMs(r)+120000,from:'step pars plus 2 min'};
}

/* ---------- automatic pars (median of every real time) + hair-wash nights ---------- */
const nightBase=t=>{const d=new Date(t);if(d.getHours()<4)d.setDate(d.getDate()-1);d.setHours(12,0,0,0);return d.getTime()};
function isHairWash(t){const b=briefDay(nightBase(t));if(b&&typeof b.hairWash==='boolean')return b.hairWash;const d=new Date(nightBase(t)).getDay();return d===3||d===6}
const showerStep=()=>settings.steps.night.find(s=>/shower/i.test(s.name));
function hairShowerPar(){const sh=showerStep();const base=sh?sh.target:420;return settings.hairWashShower||base+300}
const cueKey=n=>String(n).toLowerCase().replace(/\(.*?\)/g,'').split('+')[0].trim();
function syncCue(s,f){const other=fam(sel)==='night'?'morning':'night';settings.steps[other].forEach(x=>{if(cueKey(x.name)===cueKey(s.name))x[f]=s[f]})}
function autoPars(){
  if(editing||!settingsLoaded)return false;
  let changed=false;
  for(const f of ['morning','night']){
    const fl=runs.filter(x=>fam(x.routine)===f&&!x.endedEarly);
    settings.steps[f].forEach(s=>{
      const vals=fl.filter(x=>!(x.hairWash&&/shower/i.test(s.name))).map(x=>valOf(x,s)).filter(v=>v!=null);
      if(vals.length>=3){const t=Math.max(5,Math.round(median(vals)/5000)*5);if(t!==s.target){s.target=t;changed=true}}
    });
  }
  const sh=showerStep();
  if(sh){
    const hw=runs.filter(x=>fam(x.routine)==='night'&&x.hairWash&&!x.endedEarly).map(x=>{const v=valOf(x,sh);return v==null?null:v+(x.dryCue?0:90000)}).filter(v=>v!=null);
    const t=hw.length?Math.max(sh.target+300,Math.round(median(hw)/5000)*5):sh.target+480;
    if(settings.hairWashShower!==t){settings.hairWashShower=t;changed=true}
  }
  if(changed)persistSettings();
  return changed;
}

/* ---------- game: XP, golds, streaks, badges (all derived from runs) ---------- */
function levelInfo(xp){let L=1,base=0,need=200;while(xp>=base+need){base+=need;L++;need=200+50*(L-1)}return {L,into:xp-base,need,title:TITLES[Math.min(L-1,TITLES.length-1)]}}
let G=null;
function game(){
  const asc=[...runs].filter(x=>R[x.routine]).sort((a,b)=>a.date-b.date);
  const pb={}, per={}, ach={};
  let xp=0, streak=0, best=0;
  const unlock=(id,run)=>{if(!ach[id])ach[id]={date:run.date,runId:run.id}};
  for(const run of asc){
    const f=fam(run.routine), items=[{l:'Finished the run',x:50}], golds=[];
    for(const s of settings.steps[f]){
      const v=valOf(run,s); if(v==null)continue;
      const k=f+'|'+s.name, p=pb[k];
      if(p&&v<p.v)golds.push(s.name);
      if(!p||v<p.v)pb[k]={v,date:run.date};
    }
    if(golds.length)items.push({l:golds.length+' gold split'+(golds.length>1?'s':''),x:15*golds.length});
    let ok;
    if(isDl(run)){
      ok=lateOf(run)<=0;
      if(ok){streak++;best=Math.max(best,streak);items.push({l:'Out the door on time',x:50});if(streak>=2)items.push({l:streak+' on time in a row',x:10*Math.min(streak,5)})}
      else streak=0;
    }else{ok=run.total<=parOf(run)+120000; if(ok)items.push({l:'Beat par',x:50})}
    const clean=isClean(run); if(clean)items.push({l:'No dead air',x:25});
    const x=items.reduce((a,b)=>a+b.x,0);
    per[run.id]={xp:x,items,golds,ok,clean,before:xp};
    xp+=x;
    unlock('first',run);
    if(isDl(run)&&ok)unlock('ontime',run);
    if(isDl(run)&&lateOf(run)<=-300000)unlock('early5',run);
    if(streak>=3)unlock('streak3',run);
    if(streak>=5)unlock('streak5',run);
    if(golds.length>=3)unlock('gold3',run);
    if(clean)unlock('clean',run);
    if(f==='morning'&&!run.endedEarly&&run.total<35*60000)unlock('sub35',run);
    if(run.routine==='free')unlock('free',run);
    if(run.routine==='night'&&!run.endedEarly&&run.total<20*60000)unlock('night',run);
  }
  return {xp,per,pb,ach,streak,best,lvl:levelInfo(xp)};
}

/* ---------- state ---------- */
let view=active?'run':'home', sel=active?active.routine:autoPick(), viewing=null, justFinished=false;
let editing=false, confirmQuit=false, delArmed=false, importMsg=null, fixMsg=null, editRun=null, editMsg=null;
function parseMS(v){v=String(v||'').trim();if(!v)return null;let m=0,s=0;if(v.includes(':')){const p=v.split(':');m=parseInt(p[0])||0;s=parseInt(p[1])||0}else s=parseFloat(v)||0;return Math.max(0,(m*60+s)*1000)}
app.dataset.r=sel;
let wl=null;
async function lock(){try{if(navigator.wakeLock&&!wl){wl=await navigator.wakeLock.request('screen');wl.addEventListener('release',()=>{wl=null})}}catch(e){wl=null}}
function unlock(){try{wl&&wl.release()}catch(e){}wl=null}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){if(view==='run')lock();else if(view==='home')liveLine()}});

/* ---------- insights ---------- */
function stepStats(r){
  const f=fam(r), fl=runs.filter(x=>fam(x.routine)===f).slice(0,20);
  return stepsFor(r).map(s=>{
    const vals=fl.map(x=>valOf(x,s)).filter(v=>v!=null);
    const gaps=fl.map(x=>gapOf(x,s)).filter(v=>v!=null);
    const p=G.pb[f+'|'+s.name];
    return {s,vals,avg:mean(vals),med:median(vals),pb:p?p.v:null,gapAvg:gaps.length>=2?mean(gaps):null,gapMax:gaps.length?Math.max(...gaps):null};
  });
}
function findings(r){
  const out=[], f=fam(r), list=runs.filter(x=>x.routine===r), fl=runs.filter(x=>fam(x.routine)===f);
  if(!fl.length)return out;
  const ss=stepStats(r);
  if(R[r].dl&&list.length){
    const sb=startByFor(r,now(),settings.leave[r]);
    const starts=list.map(x=>{const d=new Date(x.date);return d.getHours()*60+d.getMinutes()});
    const m=Math.round(median(starts)), spread=Math.max(...starts)-Math.min(...starts);
    const md=new Date();md.setHours(Math.floor(m/60),m%60,0,0);
    const win=sb.L-sb.at, would=list.filter(x=>x.total<=win).length, onTime=list.filter(x=>lateOf(x)<=0).length;
    out.push({ic:'alarm',c:'var(--acc)',html:`You start around <b class="mono">${clock(md)}</b>${list.length>=3&&spread<=10?', almost to the minute every time':''}. Start at <b class="mono">${clock(sb.at)}</b> instead and <b>${would} of your ${list.length}</b> ${list.length>1?'runs':'run'} would've been on time${onTime<would?` (you actually made ${onTime})`:''}.`});
  }
  const dl=fl.filter(x=>x.trackGaps), deadAvg=dl.length?mean(dl.map(deadOf)):null;
  if(R[r].dl&&deadAvg!=null){
    const lates=list.filter(isDl).map(lateOf).filter(x=>x>0);
    if(lates.length&&deadAvg>=60000)out.push({ic:'pause',c:'var(--dead)',html:`You lose <b class="mono">${fmt(deadAvg)}</b> to dead time between steps each morning, and you're late by <b>${mins(mean(lates))}</b> on average. Cut the dead time and you're on time without waking up any earlier.`});
  }
  const g=ss.filter(x=>x.gapAvg!=null).sort((a,b)=>b.gapAvg-a.gapAvg)[0];
  if(g&&g.gapAvg>=45000)out.push({ic:'leak',c:'var(--red)',html:`Your longest stall is right before <b>${esc(g.s.name)}</b>: <b class="mono">${fmt(g.gapAvg)}</b> on average${g.gapMax>=150000?`, up to <span class="mono">${fmt(g.gapMax)}</span>`:''}. Put the phone somewhere else before that step.`});
  const slack=ss.filter(x=>!x.s.optional&&x.vals.length>=3&&x.pb!=null).map(x=>Object.assign({},x,{d:x.avg-x.pb})).sort((a,b)=>b.d-a.d)[0];
  if(slack&&slack.d>=20000)out.push({ic:'star',c:'var(--gold)',html:`<b>${esc(slack.s.name)}</b> has the most slack. Your best is <b class="mono">${fmt(slack.pb)}</b> and you average <span class="mono">${fmt(slack.avg)}</span>. Matching your best saves <b class="mono">${fmt(slack.d)}</b> every time.`});
  if(list.length>=6){
    const asc=[...list].reverse(), early=mean(asc.slice(0,3).map(x=>x.total)), rec=mean(list.slice(0,3).map(x=>x.total)), d=rec-early;
    out.push({ic:'trend',c:d<=0?'var(--green)':'var(--red)',html:d<=0?`Your last 3 runs average <b class="mono">${fmt(rec)}</b>, <b class="mono">${fmt(-d)}</b> faster than your first 3.`:`Your last 3 runs average <b class="mono">${fmt(rec)}</b>, <b class="mono">${fmt(d)}</b> slower than your first 3.`});
  }
  return out.slice(0,4);
}

/* ---------- charts ---------- */
function trendSVG(list,target){
  const data=list.slice(0,14).reverse();
  const W=340,H=150,L=34,Rp=8,T=12,B=24,iw=W-L-Rp,ih=H-T-B;
  const maxMin=Math.max(target,...data.map(d=>d.total))/60000*1.1;
  const step=maxMin>40?20:maxMin>20?10:5, top=Math.ceil(maxMin/step)*step;
  const y=v=>T+ih-(v/60000)/top*ih;
  const slot=iw/data.length, bw=Math.min(20,slot*.62);
  let s=`<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Total time per run">`;
  for(let m=0;m<=top;m+=step)s+=`<line x1="${L}" x2="${W-Rp}" y1="${y(m*60000)}" y2="${y(m*60000)}" stroke="var(--s0)" stroke-width="1"/><text class="ax" x="${L-6}" y="${y(m*60000)+3}" text-anchor="end">${m}m</text>`;
  data.forEach((d,i)=>{
    const x=L+slot*i+(slot-bw)/2, h=Math.max(2,T+ih-y(d.total)), good=isDl(d)?lateOf(d)<=0:d.total<=target;
    s+=`<rect x="${x.toFixed(1)}" y="${y(d.total).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="${Math.min(5,bw/3).toFixed(1)}" fill="${good?'var(--green)':'var(--red)'}" opacity="${i===data.length-1?1:.72}"/>`;
  });
  s+=`<line x1="${L}" x2="${W-Rp}" y1="${y(target)}" y2="${y(target)}" stroke="var(--text)" stroke-width="1.2" stroke-dasharray="4 4" opacity=".65"/>`;
  s+=`<text class="ax" x="${L}" y="${H-6}">${shortDay(data[0].date)}</text><text class="ax" x="${W-Rp}" y="${H-6}" text-anchor="end">${shortDay(data[data.length-1].date)}</text>`;
  return s+'</svg>';
}
function doorSVG(list,r){
  const data=list.filter(isDl).slice(0,14).reverse().map(x=>({date:x.date,d:lateOf(x)/60000}));
  const W=340,H=150,L=44,Rp=10,T=14,B=22,iw=W-L-Rp,ih=H-T-B;
  const R5=Math.max(10,Math.ceil(Math.max(...data.map(x=>Math.abs(x.d)))/5)*5);
  const mid=T+ih/2, y=v=>mid-v/R5*(ih/2), x=i=>data.length===1?L+iw/2:L+iw*i/(data.length-1);
  let s=`<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Minutes early or late leaving">`;
  s+=`<rect x="${L}" y="${T}" width="${iw}" height="${ih/2}" fill="var(--red)" opacity=".07"/><rect x="${L}" y="${mid}" width="${iw}" height="${ih/2}" fill="var(--green)" opacity=".07"/>`;
  s+=`<line x1="${L}" x2="${W-Rp}" y1="${mid}" y2="${mid}" stroke="var(--text)" stroke-width="1.2" stroke-dasharray="4 4" opacity=".65"/>`;
  s+=`<text class="ax hi" x="${L-6}" y="${mid+3}" text-anchor="end">${esc(settings.leave[r])}</text>`;
  s+=`<text class="ax" x="${L-6}" y="${T+8}" text-anchor="end">+${R5}m</text><text class="ax" x="${L-6}" y="${T+ih}" text-anchor="end">−${R5}m</text>`;
  s+=`<text class="ax" x="${W-Rp}" y="${T+10}" text-anchor="end">late</text><text class="ax" x="${W-Rp}" y="${T+ih-4}" text-anchor="end">early</text>`;
  if(data.length>1)s+=`<polyline points="${data.map((p,i)=>`${x(i).toFixed(1)},${y(p.d).toFixed(1)}`).join(' ')}" fill="none" stroke="var(--s2)" stroke-width="1.6"/>`;
  data.forEach((p,i)=>{s+=`<circle cx="${x(i).toFixed(1)}" cy="${y(p.d).toFixed(1)}" r="${i===data.length-1?5.5:4.2}" fill="${p.d<=0?'var(--green)':'var(--red)'}" stroke="var(--mantle)" stroke-width="2"/>`});
  s+=`<text class="ax" x="${L}" y="${H-5}">${shortDay(data[0].date)}</text><text class="ax" x="${W-Rp}" y="${H-5}" text-anchor="end">${shortDay(data[data.length-1].date)}</text>`;
  return s+'</svg>';
}

/* ---------- home ---------- */
function liveLine(){
  const el=document.getElementById('live');if(!el)return;
  const r=sel, t=now();
  if(r==='night'&&nMode(t)==='start'){
    const S=nightStartT(t), d=S-t;
    if(d>=60000){el.className='count good';el.textContent=`Start in ${mins(d)}`}
    else if(d>-60000){el.className='count good';el.textContent='Start now, right on time'}
    else{el.className='count bad';el.textContent=`${mins(-d)} past your start time`}
    return}
  if(r==='night'&&nMode(t)==='by'){
    const ty=typicalFor(r), T=nightTarget(t), slack=T-ty.ms-t;
    if(slack>=60000){el.className='count good';el.innerHTML=`Start by <b class="mono">${clock(Math.floor((T-ty.ms)/60000)*60000)}</b>`}
    else if(slack>-60000){el.className='count good';el.textContent='Start now, right on time'}
    else{el.className='count bad';el.textContent=`${mins(-slack)} late if you start now`}
    return}
  if(!R[r].dl){const ty=typicalFor(r);el.className='count';el.innerHTML=`Start now, done by <b class="mono">${clock(t+ty.ms)}</b>`;return}
  const sb=startByFor(r,t);
  if(t>sb.L+3600000||sb.L-t>4*3600000){el.className='count';el.textContent=`Leave ${clock(sb.L)} · arrive ${clock(sb.L+settings.walk*60000)}`;return}
  const slack=sb.at-t;
  if(slack>=60000){el.className='count good';el.textContent=`Start in ${mins(slack)}`}
  else if(slack>-60000){el.className='count good';el.textContent='Start now, right on time'}
  else{el.className='count bad';el.textContent=`${mins(slack)} behind. Go now, skip the optional step`}
}
function weekHTML(){
  const d=new Date(), dow=d.getDay(), mon=new Date(d); mon.setHours(0,0,0,0); mon.setDate(d.getDate()-((dow+6)%7));
  const today0=new Date(d.getFullYear(),d.getMonth(),d.getDate());
  let ok=0, done=0;
  const cells=[0,1,2,3,4].map(i=>{
    const day=new Date(mon); day.setDate(mon.getDate()+i);
    const dr=runs.filter(x=>isDl(x)&&sameDay(x.date,day));
    let cls, inner=DAYS[day.getDay()][0], sub=DAYS[day.getDay()];
    const isToday=sameDay(day,d), past=day<today0;
    if(dr.length){const good=dr.some(x=>lateOf(x)<=0);done++;if(good)ok++;cls=good?'ok':'late';inner=good?ICON.check:ICON.x;sub=clock(outOf(dr[0])).replace(/\s?[AP]M/i,'')}
    else if(isToday)cls='today';
    else if(past)cls='miss';
    else cls='future';
    return `<div class="wd ${cls}${isToday&&dr.length?' today':''}"><span class="c">${inner}</span><small>${sub}</small></div>`;
  }).join('');
  return `<div class="card"><div class="ch"><b>This week</b><span>${done?`${ok} of ${done} on time`:'Fresh week, nothing logged yet'}${G.streak?` · ${G.streak} in a row`:''}</span></div><div class="week">${cells}</div></div>`;
}
/* ---------- Plan: one control for every routine ----------
   mornings: Leave by / Get there by / Start at — for that one day (Reset goes back to usual)
   night:    Start at / Finish by — or no plan (start whenever)
   Used on the Routine screen and, compact, on the Brief (RC.plan). */
const planView={};   // tab picked on an unplanned day (this session only)
const PLAN_M=[['leave','Leave by'],['arrive','Get there by'],['start','Start at']], PLAN_N=[['start','Start at'],['by','Finish by']];
function planState(r,base){
  base=base||now();
  if(fam(r)==='night'){
    const m=nMode(), ty=typicalFor('night').ms;
    if(m==='by'){const T=nightTarget(),S=Math.floor((T-ty)/60000)*60000;return {night:true,mode:m,val:T,S,E:T,ty,planned:true}}
    if(m==='start'){const S=nightStartT();return {night:true,mode:m,val:S,S,E:S+ty,ty,planned:true}}
    return {night:true,mode:'any',val:null,ty,planned:false};
  }
  const k=planKey(r,base), planned=!!(settings.overrides[k]||settings.starts[k]), L=atTime(base,leaveFor(r,base)), need=needFor(r).need, S=Math.floor((L-need)/60000)*60000, W=settings.walk*60000;
  // the tab shows how that day was planned; an unplanned day opens on Leave by at your usual time (tapping a tab alone changes nothing)
  const mode=planned?(settings.planModes[k]||(settings.starts[k]?'start':'leave')):(planView[dkey(base)]||'leave');
  return {night:false,mode,L,S,A:L+W,W,val:mode==='arrive'?L+W:mode==='start'?S:L,planned};
}
function planHTML(r,base,compact){
  base=base||now();const st=planState(r,base), d='data-r="'+r+'" data-b="'+base+'"';
  const tabs=(st.night?PLAN_N:PLAN_M).map(([v,l])=>`<button data-pact="mode" ${d} data-v="${v}" aria-pressed="${st.mode===v}">${l}</button>`).join('');
  const t12=t=>clock(t).replace(/^0/,'');
  let big, sum;
  if(st.mode==='any'){
    big=`<p class="pnone">No plan, start whenever. Pick <b>Start at</b> or <b>Finish by</b> to set one.</p>`;
    sum=`<span><small>Takes about</small><b>${Math.round(st.ty/60000)} min</b></span>`;
  }else{
    big=`<div class="ptime"><button class="pstep" data-pact="step" ${d} data-v="-5" aria-label="5 minutes earlier">−5</button>
      <label class="pbig"><span>${esc(t12(st.val))}</span><input type="time" data-pin="1" ${d} value="${esc(hhmm(st.val))}" aria-label="${esc((st.night?PLAN_N:PLAN_M).find(x=>x[0]===st.mode)[1])} time"></label>
      <button class="pstep" data-pact="step" ${d} data-v="5" aria-label="5 minutes later">+5</button></div>`;
    sum=st.night
      ?`<span class="${st.mode==='start'?'on':''}"><small>Start</small><b>${t12(st.S)}</b></span><span class="${st.mode==='by'?'on':''}"><small>Done${st.mode==='start'?' about':''}</small><b>${t12(st.E)}</b></span>`
      :`<span class="${st.mode==='start'?'on':''}"><small>Start</small><b>${t12(st.S)}</b></span><span class="${st.mode==='leave'?'on':''}"><small>Leave</small><b>${t12(st.L)}</b></span><span class="${st.mode==='arrive'?'on':''}"><small>There</small><b>${t12(st.A)}</b></span>`;
  }
  const dayW=sameDay(base,now())?'today':esc(new Date(base).toLocaleDateString([], {weekday:'long'}));
  const foot=st.planned
    ?`<small class="pon">Planned for ${st.night?'tonight':dayW} only</small><button class="linkbtn" data-pact="reset" ${d}>${st.night?'Clear':'Back to usual'}</button>`
    :(st.night?'':`<small class="pusual">Usual time · nothing planned</small>`);
  return `<div class="kplan${compact?' compact':''}${st.night?' night':''}"><div class="pseg" role="group" aria-label="Plan by">${tabs}</div>${big}<div class="psum">${sum}</div>${foot?`<div class="pfoot">${foot}</div>`:''}</div>`;
}
function planSet(r,base,mode,v){ // v = 'HH:MM' for the time shown in the current mode
  if(fam(r)==='night'){const m=nMode()==='any'?mode:nMode();settings.nightPlans[nKey()]={mode:m,t:v};if(m==='by')settings.nightBy=v;persistSettings(true);refresh();return planDone()}
  if(mode==='start')setStart(r,base,v);
  else if(mode==='arrive')setLeave(r,base,hhmm(atTime(base,v)-settings.walk*60000),'arrive');
  else setLeave(r,base,v,'leave');
  planDone();
}
function planDone(){try{document.dispatchEvent(new CustomEvent('kairos:plan'))}catch(e){}}
document.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-pact]');if(!b)return;
  const r=b.dataset.r, base=Number(b.dataset.b)||now(), a=b.dataset.pact;if(!R[r])return;
  if(a==='mode'){
    const v=b.dataset.v;
    if(fam(r)==='night'){ // picking Start at / Finish by sets tonight's plan (tonight only)
      const p=nPlan(), cur=p?(p.mode==='by'?nightTarget():nightStartT()):null, ty=typicalFor('night').ms;
      const t=v==='by'?(cur!=null&&p.mode==='start'?cur+ty:nightAt(settings.nightBy)):(cur!=null&&p.mode==='by'?cur-ty:nightAt(settings.nightBy)-ty);
      settings.nightPlans[nKey()]={mode:v,t:hhmm(Math.round(t/300000)*300000)};persistSettings(true);
    }else{ // just changes how the time is shown; a planned day keeps its plan, an unplanned day stays usual
      const k=planKey(r,base);if(settings.overrides[k]||settings.starts[k]){if(v==='start'&&!settings.starts[k])setStart(r,base,hhmm(planState(r,base).S));else if(v!=='start'&&settings.starts[k])setLeave(r,base,leaveFor(r,base),v);else{settings.planModes[k]=v;persistSettings(true)}}
      else planView[dkey(base)]=v;
    }
    refresh();planDone();
  }else if(a==='step'){const st=planState(r,base);if(st.val!=null)planSet(r,base,st.mode,hhmm(st.val+Number(b.dataset.v)*60000))}
  else if(a==='reset'){if(fam(r)==='night'){delete settings.nightPlans[nKey()];persistSettings(true);refresh();planDone()}else{resetDay(r,base);delete planView[dkey(base)];planDone()}}
});
// desktop browsers don't open a hidden time input on click; ask for the picker explicitly
document.addEventListener('click',ev=>{const i=ev.target.closest&&ev.target.closest('.pbig input');if(i&&i.showPicker&&!('ontouchstart' in window)){try{i.showPicker()}catch(e){}}});
document.addEventListener('change',ev=>{
  const el=ev.target;if(!el.dataset||!el.dataset.pin||!el.value)return;
  const r=el.dataset.r, base=Number(el.dataset.b)||now();if(!R[r])return;
  planSet(r,base,fam(r)==='night'?nMode():planState(r,base).mode,el.value);
});
function heroHTML(r){
  if(R[r].dl){
    const sb=startByFor(r,now());
    return `<section class="hero">
      <span class="hk">Plan · this morning</span>
      ${planHTML(r,now())}
      <div><span class="count" id="live"></span></div>
      <p class="basis">${sb.basis}</p>
      <button class="go" data-ract="start">${ICON.play}Start ${r==='late'?'late start':'morning'}</button></section>`;
  }
  const ty=typicalFor(r);
  const basis=`Takes about <b class="mono">${Math.round(ty.ms/60000)} min</b>, based on ${ty.from}. ${r==='free'?'No deadline. Same steps as your school mornings, so every split still counts toward your bests.':'Par is '+fmt(allMs(r))+'.'}${r==='night'&&isHairWash(now())?' Hair wash tonight, so the shower par is <b class="mono">'+fmt(hairShowerPar()*1000)+'</b>.':''}`;
  if(r!=='night')return `<section class="hero">
    <div><span class="hk">Takes about</span><span class="bigtime grad">${Math.round(ty.ms/60000)}<span style="font-size:.42em;letter-spacing:-.02em"> min</span></span><div><span class="count" id="live"></span></div></div>
    <p class="basis">${basis}</p>
    <button class="go" data-ract="start">${ICON.play}Start no-rush run</button></section>`;
  const base=new Date(); if(base.getHours()>=4)base.setDate(base.getDate()+1); base.setHours(12,0,0,0);
  const tr=routineFor(base), dayName=base.toLocaleDateString([], {weekday:'long'});
  let extra;
  if(R[tr].dl){const sb=startByFor(tr,base.getTime());extra=`<div class="plan-tmrw"><span class="hk">Plan ${esc(dayName)} morning</span>
      <p class="talarm">${ICON.alarm}<span>${esc(R[tr].label)} · alarm <b class="mono">${clock(sb.at-5*60000)}</b>, then start at <b class="mono">${clock(sb.at)}</b></span></p>
      ${planHTML(tr,base.getTime(),true)}</div>`}
  else extra=`<div class="tmrw" style="--tc:var(--green)"><span class="ic">${ICON.free}</span><span class="t">${dayName} is a <b>no-rush</b> day. No alarm needed.</span></div>`;
  return `<section class="hero">
    <span class="hk">Plan · tonight</span>
    ${planHTML('night',now())}
    <div><span class="count" id="live"></span></div>
    <p class="basis">${basis}</p>
    ${extra}
    <button class="go" data-ract="start">${ICON.play}Start night</button></section>`;
}
function parHTML(r){
  const steps=stepsFor(r);
  if(editing){
    return `<div class="card"><ol class="steps">${steps.map((s,i)=>`<li>
        <div class="editrow"><input type="text" id="name-${esc(s.id)}" data-f="name" data-id="${esc(s.id)}" value="${esc(s.name)}" aria-label="Step name"></div>
        <div class="editrow">
          <input type="number" id="min-${esc(s.id)}" data-f="min" data-id="${esc(s.id)}" min="0" max="120" value="${Math.floor(s.target/60)}" aria-label="Minutes"><span class="unit">min</span>
          <input type="number" id="sec-${esc(s.id)}" data-f="sec" data-id="${esc(s.id)}" min="0" max="59" value="${s.target%60}" aria-label="Seconds"><span class="unit">sec</span>
          <label class="opt"><input type="checkbox" id="opt-${esc(s.id)}" data-f="opt" data-id="${esc(s.id)}" ${s.optional?'checked':''}>optional</label>
          ${fam(r)==='night'?`<label class="opt"><input type="checkbox" id="wo-${esc(s.id)}" data-f="wash" data-id="${esc(s.id)}" ${s.washOnly?'checked':''}>hair-wash nights only</label>`:''}
          <span style="flex:1"></span>
        </div>
        <div class="editrow"><span class="unit" style="width:72px">Start when</span><input type="text" id="cs-${esc(s.id)}" data-f="start" data-id="${esc(s.id)}" value="${esc(s.start||'')}" placeholder="you begin" aria-label="Start when"></div>
        <div class="editrow"><span class="unit" style="width:72px">Done when</span><input type="text" id="ce-${esc(s.id)}" data-f="end" data-id="${esc(s.id)}" value="${esc(s.end||'')}" placeholder="it's fully done" aria-label="Done when"></div>
        ${fam(r)==='night'&&!s.washOnly&&(s.washStart||s.washEnd||/shower|pj/i.test(s.name))?`<div class="editrow wash"><span class="unit" style="width:72px">Wash start</span><input type="text" id="wcs-${esc(s.id)}" data-f="washStart" data-id="${esc(s.id)}" value="${esc(s.washStart||'')}" placeholder="same as usual" aria-label="Hair-wash night start when"></div><div class="editrow wash"><span class="unit" style="width:72px">Wash done</span><input type="text" id="wce-${esc(s.id)}" data-f="washEnd" data-id="${esc(s.id)}" value="${esc(s.washEnd||'')}" placeholder="same as usual" aria-label="Hair-wash night done when"></div>`:''}
        <div class="editrow" style="justify-content:flex-end">
          <button class="icon" data-ract="up" data-id="${esc(s.id)}" aria-label="Move up" ${i===0?'disabled':''}>↑</button>
          <button class="icon" data-ract="down" data-id="${esc(s.id)}" aria-label="Move down" ${i===steps.length-1?'disabled':''}>↓</button>
          <button class="icon del" data-ract="del" data-id="${esc(s.id)}" aria-label="Delete step">✕</button>
        </div></li>`).join('')}</ol>
      <div class="actions"><button class="btn solid" data-ract="editdone">Save steps</button><button class="btn" data-ract="add">+ Add step</button><button class="btn ghost" data-ract="reset">Reset to default</button></div></div>`;
  }
  const ss=stepStats(r);
  const rows=ss.map(x=>{
    const over=x.avg!=null&&x.avg>x.s.target*1000+5000;
    return `<tr><td>${esc(x.s.name)}${x.s.optional?'<span class="tag">optional</span>':''}${x.s.washOnly?'<span class="tag">hair wash</span>':''}</td><td class="pv">${fmt(x.s.target*1000)}</td><td class="${over?'bad':''}">${x.avg==null?'–':fmt(x.avg)}</td><td class="${x.pb!=null?'gold':''}">${x.pb==null?'–':fmt(x.pb)}</td></tr>`}).join('');
  const sumPar=allMs(r), bests=ss.every(x=>x.pb!=null)?ss.reduce((a,x)=>a+x.pb,0):null;
  return `<div class="card" style="padding-block:14px 8px"><table class="par"><thead><tr><th>Step</th><th>Par</th><th>Avg</th><th>Best</th></tr></thead><tbody>${rows}</tbody>
    <tfoot><tr><td>Total</td><td>${fmt(sumPar)}</td><td></td><td class="${bests?'gold':''}">${bests?fmt(bests):'–'}</td></tr></tfoot></table></div>
    <p class="note" style="margin:0">Pars update on their own after every run: each one is the middle of all your real times for that step (once it has 3).${fam(r)==='night'?` Hair-wash nights get their own shower par (<span class="mono">${fmt(hairShowerPar()*1000)}</span>).`:''}</p>
    ${bests?`<p class="note" style="margin:0">Hit every best split in one run and the steps take <b class="mono" style="color:var(--gold)">${fmt(bests)}</b>, before dead time.</p>`:''}${howHTML(r)}`;
}
function howHTML(r){
  return `<details class="how"><summary>When to start and stop each timer</summary><div class="howbody">
    <p class="note" style="margin:0">A step starts the moment you begin it and ends when it's fully done, cleanup included. Walking to the next thing, or picking up your phone, is dead time.</p>
    <ol>${stepsFor(r).map(s=>`<li><b>${esc(s.name)}${s.washOnly?' <span class="tag">hair-wash nights</span>':''}</b><span><i>Start</i> when ${esc(s.start||'you begin')}</span><span><i>Done</i> when ${esc(s.end||"it's fully done")}</span>${s.washStart||s.washEnd?`<span class="washcue"><i>Hair-wash nights</i> ${s.washStart?'start when '+esc(s.washStart):''}${s.washStart&&s.washEnd?' · ':''}${s.washEnd?'done when '+esc(s.washEnd):''}</span>`:''}</li>`).join('')}</ol>
    <p class="note" style="margin:0">Change these in Edit steps.</p></div></details>`;
}
function badgesHTML(){
  const n=ACH.filter(a=>G.ach[a[0]]).length;
  return `<section class="section"><div class="sechead"><h2>Badges</h2><span class="note">${n} of ${ACH.length}</span></div>
    <div class="badges">${ACH.map(([id,t,d])=>{const got=G.ach[id];return `<div class="badge ${got?'got':''}"><span class="m">${ICON.medal}</span><span><b>${t}</b><small>${got?'Earned '+shortDay(got.date):d}</small></span></div>`}).join('')}</div></section>`;
}
function renderHome(){
  G=game();
  const r=sel, lv=G.lvl;
  app.dataset.r=r;
  const tabs=ORDER.map(k=>{
    const small=R[k].dl?'out '+clock(atTime(now(),leaveFor(k,now()))).replace(/\s?[AP]M/i,''):'~'+Math.round(typicalFor(k).ms/60000)+' min';
    return `<button class="tab" data-id="${k}" data-ract="sel" aria-pressed="${k===r}">${ICON[k]}<b>${R[k].label.replace('Late start','Late')}</b><small>${small}</small></button>`}).join('');
  const list=runs.filter(x=>x.routine===r), fl=runs.filter(x=>fam(x.routine)===fam(r));
  const f=findings(r);
  let insights;
  if(!fl.length)insights=`<p class="empty"><b>No runs yet.</b> Finish one and this fills with your splits, your stalls, and a start time built from your real speed.</p>`;
  else insights=`${f.length?`<ul class="findings">${f.map(x=>`<li style="--c:${x.c}"><span class="ic">${ICON[x.ic]}</span><span>${x.html}</span></li>`).join('')}</ul>`:''}
    ${R[r].dl&&list.filter(isDl).length>=2?`<div class="card"><div class="ch"><b>Out the door</b><span>minutes vs ${esc(settings.leave[r])}</span></div>${doorSVG(list,r)}</div>`:''}
    ${list.length>=2?`<div class="card"><div class="ch"><b>Total time</b><span>dashed line = par ${fmt(R[r].dl?reqMs(r):allMs(r))}</span></div>${trendSVG(list,R[r].dl?reqMs(r):allMs(r))}</div>`:''}`;
  const hist=list.slice(0,14);
  const histHTML=hist.length?`<div class="card" style="padding-block:4px"><div class="hist">${hist.map(h=>{
      const p=G.per[h.id], xp=p?`<span class="chip xp">+${p.xp}</span>`:'';
      if(isDl(h)){const late=lateOf(h);return `<button data-ract="open" data-id="${esc(h.id)}"><span class="d"><span>${dayLabel(h.date)}</span><small>out ${clock(outOf(h))} · ${fmt(h.total)}</small></span>${xp}<span class="chip ${late>0?'over':'ok'}">${late>0?mins(late)+' late':'on time'}</span></button>`}
      const d=h.total-parOf(h);return `<button data-ract="open" data-id="${esc(h.id)}"><span class="d"><span>${dayLabel(h.date)}</span><small>${fmt(h.total)}</small></span>${xp}<span class="chip ${d>120000?'over':'ok'}">${sgn(d)}</span></button>`;
    }).join('')}</div></div>`:`<p class="empty">Finished ${R[r].label.toLowerCase()} runs land here. Tap one for the full breakdown.</p>`;
  const dayBtns=[1,2,3,4,5].map(d=>`<button class="day" data-ract="day" data-id="${d}" aria-pressed="${settings.lateDays.includes(d)}">${DAYS[d]}</button>`).join('');
  const lp=Math.round(lv.into/lv.need*100);
  app.innerHTML=`<div class="wrap home"><div class="rcol rcol-a">
    <section class="lvl">
      <div class="lring" style="--p:${lp}"><div><small>LV</small><b>${lv.L}</b></div></div>
      <div class="lmid"><span class="ltitle">${lv.title}</span><div class="xpbar"><i style="width:${lp}%"></i></div><span class="lmeta"><b class="mono">${lv.into}/${lv.need} XP</b> · ${lv.need-lv.into} to level ${lv.L+1}</span></div>
      <div class="streak ${G.streak?'':'cold'}">${ICON.flame}<b>${G.streak}</b><small>streak</small></div>
    </section>
    <nav class="tabs" aria-label="Routine">${tabs}</nav>
    ${heroHTML(r)}</div><div class="rcol rcol-b">
    ${weekHTML()}
    <section class="section"><h2>Insights</h2>${insights}</section>
    <section class="section"><div class="sechead"><h2>Splits${fam(r)==='morning'?' · all mornings':''}</h2>${editing?'':`<button class="linkbtn" data-ract="edit">Edit steps</button>`}</div>${parHTML(r)}</section>
    ${badgesHTML()}
    <section class="section"><h2>History</h2>${histHTML}</section>
    <details class="set" id="settings" ${importMsg?'open':''}><summary>Settings</summary><div class="setbody">
      <div class="section" style="gap:8px"><b>How XP works</b><span class="note">Finish a run +50 · out on time (or beat par on no-rush and night) +50 · each gold split, meaning a new best for a step, +15 · streak bonus +10 per day in a row, up to +50 · no gap over 45 s +25.</span></div>
      <label class="toggle"><input type="checkbox" id="gaps" ${settings.trackGaps?'checked':''}><span><b>Time the gaps between steps</b>Tap again to start each step, so phone time shows up as dead time.</span></label>
      <label class="toggle"><input type="checkbox" id="wkend" ${settings.freeWeekends?'checked':''}><span><b>Weekends are no-rush</b>Saturday and Sunday mornings open to No rush.</span></label>
      <div class="section" style="gap:8px"><b>Late start days</b><span class="note">Your brief already switches to Late start on late-start days from your School Events calendar. These are only a fallback.</span><div class="days">${dayBtns}</div></div>
      <div class="editrow"><b style="flex:1">Usual leave time · morning</b><input type="time" id="leave-morning" value="${esc(settings.leave.morning)}"></div>
      <div class="editrow"><b style="flex:1">Usual leave time · late start</b><input type="time" id="leave-late" value="${esc(settings.leave.late)}"></div>
      <div class="editrow"><b style="flex:1">Walk to school</b><input type="number" id="walk" min="0" max="90" value="${settings.walk}"><span class="unit">min</span></div>
      <div class="section" style="gap:8px"><b>Backup</b><span class="note">Your runs and steps sync to your private repo automatically. You can also keep a copy as a file.</span>
        <div class="actions"><button class="btn" data-ract="export">Export routine data</button><button class="btn ghost" data-ract="importfile">Import a backup</button></div>
        ${importMsg?`<p class="msg ${importMsg.ok?'good':'bad'}">${esc(importMsg.text)}</p>`:''}</div>
    </div></details>
  </div></div>`;
  liveLine();
}

/* ---------- running ---------- */
const CIRC=2*Math.PI*88;
function curDelta(t){
  const a=active;let d=0;
  a.records.forEach(r=>{if(timed(r))d+=r.dur-r.target*1000});
  if(a.phase==='step'){const T=a.steps[a.idx].target*1000,el=t-a.phaseStart;if(el>T)d+=el-T}
  return d;
}
function forgotDue(){
  const a=active;if(!a||a.forgotDismissed===a.phaseStart)return false;
  const el=now()-a.phaseStart;
  if(a.phase==='step'){const T=a.steps[a.idx].target*1000;return el>Math.max(T*3,T+600000)}
  return el>600000;
}
let forgotShown=false;
function renderRun(){
  const a=active, s=a.steps[a.idx], total=a.steps.length, isGap=a.phase==='gap', last=a.idx===total-1, dl=R[a.routine].dl;
  app.dataset.r=a.routine;
  const golds=a.goldIdx||[];
  const dots=a.steps.map((_,i)=>{if(i<a.idx){const rec=a.records[i];return `<i class="${!timed(rec)?'skip':golds.includes(i)?'gold':'done'}"></i>`}return `<i class="${i===a.idx?'cur':''}"></i>`}).join('');
  const rows=[];
  if(a.idx>0){const rec=a.records[a.idx-1], g=golds.includes(a.idx-1), t=timed(rec), d=t?rec.dur-rec.target*1000:0;
    rows.push(`<li><span class="n">${esc(rec.name)}</span><span class="v">${t?fmt(rec.dur):'skip'}</span><span class="dl ${g?'gold':t?(d<=0?'ahead':'behind'):''}">${t?(g?'★ ':'')+sgn(d):'–'}</span></li>`)}
  rows.push(`<li class="cur"><span class="n">${esc(s.name)}</span><span class="v">par ${fmt(s.target*1000)}</span><span class="dl" id="curdl">${isGap?'next':''}</span></li>`);
  for(let i=a.idx+1;i<Math.min(total,a.idx+3);i++)rows.push(`<li class="next"><span class="n">${esc(a.steps[i].name)}</span><span class="v">${fmt(a.steps[i].target*1000)}</span><span class="dl"></span></li>`);
  forgotShown=forgotDue();
  const el=now()-a.phaseStart;
  const forgot=forgotShown?`<div class="forgot"><span><b>Forgot to stop?</b> ${isGap?'You\'ve been between steps':'This step has been running'} for ${fmt(el)}. If you already ${dl?'left':'finished'}, set when.</span>
    <div class="fixrow"><input type="time" id="forgotat" value="${hhmm(a.phaseStart+(isGap?0:s.target*1000))}" aria-label="When you actually finished"><button class="btn solid" data-ract="endat">End run at this time</button><button class="btn ghost" data-ract="keep">Still going</button></div></div>`:'';
  const quit=confirmQuit?`<div class="confirm"><b>Quit this run?</b><span class="sub">Nothing from this run gets saved.</span><div class="actions"><button class="btn danger" data-ract="quityes">Quit and discard</button><button class="btn" data-ract="quitno">Keep going</button></div></div>`:'';
  const p=(a.pb||{})[s.name];
  app.innerHTML=`<div class="run">
    <div class="runtop"><button class="minbtn" data-ract="minimize" aria-label="Minimize: keep the timer running and read your brief"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.5l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    <div class="island"><span class="dot">${ICON[a.routine]}</span><span>${a.idx+1}/${total}</span><span class="sep"></span><span class="mono" id="total">0:00</span><span class="dchip" id="delta">±0:00</span></div><span></span></div>
    <div class="dots">${dots}</div>
    ${dl||a.doneBy?'<div class="pace" id="pace"></div>':''}
    ${forgot}
    <div class="stage">
      <div class="ringwrap"><svg class="ring" viewBox="0 0 200 200" aria-hidden="true"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--acc)"/><stop offset="1" style="stop-color:var(--acc2)"/></linearGradient></defs><circle class="rb" cx="100" cy="100" r="88"/><circle class="rf ${isGap?'gap':''}" id="rf" cx="100" cy="100" r="88" transform="rotate(-90 100 100)" stroke-dasharray="${CIRC.toFixed(1)}" stroke-dashoffset="${CIRC.toFixed(1)}"/></svg>
        <div class="ringin"><span class="eyebrow">${isGap?'Dead time':'Step '+(a.idx+1)}</span><span class="clock ${isGap?'gap':''}" id="clock">0:00</span><span class="s" id="sub"></span></div></div>
      <div class="nowname">${isGap?`<small>Up next${s.optional?' · optional':''}</small>`:(s.optional?'<small>Optional</small>':'')}${esc(s.name)}</div>
      <div class="pbline">par ${fmt(s.target*1000)}${p?` · best <b>${fmt(p)}</b>`:''}</div>
      ${(isGap?s.start:s.end)?`<div class="cue ${isGap?'go':''}"><span class="k">${isGap?'Tap Start when':'Tap '+(last?(dl?'Out the door':'Finish'):'Done')+' when'}</span>${esc(isGap?s.start:s.end)}</div>`:''}
    </div>
    <ol class="splits">${rows.join('')}</ol>
    ${quit}
    <button class="big ${isGap?'gap':''}" data-ract="${isGap?'begin':'done'}">${isGap?'Start':(last?(dl?'Out the door':'Finish'):'Done')}</button>
    <div class="minor"><button data-ract="quit">Quit</button><button data-ract="skip">Skip ${isGap&&s.optional?esc(s.name):'step'}</button><button class="out" data-ract="out">${ICON.door}${dl?'Leaving now':'End run'}</button></div>
  </div>`;
  tick();
}
function tick(){
  if(view!=='run'||!active)return;
  const a=active, t=now(), el=t-a.phaseStart, cur=a.steps[a.idx];
  if(forgotDue()!==forgotShown)return renderRun();
  const c=document.getElementById('clock'), tot=document.getElementById('total'), rf=document.getElementById('rf'), sub=document.getElementById('sub'), dch=document.getElementById('delta'), cdl=document.getElementById('curdl');
  if(tot)tot.textContent=fmt(t-a.startedAt);
  if(dch){const d=curDelta(t);dch.textContent=sgn(d);dch.className='dchip '+(d<=0?'ahead':'behind')}
  const pace=document.getElementById('pace');
  if(pace){
    let rem=a.phase==='step'?Math.max(0,cur.target*1000-el):(cur.optional?0:cur.target*1000);
    for(let i=a.idx+1;i<a.steps.length;i++)if(!a.steps[i].optional)rem+=a.steps[i].target*1000;
    if(a.doneBy){const sl=a.doneBy-(t+rem);pace.innerHTML=`<span>On pace: done <b class="mono">${clock(t+rem)}</b> · target ${clock(a.doneBy)}</span><span class="chip ${sl>=0?'ok':'over'}">${sl>=0?mins(sl)+' spare':mins(sl)+' late'}</span>`}
    else{
    const fin=t+rem, L=atTime(a.startedAt,a.leaveBy), slack=L-fin;
    pace.innerHTML=`<span>On pace: out <b class="mono">${clock(fin)}</b> · class ${clock(fin+settings.walk*60000)}</span><span class="chip ${slack>=0?'ok':'over'}">${slack>=0?mins(slack)+' spare':mins(slack)+' late'}</span>`;
    }
  }
  if(!c)return;
  c.textContent=fmt(el);
  if(a.phase==='step'){
    const T=cur.target*1000, over=el>T, pr=T?Math.min(1,el/T):1, pb=(a.pb||{})[cur.name];
    c.classList.toggle('over',over);
    if(rf){rf.classList.toggle('over',over);rf.setAttribute('stroke-dashoffset',(CIRC*(1-pr)).toFixed(1))}
    if(sub){
      if(over){sub.className='s warn';sub.textContent=`+${fmt(el-T)} over par`}
      else if(pb&&el<pb){sub.className='s gold';sub.textContent=`★ ${fmt(pb-el)} under your best`}
      else{sub.className='s';sub.textContent=`${fmt(T-el)} left`}
    }
    if(cdl){const d=el-T;cdl.textContent=d>0?sgn(d):'';cdl.className='dl '+(d>0?'behind':'')}
  }else{
    const pr=Math.min(1,el/60000);
    if(rf)rf.setAttribute('stroke-dashoffset',(CIRC*(1-pr)).toFixed(1));
    if(sub){sub.className='s';sub.textContent=el>60000?'over a minute idle':'between steps'}
  }
}
setInterval(tick,250);

/* ---------- minimized run: bar above the bottom nav on Brief / Caffeine / Settings ---------- */
const mini=document.getElementById('mini');let miniKey='';
function miniOn(){return !!(active&&mini&&window.SHELL&&SHELL.section!=='routine')}
function renderMini(){
  if(!mini)return;
  const on=miniOn();
  if(mini.hidden===on){mini.hidden=!on;document.body.classList.toggle('mini-on',on);if(!on)miniKey=''}
  if(!on)return;
  const a=active, s=a.steps[a.idx], isGap=a.phase==='gap', last=a.idx===a.steps.length-1, dl=R[a.routine].dl;
  const key=[a.routine,a.idx,a.phase,a.phaseStart].join('|');
  if(key!==miniKey){
    miniKey=key;
    const btn=isGap?'Start':(last?(dl?'Out':'Finish'):'Done');
    mini.dataset.r=a.routine;
    mini.innerHTML=`<button class="mini-open" data-mact="open" aria-label="Open ${esc(R[a.routine].label)} routine">
        <span class="dot">${ICON[a.routine]}</span>
        <span class="mini-txt"><b>${isGap?'Up next · ':''}${esc(s.name)}</b><small id="mini-sub">Step ${a.idx+1}/${a.steps.length}</small></span>
        <span class="mini-clock mono" id="mini-clock">0:00</span></button>
      <button class="mini-act ${isGap?'gap':''}" data-mact="${isGap?'begin':'done'}">${btn}</button>
      <i class="mini-bar"><i id="mini-fill"></i></i>`;
  }
  const t=now(), el=t-a.phaseStart, c=document.getElementById('mini-clock'), sub=document.getElementById('mini-sub'), f=document.getElementById('mini-fill');
  if(c)c.textContent=fmt(el);
  if(isGap){
    if(c)c.classList.remove('over');
    if(sub)sub.textContent=`Step ${a.idx+1}/${a.steps.length} · dead time`;
    if(f){f.style.width=Math.min(100,el/600)+'%';f.className='gap'}
  }else{
    const T=s.target*1000, over=el>T;
    if(c)c.classList.toggle('over',over);
    if(sub)sub.textContent=`Step ${a.idx+1}/${a.steps.length} · `+(over?`+${fmt(el-T)} over par`:`${fmt(T-el)} left`);
    if(f){f.style.width=(T?Math.min(100,el/T*100):100)+'%';f.className=over?'over':''}
  }
}
if(mini)mini.addEventListener('click',e=>{
  const b=e.target.closest('[data-mact]');if(!b||!active)return;
  const act=b.dataset.mact, last=active.idx===active.steps.length-1;
  if(act==='open'){SHELL.go('routine');return}
  if(now()-active.phaseStart<800)return;
  if(act==='begin')begin();
  else if(act==='done'){if(last){done();SHELL.go('routine');return}done()}
  miniKey='';renderMini();
});
setInterval(renderMini,250);
setInterval(()=>{if(view==='home')liveLine()},15000);

function saveActive(){ls.set('daily.rc.active',active)}
function startRun(){
  const steps=runSteps(sel);if(!steps.length)return;
  G=game();
  const f=fam(sel), pb={};
  steps.forEach(s=>{const p=G.pb[f+'|'+s.name];if(p)pb[s.name]=p.v});
  active={routine:sel,startedAt:now(),idx:0,phase:'step',phaseStart:now(),gapBefore:0,records:[],goldIdx:[],pb,trackGaps:settings.trackGaps,leaveBy:R[sel].dl?leaveFor(sel,now()):null,doneBy:sel==='night'&&nMode()==='by'?nightTarget():sel==='night'&&nMode()==='start'?nightStartT()+typicalFor('night').ms:null,steps:steps.map(s=>({name:s.name,target:s.target,optional:!!s.optional,start:s.start||'',end:s.end||''}))};
  if(fam(sel)==='night'&&isHairWash(now())){active.hairWash=true;active.dryCue=true;active.steps.forEach((s,i)=>{const src=steps[i];if(/shower/i.test(s.name))s.target=hairShowerPar();if(src.washStart)s.start=src.washStart;if(src.washEnd)s.end=src.washEnd})}
  saveActive();view='run';confirmQuit=false;editing=false;lock();render();
}
function advance(){
  active.idx++;
  if(active.idx>=active.steps.length)return complete(now(),false);
  active.phaseStart=now();
  if(active.trackGaps)active.phase='gap';else{active.phase='step';active.gapBefore=0}
  saveActive();render();
}
function done(){
  const a=active, s=a.steps[a.idx], d=now()-a.phaseStart, rec={name:s.name,target:s.target,dur:d,gapBefore:a.gapBefore,skipped:d<5000};
  if(timed(rec)&&a.pb[s.name]&&d<a.pb[s.name])a.goldIdx.push(a.idx);
  a.records.push(rec);advance();
}
function begin(){active.gapBefore=now()-active.phaseStart;active.phase='step';active.phaseStart=now();saveActive();render()}
function skip(){
  const a=active, s=a.steps[a.idx];
  if(a.phase==='gap'){
    a.records.push({name:s.name,target:s.target,dur:0,gapBefore:0,skipped:true});
    a.idx++;if(a.idx>=a.steps.length)return complete(a.phaseStart,false);
    saveActive();render();
  }else{a.records.push({name:s.name,target:s.target,dur:0,gapBefore:a.gapBefore,skipped:true});advance()}
}
function finishAt(t){
  const a=active; t=Math.min(now(),Math.max(t,a.phaseStart));
  const s=a.steps[a.idx];
  if(a.phase==='step'){const d=t-a.phaseStart;a.records.push({name:s.name,target:s.target,dur:d,gapBefore:a.gapBefore,skipped:d<5000})}
  else a.records.push({name:s.name,target:s.target,dur:0,gapBefore:0,skipped:true});
  for(let i=a.idx+1;i<a.steps.length;i++){const x=a.steps[i];a.records.push({name:x.name,target:x.target,dur:0,gapBefore:0,skipped:true})}
  const early=a.records.some((r,i)=>r.skipped&&!a.steps[i].optional);
  complete(t,early);
}
function complete(end,early){
  const a=active;
  const res={id:'r'+now(),routine:a.routine,date:a.startedAt,total:Math.max(0,end-a.startedAt),records:a.records,trackGaps:a.trackGaps,leaveBy:a.leaveBy};
  if(early)res.endedEarly=true;
  if(a.hairWash)res.hairWash=true;
  if(a.dryCue)res.dryCue=true;
  runs.unshift(res);sortRuns(runs);saveRunsLocal();pushRun(res);autoPars();
  active=null;ls.set('daily.rc.active',null);unlock();
  sel=res.routine;viewing=res.id;view='results';delArmed=false;justFinished=true;fixMsg=null;render();window.scrollTo(0,0);
}

/* ---------- results ---------- */
function renderResults(){
  const h=runs.find(x=>x.id===viewing);
  if(!h){view='home';return render()}
  G=game();
  app.dataset.r=h.routine;
  const p=G.per[h.id]||{xp:0,items:[],golds:[],before:0,ok:false};
  const dl=isDl(h), dead=deadOf(h), transitions=h.records.filter((r,i)=>i>0&&timed(r)).length;
  const lvB=levelInfo(p.before), lvA=levelInfo(p.before+p.xp), lvUp=lvA.L>lvB.L;
  const unlocks=ACH.filter(([id])=>G.ach[id]&&G.ach[id].runId===h.id);
  const cands=h.records.filter(timed).map(r=>({kind:'step',name:r.name,over:r.dur-r.target*1000,target:r.target*1000,dur:r.dur}));
  if(h.trackGaps)cands.push({kind:'gap',over:dead-10000*transitions,dur:dead});
  cands.sort((a,b)=>b.over-a.over);
  const top=cands[0];
  let leak;
  if(!top||top.over<=0)leak='Every timed step came in on or under par. Nothing leaked.';
  else if(top.kind==='gap')leak=`Dead time between steps added up to <b class="mono">${fmt(dead)}</b>, more than any single step ran over.`;
  else leak=`<b>${esc(top.name)}</b> took <b class="mono">${fmt(top.dur)}</b> against a <span class="mono">${fmt(top.target)}</span> par, <b class="mono">+${fmt(top.over)}</b>.`;
  let extra='';
  if(dl){const L=atTime(h.date,h.leaveBy);extra=`You started at <b class="mono">${clock(h.date)}</b>. At this pace, leaving at ${clock(L)} means starting by <b class="mono">${clock(L-h.total)}</b>.`}
  const max=Math.max(1,...h.records.map(r=>Math.max(r.dur,r.target*1000)),h.trackGaps?dead:0);
  const goldNames=new Set(p.golds);
  const bars=h.records.map(r=>{
    const T=r.target*1000, t=timed(r), over=t&&r.dur>T, gold=t&&goldNames.has(r.name);
    return `<div class="bar ${t?'':'skip'}"><div class="row"><span>${esc(r.name)}${gold?'<span class="star">★ best</span>':''}</span><span>${t?`<b style="${over?'color:var(--red)':''}">${fmt(r.dur)}</b> / ${fmt(T)}`:'not timed'}</span></div>
      <div class="track"><div class="fill ${gold?'gold':over?'over':''}" style="width:${t?(r.dur/max*100).toFixed(1):0}%"></div><div class="tick" style="left:calc(${(T/max*100).toFixed(1)}% - 1px)"></div></div></div>`;
  }).join('');
  const gapBar=h.trackGaps?`<div class="bar"><div class="row"><span>Dead time <span class="note">· ${transitions} transitions</span></span><span><b style="color:var(--dead)">${fmt(dead)}</b></span></div><div class="track"><div class="fill gap" style="width:${(dead/max*100).toFixed(1)}%"></div></div></div>`:'';
  let head;
  if(dl){const late=lateOf(h);head=`<span class="eyebrow">${R[h.routine].label} · ${dayLabel(h.date)} · took ${fmt(h.total)}</span><h1>Out at <span class="mono grad">${clock(outOf(h))}</span></h1><span class="verdict ${late>0?'bad':'good'}">${late>0?ICON.x:ICON.check}${late>0?mins(late)+' late':late<=-60000?mins(late)+' early':'Right on time'} · class ~${clock(outOf(h)+settings.walk*60000)}</span>`}
  else{const d=h.total-parOf(h);head=`<span class="eyebrow">${R[h.routine].label} · ${dayLabel(h.date)} · done ${clock(outOf(h))}</span><h1>Took <span class="mono grad">${fmt(h.total)}</span></h1><span class="verdict ${p.ok?'good':'bad'}">${p.ok?ICON.check:ICON.x}${sgn(d)} vs par of ${fmt(parOf(h))}</span>`}
  const anim=justFinished;
  const startPct=anim?(lvUp?0:Math.round(lvB.into/lvB.need*100)):Math.round(lvA.into/lvA.need*100);
  app.innerHTML=`<div class="wrap">
    <header class="rhead">${head}</header>
    <section class="xpcard">
      <div class="ch"><span class="xpbig grad">+<span id="xpn">${anim?0:p.xp}</span> XP</span><span>Level ${lvA.L} · ${lvA.title}</span></div>
      <ul class="xpitems">${p.items.map(i=>`<li><span>${esc(i.l)}</span><span>+${i.x}</span></li>`).join('')}</ul>
      <div class="xpbar"><i id="xpb" style="width:${startPct}%"></i></div>
      <span class="lmeta"><b class="mono">${lvA.into}/${lvA.need}</b> · ${lvA.need-lvA.into} XP to level ${lvA.L+1}</span>
      ${lvUp?`<div class="lvup">Level up! You're now level ${lvA.L}: ${lvA.title}</div>`:''}
      ${unlocks.length?`<div class="unlocks">${unlocks.map(([,t])=>`<span>${ICON.medal}${t}</span>`).join('')}</div>`:''}
    </section>
    <div class="leak"><span class="eyebrow">Biggest leak</span>${leak}${extra?`<br><span class="note" style="font-size:14px">${extra}</span>`:''}</div>
    ${editRun&&editRun.id===h.id?editorHTML(h):`<div class="card"><div class="ch"><b>Splits</b><button class="linkbtn" data-ract="eopen">Edit splits</button></div>${editMsg?`<p class="msg good">${esc(editMsg)}</p>`:''}<div class="legend"><span><i style="background:var(--green)"></i>under par</span><span><i style="background:var(--red)"></i>over</span><span><i style="background:var(--gold)"></i>new best</span>${h.trackGaps?'<span><i style="background:var(--dead)"></i>dead time</span>':''}<span><i style="background:var(--text);width:2px;opacity:.7"></i>par</span></div>
      <div class="bars">${bars}${gapBar}</div></div>`}
    <div class="card"><b>Wrong end time?</b><span class="note">If you forgot to stop the timer, set when you actually ${dl?'left':'finished'}.</span>
      <div class="fixrow"><input type="time" id="fixend" value="${hhmm(outOf(h))}" aria-label="Actual end time"><button class="btn" data-ract="fixend">Save end time</button></div>
      ${fixMsg?`<p class="msg ${fixMsg.ok?'good':'bad'}">${esc(fixMsg.text)}</p>`:''}</div>
    <div class="actions"><button class="go" style="flex:1 1 220px" data-ract="home">Back to Routine Clock</button><button class="btn ghost danger" data-ract="delrun">${delArmed?'Tap again to delete':'Delete this run'}</button></div>
  </div>`;
  if(anim){
    justFinished=false;
    const reduce=(()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){return false}})();
    const n=document.getElementById('xpn'), b=document.getElementById('xpb'), endPct=Math.round(lvA.into/lvA.need*100);
    if(reduce){n.textContent=p.xp;b.style.width=endPct+'%'}
    else{
      const t0=performance.now();
      (function step(t){const k=Math.min(1,(t-t0)/1100);n.textContent=Math.round(p.xp*(1-Math.pow(1-k,3)));if(k<1)requestAnimationFrame(step)})(t0);
      requestAnimationFrame(()=>requestAnimationFrame(()=>{b.style.width=endPct+'%'}));
    }
    if(p.ok||p.golds.length||lvUp||unlocks.length)confetti();
  }
}

function editorHTML(h){
  const rs=editRun.records, sumT=rs.reduce((a,r)=>a+(r.dur||0),0), sumG=rs.reduce((a,r,i)=>a+(i>0?(r.gapBefore||0):0),0);
  const ctl=(i,k,v)=>`<div class="ectl"><button class="icon" data-ract="eadj" data-i="${i}" data-k="${k}" data-d="-15000" aria-label="Minus 15 seconds">−15</button><input class="mmss" id="e${k}-${i}" data-i="${i}" data-k="${k}" value="${fmt(v)}" inputmode="numeric" aria-label="${k==='t'?'Step time':'Dead time before'}"><button class="icon" data-ract="eadj" data-i="${i}" data-k="${k}" data-d="15000" aria-label="Plus 15 seconds">+15</button></div>`;
  const rows=rs.map((r,i)=>{
    const n=rs[i+1], t=timed(r);
    return `<li>${i>0?`<div class="erow dead"><span>dead time before</span>${ctl(i,'g',r.gapBefore||0)}</div>`:''}
      <div class="erow"><span><b>${esc(r.name)}</b>${t?'':'<span class="tag">not timed</span>'}</span>${ctl(i,'t',r.dur||0)}</div>
      ${n&&(n.gapBefore||0)>=3000&&(!t||r.dur<r.target*400)?`<button class="absorb" data-ract="eabsorb" data-i="${i}">Did ${esc(r.name)} during the next dead time? Count that <b class="mono">${fmt(n.gapBefore)}</b> as its time</button>`:''}</li>`;
  }).join('');
  return `<div class="card"><div class="ch"><b>Edit splits</b><span>out time stays ${clock(outOf(h))}</span></div>
    <p class="note" style="margin:0">Type a time as m:ss or use −15 / +15. Set a step to 0:00 if you didn't do it. To change when you left, use Wrong end time below.</p>
    <ol class="esplits">${rows}</ol>
    <p class="note" style="margin:0">Steps <b class="mono">${fmt(sumT)}</b> + dead time <b class="mono">${fmt(sumG)}</b> = <b class="mono">${fmt(sumT+sumG)}</b> · run took <b class="mono">${fmt(h.total)}</b></p>
    <div class="actions"><button class="btn solid" data-ract="esave">Save changes</button><button class="btn ghost" data-ract="ecancel">Cancel</button></div></div>`;
}
function eset(i,k,v){const r=editRun.records[i];if(!r)return;if(k==='t'){r.dur=v;r.skipped=v<5000}else r.gapBefore=v}

/* ---------- confetti ---------- */
function confetti(){
  try{if(matchMedia('(prefers-reduced-motion: reduce)').matches)return}catch(e){}
  const c=document.getElementById('fx'); if(!c||!c.getContext)return;
  c.hidden=false;
  const dpr=Math.min(2,window.devicePixelRatio||1), W=innerWidth, H=innerHeight;
  c.width=W*dpr;c.height=H*dpr;const x=c.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);
  const cols=['#b7a2c9','#cbbcdd','#d9a7c7','#e8ad84','#e8cf8f','#9fd2a8','#8fcfc4','#93aee8'];
  const P=Array.from({length:150},()=>({x:W/2+(Math.random()-.5)*80,y:H*.3,vx:(Math.random()-.5)*12,vy:-Math.random()*13-4,r:Math.random()*6.3,vr:(Math.random()-.5)*.3,s:5+Math.random()*7,c:cols[Math.random()*cols.length|0]}));
  const t0=performance.now();
  (function f(t){const k=t-t0;x.clearRect(0,0,W,H);P.forEach(p=>{p.vy+=.33;p.vx*=.99;p.x+=p.vx;p.y+=p.vy;p.r+=p.vr;x.save();x.translate(p.x,p.y);x.rotate(p.r);x.globalAlpha=Math.max(0,1-k/2400);x.fillStyle=p.c;x.fillRect(-p.s/2,-p.s/4,p.s,p.s/2);x.restore()});if(k<2400)requestAnimationFrame(f);else{x.clearRect(0,0,W,H);c.hidden=true}})(t0);
}

function render(){
  document.body.classList.toggle('running',view==='run'&&!!active);
  if(view==='run'&&active)renderRun();
  else if(view==='results')renderResults();
  else{view='home';renderHome()}
}
function refresh(){
  if(view==='home'&&!editing){const d=document.getElementById('settings'),open=d&&d.open;renderHome();const d2=document.getElementById('settings');if(open&&d2)d2.open=true}
  else if(view==='results')renderResults();
}

/* ---------- backup ---------- */
function exportData(){
  const blob=new Blob([JSON.stringify({kind:'daily-routine',v:1,settings,runs},null,1)],{type:'application/json'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='routine-backup-'+dkey(now())+'.json';
  document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);
}
function importFile(){
  const i=document.createElement('input');i.type='file';i.accept='application/json,.json';
  i.onchange=async()=>{
    try{
      const d=JSON.parse(await i.files[0].text());
      const list=Array.isArray(d)?d:(d.runs||d.history||[]);
      let added=0;
      list.forEach(h=>{if(h&&h.id&&Array.isArray(h.records)&&!runs.some(r=>r.id===h.id)){const r=Object.assign({},h,{routine:h.routine||'morning'});pushRun(r);added++}});
      if(d.settings&&d.settings.steps&&!LIFE.routineSettings()){settings=normalize(d.settings);persistSettings()}
      runs=sortRuns(LIFE.runsArray());
      importMsg={ok:true,text:added?`Imported ${added} run${added>1?'s':''}.`:'Nothing new in that file.'};
    }catch(e){importMsg={ok:false,text:"That file isn't a routine backup."}}
    refresh();
  };
  i.click();
}

/* ---------- events ---------- */
app.addEventListener('click',e=>{
  const b=e.target.closest('[data-ract]');if(!b)return;
  const act=b.dataset.ract, id=b.dataset.id, list=stepsFor(sel), i=list.findIndex(s=>s.id===id);
  switch(act){
    case 'nmode':settings.nightMode=b.dataset.v==='by'?'by':'any';persistSettings(true);refresh();break;
    case 'nby':settings.nightBy=b.dataset.v;settings.nightMode='by';persistSettings(true);refresh();break;
    case 'tmode':settings.timeMode=['arrive','start'].includes(b.dataset.v)?b.dataset.v:'leave';persistSettings(true);refresh();break;
    case 'sel':sel=id;userSel=true;editing=false;importMsg=null;render();break;
    case 'start':startRun();break;
    case 'leave':setLeave(id,Number(b.dataset.b),b.dataset.v);break;
    case 'pstart':setStart(id,Number(b.dataset.b),b.dataset.v);break;
    case 'resetday':resetDay(id,Number(b.dataset.b));break;
    case 'setusual':{const bb=Number(b.dataset.b),v=leaveFor(id,bb);settings.leave[id]=v;delete settings.overrides[dkey(bb)+'|'+id];persistSettings(true);refresh();break}
    case 'edit':editing=true;render();break;
    case 'editdone':settings.steps[fam(sel)]=list.filter(s=>s.name.trim());persistSettings(true);editing=false;render();break;
    case 'add':list.push({id:'s'+now(),name:'New step',target:60,optional:false});persistSettings(true);render();break;
    case 'reset':settings.steps[fam(sel)]=fam(sel)==='night'?mk(NIGHT,'n'+now()):mk(MORNING,'m'+now());persistSettings(true);render();break;
    case 'autopar':{G=game();stepStats(sel).forEach(x=>{if(x.vals.length>=3)x.s.target=Math.max(5,Math.round(x.med/5000)*5)});persistSettings(true);render();break}
    case 'up':if(i>0){[list[i-1],list[i]]=[list[i],list[i-1]];persistSettings(true);render()}break;
    case 'down':if(i>=0&&i<list.length-1){[list[i+1],list[i]]=[list[i],list[i+1]];persistSettings(true);render()}break;
    case 'del':if(i>=0){list.splice(i,1);persistSettings(true);render()}break;
    case 'day':{const d=Number(id);settings.lateDays=settings.lateDays.includes(d)?settings.lateDays.filter(x=>x!==d):[...settings.lateDays,d];persistSettings(true);refresh();break}
    case 'export':exportData();break;
    case 'importfile':importFile();break;
    case 'done':if(now()-active.phaseStart<800)break;done();break;
    case 'begin':if(now()-active.phaseStart<800)break;begin();break;
    case 'skip':if(now()-active.phaseStart<800)break;skip();break;
    case 'eopen':{const h=runs.find(x=>x.id===viewing);if(h){editRun={id:h.id,records:clone(h.records)};editMsg=null;render()}break}
    case 'eadj':{if(!editRun)break;const ii=Number(b.dataset.i),k=b.dataset.k,r=editRun.records[ii];if(!r)break;eset(ii,k,Math.max(0,(k==='t'?r.dur:r.gapBefore||0)+Number(b.dataset.d)));render();break}
    case 'eabsorb':{if(!editRun)break;const ii=Number(b.dataset.i),r=editRun.records[ii],n=editRun.records[ii+1];if(!r||!n)break;eset(ii,'t',(r.dur||0)+(n.gapBefore||0));n.gapBefore=0;render();break}
    case 'esave':{const h=runs.find(x=>x.id===viewing);if(h&&editRun){h.records=editRun.records;saveRunsLocal();pushRun(h);editMsg='Saved. XP, bests and badges updated.'}editRun=null;render();break}
    case 'ecancel':editRun=null;render();break;
    case 'out':finishAt(now());break;
    case 'endat':{const v=document.getElementById('forgotat').value;if(!v)break;let t=atTime(active.phaseStart,v);if(t<active.phaseStart-12*3600000)t+=86400000;finishAt(t);break}
    case 'keep':active.forgotDismissed=active.phaseStart;saveActive();render();break;
    case 'minimize':if(window.SHELL)SHELL.go('brief');break;
    case 'quit':confirmQuit=true;render();break;
    case 'quitno':confirmQuit=false;render();break;
    case 'quityes':sel=active.routine;active=null;ls.set('daily.rc.active',null);unlock();confirmQuit=false;view='home';render();break;
    case 'open':viewing=id;view='results';delArmed=false;fixMsg=null;justFinished=false;render();window.scrollTo(0,0);break;
    case 'home':view='home';render();window.scrollTo(0,0);break;
    case 'fixend':{
      const h=runs.find(x=>x.id===viewing), v=document.getElementById('fixend').value;if(!h||!v)break;
      let t=atTime(h.date,v); if(t<h.date-3600000)t+=86400000;
      if(t<=h.date){fixMsg={ok:false,text:`That's before the run started at ${clock(h.date)}.`};render();break}
      const diff=t-outOf(h), li=h.records.map(timed).lastIndexOf(true);
      if(li>=0)h.records[li].dur=Math.max(0,h.records[li].dur+diff);
      h.total=t-h.date;saveRunsLocal();pushRun(h);fixMsg={ok:true,text:`Saved. ${isDl(h)?'Out':'Done'} at ${clock(t)}.`};render();break}
    case 'delrun':
      if(!delArmed){delArmed=true;render();break}
      runs=runs.filter(x=>x.id!==viewing);LIFE.delRun(viewing);
      view='home';render();break;
  }
});
app.addEventListener('input',e=>{
  const el=e.target, f=el.dataset&&el.dataset.f;
  if(!f||f==='opt'||f==='wash')return;
  const s=stepsFor(sel).find(x=>x.id===el.dataset.id);if(!s)return;
  if(f==='name')s.name=el.value;
  else if(f==='start'){s.start=el.value;syncCue(s,'start')}
  else if(f==='end'){s.end=el.value;syncCue(s,'end')}
  else if(f==='washStart'){s.washStart=el.value}
  else if(f==='washEnd'){s.washEnd=el.value}
  else{
    const m=Math.max(0,parseInt(document.getElementById('min-'+s.id).value)||0);
    const sec=Math.min(59,Math.max(0,parseInt(document.getElementById('sec-'+s.id).value)||0));
    s.target=m*60+sec;
  }
  persistSettings(true);
});
app.addEventListener('change',e=>{
  const el=e.target;
  if(el.classList&&el.classList.contains('mmss')&&editRun){const v=parseMS(el.value);if(v!=null)eset(Number(el.dataset.i),el.dataset.k,v);render();return}
  if(el.id==='gaps'){settings.trackGaps=el.checked;persistSettings()}
  else if(el.id==='wkend'){settings.freeWeekends=el.checked;persistSettings(true);refresh()}
  else if(el.id==='walk'){settings.walk=Math.max(0,Math.min(90,parseInt(el.value)||0));persistSettings(true);refresh()}
  else if(el.id&&el.id.startsWith('lv-')&&el.value){const bb=Number(el.dataset.b);let v=el.value;if(el.dataset.mode==='start'){setStart(el.dataset.r,bb,v);return}if(el.dataset.mode==='arrive')v=hhmm(atTime(bb,v)-settings.walk*60000);setLeave(el.dataset.r,bb,v)}
  else if(el.id==='nby-c'&&el.value){settings.nightBy=el.value;settings.nightMode='by';persistSettings(true);refresh()}
  else if(el.id&&el.id.startsWith('leave-')&&el.value){settings.leave[el.id.slice(6)]=el.value;persistSettings(true);refresh()}
  else if(el.dataset&&el.dataset.f==='wash'){const s=stepsFor(sel).find(x=>x.id===el.dataset.id);if(s){s.washOnly=el.checked;persistSettings(true);refresh()}}
  else if(el.dataset&&el.dataset.f==='opt'){const s=stepsFor(sel).find(x=>x.id===el.dataset.id);if(s){s.optional=el.checked;persistSettings()}}
});

window.RC={
  start(r){if(r&&R[r]){sel=r;userSel=true}if(!active)startRun();else{view='run';render()}},
  select(r){if(r&&R[r]){sel=r;userSel=true;if(view!=='run'){view='home';render()}}},
  startBy(r,base){try{return startByFor(r,base||now())}catch(e){return null}},
  plan(r,base,compact){try{return R[r]?planHTML(r,base,compact):''}catch(e){return ''}},
  typical(r){try{return typicalFor(r)}catch(e){return null}},
  isRunning(){return !!active},
  lastDone(f){
    const n=new Date(), since=new Date(n);
    if(f==='morning')since.setHours(4,0,0,0);else{if(n.getHours()<4)since.setDate(since.getDate()-1);since.setHours(17,0,0,0)}
    const r=runs.find(x=>fam(x.routine)===f&&x.date>=since.getTime());if(!r)return null;
    G=game();const p=G.per[r.id]||{xp:0,golds:[]};
    const dead=deadOf(r), tr=r.records.filter((x,i)=>i>0&&timed(x)).length;
    const c=r.records.filter(timed).map(x=>({name:x.name,over:x.dur-x.target*1000,dur:x.dur,target:x.target*1000}));
    if(r.trackGaps)c.push({gap:true,over:dead-10000*tr,dur:dead});
    c.sort((a,b)=>b.over-a.over);const t=c[0];
    let leak='Every timed step came in on or under par.';
    if(t&&t.over>0)leak=t.gap?`Dead time between steps added up to <b>${fmt(dead)}</b>.`:`<b>${esc(t.name)}</b> took <b>${fmt(t.dur)}</b> against a ${fmt(t.target)} par.`;
    return {id:r.id,routine:r.routine,label:R[r.routine].label,total:fmt(r.total),out:clock(outOf(r)),dl:isDl(r),late:isDl(r)?lateOf(r):null,
      lateText:isDl(r)?(lateOf(r)>60000?mins(lateOf(r))+' late':lateOf(r)<-60000?mins(lateOf(r))+' early':'on time'):null,
      vsPar:sgn(r.total-parOf(r)),ok:isDl(r)?lateOf(r)<=0:r.total<=parOf(r)+120000,xp:p.xp,golds:(p.golds||[]).length,leak,hairWash:!!r.hairWash};
  },
  open(id){viewing=id;view='results';delArmed=false;fixMsg=null;justFinished=false;editing=false;render();window.scrollTo(0,0)},
  label(r){return R[r]?R[r].label:r},
  autoPick(){return autoPick()},
  stepAverages(r){try{G=game();return stepStats(r).map(x=>({name:x.s.name,target:x.s.target,avg:x.avg,best:x.pb}))}catch(e){return []}},
  refresh(){if(view!=='run')refresh()},
  mini(){renderMini()}
};
autoPars();
if(view==='run')lock();
render();
})();