// Sends the training reminders of the phone app. Runs as a Cloudflare Worker with a cron trigger every 5 minutes.
// It keeps only: the anonymous push address, training days, hour, time zone and date of the last workout. No names, no log.
// Settings: KV namespace SUBS, variables VAPID_PUBLIC and APP_ORIGIN, secret VAPID_PRIVATE (JWK).
const EVERY = 5;	// minutes, the same as in wrangler.toml
const HOSTS = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)+push\.apple\.com|([a-z0-9-]+\.)+notify\.windows\.com)$/;
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const text = s => new TextEncoder().encode(s);
const idOf = async endpoint => b64(await crypto.subtle.digest('SHA-256', text(endpoint)));

function goodEndpoint(s) {
  if (typeof s !== 'string' || s.length > 700) return false;
  try { const u = new URL(s); return u.protocol === 'https:' && !u.port && HOSTS.test(u.hostname); } catch (e) { return false; }
}
function goodZone(tz) {
  if (typeof tz !== 'string' || tz.length > 60) return false;
  try { new Intl.DateTimeFormat('en', { timeZone: tz }); return true; } catch (e) { return false; }
}
/** Day of the week, minutes since midnight and date at the player's place. */
function localNow(tz, ms) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
    .formatToParts(ms).map(x => [x.type, x.value]));
  const date = `${p.year}-${p.month}-${p.day}`;
  return { date, day: new Date(date + 'T00:00:00Z').getUTCDay(), min: +p.hour * 60 + +p.minute };
}
export function isDue(m, ms) {
  const n = localNow(m.tz, ms), since = n.min - m.at;
  if (since < 0 || since >= EVERY || m.last === n.date) return false;
  if (m.days & (1 << n.day)) return true;
  // Friday, nothing done this week but something last week: the streak is about to break.
  if (n.day !== 5 || !m.last) return false;
  const ago = (Date.parse(n.date) - Date.parse(m.last)) / 864e5;
  return ago > 5 && ago <= 12;
}
export async function vapid(env, audience, ms) {
  const key = await crypto.subtle.importKey('jwk', JSON.parse(env.VAPID_PRIVATE), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const body = [{ typ: 'JWT', alg: 'ES256' }, { aud: audience, exp: Math.floor(ms / 1000) + 43200, sub: env.APP_ORIGIN }].map(o => b64(text(JSON.stringify(o)))).join('.');
  return `vapid t=${body}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, text(body)))}, k=${env.VAPID_PUBLIC}`;
}

export default {
  async fetch(req, env) {
    const cors = { 'Access-Control-Allow-Origin': env.APP_ORIGIN, 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'POST', Vary: 'Origin' };
    const say = (status, t) => new Response(t, { status, headers: cors });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (req.method !== 'POST') return say(405, 'POST only');
    if (req.headers.get('Origin') !== env.APP_ORIGIN) return say(403, 'wrong origin');
    let b;
    try { const t = await req.text(); if (t.length > 2000) return say(413, 'too long'); b = JSON.parse(t); } catch (e) { return say(400, 'bad json'); }
    if (!b || !goodEndpoint(b.endpoint)) return say(400, 'bad endpoint');
    const id = await idOf(b.endpoint);
    if (b.off) { await env.SUBS.delete(id); return say(200, 'off'); }
    const at = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(b.at);
    if (!at || !Number.isInteger(b.days) || b.days < 1 || b.days > 127 || !goodZone(b.tz) || !(b.last === '' || /^\d{4}-\d\d-\d\d$/.test(b.last))) return say(400, 'bad settings');
    // In the metadata, so that one list call is enough to find who is due. Not opened for half a year: forgotten.
    await env.SUBS.put(id, '1', { metadata: { e: b.endpoint, days: b.days, at: +at[1] * 60 + +at[2], tz: b.tz, last: b.last }, expirationTtl: 180 * 86400 });
    return say(200, 'ok');
  },
  async scheduled(event, env) {
    const ms = event.scheduledTime, auth = {};
    let cursor;
    do {
      const page = await env.SUBS.list({ cursor });
      for (const k of page.keys) {
        const m = k.metadata;
        try {
          if (!m || !isDue(m, ms)) continue;
          const aud = new URL(m.e).origin;
          auth[aud] = auth[aud] || await vapid(env, aud, Date.now());
          const res = await fetch(m.e, { method: 'POST', headers: { Authorization: auth[aud], TTL: '10800', Urgency: 'normal', Topic: 'reminder', 'Content-Length': '0' } });
          if (res.status === 404 || res.status === 410) await env.SUBS.delete(k.name);
          else if (!res.ok) console.log('push failed', res.status);
        } catch (err) { console.log('push error', err.message); }	// one bad address must not stop the others
      }
      cursor = page.list_complete ? null : page.cursor;
    } while (cursor);
  },
};
