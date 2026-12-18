'use strict';
// "My training" from Hoops Academy, for the phone on a real court: the same plan, guided workout, log and progress.
// Everything the player enters stays on this phone (localStorage). Texts, workouts and demos come from the game (content.js).

const C = window.HOOPS;
const NS = C.sessions.length;
const KIND_COL = ['#6eb4ff', '#ff8020', '#46e178', '#b97dff', '#ffc83c'];	// ball, shooting, fitness, game, test
const COL = { muted: '#aab6cd', accent: '#ff8020', gold: '#ffc83c', good: '#46e178', bad: '#ff5046', info: '#6eb4ff', white: '#fff' };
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

// ---------------------------------------------------------------- saved data
const KEY = 'hoops-training-v1';
const DEFAULTS = { profile: { name: '', age: '', height: '', weight: '', role: -1 }, level: 0, days: 0, weeks: 4, done: 0, log: [], active: null };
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
const ui = { view: 'hub', tab: 0, sel: -1, modal: null, pendingDelete: -1, draft: null };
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
  const html = ui.modal === 'log' ? viewLogForm() : ui.modal === 'leave' ? viewLeave() : ui.modal === 'profile' ? viewProfile() : ui.modal.demo ? viewDemo(ui.modal.demo) : '';
  m.innerHTML = `<div class="sheet">${html}</div>`;
}
function toast(text, bad) {
  const t = document.getElementById('toast');
  t.textContent = text; t.style.borderColor = bad ? COL.bad : COL.good; t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, 3200);
}

// ---------------------------------------------------------------- hub
function viewHub() {
  const name = S.profile.name.trim();
  const tabs = [['התוכנית שלי', 0], ['יומן אימונים', 1], ['התקדמות', 2]]
    .map(([t, i]) => `<button class="btn ${ui.tab === i ? 'primary' : ''}" data-act="tab" data-v="${i}">${t}</button>`).join('');
  const body = ui.tab === 1 ? viewLogTab() : ui.tab === 2 ? viewProgressTab() : viewPlanTab();
  return `<div class="wrap">
    <div class="hdr"><div class="grow">
      <div class="kicker">${name ? `שלום ${esc(name)} · ` : ''}אימונים במגרש אמיתי</div>
      <h1>האימונים שלי</h1></div>
      <button class="me" data-act="profile" aria-label="הפרופיל שלי">${name ? esc(name[0]) : '👤'}</button></div>
    <div class="rule"></div>
    <div class="tabs">${tabs}</div>
    <div class="fade-in">${body}</div>
    <div class="foot">הנתונים נשמרים בפלאפון הזה – חוזרים לכאן אחרי כל אימון ורושמים מה עשית.</div>
  </div>`;
}

