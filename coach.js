'use strict';
// The voice coach: explains every exercise, starts and stops the sets by himself, counts down and motivates.
// He speaks recorded lines (voice/v1/<id>.m4a, made by tools/voice.py from the texts below) and the same words are shown as subtitles.
// Without a recording (no internet yet) only the subtitles run, with the same timing.
// To give another workout a coach: add its lines to COACH_LINES and its plan to COACH_PLANS, and run tools/voice.py again.

const COACH_LINES = {
  // ---- opening and closing
  hello: 'אהלן! אני המאמן שלך, ואני איתך עד סוף האימון. אתה רק מקשיב ועובד. אני אגיד לך מתי להתחיל ומתי לעצור.',
  back: 'טוב שחזרת! ממשיכים בדיוק מהמקום שבו עצרנו.',
  resume: 'ממשיכים!',
  outro: 'זהו, סיימת את האימון! אני גאה בך. תשתה מים, תסמן איך היה, ונתראה באימון הבא.',
  outro_part: 'כל אימון נחשב, גם אימון חלקי. כל הכבוד שבאת לעבוד. נתראה בפעם הבאה.',
  // ---- start and stop
  n3: 'שלוש.', n2: 'שתיים.', n1: 'אחת.',
  go1: 'צא לדרך!', go2: 'יאללה, קדימה!', go3: 'עכשיו! עבודה!', go4: 'תן בראש!',
  half1: 'חצי דרך! אתה נראה מעולה.', half2: 'עברנו את החצי. לא מורידים קצב!',
  ten1: 'עשר שניות אחרונות. תן הכול!', ten2: 'עוד עשר שניות. חזק עד הסוף!',
  end1: 'ועצור! יפה מאוד. עכשיו תנוח.', end2: 'וזהו! סט חזק. נוח רגע.', end3: 'מעולה! תנשום.', end4: 'סט מצוין. מנוחה קצרה.',
  done1: 'תרגיל מאחורינו. כל הכבוד!', done2: 'בום! עוד תרגיל נגמר.', done3: 'יפה! ככה עובדים.', done4: 'איזה אלוף. ממשיכים הלאה.',
  // ---- motivation
  mot1: 'קח את הזמן. איכות לפני מהירות.', mot2: 'כל חזרה טובה נחשבת. תמשיך!', mot3: 'אתה משתפר עם כל זריקה.',
  mot4: 'החטאת? לא נורא. הזריקה הבאה שלך.', mot5: 'תנשום, ותמשיך באותו קצב.', mot6: 'אני רואה כמה אתה עובד. ככה משתפרים!',
  hot1: 'יש! ממשיך להיכנס!', hot2: 'אתה חם היום!', hot3: 'איזה יופי של זריקות!',
  tap: 'כשסיימת את הסט, תלחץ על הכפתור הגדול למטה.',
  // ---- warm-up
  wu_intro: 'מתחילים בחימום. בלי חימום לא קופצים ולא זורקים. נתחיל לאט, ונגביר בהדרגה.',
  wu_ready: 'תעמוד על הקו. מיד יוצאים.',
  wu_run: 'ריצה קלה סביב המגרש, בקצב שאפשר לדבר בו.',
  wu_knees: 'ברכיים גבוהות! רצים במקום, והברך עולה עד גובה המותן.',
  wu_heels: 'עקבים לישבן! רצים במקום, והעקב נוגע בישבן.',
  wu_hips: 'פתיחת ירכיים. מרימים ברך ופותחים אותה הצידה, רגל אחר רגל.',
  wu_slides: 'החלקות הגנה! ברכיים כפופות, וזזים הצידה בלי להצליב רגליים.',
  wu_lunge: 'לאנג׳ים בהליכה. צעד גדול קדימה ויורדים, והברך לא עוברת את הבהונות.',
  wu_lunge2: 'לאנג׳ים עם סיבוב. צעד גדול קדימה, יורדים, ומסובבים את הגב לצד של הרגל.',
  wu_sprint: 'האצות! מתחילים לאט, ומגבירים עד ריצה מהירה.',
  wu_skip: 'דילוגים! קופצים קלות מרגל לרגל, והידיים עובדות.',
  wu_hops: 'קפיצות קלות. קפיצות נמוכות, ונוחתים ברכות על ברכיים כפופות.',
  wu_t1: 'תרפה את הכתפיים, ותנשום.', wu_t2: 'הגוף מתחיל להתחמם. מרגיש טוב, נכון?', wu_t3: 'עוד לא צריך מהירות. רק תנועה יפה.',
  wu_t4: 'נחיתות שקטות. כמו חתול.', wu_t5: 'יופי, בדיוק ככה.',
  // ---- 1: dribbling on the spot
  dr_intro1: 'תרגיל ראשון: כדרור במקום. ברכיים כפופות, גב ישר, והראש למעלה.',
  dr_intro2: 'לא מסתכלים על הכדור! דוחפים אותו עם האצבעות, לא עם כף היד.',
  dr_dose0: 'שני סטים של שלושים שניות מכל סוג. קח את הכדור. מתחילים בכדרור גבוה, עד המותן.',
  dr_dose1: 'שלושה סטים של שלושים שניות מכל סוג. קח את הכדור. מתחילים בכדרור גבוה, עד המותן.',
  dr_dose2: 'שלושה סטים של ארבעים וחמש שניות, והעיניים למעלה כל הזמן. בכל סט תשלב גבוה, נמוך וקרוסאובר.',
  dr_high: 'הסט הבא: שוב כדרור גבוה. עד המותן, והעיניים קדימה.',
  dr_low: 'הסט הבא: כדרור נמוך, עד הברך. תרד עם הרגליים, לא עם הגב.',
  dr_low2: 'עוד סט נמוך. הכדור עד הברך, מהר ובשליטה.',
  dr_cross: 'הסט הבא: קרוסאובר. מעבירים את הכדור מיד ליד לפני הגוף, נמוך ומהיר.',
  dr_cross2: 'עוד סט קרוסאובר. נמוך, מהיר, והראש למעלה.',
  dr_mix: 'עוד סט כזה: גבוה, נמוך וקרוסאובר. העיניים למעלה.',
  dr_t1: 'ראש למעלה! תסתכל על הסל, לא על הכדור.', dr_t2: 'אצבעות, לא כף היד.', dr_t3: 'ברכיים כפופות! תישאר נמוך.',
  dr_t4: 'הכדור ברח? לא קרה כלום. תביא אותו ותמשיך.', dr_t5: 'חזק לרצפה! אתה שולט בכדור.', dr_t6: 'גם היד החלשה צריכה לעבוד.',
  // ---- 2: one-step layup
  la_intro1: 'תרגיל שני: לייאפ בצעד אחד, מכל צד. תעמוד צעד אחד מהסל, עם הכדור בשתי ידיים.',
  la_intro2: 'תכוון לפינה העליונה של הריבוע שעל הלוח.',
  la_right: 'מתחילים מצד ימין: קופצים מרגל שמאל, וזורקים ביד ימין.',
  la_dose0: 'שמונה זריקות מכל צד.', la_dose1: 'עשר זריקות מכל צד.', la_dose2: 'חמש עשרה זריקות מכל צד.',
  count: 'על כל זריקה שנכנסת, תלחץ על הכפתור הירוק. כשסיימת את הסט, תלחץ על הכפתור הגדול למטה.',
  la_left: 'עכשיו מצד שמאל, והכול הפוך: קופצים מרגל ימין, וזורקים ביד שמאל.',
  la_t1: 'שחרור רך. הכדור נוגע בלוח ונכנס.', la_t2: 'לפינה העליונה של הריבוע, בעדינות.', la_t3: 'צעד, קפיצה, ויד למעלה. יפה!',
  // ---- 3: form shooting
  fo_intro1: 'תרגיל שלישי: קליעה צורנית, קרוב לסל. מטר אחד מהסל, יד אחת, והמרפק מתחת לכדור.',
  fo_intro2: 'מיישרים את היד, ומסיימים עם פרק כף היד למטה.',
  fo_dose0: 'חמש דקות, בלי למהר. קלעת חמש נקיות ברצף? צעד אחד אחורה.',
  fo_dose2: 'שמונה דקות, בלי למהר. קלעת חמש נקיות ברצף? צעד אחד אחורה.',
  fo_t1: 'מרפק מתחת לכדור.', fo_t2: 'תשאיר את היד למעלה אחרי הזריקה.', fo_t3: 'לא ממהרים. כל זריקה נראית אותו דבר.',
  fo_t4: 'נכנסו חמש ברצף? צעד אחד אחורה.', fo_t5: 'פרק כף היד למטה בסוף, כאילו אתה מכניס את היד לסל.',
  // ---- 4: free throws
  ft_intro1: 'תרגיל רביעי: זריקות עונשין. לפני כל זריקה אותה שגרה: נשימה, שני כדרורים, ומבט לטבעת.',
  ft_intro2: 'הכוח מגיע מהרגליים, והמרפק מתחת לכדור.',
  ft_dose0: 'עשר זריקות.', ft_dose1: 'עשרים זריקות.', ft_dose2: 'שלושים זריקות.',
  ft_t1: 'נשימה. שני כדרורים. מבט לטבעת.', ft_t2: 'אותה שגרה, בכל פעם.', ft_t3: 'תאר לך שהמשחק שוויון, ונשארה שנייה אחת. הזריקה שלך!',
  // ---- 5: squat and plank
  sq_intro: 'תרגיל אחרון: כוח לרגליים ולבטן. מתחילים בסקוואט: הגב ישר, הברכיים מעל כפות הרגליים, ויורדים כאילו יושבים על כיסא.',
  sq_jump: 'תרגיל אחרון: כוח לרגליים ולבטן. מתחילים בסקוואט קפיצה: יורדים עם גב ישר, קופצים, ונוחתים בשקט.',
  sq_dose0: 'שני סטים של עשר חזרות.', sq_dose1: 'שלושה סטים של שתים עשרה חזרות.', sq_dose2: 'שלושה סטים של חמש עשרה חזרות.',
  sq_safe: 'כואב? עוצרים. עייף? נחים ומסיימים.',
  sq_next: 'תנער את הרגליים. עוד סט סקוואט.',
  pl_first: 'עכשיו פלאנק: קו ישר מהראש עד העקב, והבטן אסופה. תתמקם על הרצפה.',
  pl_next: 'עוד פלאנק אחד כזה. קו ישר, בטן אסופה. תתמקם.',
  sq_t1: 'רד לאט, ותעלה חזק.', sq_t2: 'גב ישר, מבט קדימה.', pl_t1: 'תחזיק! הבטן אסופה.', pl_t2: 'לא לעצור את הנשימה. תנשום.', pl_t3: 'זה שורף? סימן שזה עובד.',
  // ---- cool-down (quiet voice)
  cd_intro: 'העבודה הקשה מאחוריך. עכשיו שחרור ומתיחות. מחזיקים כל מתיחה בלי לקפוץ ובלי כאב, ונושמים לאט.',
  cd_ham: 'מתיחת ירך אחורית. רגל ישרה לפנים, ורוכנים אליה עם גב ישר.',
  cd_quad: 'קדמת הירך. עומדים על רגל אחת, ומושכים את העקב לישבן.',
  cd_calf: 'שוקיים. דוחפים קיר, והעקב נשאר על הרצפה.',
  cd_shoulder: 'עכשיו הכתפיים. מצמידים יד ישרה לחזה, ומחליפים יד באמצע.',
  cd_all: 'מתיחות לכל הרגליים ולכתפיים. כל מתיחה שלושים שניות, לכל צד.',
  cd_water: 'עכשיו לשתות. כמה לגימות, ונושמים לאט.',
  cd_roller: 'גליל עיסוי לשוקיים ולירכיים. מגלגלים לאט, דקה לכל צד.',
  cd_side: 'ועכשיו מחליפים צד.', cd_t1: 'נשימה עמוקה פנימה. ולאט החוצה.', cd_t2: 'תרפה את הכתפיים. הגוף אומר לך תודה.',
};

