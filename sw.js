// Offline support: the app files are cached on install, the demo videos when first played (and in the background).
// Bump VERSION whenever app files change.
const VERSION = 'v12';
const SHELL = 'hoops-shell-' + VERSION;
const MEDIA = 'hoops-media-v1';
const FILES = ['./', 'index.html', 'app.css', 'app.js', 'coach.js', 'xp.js', 'remind.js', 'voice/v1/voice.js', 'content.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/apple-180.png',
  'sounds/whistle.m4a', 'sounds/swish.m4a', 'sounds/buzzer.m4a', 'sounds/cheer.m4a', 'sounds/success.m4a', 'sounds/click.m4a',
  ...['he', 'la'].flatMap(s => [500, 700, 900].map(w => `fonts/heebo-${s}-${w}.woff2`)),
  'img/a14-full.webp', 'img/a14-face.webp',
  ...Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')).flatMap(n => [`img/w${n}.webp`, `img/w${n}c.webp`])];

// 'no-cache': ask the server for each file, so that a new version never picks up old files from the browser's own cache.
self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('hoops-shell-') && k !== SHELL).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

/** Safari asks for videos in byte ranges and plays nothing from a whole-file answer: cut the range from the cached file. */
async function mediaResponse(req) {
  const url = req.url.split('#')[0];
  const cache = await caches.open(MEDIA);
  let res = await cache.match(url);
  if (!res) {
    res = await fetch(url);
    if (!res.ok) return res;
    await cache.put(url, res.clone());
  }
  const range = req.headers.get('range');
  if (!range) return res;
  const buf = await res.arrayBuffer();
  const m = /bytes=(\d*)-(\d*)/.exec(range);
  const size = buf.byteLength;
  let start = m && m[1] ? +m[1] : 0, end = m && m[2] ? +m[2] : size - 1;
  if (m && !m[1] && m[2]) { start = size - +m[2]; end = size - 1; }
  end = Math.min(end, size - 1);
  return new Response(buf.slice(start, end + 1), {
    status: 206,
    headers: { 'Content-Type': res.headers.get('Content-Type') || 'video/mp4', 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' },
  });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (/\/media\/|\/voice\/.*\.m4a/.test(req.url)) { e.respondWith(mediaResponse(req)); return; }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(SHELL).then(c => c.put(req, copy)); }
    return res;
  })).catch(() => caches.match('index.html')));
});

// ---------------------------------------------------------------- reminders
// The server sends an empty push at the chosen hour. The text is written here, from the snapshot that remind.js keeps on the phone.
const two = n => String(n).padStart(2, '0');
const localKey = d => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
function reminderText(s, now) {
  const hi = s.name ? `${s.name}, ` : '';
  if (s.last && s.last === localKey(now)) return ['כבר התאמנת היום', 'כל הכבוד. עכשיו לנוח ולשתות מים.'];
  const week = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
  const last = s.last ? new Date(s.last + 'T00:00:00') : null;
  if (last && last < week && now.getDay() >= 5) return ['הרצף שלך בסכנה', `${hi}עוד לא התאמנת השבוע. אימון אחד שומר על הרצף.`];
  const goal = s.left > 0 && s.rank ? `חסרות לך ${s.left.toLocaleString('en-US')} נקודות לדרגת ${s.rank}.` : 'כל אימון מוסיף נקודות.';
  const lines = [`${hi}המגרש מחכה לך. ${goal}`, `${s.minutes || 60} דקות וסיימת. ${goal}`, `${hi}היום משתפרים. ${goal}`];
  return [s.next ? `היום ${s.next}` : 'היום יום אימון', lines[now.getDate() % lines.length]];
}
self.addEventListener('push', e => {
  e.waitUntil((async () => {
    let s = {};
    try { s = await (await (await caches.open('hoops-state')).match('state')).json(); } catch (err) { /* never opened since the update: the general text */ }
    const [title, body] = reminderText(s, new Date());
    await self.registration.showNotification(title, { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'reminder', dir: 'rtl', lang: 'he' });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(all => (all.length ? all[0].focus() : self.clients.openWindow('./'))));
});
