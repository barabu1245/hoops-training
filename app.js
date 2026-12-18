'use strict';
// "My training" from Hoops Academy, for the phone on a real court: the same plan, guided workout, log and progress.
// Everything the player enters stays on this phone (localStorage). Texts, workouts and demos come from the game (content.js).

const C = window.HOOPS;
const NS = C.sessions.length;
// Colours are CSS variables, so the light "sun" mode changes them everywhere.
const KIND_COL = ['var(--info)', 'var(--accent)', 'var(--good)', 'var(--purple)', 'var(--gold)'];	// ball, shooting, fitness, game, test
const COL = { muted: 'var(--muted)', accent: 'var(--accent)', gold: 'var(--gold)', good: 'var(--good)', bad: 'var(--bad)', info: 'var(--info)', white: 'var(--text)' };
const DAY = ["יום א'", "יום ב'", "יום ג'", "יום ד'", "יום ה'", "יום ו'", 'שבת'];
const DAY_SHORT = ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'];
const ROLES = ['רכז', 'קלע (שוטינג גארד)', 'סמול פורוורד', 'פאוור פורוורד', 'סנטר'];

// ---------------------------------------------------------------- helpers
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** Like the game's NumFix: a left-to-right mark before every number keeps "3×30" and "13/20" in order inside Hebrew. */
const nf = s => esc(String(s ?? '').replace(/\d+/g, m => '\u200E' + m));
const clock = sec => { const s = Math.max(0, Math.ceil(sec - 0.001)); return `\u200E${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const pct = (m, t) => (t > 0 ? Math.round((100 * m) / t) : 0);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const shortDate = d => `${d.getDate()}/${d.getMonth() + 1}`;
const chip = (text, col, extra = '') => `<span class="chip" style="color:${col}" ${extra}>${nf(text)}</span>`;
const level = i => C.levels[clamp(i, 0, 2)];
const sessionTitle = i => (i >= 0 && i < NS ? `אימון ${i + 1}: ${C.sessions[i].title}` : 'אימון חופשי');
const media = scene => scene ? `media/${scene}` : '';
const ICONS = {
  plan: '<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  log: '<path d="M9 6.5h11M9 12h11M9 17.5h11"/><path d="M4 6.5h.01M4 12h.01M4 17.5h.01" stroke-width="3.2"/>',
  chart: '<path d="M5 20v-8M12 20V5M19 20v-5"/>',
  me: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  sun: '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  next: '<path d="M15 5l-7 7 7 7"/>',
  prev: '<path d="M9 5l7 7-7 7"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13"/>',
  undo: '<path d="M15 6l5 5-5 5"/><path d="M20 11H9a5 5 0 0 0 0 10h2"/>',
  play: '<path d="M7 4.5v15l13-7.5z" fill="currentColor" stroke="none"/>',
};
const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;

// ---------------------------------------------------------------- saved data
const KEY = 'hoops-training-v1';
const DEFAULTS = { profile: { name: '', age: '', height: '', weight: '', role: -1 }, level: 0, days: 0, weeks: 4, done: 0, log: [], active: null, sun: false };
let S = load();
function load() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY));
    if (o && typeof o === 'object') return Object.assign(structuredClone(DEFAULTS), o, { profile: Object.assign(structuredClone(DEFAULTS.profile), o.profile) });
  } catch (e) { /* first visit */ }
  return structuredClone(DEFAULTS);
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('לא הצלחתי לשמור בפלאפון', true); }
}
function applyTheme() {
  document.body.classList.toggle('sun', !!S.sun);
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = S.sun ? '#eef1f6' : '#080c1a';
}
applyTheme();
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

// ---------------------------------------------------------------- plan (same rules as the game)
function trainDays() { return (S.days & 0x7f) || (S.weeks <= 2 ? 0x3f : S.weeks === 3 ? 0x1b : 0x15); }
function perWeek() { let n = 0; for (let d = trainDays(); d; d &= d - 1) n++; return Math.max(1, n); }
const isDone = i => ((S.done >> i) & 1) === 1;
function nextSession() { for (let i = 0; i < NS; i++) if (!isDone(i)) return i; return -1; }
function daysToNext() {
  const days = trainDays(), t = today0();
  const trained = S.log.some(l => sameDay(new Date(l.date), t));
  for (let i = trained ? 1 : 0; i < 8; i++) if (days & (1 << ((t.getDay() + i) % 7))) return i;
  return 0;
}
function whenText(n) { return n <= 0 ? 'היום' : n === 1 ? 'מחר' : 'ב' + DAY[addDays(today0(), n).getDay()]; }
const weekStart = () => addDays(today0(), -today0().getDay());
function workoutsThisWeek() { const ws = weekStart(); return S.log.filter(l => new Date(l.date) >= ws).length; }
function addWorkout(entry) {
  S.log.push(entry);
  S.log.sort((a, b) => new Date(a.date) - new Date(b.date));
  if (entry.session >= 0 && entry.session < 31) S.done |= 1 << entry.session;
  save();
  sound('success', 0.6);
}

// ---------------------------------------------------------------- sounds (the game's own synthesized effects)
let actx = null;
const buffers = {};
function unlockAudio() {
  if (actx) { if (actx.state === 'suspended') actx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  actx = new AC();
  for (const n of ['whistle', 'swish', 'buzzer', 'cheer', 'success', 'click']) {
    fetch(`sounds/${n}.m4a`).then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => actx.decodeAudioData(b, ok, no))).then(buf => { buffers[n] = buf; }).catch(() => {});
  }
}
function sound(name, vol = 1, rate = 1) {
  if (!actx || !buffers[name]) return;
  const src = actx.createBufferSource(), g = actx.createGain();
  src.buffer = buffers[name]; src.playbackRate.value = rate; g.gain.value = vol;
  src.connect(g).connect(actx.destination); src.start();
}
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* not supported */ } };
document.addEventListener('pointerdown', unlockAudio, { passive: true });

// ---------------------------------------------------------------- guided workout (port of FHoopsWorkoutRun)
class Run {
  constructor() { this.session = -1; this.steps = []; }
  active() { return this.session >= 0 && this.steps.length > 0; }
  finished() { return this.phase === 'finished'; }
  cur() { return this.steps[this.step]; }
  curSet() { const c = this.cur(); return c ? c.sets[this.set] : null; }
  start(session, lvl) {
    this.session = session; this.level = lvl;
    this.steps = C.sessions[session].workout[lvl];
    const n = this.steps.length;
    this.made = Array(n).fill(0); this.missed = Array(n).fill(0); this.planned = Array(n).fill(0); this.done = Array(n).fill(0);
    this.step = 0; this.set = 0; this.phase = 'ready'; this.paused = false;
    this.left = 0; this.phaseTime = 0; this.phaseLength = 0; this.seconds = 0;
  }
  resume(p) {
    this.start(p.session, p.level);
    this.seconds = p.seconds || 0;
    for (const k of ['made', 'missed', 'planned', 'done']) (p[k] || []).forEach((v, i) => { if (i < this[k].length) this[k][i] = v; });
    if (p.step >= this.steps.length) { this.step = this.steps.length; this.phase = 'finished'; }
    else { this.goTo(p.step); this.set = clamp(p.set || 0, 0, this.cur().sets.length - 1); }
  }
  store() {
    return { session: this.session, level: this.level, step: this.finished() ? this.steps.length : this.step, set: this.set, seconds: this.seconds,
      made: [...this.made], missed: [...this.missed], planned: [...this.planned], done: [...this.done] };
  }
  goTo(n) {
    this.paused = false; this.set = 0; this.left = this.phaseTime = this.phaseLength = 0;
    if (n >= this.steps.length) { this.step = this.steps.length; this.phase = 'finished'; return; }
    this.step = Math.max(0, n); this.phase = 'ready';
  }
  beginWork() { const s = this.curSet(); this.phase = 'work'; this.phaseTime = 0; this.left = this.phaseLength = s ? s.work : 0; return 'start'; }
  endSet(ch) {
    const st = this.cur(), s = this.curSet();
    if (!st || !s) return null;
    if (st.count && s.reps > 0 && !s.makes) this.planned[this.step] += s.reps;
    if (this.set + 1 < st.sets.length) {
      const rest = s.rest;
      this.set++;
      if (rest <= 0) return this.beginWork();
      this.phase = 'rest'; this.phaseTime = 0; this.left = this.phaseLength = rest;
      return 'endset';
    }
    this.done[this.step] = 1;
    this.goTo(this.step + 1);
    ch.v = true;
    return this.finished() ? 'finished' : 'stepdone';
  }
  tick(dt, ch) {
    if (!this.active() || this.finished() || this.paused) return null;
    this.phaseTime += dt;
    // Reading and walking between exercises is part of the workout, a forgotten screen is not.
    if (this.phase !== 'ready' || this.phaseTime < 240) this.seconds += dt;
    const timed = this.phase === 'prep' || this.phase === 'rest' || (this.phase === 'work' && this.phaseLength > 0);
    if (!timed) return null;
    const before = Math.ceil(this.left);
    this.left -= dt;
    if (this.left <= 0) return this.phase === 'work' ? this.endSet(ch) : this.beginWork();
    const now = Math.ceil(this.left);
    return now !== before && now <= 3 ? 'tick' : null;
  }
  primary(ch) {
    if (!this.active() || this.finished()) return null;
    if (this.paused) { this.paused = false; return 'tick'; }
    const s = this.curSet();
    switch (this.phase) {
      case 'ready':
        if (s && s.work > 0) { this.phase = 'prep'; this.phaseTime = 0; this.left = this.phaseLength = 5; return 'tick'; }
        return this.beginWork();
      case 'prep': case 'rest': return this.beginWork();
      case 'work':
        if (s && s.work > 0) { this.paused = true; return 'tick'; }
        return this.endSet(ch);
    }
    return null;
  }
  addMade(d) { this.made[this.step] = clamp(this.made[this.step] + d, 0, 999); }
  addMissed(d) { this.missed[this.step] = clamp(this.missed[this.step] + d, 0, 999); }
  taken(i) { return Math.max(this.planned[i], this.made[i] + this.missed[i]); }
  totals(ft) {
    let m = 0, t = 0;
    this.steps.forEach((st, i) => {
      if (!st.count || st.freeThrows !== ft) return;
      if (this.made[i] + this.missed[i] === 0 || (this.planned[i] === 0 && this.missed[i] === 0)) return;
      m += this.made[i]; t += this.taken(i);
    });
    return [m, t];
  }
  minutes() { return Math.max(1, Math.round(this.seconds / 60)); }
}

// ---------------------------------------------------------------- UI state
const ui = { view: 'hub', tab: 0, sel: -1, modal: null, pendingDelete: -1, draft: null, slide: 0, undo: [], undoStep: -1 };
const run = new Run();
const app = document.getElementById('app');

function render() {
  if (ui.view === 'workout' && run.active()) app.innerHTML = run.finished() ? viewSummary() : viewWorkout();
  else { ui.view = 'hub'; app.innerHTML = viewHub(); }
  renderModal();
  if (ui.view === 'workout') { live(); wakeLock(!run.finished()); } else wakeLock(false);
}
function renderModal() {
  let m = document.getElementById('modal');
  if (!ui.modal) { if (m) m.remove(); return; }
  if (!m) { m = document.createElement('div'); m.id = 'modal'; m.className = 'modal'; document.body.appendChild(m); }
  const html = ui.modal === 'log' ? viewLogForm() : ui.modal === 'leave' ? viewLeave() : ui.modal === 'plan' ? viewPlanSheet() : ui.modal.demo ? viewDemo(ui.modal.demo) : '';
  m.innerHTML = `<div class="sheet">${html}</div>`;
}
function toast(text, bad) {
  const t = document.getElementById('toast');
  t.textContent = text; t.style.borderColor = bad ? COL.bad : COL.good; t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, 3200);
}
const sunBtn = () => `<button class="ib" data-act="sun" aria-label="${S.sun ? 'מצב כהה' : 'מצב שמש – קריא באור חזק'}">${ic(S.sun ? 'moon' : 'sun')}</button>`;

// ---------------------------------------------------------------- hub: four tabs in a bottom bar, within thumb reach
const TABS = [['תוכנית', 'plan', 'האימונים שלי'], ['יומן', 'log', 'יומן אימונים'], ['התקדמות', 'chart', 'ההתקדמות שלי'], ['אני', 'me', 'הפרופיל שלי']];
function viewHub() {
  const name = S.profile.name.trim();
  const body = [viewPlanTab, viewLogTab, viewProgressTab, viewMeTab][ui.tab]();
  return `<div class="wrap hub"><div class="hdr"><div class="grow">
      <div class="kicker">${name ? `שלום ${esc(name)} · ` : ''}אימונים במגרש אמיתי</div>
      <h1>${TABS[ui.tab][2]}</h1></div>${sunBtn()}</div>
    <div class="fade-in">${body}</div></div>
    <nav class="nav"><div class="in">${TABS.map(([t, icn], i) =>
      `<button class="${ui.tab === i ? 'on' : ''}" data-act="tab" data-v="${i}" ${ui.tab === i ? 'aria-current="page"' : ''}>${ic(icn)}<span>${t}</span></button>`).join('')}</div></nav>`;
}

function viewPlanTab() {
  const lv = level(S.level), pw = perWeek(), next = nextSession();
  const sel = ui.sel === -1 ? next : ui.sel;
  let done = 0; for (let i = 0; i < NS; i++) done += isDone(i) ? 1 : 0;
  const week = workoutsThisWeek();
  let h = '';
  // The next workout: one big button starts it.
  if (next >= 0) {
    const resume = S.active && S.active.session === next, s = C.sessions[next];
    h += `<div class="hero">
      <div class="kick">${resume ? 'עצרת באמצע – אפשר להמשיך' : `האימון הבא · ${whenText(daysToNext())}`}</div>
      <div class="num">${nf(`אימון ${next + 1} מתוך ${NS}`)}</div>
      <div class="name">${nf(s.title)}</div>
      <div class="meta">${nf(`⏱ כ-${lv.minutes} דק' · ${s.exercises.length + 2} חלקים · ${lv.name}`)}</div>
      <button class="btn primary block xl mt14" data-act="workout" data-s="${next}" data-r="${resume ? 1 : 0}">${ic('play')}${resume ? 'המשך את האימון' : 'התחל אימון'}</button>
      <button class="btn ghost block mt6" data-act="logform" data-s="${next}">כבר עשיתי אותו – רשום ביומן</button>`;
  } else {
    h += `<div class="hero"><div class="name" style="color:${COL.good}">סיימת את כל ${NS} האימונים!</div>
      <div class="muted mt6">אפשר להתחיל סבב חדש – כדאי ברמה אחת מעל. היומן נשאר כמו שהוא.</div>
      <button class="btn primary block xl mt14" data-act="resetplan">התחל סבב חדש</button>`;
  }
  h += `<div class="row-sp mt14 small"><span class="b" style="color:${week >= pw ? COL.good : COL.muted}">${nf(`השבוע: ${week}/${pw}`)}</span>
      <span class="b">${nf(`בוצעו ${done} מתוך ${NS}`)}</span></div>
      <div class="bar mt6"><i style="width:${(100 * done) / NS}%;background:${done >= NS ? COL.good : COL.accent}"></i></div></div>`;
  // Level and days: set once, so one compact row instead of two cards.
  const days = trainDays(), left = NS - done;
  const dl = DAY_SHORT.filter((_, i) => days & (1 << i)).join(' ');
  h += `<button class="card setrow" data-act="plansheet"><span class="grow"><span class="b">${nf(`רמה: ${lv.name} · ${pw} אימונים בשבוע`)}</span>
      <span class="muted small">${nf(`ימים: ${dl} · עוד כ-${Math.max(1, Math.ceil(left / pw))} שבועות`)}</span></span><span class="accent b">שנה</span></button>`;
  // Sessions by week
  for (let i = 0; i < NS; i++) {
    if (i % pw === 0) h += `<div class="week">${nf(`שבוע ${i / pw + 1}`)}</div>`;
    const s = C.sessions[i], d = isDone(i), isNext = i === next, isSel = i === sel;
    const badgeCol = d ? COL.good : isNext ? COL.accent : 'var(--badge)';
    const status = d ? chip('בוצע', COL.good) : isNext ? chip('הבא', COL.accent) : `<span class="muted small">${nf(`${s.exercises.length} תרגילים`)}</span>`;
    h += `<button class="srow ${isSel ? 'sel' : ''}" data-act="sel" data-v="${i}" id="s${i}" aria-expanded="${isSel}">
      <span class="badge" style="background:${badgeCol}">${d ? '✓' : i + 1}</span>
      <span class="grow"><div class="t">${nf(s.title)}</div><div class="g">${nf(s.goal)}</div></span>
      ${status}</button>`;
    if (isSel) h += viewSessionDetail(i, d);
  }
  return h;
}

function viewPlanSheet() {
  const lv = level(S.level), pw = perWeek(), days = trainDays();
  let done = 0; for (let i = 0; i < NS; i++) done += isDone(i) ? 1 : 0;
  let hint = `${pw} אימונים בשבוע · התוכנית תסתיים בעוד כ-${Math.max(1, Math.ceil((NS - done) / pw))} שבועות`, hc = COL.muted;
  if (pw >= 6) { hint = 'כדאי להשאיר לפחות יום מנוחה אחד בשבוע – השרירים מתחזקים במנוחה.'; hc = COL.gold; }
  else if (pw === 1) { hint = 'אימון אחד בשבוע זה מעט – נסה 2–3 ימים.'; hc = COL.gold; }
  return `<button class="close" data-act="close" aria-label="סגור">${ic('x')}</button><h2>התוכנית שלי</h2>
    <div class="field"><span class="lab">הרמה שלי</span><div class="seg">${[0, 1, 2].map(l => `<button class="btn ${S.level === l ? 'primary' : ''}" data-act="level" data-v="${l}">${esc(level(l).name)}</button>`).join('')}</div>
      <div class="muted small mt6">${nf(`${lv.who} אימון של כ-${lv.minutes} דקות.`)}</div></div>
    <div class="field"><span class="lab">ימי האימון שלי</span><div class="days">${DAY_SHORT.map((d, i) => `<button class="btn ${days & (1 << i) ? 'primary' : ''}" data-act="day" data-v="${i}" aria-pressed="${!!(days & (1 << i))}">${d}</button>`).join('')}</div>
      <div class="small mt6 b" style="color:${hc}">${nf(hint)}</div></div>
    <button class="btn primary block big mt14" data-act="close">סיימתי</button>`;
}

function viewSessionDetail(i, d) {
  const s = C.sessions[i], lv = level(S.level);
  const resume = S.active && S.active.session === i;
  let h = `<div class="card hi detail fade-in">
    <div class="b">${nf(`המטרה: ${s.goal} · כ-${lv.minutes} דק' ברמת ${lv.name}`)}</div>
    <div class="muted small mt6">${nf(`לפני: ${lv.warmUp}`)}</div><div class="mt6">`;
  s.exercises.forEach((x, e) => {
    const th = x.scene ? `<button class="thumb" data-act="demo" data-s="${i}" data-e="${e}" aria-label="הדגמה: ${esc(x.name)}"><img src="${media(x.scene)}.jpg" alt="" loading="lazy"><span class="pl">▶</span></button>` : '';
    h += `<div class="ex">${th}<div class="grow"><div class="n">${nf(x.name)}</div><div class="d">${nf(x.dose[S.level])}</div></div>${chip(C.kinds[x.kind], KIND_COL[x.kind])}</div>`;
  });
  h += `</div><div class="muted small mt6">${nf(`בסוף: ${lv.coolDown}`)}</div>
    <button class="btn primary block xl mt14" data-act="workout" data-s="${i}" data-r="${resume ? 1 : 0}">${ic('play')}${resume ? 'המשך את האימון' : 'התחל את האימון הזה'}</button>
    ${d ? `<button class="btn ghost block mt6" data-act="toggle" data-s="${i}">בטל סימון "בוצע"</button>` : `<button class="btn ghost block mt6" data-act="logform" data-s="${i}">כבר עשיתי אותו – רשום ביומן</button>`}
    </div>`;
  return h;
}

function viewLogTab() {
  const minutes = S.log.reduce((a, l) => a + l.minutes, 0);
  let h = `<button class="btn primary block big mt10" data-act="logform" data-s="${nextSession()}">+ רשום אימון</button>
    <div class="gold b small center mt10">${nf(`${S.log.length} אימונים ביומן · ${Math.round(minutes / 6) / 10} שעות אימון`)}</div>`;
  if (!S.log.length) {
    h += `<div class="empty"><div class="big">עוד לא רשמת אימונים</div><p class="muted">בסוף כל אימון מודרך לוחצים "איך היה?" והאימון נשמר כאן לבד. אפשר גם לרשום ידנית אימון שעשית בלי האפליקציה.</p></div>`;
  }
  for (let i = S.log.length - 1; i >= 0; i--) {
    const l = S.log[i], dt = new Date(l.date);
    let st = `${l.minutes} דק' · מאמץ ${l.effort}/10`;
    if (l.ftTaken > 0) st += ` · עונשין ${l.ftMade}/${l.ftTaken} (${pct(l.ftMade, l.ftTaken)}%)`;
    if (l.shotsTaken > 0) st += ` · זריקות ${l.shotsMade}/${l.shotsTaken} (${pct(l.shotsMade, l.shotsTaken)}%)`;
    const del = ui.pendingDelete === i
      ? `<div style="display:flex;flex-direction:column;gap:6px"><button class="btn badb" data-act="del" data-v="${i}">מחק</button><button class="btn" data-act="nodel">השאר</button></div>`
      : `<button class="ib" data-act="askdel" data-v="${i}" aria-label="מחק מהיומן">${ic('trash')}</button>`;
    h += `<div class="card"><div class="logrow">
      <div class="datebox"><div class="dn">${DAY[dt.getDay()]}</div><div class="dd">${nf(shortDate(dt))}</div></div>
      <div class="grow"><div class="b">${nf(sessionTitle(l.session))}</div><div class="small" style="color:var(--text2)">${nf(st)}</div>
      ${l.note ? `<div class="note">"${esc(l.note)}"</div>` : ''}</div>${del}</div></div>`;
  }
  return h;
}

