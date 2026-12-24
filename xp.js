// Points (XP) and ranks. Every finished exercise and every basket gives points during the workout; saving it in the log adds the bonuses.
// The points of a workout are stored with its log entry (xp), so the total always follows the log: also in a backup and after deleting an entry.
const XP = { exercise: 10, basket: 2, workout: 50, all: 50, record: 30, week: 100 };
const RANKS = [[0, 'טירון'], [200, 'שחקן ספסל'], [600, 'שחקן רוטציה'], [1200, 'חמישייה פותחת'], [2200, 'קלע מוביל'], [3600, 'קפטן'], [5500, 'אולסטאר'], [8000, 'MVP'], [11000, 'אגדה']];
const FT_MIN = 10;	// free throws needed before a percentage counts as a record

const xpText = (n, plus) => `<bdi dir="ltr" class="xpn">${plus ? '+' : ''}${n.toLocaleString('en-US')} XP</bdi>`;
const baskets = e => (e.ftMade || 0) + (e.shotsMade || 0) + (e.extra || 0);
const weekOf = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return addDays(x, -x.getDay()).getTime(); };
/** What a workout is worth: [text, points] rows. others = the rest of the log. */
function xpParts(e, others) {
  const p = [['אימון נשמר ביומן', XP.workout]], b = baskets(e);
  if (e.ex > 0) p.push([e.ex === 1 ? 'תרגיל אחד שסיימת' : `${e.ex} תרגילים שסיימת`, e.ex * XP.exercise]);
  if (b > 0) p.push([b === 1 ? 'קליעה אחת' : `${b} קליעות`, b * XP.basket]);
  if (e.all) p.push(['כל התרגילים, עד הסוף', XP.all]);
  const best = Math.max(-1, ...others.filter(l => l.ftTaken >= FT_MIN).map(l => l.ftMade / l.ftTaken));
  if (e.ftTaken >= FT_MIN && best >= 0 && e.ftMade / e.ftTaken > best) p.push(['שיא אישי מהעונשין', XP.record]);
  const w = weekOf(e.date);
  if (others.filter(l => weekOf(l.date) === w).length + 1 === perWeek()) p.push(['היעד השבועי הושלם', XP.week]);
  return p;
}
const sumXp = parts => parts.reduce((a, [, n]) => a + n, 0);
/** Workouts from before the points existed get the basic ones. */
const entryXp = e => (Number.isFinite(e.xp) ? e.xp : XP.workout + baskets(e) * XP.basket);
const totalXp = () => S.log.reduce((a, e) => a + entryXp(e), 0);
function rankAt(xp) {
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1][0]) i++;
  const from = RANKS[i][0], next = RANKS[i + 1];
  return { i, name: RANKS[i][1], next: next ? next[1] : '', left: next ? next[0] - xp : 0, part: next ? (xp - from) / (next[0] - from) : 1 };
}

// ---------------------------------------------------------------- during the workout
const runBaskets = () => run.steps.reduce((a, s, i) => a + (s.count ? run.made[i] : 0), 0);
const runExercises = () => run.steps.reduce((a, s, i) => a + (s.exercise >= 0 && run.done[i] ? 1 : 0), 0);
const runXp = () => runExercises() * XP.exercise + runBaskets() * XP.basket;
/** Called on every frame of a workout: shows "+10 XP" the moment the points are earned. */
function xpWatch() {
  const now = runXp(), was = ui.xpSeen;
  ui.xpSeen = now;
  if (was === undefined || now <= was) return;
  let el = document.getElementById('xppop');
  if (!el) { el = document.createElement('div'); el.id = 'xppop'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.className = ''; el.innerHTML = xpText(now - was, true);
  void el.offsetWidth;	// starts the animation again
  el.className = 'on';
  clearTimeout(xpWatch.t); xpWatch.t = setTimeout(() => { el.className = ''; }, 1650);
}

// ---------------------------------------------------------------- screens
const xpBar = part => `<div class="xpbar"><i style="width:${Math.round(100 * clamp(part, 0, 1))}%"></i></div>`;
const xpLeft = r => (r.next ? `עוד ${xpText(r.left)} לדרגת <b>${r.next}</b>` : 'הגעת לדרגה הכי גבוהה');
function xpCard(open) {
  const xp = totalXp(), r = rankAt(xp);
  const inner = `<span class="medal">${ic('star')}</span><span class="grow"><span class="xpr"><b>${r.name}</b>${xpText(xp)}</span>${xpBar(r.part)}<span class="muted small">${xpLeft(r)}</span></span>`;
  return open ? `<div class="card xpc">${inner}</div>` : `<button class="card xpc" data-act="tab" data-v="2">${inner}</button>`;
}
function xpHow() {
  const at = rankAt(totalXp()).i, row = (t, n) => `<div class="xprow"><span>${t}</span>${xpText(n, true)}</div>`;
  return `<div class="card"><h3>איך מרוויחים נקודות</h3>${row('כל תרגיל שמסיימים', XP.exercise)}${row('כל קליעה שנרשמה', XP.basket)}${row('שמירת אימון ביומן', XP.workout)}
      ${row('סיום כל התרגילים באימון', XP.all)}${row('שיא אישי מהעונשין (מ-10 זריקות)', XP.record)}${row('השלמת היעד השבועי', XP.week)}</div>
    <div class="card"><h3>הדרגות</h3>${RANKS.map(([n, name], i) => `<div class="xprow ${i > at ? 'muted' : ''}"><span class="${i === at ? 'accent b' : ''}">${i <= at ? ic('check') : ic('star')}${name}${i === at ? ' · אתה כאן' : ''}</span>${xpText(n)}</div>`).join('')}</div>`;
}
const xpRows = parts => parts.map(([t, n]) => `<div class="xprow"><span>${nf(t)}</span>${xpText(n, true)}</div>`).join('');
/** The window after saving a workout. */
function viewReward() {
  const w = ui.reward, a = rankAt(w.before), b = rankAt(w.before + w.xp), up = b.i > a.i;
  return `<div class="center reward"><span class="medal big">${ic('star')}</span><h2>${up ? `עלית דרגה: <em>${b.name}</em>` : 'כל הכבוד!'}</h2>
      <div class="muted">${nf(w.title)}</div><div class="rx">${xpText(w.xp, true)}</div></div>
    ${xpRows(w.parts)}<div class="mt14">${xpBar(b.part)}<div class="muted small mt6">${xpLeft(b)}</div></div>
    ${canOfferReminder() ? `<button class="btn block mt14" data-act="remindgo">${ic('bell')}תזכיר לי לאימון הבא</button>` : ''}
    <button class="btn primary block big mt14" data-act="close">יאללה, הלאה</button>`;
}
