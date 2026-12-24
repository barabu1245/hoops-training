// Reminders on the phone, also when the app is closed. A small server (push-server/) only wakes the phone up at the chosen hour;
// the text is written on the phone itself by sw.js from the snapshot saved here, so the name, the log and the points never leave the phone.
// The server knows: the anonymous push address, the training days, the hour, the time zone and the date of the last workout.
const PUSH = { url: '', key: '' };	// address of the server and its public key. Empty = the reminders are hidden.
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) try { Object.assign(PUSH, JSON.parse(localStorage.getItem('hoops-push-test'))); } catch (e) { /* no local test server */ }

const standalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const pushWorks = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const canOfferReminder = () => !!PUSH.url && !S.notify.on && pushWorks() && Notification.permission !== 'denied';
const dateKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const lastDone = () => (S.log.length ? dateKey(new Date(S.log[S.log.length - 1].date)) : '');
const keyBytes = k => Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

/** What sw.js needs to write the text of a reminder. */
async function remindSnapshot() {
  if (!window.caches) return;
  const n = nextSession(), r = rankAt(totalXp());
  const o = { name: S.profile.name.trim(), next: n >= 0 ? sessionTitle(n) : '', minutes: level(S.level).minutes, last: lastDone(), rank: r.next, left: r.left, key: PUSH.key };
  try { await (await caches.open('hoops-state')).put('state', new Response(JSON.stringify(o))); } catch (e) { /* a general text is shown */ }
}
async function pushPost(body) {
  const res = await fetch(PUSH.url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error('server ' + res.status);
}
let syncing = Promise.resolve();
/** Tells the server about new days, hour or workout. Runs at the start, after every change and when the internet is back. */
function remindSync() {
  remindSnapshot();
  syncing = syncing.then(async () => {
    if (!PUSH.url || !S.notify.on || !pushWorks()) return;
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub && Notification.permission === 'granted') sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(PUSH.key) });
    if (!sub) { S.notify.on = false; save(); if (ui.view === 'hub') render(); return; }	// a restored backup, or blocked in the phone's settings
    const body = { endpoint: sub.endpoint, days: trainDays(), at: S.notify.at, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, last: lastDone() };
    const sent = JSON.stringify(body);
    if (S.notify.sent === sent) return;
    await pushPost(body);
    S.notify.sent = sent; save();
  }).catch(() => {});	// no internet on the court: tried again later
  return syncing;
}
async function remindOn() {
  if (!pushWorks()) return;
  if (await Notification.requestPermission() !== 'granted') { toast('ההתראות חסומות. פותחים אותן בהגדרות הפלאפון', true); return; }
  S.notify.on = true; S.notify.sent = ''; save();
  await remindSync();
  if (S.notify.sent) toast('ההתראות פועלות');
  else { S.notify.on = false; save(); toast('לא הצלחתי להפעיל. בדוק שיש אינטרנט ונסה שוב', true); }
  render();
}
async function remindOff() {
  S.notify.on = false; S.notify.sent = ''; save();
  if (!pushWorks()) return;
  try {
    const reg = await navigator.serviceWorker.getRegistration(), sub = reg && await reg.pushManager.getSubscription();
    if (!sub) return;
    const endpoint = sub.endpoint;
    await sub.unsubscribe();	// from here on nothing arrives, even if the server cannot be reached
    if (PUSH.url) await pushPost({ endpoint, off: true });
  } catch (e) { /* the server drops dead addresses by itself */ }
}
async function remindTry() {
  try {
    await remindSnapshot();
    const reg = await navigator.serviceWorker.ready;
    await reg.showNotification('ככה תיראה התזכורת', { body: 'ביום אימון היא תגיע לבד, גם כשהאפליקציה סגורה.', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'reminder', dir: 'rtl', lang: 'he' });
  } catch (e) { toast('לא הצלחתי להציג התראה', true); }
}
window.addEventListener('online', () => remindSync());

function remindCard() {
  if (!PUSH.url) return '';
  const on = S.notify.on, head = sw => `<div class="row-sp"><div><div class="b">תזכורות לאימון</div><div class="muted small">התראה בפלאפון ביום אימון, גם כשהאפליקציה סגורה. אם כבר התאמנת היום, היא לא תגיע.</div></div>${sw}</div>`;
  if (!pushWorks()) return `<div class="card">${head('')}<div class="small b mt10 gold">${IOS && !standalone() ? 'באייפון צריך קודם להוסיף למסך הבית: כפתור השיתוף ← "הוסף למסך הבית". אחר כך פותחים משם וחוזרים לכאן.' : 'הדפדפן הזה לא תומך בהתראות.'}</div></div>`;
  return `<div class="card">${head(`<button class="switch ${on ? 'on' : ''}" data-act="remind" role="switch" aria-checked="${on}" aria-label="תזכורות לאימון"><i></i></button>`)}
    ${on ? `<div class="grid2"><div class="field"><label for="n-at">באיזו שעה</label><input id="n-at" type="time" value="${esc(S.notify.at)}"></div>
      <div class="field"><span class="lab">באילו ימים</span><button class="btn block dayb" data-act="plansheet" aria-label="שינוי ימי האימון">${DAY_SHORT.filter((_, i) => trainDays() & (1 << i)).join(' ')}</button></div></div>
      <button class="btn ghost block mt10" data-act="remindtry">${ic('bell')}הצג לי דוגמה</button>` : ''}</div>`;
}
