import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'sound-sticker-api-'));
process.env.DATA_DIR = dataDir;
process.env.STUDIO_PASSWORD = 'secret';
process.env.WEB_DIST = path.join(dataDir, 'no-web');

const { createApp } = await import('../src/app.js');
const { SessionManager } = await import('../src/sessions.js');
const { StatsStore } = await import('../src/stats.js');
const pino = (await import('pino')).default;

const logger = pino({ level: 'silent' });
const io = { to: () => ({ emit() {} }) };
const sessions = new SessionManager({ io, logger, waLogger: logger });
const stats = new StatsStore(dataDir);
const app = createApp({ sessions, stats, logger });
const server = app.listen(0);
const base = `http://127.0.0.1:${server.address().port}`;
test.after(async () => {
  server.close();
  await sessions.shutdown();
  await fs.rm(dataDir, { recursive: true, force: true });
});

let cookies = '';
async function call(method, url, { body, header = true } = {}) {
  const headers = { cookie: cookies };
  if (header) headers['X-Local-Client'] = 'sound-sticker-web';
  if (body && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
  const res = await fetch(base + url, { method, headers, body: body instanceof FormData ? body : body && JSON.stringify(body) });
  const set = res.headers.getSetCookie();
  if (set.length) {
    const jar = Object.fromEntries(cookies.split('; ').filter(Boolean).map((c) => c.split(/=(.*)/s).slice(0, 2)));
    for (const c of set) {
      const [pair] = c.split(';');
      const [k, v] = pair.split(/=(.*)/s);
      jar[k] = v;
    }
    cookies = Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ');
  }
  return { status: res.status, json: await res.json() };
}

test('password gate', async () => {
  let r = await call('GET', '/api/session');
  assert.deepEqual(r.json, { authRequired: true, authenticated: false });
  assert.match(cookies, /ss_sid=/);

  r = await call('GET', '/api/status');
  assert.equal(r.status, 401);

  r = await call('POST', '/api/login', { body: { password: 'nope' } });
  assert.equal(r.status, 401);

  r = await call('POST', '/api/login', { body: { password: 'secret' }, header: false });
  assert.equal(r.status, 403, 'CSRF header required');

  r = await call('POST', '/api/login', { body: { password: 'secret' } });
  assert.equal(r.status, 200);
  r = await call('GET', '/api/session');
  assert.equal(r.json.authenticated, true);
});

test('status, visits and send validation', async () => {
  let r = await call('GET', '/api/status');
  assert.equal(r.json.state, 'disconnected');

  r = await call('POST', '/api/visit');
  assert.equal(r.json.visits, 1);

  r = await call('POST', '/api/send', { body: new FormData() });
  assert.equal(r.status, 400);

  const fd = new FormData();
  fd.append('phone', '919876543210');
  fd.append('video', new Blob([Buffer.from('x')], { type: 'video/mp4' }), 'clip.mp4');
  r = await call('POST', '/api/send', { body: fd });
  assert.equal(r.status, 409);
  assert.match(r.json.error, /Link your WhatsApp/);

  const bad = new FormData();
  bad.append('phone', '919876543210');
  bad.append('video', new Blob([Buffer.from('x')], { type: 'text/plain' }), 'notes.txt');
  r = await call('POST', '/api/send', { body: bad });
  assert.equal(r.status, 415);
});

test('feedback is attached to a recorded send', async () => {
  stats.recordSend({ sendId: 'abc', ok: true, ms: 10 });
  let r = await call('POST', '/api/feedback', { body: { sendId: 'abc', result: 'sound', device: 'android' } });
  assert.equal(r.status, 200);
  r = await call('POST', '/api/feedback', { body: { sendId: 'abc', result: 'great' } });
  assert.equal(r.status, 400);
  r = await call('GET', '/api/stats');
  assert.equal(r.json.feedback.sound, 1);
});

test('sessions are isolated per browser cookie', async () => {
  const mine = cookies;
  cookies = '';
  await call('GET', '/api/session');
  const otherSid = /ss_sid=([^;]+)/.exec(cookies)[1];
  const mySid = /ss_sid=([^;]+)/.exec(mine)[1];
  assert.notEqual(otherSid, mySid);
  cookies = mine;
});