function viewProgressTab() {
  const log = S.log, pw = perWeek();
  const minutes = log.reduce((a, l) => a + l.minutes, 0);
  const ft = log.filter(l => l.ftTaken > 0);
  const ws = weekStart();
  const countWeek = from => { const to = addDays(from, 7); let n = 0, m = 0; for (const l of log) { const d = new Date(l.date); if (d >= from && d < to) { n++; m += l.minutes; } } return [n, m]; };
  let streak = 0;
  for (let w = 0; w < 52; w++) { const [n] = countWeek(addDays(ws, -7 * w)); if (n > 0) streak++; else if (w > 0) break; }
  let ftV = '–', ftS = 'סופרים קליעות באימון', ftC = COL.muted;
  if (ft.length) {
    const last = pct(ft[ft.length - 1].ftMade, ft[ft.length - 1].ftTaken), first = pct(ft[0].ftMade, ft[0].ftTaken);
    ftV = `${last}%`; ftC = COL.accent;
    ftS = ft.length > 1 ? `${last >= first ? '+' : '-'}${Math.abs(last - first)}% מהאימון הראשון` : 'האימון הראשון שנרשם';
  }
  const week = workoutsThisWeek();
  const tile = (v, l, s, c) => `<div class="tile"><div class="v" style="color:${c}">${nf(v)}</div><div class="l">${l}</div><div class="s">${nf(s)}</div></div>`;
  let h = `<div class="tiles">${tile(`${week}/${pw}`, 'השבוע', 'אימונים מתוך היעד', week >= pw ? COL.good : COL.white)}${tile(ftV, 'עונשין – אחרון', ftS, ftC)}
    ${tile(String(streak), 'שבועות ברצף', 'עם אימון אחד לפחות', COL.gold)}${tile(String(Math.round(minutes / 6) / 10), 'שעות אימון', `ב-${log.length} אימונים`, COL.info)}</div>`;
  if (!log.length) h += `<div class="empty muted b" style="font-size:19px">הגרפים יופיעו אחרי האימון הראשון ביומן.</div>`;
  else {
    const wv = [];
    let max = 60;
    for (let w = 7; w >= 0; w--) { const from = addDays(ws, -7 * w), [, m] = countWeek(from); wv.push([m, String(m), w === 0 ? 'השבוע' : shortDate(from)]); max = Math.max(max, m); }
    h += `<div class="card"><h3 style="margin:0">דקות אימון בכל שבוע</h3><div class="muted small">${nf(`8 השבועות האחרונים · היעד: ${pw} אימונים בשבוע`)}</div>${chart(wv, max, COL.info)}</div>`;
    const fv = ft.slice(-10).map(l => { const p = pct(l.ftMade, l.ftTaken); return [p, `${p}%`, shortDate(new Date(l.date))]; });
    h += `<div class="card"><h3 style="margin:0">אחוז קליעה מהעונשין</h3>` + (fv.length
      ? `<div class="muted small">10 האימונים האחרונים שבהם ספרת עונשין</div>${chart(fv, 100, COL.accent)}`
      : `<div class="muted small">ספור עונשין באימון המודרך כדי לראות את הגרף</div>`) + '</div>';
  }
  h += `<div class="card"><h3 style="color:${COL.info}">עקרונות שעובדים</h3><ul class="dots">${C.principles.map(p => `<li>${nf(p)}</li>`).join('')}</ul></div>`;
  return h;
}
/** Columns, oldest on the right like the reading direction (and like the game). */
function chart(vals, max, col) {
  return `<div class="chart">${vals.map(([v, vl, lb], i) => {
    const last = i === vals.length - 1, r = max > 0 ? clamp(v / max, 0, 1) : 0;
    return `<div class="c ${last ? 'last' : ''}"><div class="vl">${nf(vl)}</div><i style="height:${Math.max(4, 150 * r)}px;background:${col};opacity:${last ? 1 : 0.55}"></i><div class="lb">${nf(lb)}</div></div>`;
  }).join('')}</div>`;
}