// One entry per step of the workout. intro: what he says before the step ([level] = another line per level). moves: by the label of a set,
// said when it starts. next: said in the rest before a set, by its label (the second time: the second line). tips: while working.
const COACH_PLANS = {
  0: [
    { intro: ['wu_intro', 'wu_ready'], moves: { 'ריצה קלה': 'wu_run', 'ריצה': 'wu_run', 'ברכיים גבוהות': 'wu_knees', 'עקבים לישבן': 'wu_heels', 'פתיחת ירכיים': 'wu_hips',
      'החלקות הגנה': 'wu_slides', "לאנג'ים בהליכה": 'wu_lunge', "לאנג'ים עם סיבוב": 'wu_lunge2', '2 האצות': 'wu_sprint', '4 האצות': 'wu_sprint', 'דילוגים': 'wu_skip', 'קפיצות קלות': 'wu_hops' },
      tips: ['wu_t1', 'wu_t2', 'wu_t3', 'wu_t4', 'wu_t5'] },
    { intro: ['dr_intro1', 'dr_intro2', ['dr_dose0', 'dr_dose1', 'dr_dose2']],
      next: { 'גבוה': ['dr_high'], 'נמוך': ['dr_low', 'dr_low2'], 'קרוסאובר': ['dr_cross', 'dr_cross2'], '': ['dr_mix'] }, tips: ['dr_t1', 'dr_t2', 'dr_t3', 'dr_t4', 'dr_t5', 'dr_t6'] },
    { intro: ['la_intro1', 'la_intro2', ['la_dose0', 'la_dose1', 'la_dose2'], 'count', 'la_right'], next: { 'מצד ימין': ['la_right'], 'מצד שמאל': ['la_left'] },
      tips: ['la_t1', 'la_t2', 'la_t3', 'mot1', 'mot4'] },
    { intro: ['fo_intro1', 'fo_intro2', ['fo_dose0', 'fo_dose0', 'fo_dose2']], tips: ['fo_t1', 'fo_t2', 'mot3', 'fo_t4', 'fo_t3', 'mot4', 'fo_t5', 'mot6'] },
    { intro: ['ft_intro1', 'ft_intro2', ['ft_dose0', 'ft_dose1', 'ft_dose2'], 'count'], tips: ['ft_t1', 'mot4', 'ft_t2', 'ft_t3', 'mot1', 'mot3'] },
    { intro: [['sq_intro', 'sq_intro', 'sq_jump'], ['sq_dose0', 'sq_dose1', 'sq_dose2'], 'sq_safe', 'tap'],
      next: { 'סקוואט': ['sq_next'], 'סקוואט קפיצה': ['sq_next'], 'פלאנק': ['pl_first', 'pl_next'] },
      tips: ['sq_t1', 'sq_t2', 'mot2', 'mot5'], tipsBy: { 'פלאנק': ['pl_t1', 'pl_t2', 'pl_t3'] } },
    { calm: true, intro: ['cd_intro'], moves: { 'מתיחות ירך אחורית': 'cd_ham', 'ארבע-ראשי': 'cd_quad', 'שוקיים וכתפיים': 'cd_calf', 'מתיחות לכל הרגליים והכתפיים': 'cd_all',
      'שתייה': 'cd_water', 'מתיחות': 'cd_all', 'גליל עיסוי לשוקיים ולירכיים': 'cd_roller' },
      half: { 'מתיחות ירך אחורית': 'cd_side', 'ארבע-ראשי': 'cd_side', 'שוקיים וכתפיים': 'cd_shoulder' }, tips: ['cd_t1', 'cd_t2'] },
  ],
};

