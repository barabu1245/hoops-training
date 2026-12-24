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
  pause: '<rect x="6" y="4.5" width="4.2" height="15" rx="1.4" fill="currentColor" stroke="none"/><rect x="13.8" y="4.5" width="4.2" height="15" rx="1.4" fill="currentColor" stroke="none"/>',
  skip: '<path d="M17.5 5v14L7.5 12z" fill="currentColor" stroke="none"/><path d="M5.5 5.5v13"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  ball: '<circle cx="12" cy="12" r="8.8"/><path d="M12 3.2v17.6M3.2 12h17.6M6 5.6c3.4 3.4 3.4 9.4 0 12.8M18 5.6c-3.4 3.4-3.4 9.4 0 12.8" stroke-width="1.7"/>',
  sliders: '<path d="M4 8h9M19 8h1M4 16h1M11 16h9"/><circle cx="16" cy="8" r="2.6"/><circle cx="8" cy="16" r="2.6"/>',
  camera: '<path d="M4 8.5A1.5 1.5 0 0 1 5.5 7H8l1.5-2.5h5L16 7h2.5A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z"/><circle cx="12" cy="12.8" r="3.4"/>',
  note: '<path d="M5 4.5h14A1.5 1.5 0 0 1 20.5 6v9.5A1.5 1.5 0 0 1 19 17h-7l-4.5 3.8V17H5a1.5 1.5 0 0 1-1.5-1.5V6A1.5 1.5 0 0 1 5 4.5z"/><path d="M8 9h8M8 12.6h5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"/>',
  bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 21h4"/>',
  home: '<path d="M4 11l8-7 8 7v8.5a1.5 1.5 0 0 1-1.5 1.5H15v-6H9v6H5.5A1.5 1.5 0 0 1 4 19.5z"/>',
  voice: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>',
  mute: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  play: '<path d="M7 4.5v15l13-7.5z" fill="currentColor" stroke="none"/>',
};
// Photos of the academy's player. One action photo per session: img/w01.webp … w12.webp (full), w01c.webp … (close crop for cards).
const photo = i => `img/w${String(i + 1).padStart(2, '0')}.webp`;
const card = i => `img/w${String(i + 1).padStart(2, '0')}c.webp`;
const stepPhoto = warm => photo(warm ? 8 : 10); // warm-up: the sprint, cool-down: the calm breath
const MAIN_KIND = [0, 0, 1, 4, 1, 1, 0, 1, 2, 3, 4, 4];	// what each session is mostly about (tag and filter)
const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;