// ---------------------------------------------------------------- "me": profile and settings, saved as you type
function viewMeTab() {
  const p = S.profile;
  const inp = (k, label, type, ph, attrs = '') => `<div class="field"><label for="p-${k}">${label}</label><input id="p-${k}" type="${type}" value="${esc(p[k])}" placeholder="${ph}" ${attrs}></div>`;
  return `<div class="card"><div class="row-sp"><div><div class="b">מצב שמש</div><div class="muted small">רקע בהיר וטקסט כהה – קריא יותר באור שמש חזק</div></div>
      <button class="switch ${S.sun ? 'on' : ''}" data-act="sun" role="switch" aria-checked="${!!S.sun}" aria-label="מצב שמש"><i></i></button></div></div>
    <div class="card"><h3 style="margin:0">הפרטים שלי</h3><div class="muted small">נשמר לבד, רק בפלאפון הזה.</div>
      ${inp('name', 'שם', 'text', 'איך קוראים לך?', 'maxlength="30" autocomplete="given-name" enterkeyhint="done"')}
      <div class="grid2">${inp('age', 'גיל', 'number', '', 'inputmode="numeric" min="5" max="99"')}${inp('height', 'גובה (ס"מ)', 'number', '', 'inputmode="numeric" min="90" max="240"')}</div>
      <div class="grid2">${inp('weight', 'משקל (ק"ג)', 'number', '', 'inputmode="numeric" min="20" max="200"')}
        <div class="field"><label for="p-role">העמדה שלי</label><select id="p-role"><option value="-1">עוד לא בחרתי</option>${ROLES.map((r, i) => `<option value="${i}" ${p.role === i ? 'selected' : ''}>${r}</option>`).join('')}</select></div></div></div>
    <div class="card"><h3>גיבוי</h3><div class="muted small">הכול נשמר בדפדפן של הפלאפון. אם מחליפים פלאפון או מנקים את הדפדפן – משחזרים מקובץ גיבוי.</div>
      <div class="btns"><button class="btn" data-act="export">שמור גיבוי</button><button class="btn" data-act="import">שחזר מגיבוי</button></div>
      <input type="file" id="importfile" accept="application/json,.json" hidden></div>
    <div class="card"><h3>כמו אפליקציה, גם בלי אינטרנט</h3><div class="muted small">אנדרואיד (כרום): תפריט ⋮ ← "הוספה למסך הבית". אייפון (ספארי): כפתור השיתוף ← "הוסף למסך הבית".</div>
      ${installEvt ? '<button class="btn primary block mt10" data-act="install">התקן עכשיו</button>' : ''}
      ${navigator.share ? '<button class="btn block mt10" data-act="share">שתף עם חבר</button>' : ''}</div>
    <button class="btn ghost block mt14" style="color:${COL.bad}" data-act="wipe">מחק את כל הנתונים</button>`;
}