const coach = {
  queue: [], now: null, key: '', auto: false, praise: false, returned: false, plan: [], turn: {}, bufs: new Map(),

  has: s => !!COACH_PLANS[s],
  on() { return S.coach !== false && ui.view === 'workout' && run.active() && this.has(run.session); },
  step() { return COACH_PLANS[run.session][run.step]; },
  pick(name, list) { const n = this.turn[name] || 0; this.turn[name] = n + 1; return list[n % list.length]; },	// all lines in turn, never the same twice in a row

  // ---- speaking
  length(id) { const d = window.COACH_VOICE && COACH_VOICE[id]; return d || 0.6 + COACH_LINES[id].length * 0.075; },
  load(id) {
    if (this.bufs.has(id)) return this.bufs.get(id);
    const p = !actx || !window.COACH_VOICE || !COACH_VOICE[id] ? Promise.reject(new Error('no voice'))
      : fetch(`voice/v1/${id}.m4a`).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(b => new Promise((ok, no) => actx.decodeAudioData(b, ok, no)));
    p.catch(() => this.bufs.delete(id));	// tried again next time
    this.bufs.set(id, p);
    if (this.bufs.size > 40) this.bufs.delete(this.bufs.keys().next().value);
    return p;
  },
  /** Speaks the lines one after the other, instead of whatever is being said now. */
  say(ids, delay = 0) {
    this.stop();
    this.queue = ids.filter(Boolean);
    this.queue.forEach(id => this.load(id).catch(() => {}));
    this.next(delay);
  },
  next(delay = 0.22) {
    const id = this.queue.shift();
    if (!id) { this.now = null; return; }
    const n = this.now = { id, at: performance.now() + delay * 1000, len: this.length(id), src: null };
    this.load(id).then(buf => {
      if (this.now !== n || !actx) return;
      const late = (performance.now() - n.at) / 1000;	// a slow network moves the line, it does not cut it
      const wait = Math.max(0, -late);
      if (late > 0) n.at = performance.now();
      n.len = buf.duration;
      const src = n.src = actx.createBufferSource(), g = n.gain = actx.createGain();
      src.buffer = buf; src.connect(g).connect(actx.destination); src.start(actx.currentTime + wait);
    }).catch(() => {});
  },
  stop() {
    this.queue = [];
    const n = this.now; this.now = null;
    if (n && n.src) { try { n.gain.gain.setTargetAtTime(0, actx.currentTime, 0.02); n.src.stop(actx.currentTime + 0.12); } catch (e) { /* already ended */ } }
  },
  speaking() { return !!this.now; },
  /** Says it only if it ends before the countdown of this part. */
  fits(id, spare = 3.6) { return !(run.phaseLength > 0) || run.left > this.length(id) + spare; },

  // ---- following the workout
  reset() { this.stop(); this.key = ''; this.auto = false; this.praise = false; this.plan = []; this.subtitle(''); },
  /** The sounds of the workout. True = the coach says it, no sound needed. */
  cue(c) {
    if (!this.on()) return false;
    if (c === 'stepdone' || c === 'finished') this.praise = true;
    if (c !== 'tick' || run.finished() || run.paused || !(run.phaseLength > 0) || this.step().calm) return false;
    const n = Math.ceil(run.left);
    if (n < 1 || n > 3) return false;
    this.say(['n' + n]);
    return true;
  },
  /** A counted shot went in: every fifth one gets a cheer. */
  made() { if (this.on() && !this.speaking() && run.made[run.step] % 5 === 0) this.say([this.pick('hot', ['hot1', 'hot2', 'hot3'])], 0.4); },

  enter() {
    const st = run.cur(), p = !run.finished() && this.step();
    const was = this.key.split('|');
    this.plan = [];
    if (run.finished()) {
      const all = run.done.every((d, i) => d || run.steps[i].type !== 'exercise');
      this.say([this.praise || all ? 'outro' : 'outro_part'], 1.3); this.praise = false;
      return;
    }
    if (run.paused) { this.stop(); return; }
    const s = run.curSet(), label = s.label;
    const L = l => (Array.isArray(l) ? l[run.level] : l);
    if (was[3] === 'paused') { this.say(['resume']); this.schedule(run.phaseTime); return; }
    if (run.phase === 'ready') {
      const lines = p.intro.map(L);
      if (run.set > 0) { const nx = p.next && p.next[label]; this.say(['back', nx ? nx[0] : p.moves && p.moves[label]], 0.3); }
      else {
        if (this.praise) lines.unshift(this.pick('done', ['done1', 'done2', 'done3', 'done4']));
        else if (this.returned) lines.unshift('back');
        else if (run.step === 0 && run.seconds < 5) lines.unshift('hello');
        this.say(lines, this.praise ? 0.9 : 0.4);
      }
      this.praise = this.returned = false; this.auto = true;
      ['n3', 'n2', 'n1', 'go1', 'go2'].forEach(id => this.load(id).catch(() => {}));
      return;
    }
    this.auto = false;
    if (run.phase === 'prep') { this.stop(); return; }
    if (run.phase === 'rest') {
      const lines = [this.pick('end', ['end1', 'end2', 'end3', 'end4'])], nx = p.next && p.next[label];
      const before = run.cur().sets.slice(0, run.set).filter(x => x.label === label).length;
      if (nx) lines.push(nx[Math.min(nx.length - 1, label === st.sets[0].label ? 0 : before)]);
      this.say(lines, 0.5);
      return;
    }
    // work
    this.say([(p.moves && p.moves[label]) || this.pick('go', ['go1', 'go2', 'go3', 'go4'])], 0.35);
    this.schedule(run.phaseTime);
  },
  /** What he will say during this set, by the time from its start. */
  schedule(from) {
    const p = this.step(), s = run.curSet(), len = s.work, plan = [], name = run.step + s.label;
    const tips = (p.tipsBy && p.tipsBy[s.label]) || p.tips, tip = () => () => this.pick('tip' + (p.tipsBy && p.tipsBy[s.label] ? name : run.step), tips);
    if (p.calm) {
      const h = p.half && p.half[s.label];
      if (h) plan.push([len / 2, () => h]);
      for (const f of [0.25, 0.75]) plan.push([len * f, tip()]);
    } else if (len > 0) {
      if (len >= 30) plan.push([len - 11, () => this.pick('ten', ['ten1', 'ten2'])]);
      if (len >= 60) plan.push([len / 2, () => this.pick('half', ['half1', 'half2'])]);
      const gap = len >= 200 ? 27 : len >= 60 ? 21 : 13;
      for (let t = len >= 60 ? 20 : len >= 30 ? 9 : 6; t < len - (len >= 30 ? 16 : 10); t += gap) if (len < 60 || Math.abs(t - len / 2) > 7) plan.push([t, tip()]);
    } else {
      for (let i = 0; i < 8; i++) plan.push([16 + i * 26, tip()]);	// a set without a clock: he goes quiet in the end, the player decides when it is over
      plan.push([70, () => 'tap']);
    }
    this.plan = plan.filter(x => x[0] > from + 3).sort((a, b) => a[0] - b[0]);
  },
  /** Every frame. quiet: the page has just woken up, do not say what was missed. */
  tick(quiet) {
    if (this.now && this.now.id.startsWith('outro') && run.phase === 'finished' && S.coach !== false) { if (performance.now() > this.now.at + this.now.len * 1000 + 60) this.now = null; return; }	// saving the workout does not cut his goodbye
    if (!this.on() || ui.modal != null) { if (this.now) { this.stop(); this.subtitle(''); if (run.phase === 'ready') this.key = ''; } return; }
    if (this.now && performance.now() > this.now.at + this.now.len * 1000 + 60) this.next();
    const key = [run.step, run.set, run.phase, run.paused ? 'paused' : ''].join('|');
    if (key !== this.key) { this.enter(); this.key = key; }
    else if (this.plan.length && run.phase === 'work' && !run.paused && run.phaseTime >= this.plan[0][0]) {
      const line = this.plan.shift()[1];
      if (!quiet && !this.speaking()) { const id = line(); if (this.fits(id)) this.say([id]); }
    } else if (this.auto && run.phase === 'ready' && !this.speaking()) {
      this.auto = false;
      act(ch => run.primary(ch));
      if (run.phase === 'prep') run.left = run.phaseLength = 8;	// a little time to get in place
    }
    this.show();
  },

  // ---- subtitles over the picture: one sentence at a time
  show() {
    const n = this.now;
    if (!n || run.finished() || performance.now() < n.at) { if (!n) this.subtitle(''); return; }
    const parts = COACH_LINES[n.id].match(/[^.!?:]+[.!?:]*\s*/g), all = COACH_LINES[n.id].length;
    let t = clamp((performance.now() - n.at) / 1000 / n.len, 0, 0.999) * all, i = 0;
    while (i < parts.length - 1 && t >= parts[i].length) t -= parts[i++].length;
    this.subtitle(parts[i].trim());
  },
  subtitle(text) {
    const el = document.getElementById('coachsay');
    if (!el || (el._t || '') === text) return;
    el._t = text; el.classList.toggle('on', !!text);
    if (text) el.lastElementChild.textContent = text;
  },
};