function viewPlanTab() {
  const lv = level(S.level), pw = perWeek(), next = nextSession();
  const sel = ui.sel === -1 ? next : ui.sel;
  let done = 0; for (let i = 0; i < NS; i++) done += isDone(i) ? 1 : 0;
  const week = workoutsThisWeek();
  let h = '';
  // Next workout
  if (next >= 0) {
    const resume = S.active && S.active.session === next;
    h += `<div class="card hi">
      <div class="accent b">האימון הבא · ${whenText(daysToNext())}</div>
      <div style="font-size:22px;font-weight:800;margin-top:2px">${nf(sessionTitle(next))}</div>
      <div class="muted small">${nf(`כ-${lv.minutes} דק' · ${C.sessions[next].exercises.length + 2} תרגילים · רמה: ${lv.name}`)}</div>
      <button class="btn primary block big mt10" data-act="workout" data-s="${next}" data-r="${resume ? 1 : 0}">▶ ${resume ? 'המשך את האימון המודרך' : 'אימון מודרך – צעד אחר צעד'}</button>
      <button class="btn block mt6" data-act="logform" data-s="${next}">רשום שביצעתי</button>`;
  } else {
    h += `<div class="card hi"><div style="font-size:22px;font-weight:800;color:${COL.good}">סיימת את כל 12 האימונים!</div>
      <div class="muted mt6">אפשר להתחיל סבב חדש – כדאי ברמה אחת מעל. היומן נשאר כמו שהוא.</div>
      <button class="btn primary block mt10" data-act="resetplan">התחל סבב חדש</button>`;
  }
  h += `<div class="row-sp mt14 small"><span class="b" style="color:${week >= pw ? COL.good : COL.muted}">${nf(`השבוע: ${week}/${pw}`)}</span>
      <span class="b">${nf(`בוצעו ${done} מתוך ${NS} אימונים`)}</span></div>
      <div class="bar mt6"><i style="width:${(100 * done) / NS}%;background:${done >= NS ? COL.good : COL.accent}"></i></div></div>`;
  // Level
  h += `<div class="card"><h3>הרמה שלי</h3><div class="seg">${[0, 1, 2].map(l => `<button class="btn ${S.level === l ? 'primary' : ''}" data-act="level" data-v="${l}">${esc(level(l).name)}</button>`).join('')}</div>
    <div class="muted small mt6">${nf(`${lv.who} אימון של כ-${lv.minutes} דקות.`)}</div></div>`;
  // Training days
  const days = trainDays(), left = NS - done;
  let hint = `${pw} אימונים בשבוע · התוכנית תסתיים בעוד כ-${Math.max(1, Math.ceil(left / pw))} שבועות`, hc = COL.muted;
  if (pw >= 6) { hint = 'כדאי להשאיר לפחות יום מנוחה אחד בשבוע – השרירים מתחזקים במנוחה.'; hc = COL.gold; }
  else if (pw === 1) { hint = 'אימון אחד בשבוע זה מעט – נסה 2–3 ימים.'; hc = COL.gold; }
  h += `<div class="card"><h3>ימי האימון שלי</h3><div class="days">${DAY_SHORT.map((d, i) => `<button class="btn ${days & (1 << i) ? 'primary' : ''}" data-act="day" data-v="${i}">${d}</button>`).join('')}</div>
    <div class="small mt6" style="color:${hc}">${nf(hint)}</div></div>`;
  // Sessions by week
  for (let i = 0; i < NS; i++) {
    if (i % pw === 0) h += `<div class="week">${nf(`שבוע ${i / pw + 1}`)}</div>`;
    const s = C.sessions[i], d = isDone(i), isNext = i === next, isSel = i === sel;
    const badgeCol = d ? COL.good : isNext ? COL.accent : '#46506a';
    const status = d ? chip('בוצע', COL.good) : isNext ? chip('הבא בתור', COL.accent) : `<span class="muted small">${nf(`${s.exercises.length} תרגילים`)}</span>`;
    h += `<button class="srow ${isSel ? 'sel' : ''}" data-act="sel" data-v="${i}" id="s${i}">
      <span class="badge" style="background:${badgeCol}">${d ? '✓' : i + 1}</span>
      <span class="grow"><div class="t" style="color:${d ? '#bef0cd' : '#fff'}">${nf(s.title)}</div><div class="g">${nf(s.goal)}</div></span>
      ${status}</button>`;
    if (isSel) h += viewSessionDetail(i, d);
  }
  return h;
}

function viewSessionDetail(i, d) {
  const s = C.sessions[i], lv = level(S.level);
  const resume = S.active && S.active.session === i;
  let h = `<div class="card hi detail fade-in">
    <div class="b">${nf(`המטרה: ${s.goal} · כ-${lv.minutes} דק' ברמת ${lv.name}`)}</div>
    <div class="muted small mt6">${nf(`לפני: ${lv.warmUp}`)}</div><div class="mt6">`;
  s.exercises.forEach((x, e) => {
    const th = x.scene ? `<button class="thumb" data-act="demo" data-s="${i}" data-e="${e}" aria-label="הדגמה"><img src="${media(x.scene)}.jpg" alt="" loading="lazy"><span class="pl">▶</span></button>` : '';
    h += `<div class="ex">${th}<div class="grow"><div class="n">${nf(x.name)}</div><div class="d">${nf(x.dose[S.level])}</div></div>${chip(C.kinds[x.kind], KIND_COL[x.kind])}</div>`;
  });
  h += `</div><div class="muted small mt6">${nf(`בסוף: ${lv.coolDown}`)}</div>
    <div class="btns">
      <button class="btn primary tall" style="flex:1.6" data-act="workout" data-s="${i}" data-r="${resume ? 1 : 0}">⏱ ${resume ? 'המשך אימון מודרך' : 'אימון מודרך'}<small>במגרש אמיתי, עם טיימר והסברים</small></button>
      ${d ? `<button class="btn tall" data-act="toggle" data-s="${i}">בטל סימון</button>` : `<button class="btn tall" data-act="logform" data-s="${i}">רשום שביצעתי</button>`}
    </div></div>`;
  return h;
}

function viewLogTab() {
  const minutes = S.log.reduce((a, l) => a + l.minutes, 0);
  let h = `<div class="row-sp mt6"><button class="btn primary" data-act="logform" data-s="${nextSession()}">+ רשום אימון</button>
    <span class="gold b small">${nf(`${S.log.length} אימונים ביומן · ${Math.round(minutes / 6) / 10} שעות אימון`)}</span></div>`;
  if (!S.log.length) {
    h += `<div class="empty"><div class="big">עוד לא רשמת אימונים</div><p class="muted">אחרי כל אימון במגרש לוחצים "רשום אימון" ורושמים כמה זמן התאמנת, כמה זה היה קשה וכמה זריקות נכנסו. ככה רואים בגרפים איך האחוזים עולים מאימון לאימון.</p></div>`;
  }
  for (let i = S.log.length - 1; i >= 0; i--) {
    const l = S.log[i], dt = new Date(l.date);
    let st = `${l.minutes} דק' · מאמץ ${l.effort}/10`;
    if (l.ftTaken > 0) st += ` · עונשין ${l.ftMade}/${l.ftTaken} (${pct(l.ftMade, l.ftTaken)}%)`;
    if (l.shotsTaken > 0) st += ` · זריקות ${l.shotsMade}/${l.shotsTaken} (${pct(l.shotsMade, l.shotsTaken)}%)`;
    st += ` · רמה: ${level(l.level).name}`;
    const del = ui.pendingDelete === i
      ? `<div style="display:flex;flex-direction:column;gap:4px"><button class="btn badb" data-act="del" data-v="${i}">כן, מחק</button><button class="btn" data-act="nodel">לא</button></div>`
      : `<button class="btn" data-act="askdel" data-v="${i}">מחק</button>`;
    h += `<div class="card"><div class="logrow">
      <div class="datebox"><div class="dn">${DAY[dt.getDay()]}</div><div class="dd">${nf(shortDate(dt))}</div></div>
      <div class="grow"><div class="b">${nf(sessionTitle(l.session))}</div><div class="small" style="color:#d7deec">${nf(st)}</div>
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
  let ftV = '–', ftS = 'רשום עונשין ביומן', ftC = COL.muted;
  if (ft.length) {
    const last = pct(ft[ft.length - 1].ftMade, ft[ft.length - 1].ftTaken), first = pct(ft[0].ftMade, ft[0].ftTaken);
    ftV = `${last}%`; ftC = COL.accent;
    ftS = ft.length > 1 ? `${last >= first ? '+' : '-'}${Math.abs(last - first)}% מהאימון הראשון` : 'האימון הראשון שנרשם';
  }
  const week = workoutsThisWeek();
  const tile = (v, l, s, c) => `<div class="tile"><div class="v" style="color:${c}">${nf(v)}</div><div class="l">${l}</div><div class="s">${nf(s)}</div></div>`;
  let h = `<div class="tiles">${tile(ftV, 'עונשין – אחרון', ftS, ftC)}${tile(String(streak), 'שבועות ברצף', 'עם אימון אחד לפחות', COL.gold)}
    ${tile(`${week}/${pw}`, 'השבוע', 'אימונים מתוך היעד', week >= pw ? COL.good : COL.white)}${tile(String(Math.round(minutes / 6) / 10), 'שעות אימון', `ב-${log.length} אימונים`, COL.info)}</div>`;
  if (!log.length) h += `<div class="empty muted b" style="font-size:19px">הגרפים יופיעו אחרי שתרשום אימונים ביומן.</div>`;
  else {
    const wv = [];
    let max = 60;
    for (let w = 7; w >= 0; w--) { const from = addDays(ws, -7 * w), [, m] = countWeek(from); wv.push([m, String(m), w === 0 ? 'השבוע' : shortDate(from)]); max = Math.max(max, m); }
    h += `<div class="card"><h3 style="margin:0">דקות אימון בכל שבוע</h3><div class="muted small">${nf(`8 השבועות האחרונים · היעד: ${pw} אימונים בשבוע`)}</div>${chart(wv, max, COL.info)}</div>`;
    const fv = ft.slice(-10).map(l => { const p = pct(l.ftMade, l.ftTaken); return [p, `${p}%`, shortDate(new Date(l.date))]; });
    h += `<div class="card"><h3 style="margin:0">אחוז קליעה מהעונשין</h3>` + (fv.length
      ? `<div class="muted small">10 האימונים האחרונים שבהם רשמת עונשין</div>${chart(fv, 100, COL.accent)}`
      : `<div class="muted small">רשום עונשין ביומן כדי לראות את הגרף</div>`) + '</div>';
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

// ---------------------------------------------------------------- demo (animation from the game)
function viewDemo({ s, e }) {
  const x = C.sessions[s].exercises[e];
  const step = C.sessions[s].workout[S.level].find(st => st.exercise === e);
  const how = step ? step.howTo : [];
  return `<button class="close" data-act="close" aria-label="סגור">✕</button>
    <div class="kicker">${nf(sessionTitle(s))}</div><h2>${nf(x.name)}</h2><div class="wdose">${nf(x.dose[S.level])}</div>
    ${x.scene ? `<video class="demo" src="${media(x.scene)}.mp4" poster="${media(x.scene)}.jpg" autoplay loop muted playsinline></video>` : ''}
    ${how.length ? `<div class="card how" style="--kind:${KIND_COL[x.kind]}"><ul class="dots">${how.map(t => `<li>${nf(t)}</li>`).join('')}</ul></div>` : ''}
    ${ytCard(x.video)}
    <button class="btn block mt14" data-act="close">סגור</button>`;
}
function ytCard(v) {
  if (!v) return '';
  return `<a class="card yt" href="${esc(v.url)}" target="_blank" rel="noopener"><span class="ic">▶</span>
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
  const segs = run.steps.map((_, i) => `<i style="background:${run.done[i] ? COL.good : i === run.step ? COL.accent : `rgba(255,255,255,${i < run.step ? 0.28 : 0.12})`}"></i>`).join('');
  const numEx = run.steps.length - 2;
  const x = st.exercise >= 0 ? C.sessions[run.session].exercises[st.exercise] : null;
  let h = `<div class="wrap wk"><div class="wtop">
      <div class="row-sp"><div style="min-width:0"><div class="ttl">${nf(`${sessionTitle(run.session)}  ·  רמת ${level(run.level).name}`)}</div>
        <div class="muted small b" id="wtime"></div></div>
        <button class="btn" data-act="leave">יציאה</button></div>
      <div class="segs">${segs}</div></div>
    <div class="fade-in">
    <div class="row-sp mt6"><span class="muted b">${nf(st.exercise >= 0 ? `תרגיל ${st.exercise + 1} מתוך ${numEx}` : st.type === 'warmup' ? 'לפני שמתחילים' : 'לסיום')}</span>
      ${chip(isList ? 'כל הגוף' : C.kinds[st.kind], kc)}</div>
    <div class="wname ${st.name.length > 34 ? 'long' : ''}">${nf(st.name)}</div><div class="wdose">${nf(st.dose)}</div>`;
  // Timer card
  h += `<div class="timer"><div class="phase" id="wphase"></div><div class="bigt" id="wbig"></div><div class="setline" id="wset"></div>
    <div class="bar tbar" id="wbar"><i></i></div>
    <div class="dotsrow"><span class="muted small" id="wwatch" style="flex:1;text-align:right"></span>
      <span class="setdots">${st.sets.length > 1 && st.sets.length <= 16 ? st.sets.map((_, i) => `<i id="d${i}"></i>`).join('') : ''}</span>
      <span class="b" id="wcount" style="flex:1;text-align:left"></span></div></div>`;
  // Made shots
  if (st.count) {
    const planned = st.sets.every(s => s.reps > 0 && !s.makes);
    const counter = (label, col, made) => `<div class="counter">
      <button class="btn" data-act="${made ? 'made' : 'missed'}" data-v="-1">–</button>
      <div class="mid"><div class="num" id="${made ? 'cm' : 'cx'}" style="color:${col}"></div><div class="lab">${label}</div></div>
      <button class="btn plus ${made ? 'goodb' : ''}" data-act="${made ? 'made' : 'missed'}" data-v="1">+</button></div>`;
    h += `<div class="card" style="padding:10px 12px">${planned ? '<div class="muted small" style="margin-bottom:8px">ספור רק את הקליעות שנכנסו – האחוזים מחושבים לבד.</div>' : ''}
      <div class="counters">${counter('נכנסו', COL.good, true)}${planned ? '' : counter('החטאות', COL.bad, false)}</div></div>`;
  }
  if (isList) {
    h += `<div class="moves">${st.sets.map((s, i) => `<div class="mv" id="mv${i}"><span class="badge" id="mvb${i}" style="width:38px;height:38px;font-size:17px">${i + 1}</span>
      <div class="grow"><div class="l">${nf(s.label)}</div>${s.tip ? `<div class="tp">${nf(s.tip)}</div>` : ''}</div><span class="tm">${clock(s.work)}</span></div>`).join('')}</div>`;
  } else if (x && x.scene) {
    h += `<video class="demo" src="${media(x.scene)}.mp4" poster="${media(x.scene)}.jpg" autoplay loop muted playsinline></video>`;
  }
  h += `<div class="card how" style="--kind:${kc}"><ul class="dots">${st.howTo.map(t => `<li>${nf(t)}</li>`).join('')}</ul></div>`;
  if (x) h += ytCard(x.video);
  const nextName = run.step + 1 < run.steps.length ? run.steps[run.step + 1].name : 'סיכום האימון';
  h += `</div></div><div class="wbottom"><div class="in"><div class="next">${nf(`אחר כך: ${nextName}`)}</div><div class="row">
      <button class="btn side ${run.step > 0 ? '' : 'locked'}" data-act="goto" data-v="${run.step - 1}">הקודם</button>
      <button class="btn side" data-act="goto" data-v="${run.step + 1}">${run.step + 1 < run.steps.length ? 'דלג לתרגיל הבא' : 'דלג לסיכום'}</button>
      <button class="btn primary prim" data-act="primary" id="wprim"></button></div></div></div>`;
  return h;
}
/** Updates the parts of the workout screen that change every frame (the rest is rebuilt only when the step changes). */
function live() {
  if (ui.view !== 'workout' || !run.active() || run.finished()) return;
  const st = run.cur(), s = run.curSet(), col = phaseColor();
  const set = (id, v, c) => { const el = document.getElementById(id); if (el) { if (el._v !== v) { el.innerHTML = v; el._v = v; } if (c) el.style.color = c; } };
  set('wtime', nf(`זמן כולל ${clock(run.seconds)}`));
  let phase = '';
  if (run.paused) phase = 'בהפסקה';
  else phase = { ready: 'מוכן? לחץ "התחל"', prep: 'תתכונן...', work: st.type !== 'exercise' ? 'עכשיו' : 'עבודה!', rest: 'מנוחה – קח אוויר' }[run.phase] || '';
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
  const bar = document.getElementById('wbar');
  if (bar) {
    bar.classList.toggle('on', run.phaseLength > 0 && run.phase !== 'ready');
    bar.firstChild.style.width = `${run.phaseLength > 0 ? (100 * run.left) / run.phaseLength : 0}%`;
    bar.firstChild.style.background = col;
  }
  set('wwatch', s && s.work <= 0 && s.reps > 0 && run.phase === 'work' ? nf(`זמן הסט ${clock(run.phaseTime)}`) : '');
  set('wcount', st.sets.length > 1 ? nf(`${st.type !== 'exercise' ? 'חלק' : 'סט'} ${run.set + 1} מתוך ${st.sets.length}`) : '');
  st.sets.forEach((_, i) => {
    const c = i < run.set ? COL.good : i === run.set ? COL.accent : 'rgba(255,255,255,.16)';
    const d = document.getElementById('d' + i); if (d) d.style.background = c;
    const mv = document.getElementById('mv' + i); if (mv) mv.classList.toggle('on', i === run.set);
    const mb = document.getElementById('mvb' + i); if (mb) mb.style.background = i < run.set ? COL.good : i === run.set ? COL.accent : '#3c4664';
  });
  set('cm', String(run.made[run.step]));
  set('cx', String(run.missed[run.step]));
  const last = run.set + 1 >= st.sets.length;
  set('wprim', run.paused ? 'המשך' : { ready: 'התחל', prep: 'אני מוכן – עכשיו', rest: 'דלג על המנוחה' }[run.phase] || (s && s.work > 0 ? 'הפסקה' : last ? 'סיימתי – הלאה' : 'סיימתי את הסט'));
}

function viewSummary() {
  const [ftM, ftT] = run.totals(true), [m, t] = run.totals(false);
  let numEx = 0, doneEx = 0;
  run.steps.forEach((s, i) => { if (s.exercise >= 0) { numEx++; doneEx += run.done[i]; } });
  const all = doneEx >= numEx;
  const rate = (a, b) => (b > 0 ? `${a}/${b}` : '–');
  const tile = (v, l, c) => `<div class="tile" style="text-align:center"><div class="v" style="color:${c}">${nf(v)}</div><div class="s" style="font-size:14px">${l}</div></div>`;
  const list = run.steps.map((s, i) => {
    const d = run.done[i] === 1;
    let count = '';
    if (s.count && run.made[i] + run.missed[i] > 0) count = (run.planned[i] > 0 || run.missed[i] > 0) ? `${run.made[i]}/${run.taken(i)} נכנסו` : `${run.made[i]} נכנסו`;
    return `<div class="ex"><span class="badge" style="width:28px;height:28px;font-size:15px;background:${d ? COL.good : '#465069'}">${d ? '✓' : '–'}</span>
      <div class="grow" style="color:${d ? '#fff' : COL.muted};font-weight:${d ? 700 : 400}">${nf(s.name)}</div><span class="gold b">${nf(count)}</span></div>`;
  }).join('');
  return `<div class="wrap fade-in"><div class="kicker">${nf(sessionTitle(run.session))}</div>
    <h1>${all ? 'סיימת את האימון!' : 'סיכום האימון'}</h1>
    <div class="sub">${all ? 'כל הכבוד. שתה מים, ורשום את האימון ביומן כדי לראות את ההתקדמות.' : 'כל אימון נחשב, גם חלקי. רשום אותו ביומן כדי לראות את ההתקדמות.'}</div>
    <div class="tiles">${tile(rate(ftM, ftT), 'עונשין', COL.gold)}${tile(rate(m, t), 'זריקות מהשדה', COL.accent)}
      ${tile(`${doneEx}/${numEx}`, 'תרגילים', all ? COL.good : COL.white)}${tile(String(run.minutes()), 'דקות', COL.white)}</div>
    <div class="card">${list}</div>
    <button class="btn primary block big mt14" data-act="tolog">רשום ביומן</button>
    <div class="btns"><button class="btn" data-act="hub">לא עכשיו</button><button class="btn" data-act="goto" data-v="${run.steps.length - 1}">חזרה לתרגיל האחרון</button></div></div>`;
}

function viewLeave() {
  const opt = (act, t, s, prim) => `<button class="btn block ${prim ? 'primary' : ''} mt10" style="flex-direction:column;align-items:flex-start;min-height:70px;text-align:right" data-act="${act}">
    <span style="font-size:19px">${t}</span><span style="font-weight:400;font-size:14px;${prim ? '' : `color:${COL.muted}`}">${s}</span></button>`;
  return `<h2>עוצרים את האימון?</h2><div class="muted">השעון עומד בינתיים. מה שעשית לא הולך לאיבוד.</div>
    ${opt('close', 'חזרה לאימון', 'ממשיכים מאותו מקום', true)}
    ${opt('leavesave', 'צא, ואמשיך אחר כך', 'האימון נשמר – תמצא אותו ב"האימונים שלי"')}
    ${opt('enough', 'מספיק להיום', 'לסיכום ולרישום ביומן של מה שהספקת')}
    ${opt('restart', 'התחל את האימון מההתחלה', 'מאפס את הזמן ואת הקליעות שנספרו')}`;
}

// ---------------------------------------------------------------- log form
function openLogForm(session) {
  ui.draft = { session, daysAgo: 0, minutes: level(S.level).minutes, effort: 6, level: S.level, ftMade: 0, ftTaken: 0, shotsMade: 0, shotsTaken: 0, note: '' };
  ui.modal = 'log';
}
function viewLogForm() {
  const d = ui.draft, when = addDays(new Date(), -d.daysAgo);
  const whenLabel = d.daysAgo === 0 ? `היום · ${shortDate(when)}` : d.daysAgo === 1 ? `אתמול · ${shortDate(when)}` : `${DAY[when.getDay()]} · ${shortDate(when)}`;
  const arrows = (val, f, b) => `<div class="arrows"><button class="btn" data-act="${b}">▶</button><div class="val">${nf(val)}</div><button class="btn" data-act="${f}">◀</button></div>`;
  const stepper = (v, minus, plus) => `<span class="stepper"><button class="btn" data-act="${minus}">-</button><span class="val">${v}</span><button class="btn" data-act="${plus}">+</button></span>`;
  const madeOf = (k) => {
    const m = d[k + 'Made'], t = d[k + 'Taken'];
    return `<div class="madeof">${stepper(m, `dm-${k}`, `dp-${k}`)}<span class="muted">נכנסו מתוך</span>${stepper(t, `tm-${k}`, `tp-${k}`)}
      <span class="b" style="color:${t > 0 ? COL.accent : COL.muted}">${t > 0 ? nf(`${pct(m, t)}%`) : 'לא נרשם'}</span></div>`;
  };
  const effortWord = d.effort <= 3 ? 'קל' : d.effort <= 6 ? 'בינוני' : d.effort <= 8 ? 'קשה' : 'מקסימלי';
  return `<button class="close" data-act="close" aria-label="ביטול">✕</button><h2>רישום אימון ביומן</h2>
    <div class="muted small">לא חייבים למלא הכול – רק מה שספרת. אימון מהתוכנית יסומן אוטומטית כבוצע.</div>
    <div class="field"><span class="lab">איזה אימון</span>${arrows(sessionTitle(d.session), 'snext', 'sprev')}</div>
    <div class="field"><span class="lab">מתי</span>${arrows(whenLabel, 'wnext', 'wprev')}</div>
    <div class="field"><span class="lab">כמה זמן (דקות)</span>${stepper(d.minutes, 'minm', 'minp')}</div>
    <div class="field"><span class="lab">כמה קשה היה · <span class="gold">${effortWord}</span></span>
      <div class="effort">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(e => `<button class="btn ${d.effort === e ? 'primary' : ''}" data-act="effort" data-v="${e}">${e}</button>`).join('')}</div></div>
    <div class="field"><span class="lab">עונשין</span>${madeOf('ft')}</div>
    <div class="field"><span class="lab">זריקות מהשדה</span>${madeOf('shots')}</div>
    <div class="field"><label for="note">הערה</label><textarea id="note" placeholder="מה הלך טוב? מה לשפר בפעם הבאה?">${esc(d.note)}</textarea></div>
    <div class="btns mt14"><button class="btn" data-act="close">ביטול</button><button class="btn primary" style="flex:1.6" data-act="savelog">שמור ביומן</button></div>`;
}

// ---------------------------------------------------------------- profile
function viewProfile() {
  const p = S.profile;
  const inp = (k, label, type, ph, attrs = '') => `<div class="field"><label for="p-${k}">${label}</label><input id="p-${k}" type="${type}" value="${esc(p[k])}" placeholder="${ph}" ${attrs}></div>`;
  return `<button class="close" data-act="close" aria-label="סגור">✕</button><h2>הפרופיל שלי</h2>
    <div class="muted small">הפרטים נשמרים רק בפלאפון הזה.</div>
    ${inp('name', 'שם', 'text', 'איך קוראים לך?', 'maxlength="30" autocomplete="given-name"')}
    <div class="grid2">${inp('age', 'גיל', 'number', '', 'inputmode="numeric" min="5" max="99"')}${inp('height', 'גובה (ס"מ)', 'number', '', 'inputmode="numeric" min="90" max="240"')}</div>
    <div class="grid2">${inp('weight', 'משקל (ק"ג)', 'number', '', 'inputmode="numeric" min="20" max="200"')}
      <div class="field"><label for="p-role">העמדה שלי</label><select id="p-role"><option value="-1">עוד לא בחרתי</option>${ROLES.map((r, i) => `<option value="${i}" ${p.role === i ? 'selected' : ''}>${r}</option>`).join('')}</select></div></div>
    <button class="btn primary block mt14" data-act="saveprofile">שמור</button>
    <div class="card"><h3>גיבוי</h3><div class="muted small">הנתונים נשמרים בדפדפן. שמור גיבוי לקובץ מדי פעם – אם מחליפים פלאפון או מנקים את הדפדפן, משחזרים ממנו.</div>
      <div class="btns"><button class="btn" data-act="export">שמור גיבוי</button><button class="btn" data-act="import">שחזר מגיבוי</button></div>
      <input type="file" id="importfile" accept="application/json,.json" hidden></div>
    <div class="card"><h3>להוסיף למסך הבית</h3><div class="muted small">אנדרואיד (כרום): תפריט ⋮ ← "הוספה למסך הבית". אייפון (ספארי): כפתור השיתוף ← "הוסף למסך הבית". ככה זה נפתח כמו אפליקציה, וגם עובד בלי אינטרנט במגרש.</div>
      ${installEvt ? '<button class="btn primary block mt10" data-act="install">התקן עכשיו</button>' : ''}
      ${navigator.share ? '<button class="btn block mt10" data-act="share">שתף עם חבר</button>' : ''}</div>
    <button class="btn block mt14" style="color:${COL.bad}" data-act="wipe">מחק את כל הנתונים</button>`;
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
function goTo(step) { run.goTo(step); storeWorkout(); render(); window.scrollTo(0, 0); }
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
  tab: el => { ui.tab = +el.dataset.v; ui.pendingDelete = -1; render(); },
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
  profile: () => { ui.modal = 'profile'; renderModal(); },
  askdel: el => { ui.pendingDelete = +el.dataset.v; render(); },
  nodel: () => { ui.pendingDelete = -1; render(); },
  del: el => { S.log.splice(+el.dataset.v, 1); ui.pendingDelete = -1; save(); render(); },
  // workout
  primary: () => act(ch => run.primary(ch)),
  goto: el => goTo(+el.dataset.v),
  made: el => { const d = +el.dataset.v; run.addMade(d); if (d > 0) sound('swish', 0.6); live(); },
  missed: el => { run.addMissed(+el.dataset.v); live(); },
  leave: () => { ui.modal = 'leave'; storeWorkout(); renderModal(); },
  leavesave: () => { ui.modal = null; storeWorkout(); ui.view = 'hub'; render(); window.scrollTo(0, 0); },
  enough: () => { ui.modal = null; goTo(run.steps.length); },
  restart: () => { ui.modal = null; run.start(run.session, run.level); storeWorkout(); render(); window.scrollTo(0, 0); },
  hub: () => { ui.view = 'hub'; render(); window.scrollTo(0, 0); },
  tolog: () => { workoutToLog(); renderModal(); },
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
  saveprofile: () => {
    const v = id => document.getElementById('p-' + id).value.trim();
    S.profile = { name: v('name'), age: v('age'), height: v('height'), weight: v('weight'), role: +document.getElementById('p-role').value };
    save(); ui.modal = null; render(); toast('הפרופיל נשמר');
  },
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
    S = structuredClone(DEFAULTS); save(); ui.modal = null; render(); toast('הנתונים נמחקו');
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
document.addEventListener('input', e => { if (e.target.id === 'note' && ui.draft) ui.draft.note = e.target.value; });
document.addEventListener('change', e => {
  if (e.target.id !== 'importfile' || !e.target.files[0]) return;
  e.target.files[0].text().then(t => {
    const o = JSON.parse(t);
    if (!o || o.app !== 'hoops-training' || !o.data) throw new Error('bad');
    S = Object.assign(structuredClone(DEFAULTS), o.data); save(); ui.modal = null; render(); toast('הגיבוי שוחזר');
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