// ---------------------------------------------------------------- demo (animation from the game)
function viewDemo({ s, e }) {
  const x = C.sessions[s].exercises[e];
  const step = C.sessions[s].workout[S.level].find(st => st.exercise === e);
  const how = step ? step.howTo : [];
  return `<button class="close" data-act="close" aria-label="סגור">${ic('x')}</button>
    <div class="kicker">${nf(sessionTitle(s))}</div><h2>${nf(x.name)}</h2><div class="wdose">${nf(x.dose[S.level])}</div>
    ${x.scene ? `<video class="demo" src="${media(x.scene)}.mp4" poster="${media(x.scene)}.jpg" autoplay loop muted playsinline></video>` : ''}
    ${how.length ? `<div class="card how" style="--kind:${KIND_COL[x.kind]}"><div class="htitle">איך עושים את זה</div><ul class="dots">${how.map(t => `<li>${nf(t)}</li>`).join('')}</ul></div>` : ''}
    ${ytCard(x.video)}
    <button class="btn block big mt14" data-act="close">סגור</button>`;
}
function ytCard(v) {
  if (!v) return '';
  return `<a class="card yt" href="${esc(v.url)}" target="_blank" rel="noopener"><span class="ic2">▶</span>
    <span class="grow"><div class="b">${nf(v.title)}</div><div class="muted small">${esc(v.creator)} · YouTube (יוצר הסרטון)</div></span></a>`;
}

