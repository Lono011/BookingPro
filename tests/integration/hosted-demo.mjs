import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';

// Simulates the public runtime policy with an isolated DB. No real DNS/TLS is used.
const dir = await mkdtemp(join(tmpdir(), 'bookingpro-hosted-'));
const port = process.env.HOSTED_DEMO_TEST_PORT || '3111';
const base = `http://127.0.0.1:${port}`;
const origin = 'https://booking.example.test';
const password = randomBytes(24).toString('base64url');
const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', port], { stdio: 'inherit', env: { ...process.env,
  NODE_ENV: 'production', APP_URL: origin, BOOKINGPRO_MODE: 'local', BOOKINGPRO_PORTFOLIO_DEMO: '1', BOOKINGPRO_TRUST_PROXY: '0', BOOKINGPRO_DB_FILE: join(dir, 'demo.sqlite'), BOOKINGPRO_EMPTY_DEMO: '1', LOCAL_ADMIN_EMAIL: 'test@bookingpro.test', LOCAL_ADMIN_PASSWORD: password, LOCAL_SESSION_SECRET: randomBytes(32).toString('hex'), NEXT_PUBLIC_SUPABASE_URL: '', NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: '', NEXT_PUBLIC_SUPABASE_ANON_KEY: '', SUPABASE_SECRET_KEY: '', SUPABASE_SERVICE_ROLE_KEY: '', TELEGRAM_BOT_TOKEN: '', TELEGRAM_BOT_USERNAME: '',
} });
const exit = new Promise(resolve => server.once('exit', resolve));
const post = (path, data, headers = {}) => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin, ...headers }, body: JSON.stringify(data) });
try {
  let ready = false;
  for (let i=0; i<60 && !ready; i++) {
    try { ready = (await fetch(base + '/api/health')).ok; } catch { /* wait */ }
    if (!ready) await new Promise(resolve => setTimeout(resolve, 500));
  }
  assert(ready, 'Demo server did not start');
  const catalog = await (await fetch(base + '/api/public/business')).json();
  assert.equal(catalog.mode, 'demo');
  const serviceId = catalog.services[0].id;
  let slot, date;
  for (let day=1; day<8 && !slot; day++) {
    date = new Date(Date.now() + day*86400000).toISOString().slice(0,10);
    const slots = await (await fetch(base + '/api/public/availability?' + new URLSearchParams({serviceId, staffId:'any', date}))).json();
    slot = slots.slots?.[0];
  }
  assert(slot);
  const input = { serviceId, staffId: slot.staffId, date, time: slot.time, startsAt: slot.startsAt, name: 'DO_NOT_STORE', note: 'DO_NOT_STORE_NOTE', consent: true };
  assert.equal((await post('/api/public/bookings', {...input, phone: '+79991234567'})).status, 400);
  const created = await post('/api/public/bookings', {...input, phone: '+70000000001'});
  assert.equal(created.status, 201);
  const receipt = await created.json();
  assert(!('phone' in receipt.booking));
  assert(!('linkToken' in receipt));
  const login = await post('/api/admin/login', {email:'test@bookingpro.test', password});
  assert.equal(login.status, 200);
  const cookie = login.headers.get('set-cookie');
  assert(cookie?.includes('Secure') && cookie.includes('HttpOnly'));
  const admin = await (await fetch(base + '/api/admin/data', {headers:{Cookie:cookie.split(';')[0]}})).json();
  const booking = admin.bookings.find(item => item.id === receipt.booking.id);
  assert.equal(booking.customerName, 'Демо-клиент');
  assert.equal(booking.note, '');
  assert.equal(booking.phone, '+70000000001');
  assert.equal((await fetch(base + '/api/admin/data')).status, 401);
  console.log('Hosted demo policy smoke: passed (fake contact enforcement, sanitized storage, Secure cookie, auth and minimized receipt).');
} finally {
  server.kill();
  await exit;
  await rm(dir, {recursive:true, force:true});
}
