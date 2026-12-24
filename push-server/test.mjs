// node push-server/test.mjs : checks the server without internet.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('worker.js', import.meta.url), 'utf8');
const { default: W, isDue, vapid } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const O = 'https://barabu1245.github.io', kv = new Map();
const env = { APP_ORIGIN: O, VAPID_PRIVATE: JSON.stringify(await crypto.subtle.exportKey('jwk', pair.privateKey)), VAPID_PUBLIC: Buffer.from(await crypto.subtle.exportKey('raw', pair.publicKey)).toString('base64url'),
  SUBS: { put: async (k, v, o) => { assert.ok(JSON.stringify(o.metadata).length <= 1024); kv.set(k, o.metadata); }, delete: async k => kv.delete(k), list: async () => ({ keys: [...kv].map(([name, metadata]) => ({ name, metadata })), list_complete: true }) } };
const E1 = 'https://fcm.googleapis.com/fcm/send/abc', E2 = 'https://web.push.apple.com/xyz';
const post = (b, origin = O) => W.fetch(new Request('https://x.dev/', { method: 'POST', headers: { Origin: origin }, body: typeof b === 'string' ? b : JSON.stringify(b) }), env).then(r => r.status);
const base = { endpoint: E1, days: 0b0010101, at: '17:00', tz: 'Asia/Jerusalem', last: '' };
assert.equal(await post(base), 200); assert.equal(await post({ ...base, endpoint: E2, days: 127 }), 200); assert.equal(kv.size, 2);
for (const bad of [{ endpoint: 'http://fcm.googleapis.com/x' }, { endpoint: 'https://evil.com/fcm.googleapis.com' }, { endpoint: 'https://localhost/' }, { endpoint: 'https://fcm.googleapis.com:8080/x' }, { days: 0 }, { days: 200 }, { at: '25:00' }, { tz: 'Mars/One' }, { last: 'x' }]) assert.equal(await post({ ...base, ...bad }), 400, JSON.stringify(bad));
assert.equal(await post(base, 'https://evil.com'), 403); assert.equal(await post('{'), 400); assert.equal(await post('x'.repeat(3000)), 413);
// Winter (UTC+2) and summer time (UTC+3): always 17:00 in Israel. 2026-12-27 is a Sunday, 2026-07-05 too.
const m = { days: 1, at: 1020, tz: 'Asia/Jerusalem', last: '' }, T = Date.parse;
assert.ok(isDue(m, T('2026-12-27T15:00Z'))); assert.ok(!isDue(m, T('2026-12-27T15:05Z'))); assert.ok(!isDue(m, T('2026-12-27T14:55Z'))); assert.ok(!isDue(m, T('2026-12-28T15:00Z')));
assert.ok(isDue(m, T('2026-07-05T14:00Z'))); assert.ok(!isDue({ ...m, last: '2026-12-27' }, T('2026-12-27T15:00Z')));
let n = 0; for (let t = T('2026-12-27T00:00Z'); t < T('2026-12-28T00:00Z'); t += 300000) n += isDue({ ...m, at: 1023 }, t); assert.equal(n, 1, 'exactly once a day');
// The streak warning: Friday 2027-01-01, trained last week only.
const F = T('2027-01-01T15:00Z'); assert.ok(isDue({ ...m, last: '2026-12-22' }, F)); assert.ok(!isDue({ ...m, last: '2026-12-28' }, F)); assert.ok(!isDue({ ...m, last: '2026-12-01' }, F)); assert.ok(!isDue({ ...m, last: '2026-12-27' }, F));
// Sending: signature, headers, and dead addresses are dropped.
const calls = []; globalThis.fetch = async (u, o) => { calls.push([u, o]); return new Response(null, { status: u === E2 ? 410 : 201 }); };
await W.scheduled({ scheduledTime: T('2026-12-27T15:00Z') }, env);
assert.equal(calls.length, 2); assert.equal(kv.size, 1);
const [, t] = /t=([^,]+), k=/.exec(calls[0][1].headers.Authorization), [h, p, s] = t.split('.');
assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pair.publicKey, Buffer.from(s, 'base64url'), Buffer.from(`${h}.${p}`)));
assert.equal(JSON.parse(Buffer.from(p, 'base64url')).aud, 'https://fcm.googleapis.com');
assert.equal(await post({ endpoint: E1, off: true }), 200); assert.equal(kv.size, 0);
console.log('push server: all checks passed');