// ---------------------------------------------------------------- guided workout screen
function phaseColor() {
  if (run.paused) return COL.gold;
  switch (run.phase) {
    case 'prep': return COL.gold;
    case 'work': return run.phaseLength > 0 && run.left <= 5 ? COL.bad : COL.good;
    case 'rest': return COL.info;
    default: return COL.white;
  }
}
function viewWorkout() {
  const st = run.cur(), kc = KIND_COL[st.kind], isList = st.type !== 'exercise';
  if (ui.undoStep !== run.step) { ui.undo = []; ui.undoStep = run.step; }
  // The progress bar is also a quick way to jump to any part of the workout.
  const segs = run.steps.map((s, i) => `<button data-act="goto" data-v="${i}" aria-label="${esc(s.name)}"><i style="background:${run.done[i] ? COL.good : i === run.step ? COL.accent : i < run.step ? 'var(--track2)' : 'var(--track)'}"></i></button>`).join('');
  const numEx = run.steps.length - 2;
  const x = st.exercise >= 0 ? C.sessions[run.session].exercises[st.exercise] : null;
  const anim = ui.slide > 0 ? 'slide-next' : ui.slide < 0 ? 'slide-prev' : 'fade-in';
  ui.slide = 0;
  let h = `<div class="wrap wk"><div class="wtop"><div class="wbar">
      <button class="ib" data-act="leave" aria-label="יציאה מהאימון">${ic('x')}</button>
      <div class="grow"><div class="ttl">${nf(sessionTitle(run.session))}</div><div class="muted small b" id="wtime"></div></div>
      ${sunBtn()}</div>
      <div class="segs">${segs}</div></div>
    <div class="${anim}">
    <div class="row-sp mt6"><span class="muted b">${nf(st.exercise >= 0 ? `תרגיל ${st.exercise + 1} מתוך ${numEx}` : st.type === 'warmup' ? 'חימום' : 'לסיום')}</span>
      ${chip(isList ? 'כל הגוף' : C.kinds[st.kind], kc)}</div>
    <div class="wname ${st.name.length > 34 ? 'long' : ''}">${nf(st.name)}</div><div class="wdose">${nf(st.dose)}</div>`;
  // Timer card: tapping it starts / pauses.
  h += `<div class="timer" id="wtimer" role="button" aria-label="התחל או עצור"><div class="phase" id="wphase"></div><div class="bigt" id="wbig"></div><div class="setline" id="wset"></div>
    <div class="bar tbar" id="wbar"><i></i></div>
    <div class="dotsrow"><span class="muted small b" id="wwatch" style="flex:1;text-align:right"></span>
      <span class="setdots">${st.sets.length > 1 && st.sets.length <= 16 ? st.sets.map((_, i) => `<i id="d${i}"></i>`).join('') : ''}</span>
      <span class="b" id="wcount" style="flex:1;text-align:left"></span></div><div class="tap" id="wtap"></div></div>`;
  // Counting shots: big buttons for between shots.
  if (st.count) {
    const planned = st.sets.every(s => s.reps > 0 && !s.makes);
    h += `<div class="cnt">
      <button class="btn cbtn made" data-act="made" data-v="1"><span class="num" id="cm"></span><span class="lab">${ic('check')}נכנס</span></button>
      ${planned ? '' : `<button class="btn cbtn miss" data-act="missed" data-v="1"><span class="num" id="cx"></span><span class="lab">${ic('x')}החטאה</span></button>`}
      <button class="btn cundo" data-act="undo" aria-label="בטל את הספירה האחרונה">${ic('undo')}<small>בטל</small></button></div>
      ${planned ? '<div class="muted small b center mt6">לוחצים רק על מה שנכנס – האחוזים מחושבים לבד.</div>' : ''}`;
  }
  if (isList) {
    h += `<div class="moves">${st.sets.map((s, i) => `<div class="mv" id="mv${i}"><span class="badge" id="mvb${i}" style="width:38px;height:38px;font-size:17px">${i + 1}</span>
      <div class="grow"><div class="l">${nf(s.label)}</div>${s.tip ? `<div class="tp">${nf(s.tip)}</div>` : ''}</div><span class="tm">${clock(s.work)}</span></div>`).join('')}</div>`;
  } else if (x && x.scene) {
    h += `<video class="demo" src="${media(x.scene)}.mp4" poster="${media(x.scene)}.jpg" autoplay loop muted playsinline></video>`;
  }
  h += `<div class="card how" style="--kind:${kc}"><div class="htitle">איך עושים את זה</div><ul class="dots">${st.howTo.map(t => `<li>${nf(t)}</li>`).join('')}</ul></div>`;
  if (x) h += ytCard(x.video);
  const lastStep = run.step + 1 >= run.steps.length;
  const nextName = lastStep ? 'סיכום האימון' : run.steps[run.step + 1].name;
  h += `</div></div><div class="wbottom"><div class="in"><div class="next">${nf(`אחר כך: ${nextName}`)}</div><div class="row">
      <button class="btn side ${run.step > 0 ? '' : 'locked'}" data-act="goto" data-v="${run.step - 1}" aria-label="התרגיל הקודם">${ic('prev')}<span>הקודם</span></button>
      <button class="btn primary prim" data-act="primary" id="wprim"></button>
      <button class="btn side" data-act="goto" data-v="${run.step + 1}" aria-label="${lastStep ? 'לסיכום' : 'התרגיל הבא'}">${ic('next')}<span>${lastStep ? 'סיום' : 'הבא'}</span></button></div></div></div>`;
  return h;
}
/** Updates the parts of the workout screen that change every frame (the rest is rebuilt only when the step changes). */
function live() {
  if (ui.view !== 'workout' || !run.active() || run.finished()) return;
  const st = run.cur(), s = run.curSet(), col = phaseColor();
  const set = (id, v, c) => { const el = document.getElementById(id); if (el) { if (el._v !== v) { el.innerHTML = v; el._v = v; } if (c) el.style.color = c; } };
  set('wtime', nf(`זמן כולל ${clock(run.seconds)}`));
  let phase = '';
  if (run.paused) phase = 'עצרת';
  else phase = { ready: 'מוכן?', prep: 'תתכונן...', work: st.type !== 'exercise' ? 'עכשיו' : 'עבודה!', rest: 'מנוחה – קח אוויר' }[run.phase] || '';
  set('wphase', phase, col);
  // Big number
  let big = '', words = false;
  if (s) {
    if (run.phase === 'prep') big = String(Math.ceil(run.left));
    else if (run.phase === 'rest') big = clock(Math.ceil(run.left));
    else if (s.work > 0) big = clock(run.phase === 'work' ? Math.ceil(run.left) : s.work);
    else if (s.reps > 0) big = String(s.reps);
    else {
      const m = run.phase !== 'work' && /עד (\d+)/.exec(st.dose);
      if (m) { big = `עד ${m[1]}`; words = true; } else big = clock(run.phase === 'work' ? run.phaseTime : 0);
    }
  }
  const bigEl = document.getElementById('wbig');
  if (bigEl) bigEl.classList.toggle('words', words);
  set('wbig', nf(big), col);
  // "6 קליעות · נקודה 2 מתוך 5", or what comes after the rest
  let line = '';
  if (s) {
    const p = [];
    if (s.reps > 0 && run.phase === 'rest') p.push(String(s.reps));
    let unit = s.unit;
    if (s.reps > 0 && s.makes && unit === 'קליעות') unit = 'קליעות שנכנסות';
    if (s.reps > 0 && unit) { if (p.length) p[0] += ' ' + unit; else p.push(unit); }
    if (s.label) p.push(s.label);
    line = p.join(' · ');
    if (run.phase === 'rest') line = line ? 'הבא: ' + line : 'ואז עוד סט';
  }
  set('wset', nf(line));
  // The whole card takes the phase colour; it is a button whenever the main action is start / pause.
  const timed = s && s.work > 0;
  const tappable = run.paused || run.phase === 'ready' || run.phase === 'prep' || run.phase === 'rest' || (run.phase === 'work' && timed);
  const tm = document.getElementById('wtimer');
  if (tm) {
    tm.style.setProperty('--ph', col);
    tm.classList.toggle('tappable', !!tappable);
    if (tappable) tm.dataset.act = 'primary'; else delete tm.dataset.act;
  }
  set('wtap', run.paused ? 'לחיצה על השעון – ממשיכים' : run.phase === 'ready' ? 'לחיצה על השעון = התחל · החלקה = תרגיל אחר' : run.phase === 'work' && timed ? 'לחיצה על השעון עוצרת' : '');
  const bar = document.getElementById('wbar');
  if (bar) {
    bar.classList.toggle('on', run.phaseLength > 0 && run.phase !== 'ready');
    bar.firstChild.style.width = `${run.phaseLength > 0 ? (100 * run.left) / run.phaseLength : 0}%`;
    bar.firstChild.style.background = col;
  }
  set('wwatch', s && s.work <= 0 && s.reps > 0 && run.phase === 'work' ? nf(`זמן הסט ${clock(run.phaseTime)}`) : '');
  set('wcount', st.sets.length > 1 ? nf(`${st.type !== 'exercise' ? 'חלק' : 'סט'} ${run.set + 1} מתוך ${st.sets.length}`) : '');
  st.sets.forEach((_, i) => {
    const c = i < run.set ? COL.good : i === run.set ? COL.accent : 'var(--track)';
    const d = document.getElementById('d' + i); if (d) d.style.background = c;
    const mv = document.getElementById('mv' + i); if (mv) mv.classList.toggle('on', i === run.set);
    const mb = document.getElementById('mvb' + i); if (mb) mb.style.background = i < run.set ? COL.good : i === run.set ? COL.accent : 'var(--badge)';
  });
  set('cm', String(run.made[run.step]));
  set('cx', String(run.missed[run.step]));
  const last = run.set + 1 >= st.sets.length;
  set('wprim', run.paused ? 'המשך' : { ready: 'התחל', prep: 'אני מוכן', rest: 'דלג על המנוחה' }[run.phase] || (timed ? 'עצור' : last ? 'סיימתי – הלאה' : 'סיימתי את הסט'));
}