// ---------------------------------------------------------------- saved data
const KEY = 'hoops-training-v1';
const DEFAULTS = { profile: { name: '', age: '', height: '', weight: '', role: -1 }, level: 0, days: 0, weeks: 4, done: 0, log: [], active: null, sun: false, seen: false, coach: true, notify: { on: false, at: '17:00', sent: '' } };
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
// The player's own profile photo: a small square JPEG, kept apart from S because S is saved every few seconds during a workout.
// It replaces only the profile pictures; the workout photos never change.
const PHOTO_KEY = 'hoops-photo-v1';
const goodPhoto = p => typeof p === 'string' && p.length < 600000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(p);
let myPhoto = '';
try { const p = localStorage.getItem(PHOTO_KEY); if (goodPhoto(p)) myPhoto = p; } catch (e) { /* storage is blocked: the default picture */ }
function setPhoto(p) {
  try { if (p) localStorage.setItem(PHOTO_KEY, p); else localStorage.removeItem(PHOTO_KEY); }
  catch (e) { toast('לא הצלחתי לשמור את התמונה בפלאפון', true); return false; }
  myPhoto = p; return true;
}
function applyTheme() {
  document.body.classList.toggle('sun', !!S.sun);
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = S.sun ? '#ececef' : '#000000';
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
/** Saves a workout, with its points. Returns what the window with the points shows. */
function addWorkout(entry) {
  const before = totalXp(), parts = xpParts(entry, S.log);
  entry.xp = sumXp(parts);
  S.log.push(entry);
  S.log.sort((a, b) => new Date(a.date) - new Date(b.date));
  if (entry.session >= 0 && entry.session < 31) S.done |= 1 << entry.session;
  save();
  const up = rankAt(before + entry.xp).i > rankAt(before).i;
  sound(up ? 'cheer' : 'success', up ? 1 : 0.6);
  remindSync();
  return { parts, xp: entry.xp, before };
}

// ---------------------------------------------------------------- sounds (the game's own synthesized effects)
let actx = null;
const buffers = {};
function unlockAudio() {
  if (actx) { if (actx.state !== 'running') actx.resume().catch(() => {}); return; }	// iPhone: 'interrupted' after a phone call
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
/** Shots are recorded once, after the set: nobody can touch the phone while playing. */
const bySet = st => st.count && st.sets.every(s => s.reps > 0 && s.reps <= 30 && !s.makes);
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
    this.per = this.steps.map(() => []);	// makes of every set, for the exercises that are recorded once per set
    this.step = 0; this.set = 0; this.phase = 'ready'; this.paused = false;
    this.left = 0; this.phaseTime = 0; this.phaseLength = 0; this.seconds = 0;
  }
  resume(p) {
    this.start(p.session, p.level);
    this.seconds = p.seconds || 0;
    for (const k of ['made', 'missed', 'planned', 'done']) (p[k] || []).forEach((v, i) => { if (i < this[k].length) this[k][i] = v; });
    (p.per || []).forEach((v, i) => { if (i < this.per.length && Array.isArray(v)) this.per[i] = v.map(x => (Number.isFinite(x) ? x : undefined)); });
    if (p.step >= this.steps.length) { this.step = this.steps.length; this.phase = 'finished'; }
    else { this.goTo(p.step); this.set = clamp(p.set || 0, 0, this.cur().sets.length - 1); }
  }
  store() {
    return { session: this.session, level: this.level, step: this.finished() ? this.steps.length : this.step, set: this.set, seconds: this.seconds,
      made: [...this.made], missed: [...this.missed], planned: [...this.planned], done: [...this.done], per: this.per.map(v => Array.from(v, x => x ?? null)) };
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
    if (st.count && s.reps > 0 && !s.makes && !bySet(st)) this.planned[this.step] += s.reps;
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
  /** n shots of this set went in. Only recorded sets count as attempts. */
  setMade(set, n) {
    const i = this.step, p = this.per[i], sets = this.steps[i].sets;
    p[set] = clamp(n, 0, sets[set].reps);
    this.made[i] = this.planned[i] = 0;
    sets.forEach((s, k) => { if (p[k] >= 0) { this.made[i] += p[k]; this.planned[i] += s.reps; } });
    this.missed[i] = this.planned[i] - this.made[i];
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
const ui = { view: 'hub', tab: 0, modal: null, pendingDelete: -1, draft: null, slide: 0, undo: [], undoStep: -1, filter: -1, month: 0, day: null, logAll: false, session: 0 };
const run = new Run();
const app = document.getElementById('app');

function render() {
  if (ui.view === 'workout' && run.active()) app.innerHTML = run.finished() ? viewSummary() : viewWorkout();
  else if (ui.view === 'session') app.innerHTML = viewSession(ui.session);
  else if (!S.seen && !S.log.length && !S.active && !S.profile.name) { ui.view = 'welcome'; app.innerHTML = viewWelcome(); }
  else { ui.view = 'hub'; app.innerHTML = viewHub(); }
  renderModal();
  if (ui.view === 'workout') { live(); centerStrip(); wakeLock(!run.finished()); } else wakeLock(false);
}
function renderModal() {
  let m = document.getElementById('modal');
  placeFab();
  if (!ui.modal) { if (m) m.remove(); return; }
  if (!m) { m = document.createElement('div'); m.id = 'modal'; m.className = 'modal'; document.body.appendChild(m); }
  const html = ui.modal === 'log' ? viewLogForm() : ui.modal === 'leave' ? viewLeave() : ui.modal === 'plan' ? viewPlanSheet() : ui.modal === 'crop' ? viewCrop() : ui.modal === 'note' ? viewNote() : ui.modal === 'reward' ? viewReward() : ui.modal.demo ? viewDemo(ui.modal.demo) : '';
  m.innerHTML = `<div class="sheet">${html}</div>`;
}
function toast(text, bad) {
  const t = document.getElementById('toast');
  t.textContent = text; t.style.borderColor = bad ? COL.bad : COL.good; t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, 3200);
}
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const sunBtn = () => `<button class="ib" data-act="sun" aria-label="${S.sun ? 'מצב כהה' : 'מצב שמש – קריא באור חזק'}">${ic(S.sun ? 'moon' : 'sun')}</button>`;

// ---------------------------------------------------------------- welcome (first visit only)
const cta = (act, text, attrs = '') => `<button class="cta" data-act="${act}" ${attrs}><span class="knob">${ic('next')}</span><span class="tx">${text}</span><span class="arr">${ic('next')}${ic('next')}</span></button>`;
function viewWelcome() {
  return `<div class="welcome"><img class="wimg" src="img/a14-full.webp" alt="">
    <div class="wl"><div class="brand">${ic('ball')}<b>HOOPS</b> ACADEMY</div></div>
    <div class="wt"><h1>משתפרים<br><em>בכל אימון</em></h1>
      <p>${nf(`${NS} אימוני כדורסל למגרש אמיתי, עם הדגמות, טיימר ומעקב.`)}</p>${cta('welcome', 'בוא נתחיל')}</div></div>`;
}

// ---------------------------------------------------------------- hub: four tabs in a floating bar, within thumb reach
const TABS = [['בית', 'home', ''], ['יומן', 'plan', 'היומן שלי'], ['התקדמות', 'chart', 'ההתקדמות שלי'], ['פרופיל', 'me', 'הפרופיל שלי']];
const avatar = () => `<button class="avatar" data-act="tab" data-v="3" aria-label="הפרופיל שלי"><img src="${myPhoto || 'img/a14-face.webp'}" alt=""></button>`;
function viewHub() {
  const name = S.profile.name.trim();
  const body = [viewPlanTab, viewLogTab, viewProgressTab, viewMeTab][ui.tab]();
  return `<div class="wrap hub"><div class="hdr">${avatar()}<div class="grow">
      <div class="hello">${name ? `שלום, ${esc(name)}` : 'שלום, שחקן'}</div><div class="muted small">${DAY[today0().getDay()]}, ${nf(shortDate(today0()))}</div></div>${sunBtn()}</div>
    <div class="fade-in">${ui.tab ? `<h1 class="pt">${TABS[ui.tab][2]}</h1>` : ''}${body}</div></div>
    <nav class="nav"><div class="in">${TABS.map(([t, icn], i) =>
      `<button class="${ui.tab === i ? 'on' : ''}" data-act="tab" data-v="${i}" ${ui.tab === i ? 'aria-current="page"' : ''}><i>${ic(icn)}</i><span>${t}</span></button>`).join('')}</div></nav>`;
}
function ring(p, big, small) {
  const r = 44, c = 2 * Math.PI * r;
  return `<div class="ring"><svg viewBox="0 0 108 108"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--g1)"/><stop offset="1" stop-color="var(--g2)"/></linearGradient></defs>
    <circle cx="54" cy="54" r="${r}" stroke="var(--track)" stroke-width="10" fill="none"/>
    ${p > 0 ? `<circle cx="54" cy="54" r="${r}" stroke="url(#rg)" stroke-width="10" fill="none" stroke-linecap="round" stroke-dasharray="${c * clamp(p, 0, 1)} ${c}" transform="rotate(-90 54 54)"/>` : ''}</svg>
    <div class="rt"><b>${nf(big)}</b><span>${small}</span></div></div>`;
}
const nWorkouts = n => (n === 1 ? 'אימון אחד' : `${n} אימונים`);
const tag = k => `<span class="tag">${C.kinds[k]}</span>`;

function viewPlanTab() {
  const lv = level(S.level), pw = perWeek(), next = nextSession();
  let done = 0; for (let i = 0; i < NS; i++) done += isDone(i) ? 1 : 0;
  const week = workoutsThisWeek(), ws = weekStart(), wl = S.log.filter(l => new Date(l.date) >= ws);
  const wMin = wl.reduce((a, l) => a + l.minutes, 0), wMade = wl.reduce((a, l) => a + l.ftMade + l.shotsMade, 0);
  let h = `<h1 class="headline">${done ? 'עוד צעד<br><em>אל המטרה שלך</em>' : 'המסע שלך<br><em>מתחיל עכשיו</em>'}</h1>`;
  // Today's workout: one tap starts it, a tap on the card shows what is inside.
  if (next >= 0) {
    const resume = S.active && S.active.session === next, s = C.sessions[next];
    h += `<div class="today" data-act="open" data-s="${next}"><img class="pl3" src="${card(next)}" alt="">
      <div class="tx">${tag(MAIN_KIND[next])}<div class="when">${resume ? 'עצרת באמצע' : `האימון הבא · ${whenText(daysToNext())}`}</div>
      <div class="name">${nf(s.title)}</div>
      <div class="meta">${ic('clock')}${nf(`${lv.minutes} דקות · ${s.exercises.length} תרגילים`)}</div>
      <button class="btn primary go" data-act="workout" data-s="${next}" data-r="${resume ? 1 : 0}">${ic('play')}${resume ? 'המשך' : 'התחל אימון'}</button></div></div>`;
  } else {
    h += `<div class="today"><img class="pl3" src="${card(11)}" alt=""><div class="tx"><div class="name">סיימת את כל ${nf(NS)} האימונים!</div>
      <div class="meta">אפשר להתחיל סבב חדש, כדאי ברמה אחת מעל.</div><button class="btn primary go" data-act="resetplan">סבב חדש</button></div></div>`;
  }
  h += xpCard();
  const stat = (icn, l, v) => `<div class="st"><i>${ic(icn)}</i><div><span>${l}</span><b>${nf(v)}</b></div></div>`;
  h += `<div class="card weekc"><div class="ct"><b>השבוע שלי</b><button class="lnk" data-act="tab" data-v="2">עוד</button></div><div class="wkrow">
      ${ring(week / pw, `${Math.min(100, Math.round((100 * week) / pw))}%`, 'מהיעד')}
      <div class="sts">${stat('ball', 'אימונים', `${week}/${pw}`)}${stat('clock', 'דקות אימון', String(wMin))}${stat('check', 'קליעות שנספרו', String(wMade))}</div></div></div>`;
  h += `<div class="quick"><button data-act="logform" data-s="${next}">${ic('plus')}<b>רישום אימון</b></button>
      <button data-act="tab" data-v="1">${ic('plan')}<b>לוח שנה</b></button>
      <button data-act="plansheet">${ic('sliders')}<b>רמה וימים</b></button></div>`;
  // The plan, with filters
  h += `<div class="sec"><h2>התוכנית שלך</h2><span class="muted small b">${nf(`${done} מתוך ${NS} בוצעו`)}</span></div>
    <div class="pills">${[-1, 0, 1, 2, 3, 4].map(k => `<button class="pill ${ui.filter === k ? 'on' : ''}" data-act="filter" data-v="${k}">${k < 0 ? 'הכול' : C.kinds[k]}</button>`).join('')}</div>`;
  for (let i = 0; i < NS; i++) {
    if (ui.filter >= 0 && MAIN_KIND[i] !== ui.filter) continue;
    if (ui.filter < 0 && i % pw === 0) h += `<div class="week">${nf(`שבוע ${i / pw + 1}`)}</div>`;
    const s = C.sessions[i], d = isDone(i);
    h += `<button class="scard ${d ? 'done' : ''}" data-act="open" data-s="${i}"><span class="im"><img src="${card(i)}" alt="" loading="lazy"></span>
      <span class="tx"><span class="tr">${tag(MAIN_KIND[i])}${d ? `<span class="ok">${ic('check')}בוצע</span>` : i === next ? '<span class="nx">הבא בתור</span>' : ''}</span>
      <b>${nf(s.title)}</b><span class="g">${nf(s.goal)}</span><span class="meta">${ic('clock')}${nf(`${lv.minutes} דקות`)}</span></span></button>`;
  }
  return h;
}

// ---------------------------------------------------------------- one session: the player on top, what is inside below
function viewSession(i) {
  const s = C.sessions[i], lv = level(S.level), d = isDone(i);
  const resume = S.active && S.active.session === i;
  const list = s.exercises.map((x, e) => `<button class="exr" data-act="demo" data-s="${i}" data-e="${e}" aria-label="הדגמה: ${esc(x.name)}">
      <span class="thumb">${x.scene ? `<img src="${media(x.scene)}.jpg" alt="" loading="lazy">` : ''}<span class="pl">${ic('play')}</span></span>
      <span class="grow"><b>${nf(x.name)}</b><span class="d">${nf(x.dose[S.level])}</span></span></button>`).join('');
  return `<div class="sess ${resume ? 'two' : ''}"><div class="shero"><img src="${photo(i)}" alt="">
      <div class="stop"><button class="ib" data-act="back" aria-label="חזרה">${ic('prev')}</button><b>${nf(`אימון ${i + 1}`)}</b>${sunBtn()}</div></div>
    <div class="ssheet"><div class="handle"></div>
      <div class="tr">${tag(MAIN_KIND[i])}${d ? `<span class="ok">${ic('check')}בוצע</span>` : ''}</div>
      <h1>${nf(s.title)}</h1><div class="muted">${nf(s.goal)}</div>
      <div class="facts"><div><b>${nf(lv.minutes)}</b><span>דקות</span></div><div><b>${nf(s.exercises.length)}</b><span>תרגילים</span></div><button data-act="plansheet"><b>${esc(lv.name)}</b><span>רמה · שנה</span></button></div>
      <div class="sec"><h2>התרגילים</h2><span class="muted small b">לחיצה פותחת הדגמה</span></div>
      ${coach.has(i) ? `<div class="card cch"><span class="cico">${ic('voice')}</span><div class="grow"><div class="b">מאמן קולי</div><div class="muted small">מסביר כל תרגיל, אומר מתי להתחיל ומתי לעצור, ונותן כוח באמצע. ממשיך לדבר גם כשהמסך נעול.</div>${IOS ? '<div class="muted small mt6">באייפון: מבטלים את המצב השקט ומגבירים את הווליום.</div>' : ''}</div>
        <button class="switch ${S.coach !== false ? 'on' : ''}" data-act="coach" role="switch" aria-checked="${S.coach !== false}" aria-label="מאמן קולי"><i></i></button></div>` : ''}<div class="note1">${nf(`לפני: ${lv.warmUp}`)}</div>${list}<div class="note1">${nf(`בסוף: ${lv.coolDown}`)}</div>
      ${d ? `<button class="btn ghost block mt14" data-act="toggle" data-s="${i}">בטל סימון "בוצע"</button>` : `<button class="btn ghost block mt14" data-act="logform" data-s="${i}">כבר עשיתי אותו – רשום ביומן</button>`}</div>
    <div class="fixcta">${cta('workout', resume ? 'המשך את האימון' : 'התחל אימון', `data-s="${i}" data-r="${resume ? 1 : 0}"`)}${resume ? `<button class="btn block again" data-act="fresh" data-s="${i}">${ic('undo')}התחל מחדש</button>` : ''}</div></div>`;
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

const dayKey = d => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
/** The sessions that are left, spread over the coming training days: { day key: session }. */
function plannedDays() {
  const out = {}, days = trainDays(), t = today0();
  let d = S.log.some(l => sameDay(new Date(l.date), t)) ? 1 : 0;
  for (let i = 0; i < NS; i++) {
    if (isDone(i)) continue;
    while (!(days & (1 << addDays(t, d).getDay()))) d++;
    out[dayKey(addDays(t, d))] = i; d++;
  }
  return out;
}
function logRow(i) {
  const l = S.log[i], dt = new Date(l.date);
  let st = `${l.minutes} דק' · מאמץ ${l.effort}/10`;
  if (l.ftTaken > 0) st += ` · עונשין ${l.ftMade}/${l.ftTaken} (${pct(l.ftMade, l.ftTaken)}%)`;
  st += ` · ${entryXp(l)} נקודות`;
  if (l.shotsTaken > 0) st += ` · זריקות ${l.shotsMade}/${l.shotsTaken} (${pct(l.shotsMade, l.shotsTaken)}%)`;
  const del = ui.pendingDelete === i
    ? `<div class="delq"><button class="btn badb" data-act="del" data-v="${i}">מחק</button><button class="btn" data-act="nodel">השאר</button></div>`
    : `<button class="ib sm" data-act="askdel" data-v="${i}" aria-label="מחק מהיומן">${ic('trash')}</button>`;
  return `<div class="ag"><span class="dot ok">${ic('check')}</span><div class="grow"><b>${nf(sessionTitle(l.session))}</b>
    <span>${nf(`${DAY[dt.getDay()]} ${shortDate(dt)} · ${st}`)}</span>${l.note ? `<span class="note">"${esc(l.note)}"</span>` : ''}</div>${del}</div>`;
}
function viewLogTab() {
  let h = `<div class="segc"><button class="${ui.logAll ? '' : 'on'}" data-act="logview" data-v="0">לוח שנה</button><button class="${ui.logAll ? 'on' : ''}" data-act="logview" data-v="1">${nf(`כל האימונים (${S.log.length})`)}</button></div>`;
  if (ui.logAll) {
    h += S.log.length ? `<div class="card agl">${S.log.map((_, i) => logRow(i)).reverse().join('')}</div>`
      : `<div class="empty"><div class="big">עוד לא רשמת אימונים</div><p class="muted">בסוף כל אימון לוחצים "איך היה?" והאימון נשמר כאן לבד.</p></div>`;
  } else {
    const t = today0(), first = new Date(t.getFullYear(), t.getMonth() + ui.month, 1), sel = ui.day ? new Date(ui.day) : t;
    const plan = plannedDays(), start = addDays(first, -first.getDay());
    const rows = Math.ceil((first.getDay() + new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()) / 7);
    let cells = '';
    for (let i = 0; i < rows * 7; i++) {
      const d = addDays(start, i), k = dayKey(d), out = d.getMonth() !== first.getMonth();
      const did = S.log.some(l => sameDay(new Date(l.date), d));
      const cls = `${out ? 'out' : ''} ${did ? 'did' : ''} ${k in plan ? 'pln' : ''} ${sameDay(d, sel) ? 'sel' : ''} ${sameDay(d, t) ? 'now' : ''}`;
      cells += `<button class="${cls}" data-act="day2" data-v="${d.getTime()}" aria-label="${shortDate(d)}${did ? ', התאמנת' : k in plan ? ', אימון מתוכנן' : ''}"><b>${d.getDate()}</b><i></i></button>`;
    }
    h += `<div class="calh"><button class="ib sm" data-act="month" data-v="-1" aria-label="החודש הקודם">${ic('prev')}</button><b>${MONTHS[first.getMonth()]} ${nf(first.getFullYear())}</b><button class="ib sm" data-act="month" data-v="1" aria-label="החודש הבא">${ic('next')}</button></div>
      <div class="cal"><div class="dn">${DAY_SHORT.map(d => `<span>${d}</span>`).join('')}</div><div class="dg">${cells}</div>
      <div class="lg"><span><i class="a"></i>התאמנת</span><span><i class="b"></i>מתוכנן</span></div></div>`;
    const logs = S.log.map((l, i) => (sameDay(new Date(l.date), sel) ? i : -1)).filter(i => i >= 0), p = plan[dayKey(sel)];
    h += `<div class="sec"><h2 class="accent">${sameDay(sel, t) ? 'היום' : DAY[sel.getDay()]}, ${nf(shortDate(sel))}</h2></div><div class="card agl">${logs.map(logRow).join('')}
      ${p !== undefined ? `<button class="ag" data-act="open" data-s="${p}"><span class="dot">${ic('ball')}</span><div class="grow"><b>${nf(sessionTitle(p))}</b><span>${nf(`מתוכנן · ${level(S.level).minutes} דקות`)}</span></div><span class="goc">${ic('play')}</span></button>` : ''}
      ${!logs.length && p === undefined ? '<div class="ag"><div class="grow"><b>אין אימון ביום הזה</b><span>מנוחה היא חלק מהאימון.</span></div></div>' : ''}</div>`;
  }
  return h + `<button class="btn primary block big mt14" data-act="logform" data-s="${nextSession()}">${ic('plus')}רישום אימון</button>`;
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
  let h = xpCard(true) + `<div class="tiles">${tile(`${week}/${pw}`, 'השבוע', 'אימונים מתוך היעד', week >= pw ? COL.good : COL.white)}${tile(ftV, 'עונשין – אחרון', ftS, ftC)}
    ${tile(String(streak), 'שבועות ברצף', 'עם אימון אחד לפחות', COL.gold)}${tile(String(Math.round(minutes / 6) / 10), 'שעות אימון', `ב-${nWorkouts(log.length)}`, COL.info)}</div>`;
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
  h += xpHow() + `<div class="card"><h3 style="color:${COL.info}">עקרונות שעובדים</h3><ul class="dots">${C.principles.map(p => `<li>${nf(p)}</li>`).join('')}</ul></div>`;
  return h;
}
/** Columns, oldest on the right like the reading direction (and like the game). */
function chart(vals, max, col) {
  return `<div class="chart">${vals.map(([v, vl, lb], i) => {
    const last = i === vals.length - 1, r = max > 0 ? clamp(v / max, 0, 1) : 0;
    return `<div class="c ${last ? 'last' : ''}"><div class="vl">${nf(vl)}</div><i class="${r ? "" : "z"}" style="height:${Math.max(4, 150 * r)}px;background:${col};opacity:${last ? 1 : 0.55}"></i><div class="lb">${nf(lb)}</div></div>`;
  }).join('')}</div>`;
}

// ---------------------------------------------------------------- "me": profile and settings, saved as you type
function viewMeTab() {
  const p = S.profile;
  const inp = (k, label, type, ph, attrs = '') => `<div class="field"><label for="p-${k}">${label}</label><input id="p-${k}" type="${type}" value="${esc(p[k])}" placeholder="${ph}" ${attrs}></div>`;
  return `<div class="today prof"><img class="pl3${myPhoto ? ' mine' : ''}" src="${myPhoto || card(10)}" alt=""><div class="tx"><div class="name">${esc(p.name.trim() || 'השחקן שלי')}</div>
      <div class="meta">${p.role >= 0 ? ROLES[p.role] : 'עוד לא נבחרה עמדה'}</div><div class="meta">${nf(`${nWorkouts(S.log.length)} · רמה: ${level(S.level).name}`)}</div><div class="meta gold b">${rankAt(totalXp()).name} · ${xpText(totalXp())}</div>
      <div class="phb"><button class="btn" data-act="pickphoto">${ic('camera')}${myPhoto ? 'החלפה' : 'התמונה שלי'}</button>${myPhoto ? `<button class="btn" data-act="delphoto" aria-label="הסרת התמונה שלי">${ic('trash')}</button>` : ''}</div></div></div>
    <div class="card"><div class="row-sp"><div><div class="b">מצב שמש</div><div class="muted small">רקע בהיר וטקסט כהה – קריא יותר באור שמש חזק</div></div>
      <button class="switch ${S.sun ? 'on' : ''}" data-act="sun" role="switch" aria-checked="${!!S.sun}" aria-label="מצב שמש"><i></i></button></div></div>
    ${remindCard()}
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

// ---------------------------------------------------------------- notes about the app: a small button on every screen
// Drag = move it, tap = write a note. The note remembers the screen and what was next to the button. Kept on this device until copied or shared.
const NOTES_KEY = 'hoops-notes-v1';
let N = { list: [], draft: '', x: 0, y: 0.3 };	// x, y: place of the button, 0..1 of the free space
try { const o = JSON.parse(localStorage.getItem(NOTES_KEY)); if (o && Array.isArray(o.list)) N = Object.assign(N, o); } catch (e) { /* no notes yet */ }
function saveNotes() {
  try { localStorage.setItem(NOTES_KEY, JSON.stringify(N)); return true; } catch (e) { toast('לא הצלחתי לשמור את ההערה בפלאפון', true); return false; }
}
const fab = document.createElement('button');
fab.id = 'fab'; fab.className = 'fab'; fab.setAttribute('aria-label', 'הערה על האפליקציה');
document.body.appendChild(fab);
let drag = null, dragged = false;
const fabRoom = () => ({ x: Math.max(0, document.documentElement.clientWidth - fab.offsetWidth - 12), y: Math.max(0, window.innerHeight - fab.offsetHeight - 12) });
function placeFab() {
  fab.hidden = ui.modal === 'note';
  if (!drag) {	// replacing the picture under a finger would end the drag
    const fresh = N.list.filter(n => !n.sent).length;
    fab.innerHTML = ic('note') + (fresh ? `<b>${fresh}</b>` : '');
  }
  const r = fabRoom();
  fab.style.left = `${6 + clamp(+N.x || 0, 0, 1) * r.x}px`; fab.style.top = `${6 + clamp(+N.y || 0, 0, 1) * r.y}px`;
}
window.addEventListener('resize', placeFab);
for (const n of ['mousedown', 'dragstart']) fab.addEventListener(n, e => e.preventDefault());	// otherwise the browser starts its own drag and cancels ours
fab.addEventListener('pointerdown', e => {
  const b = fab.getBoundingClientRect();
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: e.clientX - b.left, dy: e.clientY - b.top }; dragged = false;
  fab.setPointerCapture(e.pointerId);
});
fab.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  if (!dragged && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;	// a tap with a slightly moving finger
  dragged = true;
  const r = fabRoom();
  N.x = r.x ? clamp((e.clientX - drag.dx - 6) / r.x, 0, 1) : 0; N.y = r.y ? clamp((e.clientY - drag.dy - 6) / r.y, 0, 1) : 0;
  placeFab();
});
for (const n of ['pointerup', 'pointercancel']) fab.addEventListener(n, () => { if (drag && dragged) saveNotes(); drag = null; });
fab.addEventListener('click', e => {
  e.stopPropagation();
  if (dragged) { dragged = false; return; }	// the end of a drag is not a tap
  ui.noteAt = noteContext(); ui.noteBack = ui.modal; ui.modal = 'note';
  fab.blur(); renderModal(); document.getElementById('notetext').focus();
});
/** The screen, in words, and the text next to the button. */
function noteContext() {
  const m = ui.modal;
  let screen = ui.view === 'welcome' ? 'מסך פתיחה' : ui.view === 'session' ? sessionTitle(ui.session)
    : ui.view === 'workout' ? `${sessionTitle(run.session)} · ${run.finished() ? 'סיכום' : run.steps[run.step]?.name || 'אימון'}` : TABS[ui.tab][0];
  if (m) screen += ' · חלון: ' + (m === 'log' ? 'רישום ביומן' : m === 'plan' ? 'רמה וימים' : m === 'crop' ? 'תמונת פרופיל' : m === 'leave' ? 'יציאה מאימון' : m === 'reward' ? 'נקודות' : 'הדגמה');
  const b = fab.getBoundingClientRect();
  const under = document.elementsFromPoint(b.left + b.width / 2, b.top + b.height / 2).find(x => !fab.contains(x) && x.closest('#app, .sheet'));
  let el = under;
  while (el && el.id !== 'app' && !el.textContent.trim()) el = el.parentElement;
  const near = el && el.id !== 'app' ? el.textContent.replace(/[\s\u200E]+/g, ' ').trim().slice(0, 70) : '';
  return { screen, near };
}
const noteText = list => 'הערות על האפליקציה "האימונים שלי"\n\n' + list.map(n => {
  const d = new Date(n.date);
  return `${N.list.indexOf(n) + 1}. ${n.text}\n   מסך: ${n.screen}${n.near ? `\n   ליד: ${n.near}` : ''}\n   ${shortDate(d)} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')} · ${n.size} · ${n.sun ? 'מצב שמש' : 'מצב כהה'}`;
}).join('\n\n');
function viewNote() {
  const fresh = N.list.filter(n => !n.sent).length, all = N.list.length;
  return `<button class="close" data-act="noteclose" aria-label="סגור">${ic('x')}</button><h2>הערה על האפליקציה</h2>
    <div class="muted small">מסך: ${nf(ui.noteAt.screen)}</div>
    <div class="field"><textarea id="notetext" maxlength="2000" aria-label="מה לשפר?" placeholder="מה לא טוב כאן? מה לשנות?">${esc(N.draft)}</textarea></div>
    <button class="btn primary big block mt10" data-act="notesave">שמור הערה</button>
    ${all ? `<h3 class="mt14">ההערות שלי (${nf(all)})</h3>${N.list.map((n, i) => `<div class="noterow"><div class="grow"><div class="b">${esc(n.text)}</div><div class="muted small">${nf(n.screen)}${n.sent ? ' · הועתקה' : ''}</div></div>
      <button class="ib sm" data-act="notedel" data-v="${i}" aria-label="מחק הערה">${ic('trash')}</button></div>`).reverse().join('')}
    <div class="btns"><button class="btn" data-act="notecopy">${fresh ? nf(fresh === 1 ? 'העתק הערה חדשה' : `העתק ${fresh} הערות חדשות`) : 'העתק שוב את הכול'}</button>${navigator.share ? '<button class="btn" data-act="noteshare">שתף</button>' : ''}</div>` : ''}`;
}
const notesToSend = () => { const f = N.list.filter(n => !n.sent); return f.length ? f : N.list; };
function notesSent(list, text) { for (const n of list) n.sent = true; saveNotes(); renderModal(); toast(text); }

// ---------------------------------------------------------------- profile photo: choose, place in the circle, save
const CROP = 480;	// side of the saved square, in pixels
const picker = document.createElement('input');
picker.type = 'file'; picker.accept = 'image/*'; picker.id = 'photofile'; picker.hidden = true;
document.body.appendChild(picker);
picker.addEventListener('change', () => {
  const f = picker.files[0];
  if (!f) return;
  const url = URL.createObjectURL(f), img = new Image();
  const done = () => { URL.revokeObjectURL(url); picker.value = ''; };	// emptied, so that the same file can be chosen again
  img.onload = () => {
    done();
    if (!img.naturalWidth) return;
    ui.crop = { img, z: 1, x: 0, y: 0 };
    ui.crop.y = cropLimits().y * 0.4;	// faces are usually in the upper half of a photo
    ui.modal = 'crop'; renderModal(); drawCrop();
  };
  img.onerror = () => { done(); toast('לא הצלחתי לפתוח את התמונה. נסה תמונה אחרת', true); };
  img.src = url;
});
function viewCrop() {
  return `<button class="close" data-act="close" aria-label="ביטול">${ic('x')}</button><h2>התמונה שלי</h2>
    <div class="muted small">גרור את התמונה עד שהפנים בתוך העיגול.</div>
    <div class="crop"><canvas id="cropc" width="${CROP}" height="${CROP}" role="img" aria-label="תצוגה של התמונה שבחרת"></canvas><i></i></div>
    <label class="zoom"><span class="b">הגדלה</span><input type="range" id="cropz" min="1" max="4" step="0.01" value="${ui.crop.z}"></label>
    <div class="btns mt14"><button class="btn big" data-act="pickphoto">תמונה אחרת</button><button class="btn primary big" data-act="savephoto">שמור</button></div>`;
}
const cropScale = () => CROP / Math.min(ui.crop.img.naturalWidth, ui.crop.img.naturalHeight) * ui.crop.z;
const cropLimits = () => ({ x: (ui.crop.img.naturalWidth * cropScale() - CROP) / 2, y: (ui.crop.img.naturalHeight * cropScale() - CROP) / 2 });
function drawCrop() {
  const cv = document.getElementById('cropc'), c = ui.crop;
  if (!cv || !c) return;
  const m = cropLimits(), k = cropScale(), w = c.img.naturalWidth * k, h = c.img.naturalHeight * k, g = cv.getContext('2d');
  c.x = clamp(c.x, -m.x, m.x); c.y = clamp(c.y, -m.y, m.y);	// the photo always covers the whole square
  g.fillStyle = '#fff'; g.fillRect(0, 0, CROP, CROP);	// behind see-through pictures
  g.imageSmoothingQuality = 'high';
  g.drawImage(c.img, (CROP - w) / 2 + c.x, (CROP - h) / 2 + c.y, w, h);
}
function zoomCrop(z) {
  const c = ui.crop, was = c.z;
  c.z = clamp(z, 1, 4); c.x *= c.z / was; c.y *= c.z / was;	// around the middle of the circle
  drawCrop();
}
const fingers = new Map();
document.addEventListener('pointerdown', e => {
  if (e.target.id !== 'cropc') return;
  e.target.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]);
});
document.addEventListener('pointermove', e => {
  if (!fingers.has(e.pointerId) || ui.modal !== 'crop') return;
  const cv = document.getElementById('cropc'), k = CROP / cv.clientWidth, was = fingers.get(e.pointerId);
  const gap = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  const two = fingers.size === 2, g0 = two ? gap() : 0;
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
  ui.crop.x += (e.clientX - was[0]) * k / fingers.size; ui.crop.y += (e.clientY - was[1]) * k / fingers.size;
  if (two && g0 > 0) { zoomCrop(ui.crop.z * gap() / g0); document.getElementById('cropz').value = ui.crop.z; } else drawCrop();
});
for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, e => fingers.delete(e.pointerId));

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
  const st = run.cur(), isList = st.type !== 'exercise';
  if (ui.undoStep !== run.step) { ui.undo = []; ui.undoStep = run.step; }
  const exs = C.sessions[run.session].exercises, x = st.exercise >= 0 ? exs[st.exercise] : null;
  const numEx = run.steps.length - 2;
  // The strip is the progress and a quick way to jump to any part of the workout.
  const strip = run.steps.map((s, i) => {
    const sc = s.exercise >= 0 && exs[s.exercise].scene;
    return `<button class="${i === run.step ? 'on' : ''} ${run.done[i] ? 'dn' : ''}" data-act="goto" data-v="${i}" aria-label="${esc(s.name)}">
      ${sc ? `<img src="${media(sc)}.jpg" alt="">` : `<img class="cutp" src="${stepPhoto(s.type === 'warmup')}" alt="">`}${run.done[i] ? `<i>${ic('check')}</i>` : ''}</button>`;
  }).join('');
  const anim = ui.slide > 0 ? 'slide-next' : ui.slide < 0 ? 'slide-prev' : 'fade-in';
  ui.slide = 0;
  let h = `<div class="wrap wk ${st.count ? 'cnting' : ''} ${bySet(st) ? 'byset' : ''} ${bySet(st) && st.sets.some(s => s.reps > 15) ? 'many' : ''}"><div class="wtop"><div class="wbar">
      <button class="ib" data-act="leave" aria-label="יציאה מהאימון">${ic('x')}</button>
      <div class="grow"><div class="ttl">${nf(st.exercise >= 0 ? `תרגיל ${st.exercise + 1} מתוך ${numEx}` : st.type === 'warmup' ? 'חימום' : 'שחרור')}</div><div class="muted small b wsub"><span id="wtime"></span><span id="wxp"></span></div></div>
      ${coach.has(run.session) ? `<button class="ib ${S.coach !== false ? 'von' : ''}" data-act="coach" aria-pressed="${S.coach !== false}" aria-label="המאמן הקולי">${ic(S.coach !== false ? 'voice' : 'mute')}</button>` : ''}${sunBtn()}</div></div>
    <div class="${anim}">
    <div class="stage">${x && x.scene ? `<video src="${media(x.scene)}.mp4" poster="${media(x.scene)}.jpg" autoplay loop muted playsinline></video>` : `<img src="${stepPhoto(st.type === 'warmup')}" alt="">`}${coach.has(run.session) ? `<div class="say" id="coachsay" aria-hidden="true"><i class="eq"><b></b><b></b><b></b></i><span></span></div>` : ''}</div>
    <div class="strip" id="strip">${strip}</div>
    <div class="wname ${st.name.length > 34 ? 'long' : ''}">${nf(st.name)}</div><div class="wdose">${nf(st.dose)}</div>`;
  // Timer card: takes the colour of the phase, tapping it starts / pauses.
  h += `<div class="timer" id="wtimer" role="button" aria-label="התחל או עצור"><div class="tl"><div class="phase" id="wphase"></div><div class="setline" id="wset"></div><div class="settip" id="wtip"></div>
      <div class="sc"><span id="wcount"></span><span class="setdots">${st.sets.length > 1 && st.sets.length <= 12 ? st.sets.map((_, i) => `<i id="d${i}"></i>`).join('') : ''}</span><span class="muted" id="wwatch"></span></div></div>
      <div class="bigt" id="wbig"></div></div>`;
  // Counting shots: one tap after every set, or (long and open sets) big buttons for between shots.
  if (bySet(st)) h += `<div class="card bys" id="bys"><div class="ct" id="ctitle"></div><div class="cnums" id="cnums"></div><div class="cchips" id="cchips"></div></div>`;
  else if (st.count) {
    const planned = st.sets.every(s => s.reps > 0 && !s.makes);
    h += `<div class="cnt">
      <button class="btn cbtn made" data-act="made" data-v="1"><span class="num" id="cm"></span><span class="lab">${ic('check')}נכנס</span></button>
      ${planned ? '' : `<button class="btn cbtn miss" data-act="missed" data-v="1"><span class="num" id="cx"></span><span class="lab">${ic('x')}החטאה</span></button>`}
      <button class="btn cundo" data-act="undo" aria-label="בטל את הספירה האחרונה">${ic('undo')}<small>בטל</small></button></div>`;
  }
  if (isList) {
    h += `<div class="moves">${st.sets.map((s, i) => `<div class="mv" id="mv${i}"><span class="badge" id="mvb${i}">${i + 1}</span>
      <div class="grow"><div class="l">${nf(s.label)}</div>${s.tip ? `<div class="tp">${nf(s.tip)}</div>` : ''}</div><span class="tm">${clock(s.work)}</span></div>`).join('')}</div>`;
  }
  h += `<div class="card how"><div class="htitle">איך עושים את זה</div><ul class="dots">${st.howTo.map(t => `<li>${nf(t)}</li>`).join('')}</ul></div>`;
  if (x) h += ytCard(x.video);
  const lastStep = run.step + 1 >= run.steps.length;
  h += `</div></div><div class="player"><div class="in"><div class="sl" id="wbar"><i></i></div><div class="slt"><span id="wt0"></span><span id="wt1"></span></div><div class="ctl">
      <div><button class="rb ${run.step > 0 ? '' : 'locked'}" data-act="goto" data-v="${run.step - 1}" aria-label="התרגיל הקודם">${ic('prev')}</button><span>הקודם</span></div>
      <div class="mid"><button class="rb main" data-act="primary" id="wicon" aria-labelledby="wprim"></button><span id="wprim"></span></div>
      <div><button class="rb" data-act="goto" data-v="${run.step + 1}" aria-label="${lastStep ? 'לסיכום' : 'התרגיל הבא'}">${ic('next')}</button><span>${lastStep ? 'לסיכום' : 'הבא'}</span></div></div></div></div>`;
  return h;
}
/** Keeps the current exercise in the middle of the strip. */
function centerStrip() {
  const b = document.getElementById('strip'), o = b && b.querySelector('.on');
  if (o) b.scrollLeft += o.getBoundingClientRect().left + o.offsetWidth / 2 - b.getBoundingClientRect().left - b.offsetWidth / 2;
}
/** The set that is recorded now: the one being played, or in the rest the one that has just ended. */
function countSet() {
  if (ui.cs != null) return ui.cs;
  return run.phase !== 'work' && run.set > 0 ? run.set - 1 : run.set;
}
function liveCount(set, st) {
  const key = `${run.step}|${run.set}|${run.phase}`;
  if (ui.csKey !== key) { ui.csKey = key; ui.cs = null; ui.askSkip = false; }
  const t = countSet(), per = run.per[run.step], n = st.sets[t].reps;
  const label = st.sets[t].label ? ` ${st.sets[t].label}` : '';
  set('ctitle', nf(run.phase === 'work' && t === run.set ? `בסוף הסט: כמה נכנסו${label}?` : `כמה נכנסו${label}?`));
  set('cchips', st.sets.length < 2 ? '' : st.sets.map((s, i) => `<button class="${i === t ? 'on' : ''}" data-act="countset" data-v="${i}">${nf(`${s.label || `סט ${i + 1}`}: ${per[i] >= 0 ? `${per[i]}/${s.reps}` : '–'}`)}</button>`).join(''));
  set('cnums', Array.from({ length: n + 1 }, (_, i) => `<button class="btn ${per[t] === i ? 'on' : ''}" data-act="count" data-v="${i}">${i}</button>`).join(''));
}
/** Updates the parts of the workout screen that change every frame (the rest is rebuilt only when the step changes). */
function live() {
  if (ui.view !== 'workout' || !run.active() || run.finished()) return;
  const st = run.cur(), s = run.curSet(), col = phaseColor();
  const set = (id, v, c) => { const el = document.getElementById(id); if (el) { if (el._v !== v) { el.innerHTML = v; el._v = v; } if (c) el.style.color = c; } };
  set('wtime', nf(`זמן ${clock(run.seconds)}`));
  set('wxp', xpText(runXp())); xpWatch();
  let phase = '';
  if (run.paused) phase = 'עצרת';
  else phase = { ready: 'מוכן?', prep: 'תתכונן...', work: st.type !== 'exercise' ? 'עכשיו' : 'עבודה!', rest: 'מנוחה' }[run.phase] || '';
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
  set('wtip', st.type === 'exercise' && s && s.tip ? nf(s.tip) : '');
  if (bySet(st)) liveCount(set, st);
  // The whole card takes the phase colour; it is a button whenever the main action is start / pause.
  const timed = s && s.work > 0;
  const tappable = run.paused || run.phase === 'ready' || run.phase === 'prep' || run.phase === 'rest' || (run.phase === 'work' && timed);
  const tm = document.getElementById('wtimer');
  if (tm) {
    tm.style.setProperty('--ph', col);
    tm.classList.toggle('tappable', !!tappable);
    if (tappable) tm.dataset.act = 'primary'; else delete tm.dataset.act;
  }
  // The slider: time of this set (or the sets that are done).
  const bar = document.getElementById('wbar'), running = run.phaseLength > 0 && run.phase !== 'ready';
  const part = running ? 1 - run.left / run.phaseLength : run.set / st.sets.length;
  if (bar) { bar.style.setProperty('--p', `${100 * clamp(part, 0, 1)}%`); bar.style.setProperty('--ph', run.phase === 'ready' ? COL.accent : col); }
  set('wt0', running ? clock(Math.floor(run.phaseLength - run.left + 0.001)) : nf(st.sets.length < 2 ? '' : st.type === 'exercise' ? `${run.set} מתוך ${st.sets.length} סטים` : `${run.set} מתוך ${st.sets.length} חלקים`));
  set('wt1', running ? clock(run.phaseLength) : '');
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
  set('wicon', ic(run.paused || run.phase === 'ready' || run.phase === 'prep' ? 'play' : run.phase === 'rest' ? 'skip' : timed ? 'pause' : 'check'));
  set('wprim', run.paused ? 'המשך' : { ready: 'התחל', prep: 'אני מוכן', rest: 'דלג על המנוחה' }[run.phase] || (timed ? 'עצור' : last ? 'סיימתי – הלאה' : 'סיימתי את הסט'));
}