// ---------------------------------------------------------------- end of the workout: one tap saves it in the log
const EFFORTS = [['קל', 3], ['בינוני', 5], ['קשה', 7], ['מקסימלי', 9]];
function viewSummary() {
  const [ftM, ftT] = run.totals(true), [m, t] = run.totals(false);
  let numEx = 0, doneEx = 0;
  run.steps.forEach((s, i) => { if (s.exercise >= 0) { numEx++; doneEx += run.done[i]; } });
  const all = doneEx >= numEx;
  const rate = (a, b) => (b > 0 ? `${a}/${b}` : '–');
  const tile = (v, l, c) => `<div class="tile center"><div class="v" style="color:${c}">${nf(v)}</div><div class="l">${l}</div></div>`;
  const list = run.steps.map((s, i) => {
    const d = run.done[i] === 1;
    let count = '';
    if (s.count && run.made[i] + run.missed[i] > 0) count = (run.planned[i] > 0 || run.missed[i] > 0) ? `${run.made[i]}/${run.taken(i)} נכנסו` : `${run.made[i]} נכנסו`;
    return `<div class="ex"><span class="badge" style="width:30px;height:30px;font-size:15px;background:${d ? COL.good : 'var(--badge)'}">${d ? '✓' : '–'}</span>
      <div class="grow" style="color:${d ? COL.white : COL.muted};font-weight:${d ? 700 : 400}">${nf(s.name)}</div><span class="gold b">${nf(count)}</span></div>`;
  }).join('');
  return `<div class="wrap fade-in"><div class="kicker">${nf(sessionTitle(run.session))}</div>
    <h1>${all ? 'סיימת את האימון!' : 'סיכום האימון'}</h1>
    <div class="sub">${all ? 'כל הכבוד – שתה מים.' : 'כל אימון נחשב, גם חלקי.'}</div>
    <div class="tiles">${tile(String(run.minutes()), 'דקות', COL.white)}${tile(`${doneEx}/${numEx}`, 'תרגילים', all ? COL.good : COL.white)}
      ${tile(rate(ftM, ftT), 'עונשין', COL.gold)}${tile(rate(m, t), 'זריקות מהשדה', COL.accent)}</div>
    <div class="card hi"><h3 style="margin:0">איך היה?</h3><div class="muted small">לחיצה אחת שומרת את האימון ביומן, עם הזמן והקליעות.</div>
      <div class="grid2 mt10">${EFFORTS.map(([w, v]) => `<button class="btn tall" data-act="quicklog" data-v="${v}">${w}<small>${nf(`מאמץ ${v}/10`)}</small></button>`).join('')}</div>
      <button class="btn ghost block mt10" data-act="tolog">לשנות פרטים לפני השמירה</button></div>
    <div class="card">${list}</div>
    <div class="btns"><button class="btn" data-act="goto" data-v="${run.steps.length - 1}">חזרה לאימון</button><button class="btn" data-act="hub">לא לשמור עכשיו</button></div></div>`;
}

function viewLeave() {
  const opt = (act, t, s, prim) => `<button class="btn block ${prim ? 'primary' : ''} mt10" style="flex-direction:column;align-items:flex-start;min-height:72px;text-align:right" data-act="${act}">
    <span style="font-size:19px">${t}</span><span style="font-weight:500;font-size:14.5px;${prim ? '' : `color:${COL.muted}`}">${s}</span></button>`;
  return `<h2>עוצרים את האימון?</h2><div class="muted">השעון עומד בינתיים. מה שעשית לא הולך לאיבוד.</div>
    ${opt('close', 'חזרה לאימון', 'ממשיכים מאותו מקום', true)}
    ${opt('enough', 'מספיק להיום', 'לסיכום ולשמירה ביומן של מה שהספקת')}
    ${opt('leavesave', 'צא, ואמשיך אחר כך', 'האימון נשמר – הכפתור "המשך את האימון" יחכה לך')}
    ${opt('restart', 'התחל מההתחלה', 'מאפס את הזמן ואת הקליעות שנספרו')}`;
}

// ---------------------------------------------------------------- log form
function openLogForm(session) {
  ui.draft = { session, daysAgo: 0, minutes: level(S.level).minutes, effort: 6, level: S.level, ftMade: 0, ftTaken: 0, shotsMade: 0, shotsTaken: 0, note: '' };
  ui.modal = 'log';
}
function viewLogForm() {
  const d = ui.draft, when = addDays(new Date(), -d.daysAgo);
  const whenLabel = d.daysAgo === 0 ? `היום · ${shortDate(when)}` : d.daysAgo === 1 ? `אתמול · ${shortDate(when)}` : `${DAY[when.getDay()]} · ${shortDate(when)}`;
  const arrows = (val, f, b) => `<div class="arrows"><button class="btn" data-act="${b}" aria-label="הקודם">${ic('prev')}</button><div class="val">${nf(val)}</div><button class="btn" data-act="${f}" aria-label="הבא">${ic('next')}</button></div>`;
  const stepper = (v, minus, plus) => `<span class="stepper"><button class="btn" data-act="${minus}">-</button><span class="val">${v}</span><button class="btn" data-act="${plus}">+</button></span>`;
  const madeOf = (k) => {
    const m = d[k + 'Made'], t = d[k + 'Taken'];
    return `<div class="madeof">${stepper(m, `dm-${k}`, `dp-${k}`)}<span class="muted">נכנסו מתוך</span>${stepper(t, `tm-${k}`, `tp-${k}`)}
      <span class="b" style="color:${t > 0 ? COL.accent : COL.muted}">${t > 0 ? nf(`${pct(m, t)}%`) : 'לא נרשם'}</span></div>`;
  };
  const effortWord = d.effort <= 3 ? 'קל' : d.effort <= 6 ? 'בינוני' : d.effort <= 8 ? 'קשה' : 'מקסימלי';
  return `<button class="close" data-act="close" aria-label="ביטול">${ic('x')}</button><h2>רישום אימון ביומן</h2>
    <div class="muted small">ממלאים רק מה שרוצים. אימון מהתוכנית יסומן כבוצע.</div>
    <div class="field"><span class="lab">איזה אימון</span>${arrows(sessionTitle(d.session), 'snext', 'sprev')}</div>
    <div class="field"><span class="lab">מתי</span>${arrows(whenLabel, 'wnext', 'wprev')}</div>
    <div class="field"><span class="lab">כמה זמן (דקות)</span>${stepper(d.minutes, 'minm', 'minp')}</div>
    <div class="field"><span class="lab">כמה קשה היה · <span class="gold">${effortWord}</span></span>
      <div class="effort">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(e => `<button class="btn ${d.effort === e ? 'primary' : ''}" data-act="effort" data-v="${e}">${e}</button>`).join('')}</div></div>
    <div class="field"><span class="lab">עונשין</span>${madeOf('ft')}</div>
    <div class="field"><span class="lab">זריקות מהשדה</span>${madeOf('shots')}</div>
    <div class="field"><label for="note">הערה</label><textarea id="note" placeholder="מה הלך טוב? מה לשפר בפעם הבאה?">${esc(d.note)}</textarea></div>
    <div class="btns mt14"><button class="btn big" data-act="close">ביטול</button><button class="btn primary big" style="flex:1.6" data-act="savelog">שמור ביומן</button></div>`;
}

// ---------------------------------------------------------------- workout flow
function storeWorkout() { if (run.active()) { S.active = run.store(); save(); } }
function cue(c) {
  switch (c) {
    case 'tick': sound('click', 0.9, 1.5); break;
    case 'start': sound('whistle', 0.9); buzz(120); break;
    case 'endset': sound('buzzer', 0.7); buzz([200, 80, 200]); break;
    case 'stepdone': sound('success', 0.9); buzz([120, 60, 120]); break;
    case 'finished': sound('cheer', 1); buzz([150, 80, 150, 80, 300]); break;
  }
}
function act(fn) {
  const ch = { v: false };
  cue(fn(ch));
  if (ch.v) { storeWorkout(); render(); window.scrollTo(0, 0); } else live();
}
function openWorkout(session, resume) {
  if (resume && S.active && S.active.session === session) run.resume(S.active);
  else { run.start(session, S.level); storeWorkout(); }
  ui.view = 'workout'; ui.modal = null; last = performance.now();
  render(); window.scrollTo(0, 0);
}
function goTo(step) { settleCount(); run.goTo(step); storeWorkout(); render(); window.scrollTo(0, 0); }
/** Leaving a step where only makes were counted and no set was marked done: count its attempts too, so the summary and the log get them. */
function settleCount() {
  if (!run.active() || run.finished()) return;
  const st = run.cur(), i = run.step;
  if (!st.count || run.done[i] || run.made[i] === 0 || !st.sets.every(s => s.reps > 0 && !s.makes)) return;
  if (run.phase === 'work' || run.made[i] > run.planned[i]) run.planned[i] += st.sets[run.set].reps;
  run.planned[i] = Math.max(run.planned[i], run.made[i]);
}
function workoutToLog() {
  openLogForm(run.session);
  const d = ui.draft;
  d.level = run.level; d.minutes = run.minutes();
  [d.ftMade, d.ftTaken] = run.totals(true);
  [d.shotsMade, d.shotsTaken] = run.totals(false);
}

// Real time: a locked phone throttles timers, so the elapsed time is applied in small steps when the page wakes up.
let last = performance.now(), storeAt = 0;
function frame(now) {
  const dtAll = Math.min((now - last) / 1000, 600);
  last = now;
  if (ui.view === 'workout' && run.active() && !run.finished() && ui.modal == null) {
    let rest = dtAll;
    while (rest > 0) { const dt = Math.min(rest, 0.25); rest -= dt; act(ch => run.tick(dt, ch)); }
    if (now > storeAt) { storeAt = now + 3000; S.active = run.store(); save(); }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { if (ui.view === 'workout') wakeLock(!run.finished()); }
  else if (run.active()) storeWorkout();
});

let lock = null;
async function wakeLock(on) {
  try {
    if (on && !lock && 'wakeLock' in navigator && document.visibilityState === 'visible') { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); }
    else if (!on && lock) { await lock.release(); lock = null; }
  } catch (e) { lock = null; }
}