// ---------------------------------------------------------------- end of the workout: one tap saves it in the log
const EFFORTS = [['קל', 3], ['בינוני', 5], ['קשה', 7], ['מקסימלי', 9]];
function viewSummary() {
  const [ftM, ftT] = run.totals(true), [m, t] = run.totals(false);
  let numEx = 0, doneEx = 0;
  run.steps.forEach((s, i) => { if (s.exercise >= 0) { numEx++; doneEx += run.done[i]; } });
  const all = doneEx >= numEx;
  const parts = xpParts(entryOf(workoutDraft()), S.log);
  const rate = (a, b) => (b > 0 ? `${a}/${b}` : '–');
  const tile = (v, l, c) => `<div class="tile center"><div class="v" style="color:${c}">${nf(v)}</div><div class="l">${l}</div></div>`;
  const list = run.steps.map((s, i) => {
    const d = run.done[i] === 1;
    let count = '';
    if (s.count && run.made[i] + run.missed[i] > 0) count = (run.planned[i] > 0 || run.missed[i] > 0) ? `${run.made[i]}/${run.taken(i)} נכנסו` : `${run.made[i]} נכנסו`;
    const sides = bySet(s) && s.sets.length > 1 && run.per[i].some(x => x >= 0) ? `<div class="muted small">${nf(s.sets.map((x, k) => `${x.label || `סט ${k + 1}`}: ${run.per[i][k] >= 0 ? `${run.per[i][k]}/${x.reps}` : '–'}`).join(' · '))}</div>` : '';
    return `<div class="ex"><span class="badge" style="width:30px;height:30px;font-size:15px;background:${d ? COL.good : 'var(--badge)'}">${d ? '✓' : '–'}</span>
      <div class="grow" style="color:${d ? COL.white : COL.muted};font-weight:${d ? 700 : 400}">${nf(s.name)}${sides}</div><span class="gold b">${nf(count)}</span></div>`;
  }).join('');
  return `<div class="wrap fade-in"><div class="today fin"><img class="pl3" src="${card(all ? 11 : 3)}" alt=""><div class="tx">
    <div class="name">${all ? 'סיימת!<br><em>כל הכבוד</em>' : 'סיכום<br><em>האימון</em>'}</div>
    <div class="meta">${all ? 'עכשיו לשתות מים.' : 'כל אימון נחשב, גם חלקי.'}</div></div></div>
    <div class="tiles">${tile(String(run.minutes()), 'דקות', COL.white)}${tile(`${doneEx}/${numEx}`, 'תרגילים', all ? COL.good : COL.white)}
      ${tile(rate(ftM, ftT), 'עונשין', COL.gold)}${tile(rate(m, t), 'זריקות מהשדה', COL.accent)}</div>
    <div class="card"><div class="xpr"><b>האימון הזה שווה</b>${xpText(sumXp(parts), true)}</div>${xpRows(parts)}</div>
    <div class="card hi"><h3 style="margin:0">איך היה?</h3><div class="muted small">לחיצה אחת שומרת את האימון ביומן ומוסיפה את הנקודות.</div>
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
const newDraft = session => ({ session, daysAgo: 0, minutes: level(S.level).minutes, effort: 6, level: S.level, ftMade: 0, ftTaken: 0, shotsMade: 0, shotsTaken: 0, note: '' });
function openLogForm(session) { ui.draft = newDraft(session); ui.modal = 'log'; }
/** The log entry of a filled form. The exercises count only for the workout that was really played. */
function entryOf(d) {
  const e = { date: addDays(new Date(), -d.daysAgo).toISOString(), session: d.session, level: d.level, minutes: d.minutes, effort: d.effort,
    ftMade: Math.min(d.ftMade, d.ftTaken), ftTaken: d.ftTaken, shotsMade: Math.min(d.shotsMade, d.shotsTaken), shotsTaken: d.shotsTaken, note: d.note.trim() };
  if (d.played && d.played.session === d.session) { e.ex = d.played.ex; e.all = d.played.all; if (d.played.extra > 0) e.extra = d.played.extra; }
  return e;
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
  if (c && coach.cue(c)) { if (c === 'start') buzz(120); return; }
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
  coach.reset(); coach.returned = !!resume; ui.view = 'workout'; ui.modal = null; ui.xpSeen = undefined; last = performance.now();
  render(); window.scrollTo(0, 0);
}
function goTo(step) { settleCount(); coach.reset(); run.goTo(step); storeWorkout(); render(); window.scrollTo(0, 0); }
/** Leaving a step where only makes were counted and no set was marked done: count its attempts too, so the summary and the log get them. */
function settleCount() {
  if (!run.active() || run.finished()) return;
  const st = run.cur(), i = run.step;
  if (!st.count || bySet(st) || run.done[i] || run.made[i] === 0 || !st.sets.every(s => s.reps > 0 && !s.makes)) return;
  if (run.phase === 'work' || run.made[i] > run.planned[i]) run.planned[i] += st.sets[run.set].reps;
  run.planned[i] = Math.max(run.planned[i], run.made[i]);
}
function workoutDraft() {
  const d = newDraft(run.session);
  d.level = run.level; d.minutes = run.minutes();
  [d.ftMade, d.ftTaken] = run.totals(true);
  [d.shotsMade, d.shotsTaken] = run.totals(false);
  // extra: baskets that were counted without attempts, so they are not in the percentages.
  d.played = { session: run.session, ex: runExercises(), all: runExercises() === run.steps.filter(s => s.exercise >= 0).length, extra: runBaskets() - d.ftMade - d.shotsMade };
  return d;
}
function workoutToLog() { ui.draft = workoutDraft(); ui.modal = 'log'; }

// Real time: a locked phone throttles timers, so the elapsed time is applied in small steps when the page wakes up.
let last = performance.now(), storeAt = 0;
function step(now) {
  const dtAll = clamp((now - last) / 1000, 0, 600);
  last = now;
  if (ui.view === 'workout' && run.active() && !run.finished() && ui.modal == null) {
    let rest = dtAll;
    while (rest > 0) { const dt = Math.min(rest, 0.25); rest -= dt; act(ch => run.tick(dt, ch)); }
    if (now > storeAt) { storeAt = now + 3000; S.active = run.store(); save(); }
  }
  coach.tick(dtAll > 2);
  bg.sync(now);
}
function frame(now) { step(now); requestAnimationFrame(frame); }

// The coach also works with a locked screen. The phone keeps a page alive only while it plays media, so a sound that nobody can hear
// runs during the workout. It also puts the workout on the lock screen (and on headphone buttons): pause, continue, next.
const bg = {
  el: null, on: false, lost: false, own: false, key: '', worker: null, tried: 0,
  want: () => ui.view === 'workout' && run.active() && S.coach !== false && coach.has(run.session) && (!run.finished() || coach.speaking()),
  make() {
    const rate = 8000, n = rate * 10, v = new DataView(new ArrayBuffer(44 + n * 2)), str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.round((Math.random() - 0.5) * 60), true);	// about -65 dB: a completely silent page is put to sleep
    const a = this.el = new Audio(URL.createObjectURL(new Blob([v.buffer], { type: 'audio/wav' })));
    a.loop = true;
    // Paused by the phone itself (a call, another player): with a locked screen the workout waits too.
    a.addEventListener('pause', () => { if (this.own || !this.on) return; this.lost = true; if (document.hidden) this.hold(true); });
    a.addEventListener('playing', () => { if (this.lost) { this.lost = false; if (document.hidden) this.hold(false); } });
    // Timers of a hidden page are slowed down, those of a worker are not.
    this.worker = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 100)'], { type: 'text/javascript' })));
    this.worker.onmessage = () => { if (document.hidden && this.on) step(performance.now()); };
  },
  hold(p) { if (run.active() && !run.finished() && run.paused !== p) { run.paused = p; live(); storeWorkout(); } },
  play() { this.tried = performance.now(); this.own = false; this.el.play().catch(() => {}); },
  pause() { this.own = true; this.el.pause(); },
  sync(now) {
    const w = this.want(), ms = navigator.mediaSession;
    if (!w) { if (this.on) { this.on = false; this.pause(); this.key = ''; if (ms) { ms.metadata = null; ms.playbackState = 'none'; } } return; }
    if (!this.on) { if (!this.el) this.make(); this.on = true; this.lost = false; this.handlers(true); }
    const still = run.paused || ui.modal != null;
    if (still && !this.el.paused) this.pause();
    else if (!still && this.el.paused && !this.lost && now - this.tried > 1500) this.play();
    if (document.hidden && actx && actx.state !== 'running' && now - this.tried > 1000) { this.tried = now; actx.resume().catch(() => {}); }
    if (!ms || !window.MediaMetadata || run.finished()) return;
    ms.playbackState = still ? 'paused' : 'playing';
    const key = `${run.step}|${run.set}`;
    if (key === this.key) return;
    this.key = key;
    const st = run.cur(), s = run.curSet();
    ms.metadata = new MediaMetadata({ title: s && s.label ? `${st.name.split(':')[0]} · ${s.label}` : st.name, artist: 'עומר, המאמן שלך', album: `אימון ${run.session + 1}`,
      artwork: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }] });
  },
  handlers() {
    const ms = navigator.mediaSession; if (!ms) return;
    const h = (n, f) => { try { ms.setActionHandler(n, f); } catch (e) { /* not on this phone */ } };
    const go = () => { if (!this.on || ui.modal != null) return; this.lost = false; this.hold(false); this.play(); };
    h('play', go);
    h('pause', () => { if (this.on) { this.hold(true); this.pause(); } });
    // Next = the set is over, or the rest is over.
    h('nexttrack', () => {
      if (!this.on || run.finished() || ui.modal != null) return;
      if (run.paused) go();
      act(ch => (run.phase === 'work' ? run.endSet(ch) : run.primary(ch)));
    });
  },
};
document.addEventListener('pointerdown', () => { if (bg.on && bg.lost) { bg.lost = false; bg.tried = 0; } }, { passive: true });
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
  coach: () => { S.coach = S.coach === false; save(); coach.reset(); render(); toast(S.coach ? 'המאמן הקולי פועל' : 'המאמן הקולי כבוי'); },
  plansheet: () => { ui.modal = 'plan'; renderModal(); },
  welcome: () => { S.seen = true; save(); ui.view = 'hub'; render(); window.scrollTo(0, 0); },
  open: el => { ui.session = +el.dataset.s; ui.from = window.scrollY; ui.view = 'session'; render(); window.scrollTo(0, 0); },
  back: () => { ui.view = 'hub'; render(); window.scrollTo(0, ui.from || 0); },
  filter: el => { const x = document.querySelector('.pills').scrollLeft; ui.filter = +el.dataset.v; render(); document.querySelector('.pills').scrollLeft = x; },
  logview: el => { ui.logAll = el.dataset.v === '1'; ui.pendingDelete = -1; render(); },
  month: el => { ui.month += +el.dataset.v; render(); },
  day2: el => { ui.day = +el.dataset.v; const d = new Date(ui.day), t = today0(); ui.month = (d.getFullYear() - t.getFullYear()) * 12 + d.getMonth() - t.getMonth(); ui.pendingDelete = -1; render(); },
  level: el => { S.level = +el.dataset.v; save(); render(); },
  day: el => { const n = trainDays() ^ (1 << +el.dataset.v); if (n) { S.days = n; save(); remindSync(); render(); } },
  toggle: el => { S.done ^= 1 << +el.dataset.s; save(); render(); },
  resetplan: () => { S.done = 0; S.active = null; save(); render(); },
  workout: el => openWorkout(+el.dataset.s, el.dataset.r === '1'),
  fresh: el => { if (confirm('להתחיל את האימון מההתחלה? הזמן והקליעות שנרשמו בו יתאפסו.')) openWorkout(+el.dataset.s, false); },
  logform: el => { openLogForm(+el.dataset.s); renderModal(); },
  demo: el => { ui.modal = { demo: { s: +el.dataset.s, e: +el.dataset.e } }; renderModal(); },
  close: () => { ui.modal = null; renderModal(); last = performance.now(); },
  profile: () => { ui.tab = 3; render(); },
  askdel: el => { ui.pendingDelete = +el.dataset.v; render(); },
  nodel: () => { ui.pendingDelete = -1; render(); },
  del: el => { S.log.splice(+el.dataset.v, 1); ui.pendingDelete = -1; save(); remindSync(); render(); },
  // workout
  primary: () => {
    // The last set of a counted exercise: once more to go on without a number.
    const st = run.active() && !run.finished() ? run.cur() : null;
    if (st && bySet(st) && !run.paused && run.phase === 'work' && run.set + 1 >= st.sets.length && !(run.per[run.step][run.set] >= 0) && !ui.askSkip) {
      ui.askSkip = true; toast('לחץ כמה נכנסו, או שוב כדי להמשיך בלי לרשום');
      const b = document.getElementById('bys'); if (b) b.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    act(ch => run.primary(ch));
  },
  count: el => {
    const n = +el.dataset.v, t = countSet(), reps = run.cur().sets[t].reps, ends = run.phase === 'work' && t === run.set;
    run.setMade(t, n); ui.cs = null; buzz(25); sound('swish', 0.6); toast(`נרשם: ${n} מתוך ${reps}`);
    if (ends) { run.paused = false; coach.recorded(n, reps); act(ch => run.endSet(ch)); } else live();
    storeWorkout();
  },
  countset: el => { ui.cs = +el.dataset.v; live(); },
  goto: el => { const n = +el.dataset.v; if (run.finished() || n !== run.step) { ui.slide = run.finished() ? 0 : Math.sign(n - run.step); goTo(n); } },
  made: () => { run.addMade(1); ui.undo.push('m'); sound('swish', 0.6); buzz(25); live(); coach.made(); },
  missed: () => { run.addMissed(1); ui.undo.push('x'); buzz(25); live(); },
  undo: () => { const u = ui.undo.pop() || (run.made[run.step] > 0 ? 'm' : 'x'); if (u === 'm') run.addMade(-1); else run.addMissed(-1); live(); },
  leave: () => { ui.modal = 'leave'; storeWorkout(); renderModal(); },
  leavesave: () => { ui.modal = null; storeWorkout(); ui.view = 'hub'; render(); window.scrollTo(0, 0); },
  enough: () => { ui.modal = null; goTo(run.steps.length); },
  restart: () => { ui.modal = null; ui.xpSeen = undefined; coach.reset(); run.start(run.session, run.level); storeWorkout(); render(); window.scrollTo(0, 0); },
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
    const d = ui.draft;
    ui.reward = { ...addWorkout(entryOf(d)), title: d.session >= 0 ? `אימון ${d.session + 1} נשמר ביומן` : 'האימון נשמר ביומן' };
    ui.modal = 'reward';
    if (ui.view === 'session') ui.view = 'hub';
    if (ui.view === 'workout') { run.session = -1; S.active = null; save(); ui.view = 'hub'; }
    render(); window.scrollTo(0, 0);
  },
  // notes about the app
  noteclose: () => { ui.modal = ui.noteBack; ui.noteBack = null; renderModal(); if (ui.modal === 'crop') drawCrop(); last = performance.now(); },	// back to the window that was open
  notesave: () => {
    const text = N.draft.trim();
    if (!text) { toast('כתוב קודם מה לשנות', true); document.getElementById('notetext').focus(); return; }
    N.list.push({ text, ...ui.noteAt, date: new Date().toISOString(), size: `${window.innerWidth}×${window.innerHeight}`, sun: !!S.sun, sent: false });
    N.draft = '';
    if (!saveNotes()) { N.list.pop(); N.draft = text; return; }
    A.noteclose(); toast('ההערה נשמרה');
  },
  notedel: el => { if (confirm('למחוק את ההערה?')) { N.list.splice(+el.dataset.v, 1); saveNotes(); renderModal(); } },
  notecopy: async () => {
    const list = notesToSend();
    try { await navigator.clipboard.writeText(noteText(list)); notesSent(list, 'הועתק. עכשיו מדביקים בצ׳אט'); } catch (e) { toast('לא הצלחתי להעתיק', true); }
  },
  noteshare: async () => { const list = notesToSend(); try { await navigator.share({ text: noteText(list) }); notesSent(list, 'ההערות שותפו'); } catch (e) { /* cancelled */ } },
  // reminders
  remind: () => { if (S.notify.on) { remindOff(); render(); toast('ההתראות כבויות'); } else remindOn(); },
  remindgo: () => { A.close(); remindOn(); },
  remindtry: () => remindTry(),
  // profile
  pickphoto: () => { ui.picking = true; picker.click(); },
  savephoto: () => {
    if (!setPhoto(document.getElementById('cropc').toDataURL('image/jpeg', 0.86))) return;
    ui.modal = null; ui.crop = null; render(); toast('התמונה שלך נשמרה');
  },
  delphoto: () => { if (confirm('להסיר את התמונה שלך ולחזור לתמונת השחקן?') && setPhoto('')) { render(); toast('חזרנו לתמונת השחקן'); } },
  export: () => {
    const blob = new Blob([JSON.stringify({ app: 'hoops-training', version: 1, saved: new Date().toISOString(), data: S, photo: myPhoto }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `hoops-training-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  },
  import: () => { ui.picking = true; document.getElementById('importfile').click(); },
  install: async () => { if (installEvt) { installEvt.prompt(); installEvt = null; renderModal(); } },
  share: () => navigator.share({ title: 'האימונים שלי', text: '12 אימוני כדורסל למגרש עם טיימר והדגמות', url: location.href.split('#')[0] }).catch(() => {}),
  wipe: () => {
    if (!confirm('למחוק את כל הנתונים מהפלאפון? היומן, הפרופיל, ההתקדמות וההערות יימחקו ואי אפשר לבטל.')) return;
    remindOff(); S = structuredClone(DEFAULTS); save(); setPhoto(''); N.list = []; N.draft = ''; saveNotes(); applyTheme(); ui.modal = null; ui.tab = 0; render(); toast('הנתונים נמחקו');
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
  if (!el) { if (e.target.id === 'modal' && ui.modal !== 'log' && ui.modal !== 'crop') { if (ui.modal === 'note') A.noteclose(); else A.close(); } return; }
  const a = el.dataset.act;
  if (A[a]) A[a](el);
  else if (/^(dm|dp|tm|tp)-/.test(a)) stepDraft(a);
});
document.addEventListener('input', e => {
  const id = e.target.id;
  if (id === 'cropz') zoomCrop(+e.target.value);
  else if (id === 'notetext') { N.draft = e.target.value; saveNotes(); }
  else if (id === 'note' && ui.draft) ui.draft.note = e.target.value;
  else if (id.startsWith('p-')) {	// the profile saves as you type
    const k = id.slice(2);
    S.profile[k] = k === 'role' ? +e.target.value : e.target.value.trim();
    save();
  }
});
document.addEventListener('change', e => {
  if (e.target.id === 'p-role') { S.profile.role = +e.target.value; save(); }
  else if (e.target.id === 'n-at' && /^\d\d:\d\d$/.test(e.target.value)) { S.notify.at = e.target.value; save(); remindSync(); }
});
// Swipe sideways during a workout to move between exercises (right to left like the progress bar: a swipe to the right = the next one).
let touch0 = null;
document.addEventListener('touchstart', e => {
  touch0 = null;
  if (ui.view !== 'workout' || ui.modal || run.finished() || e.touches.length !== 1 || e.target.closest('.player, .strip, .fab, input, textarea')) return;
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
    S = Object.assign(structuredClone(DEFAULTS), o.data); save(); if (goodPhoto(o.photo)) setPhoto(o.photo); applyTheme(); ui.modal = null; S.notify.sent = ''; remindSync(); render(); toast('הגיבוי שוחזר');
  }).catch(() => toast('זה לא קובץ גיבוי של האפליקציה', true));
});
document.addEventListener('keydown', e => {
  if (ui.view !== 'workout' || ui.modal || e.target.closest('input,textarea,.fab')) return;
  if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); A.primary(); }
});

let installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });

// ---------------------------------------------------------------- updates itself when a new version is online
// The new service worker takes over by itself; the page then reloads, but only on a main screen and at a quiet moment:
// never during a workout, with an open window, while typing or choosing a file.
let lastTouch = 0, updateTimer = 0;
for (const n of ['pointerdown', 'keydown']) document.addEventListener(n, () => { lastTouch = Date.now(); ui.picking = false; }, true);
const quiet = () => ui.view === 'hub' && !ui.modal && !ui.picking && Date.now() - lastTouch > 2000
  && !document.activeElement?.matches('input, textarea, select');
function updateWhenQuiet() {
  if (updateTimer) return;
  updateTimer = setInterval(() => {
    if (!quiet()) return;
    clearInterval(updateTimer);
    try { sessionStorage.setItem('hoops-updated', JSON.stringify({ tab: ui.tab, y: window.scrollY })); } catch (e) { /* only the place on the screen is lost */ }
    location.reload();
  }, 500);
}
function afterUpdate() {
  let u = null;
  try { u = JSON.parse(sessionStorage.getItem('hoops-updated')); sessionStorage.removeItem('hoops-updated'); } catch (e) { /* a normal start */ }
  if (!u) return;
  if (ui.view === 'hub') { ui.tab = clamp(u.tab | 0, 0, TABS.length - 1); render(); window.scrollTo(0, +u.y || 0); }
  toast('האפליקציה התעדכנה לגרסה החדשה');
}

// ---------------------------------------------------------------- start
render();
afterUpdate();
remindSync();
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const sw = navigator.serviceWorker;
  let controlled = !!sw.controller;	// the first visit also gets a controller, and that is not an update
  sw.addEventListener('controllerchange', () => { if (controlled) updateWhenQuiet(); controlled = true; });
  sw.register('sw.js').then(reg => {
    // An installed app can stay open for days: look for a new version whenever the player comes back to it.
    let checked = Date.now();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible' || Date.now() - checked < 60000) return;
      checked = Date.now(); reg.update().catch(() => {});
    });
  }).catch(() => {});
  // The demos are cached in the background, so the app works on a court without internet.
  setTimeout(() => {
    if (!navigator.onLine || !window.caches) return;
    caches.open('hoops-media-v1').then(async c => {
      for (const k of Object.keys(C.scenes)) for (const ext of ['.jpg', '.mp4']) {
        const u = new URL(`media/${k}${ext}`, location.href).href;
        if (!(await c.match(u))) { try { await c.add(u); } catch (e) { return; } }
      }
      for (const id of Object.keys(window.COACH_VOICE || {})) {
        const u = new URL(`voice/v1/${id}.m4a`, location.href).href;
        if (!(await c.match(u))) { try { await c.add(u); } catch (e) { return; } }
      }
    });
  }, 4000);
}