// ---------------------------------------------------------------- actions
const A = {
  tab: el => { ui.tab = +el.dataset.v; ui.pendingDelete = -1; render(); window.scrollTo(0, 0); },
  sun: () => { S.sun = !S.sun; save(); applyTheme(); render(); },
  plansheet: () => { ui.modal = 'plan'; renderModal(); },
  sel: el => {
    const i = +el.dataset.v, cur = ui.sel === -1 ? nextSession() : ui.sel;
    ui.sel = cur === i ? -2 : i; render();
    const row = document.getElementById('s' + i); if (row && ui.sel === i) row.scrollIntoView({ block: 'start', behavior: 'smooth' });
  },
  level: el => { S.level = +el.dataset.v; save(); render(); },
  day: el => { const n = trainDays() ^ (1 << +el.dataset.v); if (n) { S.days = n; save(); render(); } },
  toggle: el => { S.done ^= 1 << +el.dataset.s; save(); render(); },
  resetplan: () => { S.done = 0; S.active = null; ui.sel = -1; save(); render(); },
  workout: el => openWorkout(+el.dataset.s, el.dataset.r === '1'),
  logform: el => { openLogForm(+el.dataset.s); renderModal(); },
  demo: el => { ui.modal = { demo: { s: +el.dataset.s, e: +el.dataset.e } }; renderModal(); },
  close: () => { ui.modal = null; renderModal(); last = performance.now(); },
  profile: () => { ui.tab = 3; render(); },
  askdel: el => { ui.pendingDelete = +el.dataset.v; render(); },
  nodel: () => { ui.pendingDelete = -1; render(); },
  del: el => { S.log.splice(+el.dataset.v, 1); ui.pendingDelete = -1; save(); render(); },
  // workout
  primary: () => act(ch => run.primary(ch)),
  goto: el => { const n = +el.dataset.v; if (run.finished() || n !== run.step) { ui.slide = run.finished() ? 0 : Math.sign(n - run.step); goTo(n); } },
  made: () => { run.addMade(1); ui.undo.push('m'); sound('swish', 0.6); buzz(25); live(); },
  missed: () => { run.addMissed(1); ui.undo.push('x'); buzz(25); live(); },
  undo: () => { const u = ui.undo.pop() || (run.made[run.step] > 0 ? 'm' : 'x'); if (u === 'm') run.addMade(-1); else run.addMissed(-1); live(); },
  leave: () => { ui.modal = 'leave'; storeWorkout(); renderModal(); },
  leavesave: () => { ui.modal = null; storeWorkout(); ui.view = 'hub'; render(); window.scrollTo(0, 0); },
  enough: () => { ui.modal = null; goTo(run.steps.length); },
  restart: () => { ui.modal = null; run.start(run.session, run.level); storeWorkout(); render(); window.scrollTo(0, 0); },
  hub: () => { ui.view = 'hub'; render(); window.scrollTo(0, 0); },
  tolog: () => { workoutToLog(); renderModal(); },
  quicklog: el => { workoutToLog(); ui.draft.effort = +el.dataset.v; ui.modal = null; A.savelog(); },
  // log form
  snext: () => { const d = ui.draft; d.session = d.session + 1 >= NS ? -1 : d.session + 1; renderModal(); },
  sprev: () => { const d = ui.draft; d.session = d.session <= -1 ? NS - 1 : d.session - 1; renderModal(); },
  wnext: () => { ui.draft.daysAgo = Math.max(0, ui.draft.daysAgo - 1); renderModal(); },
  wprev: () => { ui.draft.daysAgo = Math.min(60, ui.draft.daysAgo + 1); renderModal(); },
  minm: () => { ui.draft.minutes = Math.max(5, ui.draft.minutes - 5); renderModal(); },
  minp: () => { ui.draft.minutes = Math.min(240, ui.draft.minutes + 5); renderModal(); },
  effort: el => { ui.draft.effort = +el.dataset.v; renderModal(); },
  savelog: () => {
    const d = ui.draft, date = addDays(new Date(), -d.daysAgo);
    addWorkout({ date: date.toISOString(), session: d.session, level: d.level, minutes: d.minutes, effort: d.effort,
      ftMade: Math.min(d.ftMade, d.ftTaken), ftTaken: d.ftTaken, shotsMade: Math.min(d.shotsMade, d.shotsTaken), shotsTaken: d.shotsTaken, note: d.note.trim() });
    ui.modal = null; ui.sel = -1;
    if (ui.view === 'workout') { run.session = -1; S.active = null; save(); ui.view = 'hub'; }
    render(); window.scrollTo(0, 0);
    toast(d.session >= 0 ? `כל הכבוד! אימון ${d.session + 1} נשמר ביומן` : 'כל הכבוד! האימון נשמר ביומן');
  },
  // profile
  export: () => {
    const blob = new Blob([JSON.stringify({ app: 'hoops-training', version: 1, saved: new Date().toISOString(), data: S }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `hoops-training-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  },
  import: () => document.getElementById('importfile').click(),
  install: async () => { if (installEvt) { installEvt.prompt(); installEvt = null; renderModal(); } },
  share: () => navigator.share({ title: 'האימונים שלי', text: '12 אימוני כדורסל למגרש עם טיימר והדגמות', url: location.href.split('#')[0] }).catch(() => {}),
  wipe: () => {
    if (!confirm('למחוק את כל הנתונים מהפלאפון? היומן, הפרופיל וההתקדמות יימחקו ואי אפשר לבטל.')) return;
    S = structuredClone(DEFAULTS); save(); applyTheme(); ui.modal = null; ui.tab = 0; render(); toast('הנתונים נמחקו');
  },
};
// Steppers of the log form: dm-/dp- (made), tm-/tp- (attempts), 5 at a time like the game.
function stepDraft(a) {
  const d = ui.draft, k = a.slice(3), M = k + 'Made', T = k + 'Taken', first = 10 * (d.level + 1);
  if (a.startsWith('tm-')) { d[T] = Math.max(0, d[T] - 5); d[M] = Math.min(d[M], d[T]); }
  else if (a.startsWith('tp-')) d[T] = Math.min(500, d[T] + 5);
  else if (a.startsWith('dm-')) d[M] = Math.max(0, d[M] - 1);
  else if (a.startsWith('dp-')) { if (d[T] === 0) d[T] = first; d[M] = Math.min(d[T], d[M] + 1); }
  renderModal();
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el) { if (e.target.id === 'modal' && ui.modal !== 'log') A.close(); return; }
  const a = el.dataset.act;
  if (A[a]) A[a](el);
  else if (/^(dm|dp|tm|tp)-/.test(a)) stepDraft(a);
});
document.addEventListener('input', e => {
  const id = e.target.id;
  if (id === 'note' && ui.draft) ui.draft.note = e.target.value;
  else if (id.startsWith('p-')) {	// the profile saves as you type
    const k = id.slice(2);
    S.profile[k] = k === 'role' ? +e.target.value : e.target.value.trim();
    save();
  }
});
document.addEventListener('change', e => { if (e.target.id === 'p-role') { S.profile.role = +e.target.value; save(); } });
// Swipe sideways during a workout to move between exercises (right to left like the progress bar: a swipe to the right = the next one).
let touch0 = null;
document.addEventListener('touchstart', e => {
  touch0 = null;
  if (ui.view !== 'workout' || ui.modal || run.finished() || e.touches.length !== 1 || e.target.closest('.wbottom, .segs, input, textarea')) return;
  const t = e.touches[0]; touch0 = { x: t.clientX, y: t.clientY, at: performance.now() };
}, { passive: true });
document.addEventListener('touchend', e => {
  if (!touch0) return;
  const t = e.changedTouches[0], dx = t.clientX - touch0.x, dy = t.clientY - touch0.y, quick = performance.now() - touch0.at < 700;
  touch0 = null;
  if (!quick || Math.abs(dx) < 70 || Math.abs(dx) < 1.8 * Math.abs(dy)) return;
  const n = run.step + (dx > 0 ? 1 : -1);
  if (n < 0) return;
  ui.slide = dx > 0 ? 1 : -1; buzz(15); goTo(n);
}, { passive: true });
document.addEventListener('change', e => {
  if (e.target.id !== 'importfile' || !e.target.files[0]) return;
  e.target.files[0].text().then(t => {
    const o = JSON.parse(t);
    if (!o || o.app !== 'hoops-training' || !o.data) throw new Error('bad');
    S = Object.assign(structuredClone(DEFAULTS), o.data); save(); applyTheme(); ui.modal = null; render(); toast('הגיבוי שוחזר');
  }).catch(() => toast('זה לא קובץ גיבוי של האפליקציה', true));
});
document.addEventListener('keydown', e => {
  if (ui.view !== 'workout' || ui.modal || e.target.closest('input,textarea')) return;
  if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); A.primary(); }
});

let installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });

// ---------------------------------------------------------------- start
render();
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
  // The demos are cached in the background, so the app works on a court without internet.
  setTimeout(() => {
    if (!navigator.onLine || !window.caches) return;
    caches.open('hoops-media-v1').then(async c => {
      for (const k of Object.keys(C.scenes)) for (const ext of ['.jpg', '.mp4']) {
        const u = new URL(`media/${k}${ext}`, location.href).href;
        if (!(await c.match(u))) { try { await c.add(u); } catch (e) { return; } }
      }
    });
  }, 4000);
}
