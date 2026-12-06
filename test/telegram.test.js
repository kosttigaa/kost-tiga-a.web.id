import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import { test } from 'node:test';
import { createServer } from '../server.js';
import { notifyRegistration } from '../dashboard/server/telegram.js';

const root = path.resolve(import.meta.dirname, '..');
const fakeKtp = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

test('admin manages recipients and registration sends only non-sensitive details', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'kost-telegram-'));
  const dbPath = path.join(dir, 'kost.db');
  const portServer = createHttpServer();
  await new Promise((resolve) => portServer.listen(0, '127.0.0.1', resolve));
  const port = portServer.address().port;
  await new Promise((resolve) => portServer.close(resolve));

  const backend = spawn(process.execPath, [path.join(root, 'dashboard', 'server', 'server.js')], {
    cwd: root,
    env: {
      ...process.env, HOST: '127.0.0.1', PORT: String(port), DB_PATH: dbPath,
      ADMIN_PASSWORD: 'test-admin', PENJAGA_PASSWORD: 'test-guard', SESSION_SECRET: 'test-secret',
      MIKROTIK_ATHAYA_USER: '', MIKROTIK_ALYA_USER: '',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  backend.stdout.on('data', (data) => { output += data; });
  backend.stderr.on('data', (data) => { output += data; });
  const base = `http://127.0.0.1:${port}/api`;
  const calls = [];
  const mock = createHttpServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = JSON.parse(Buffer.concat(chunks).toString());
    calls.push({ path: req.url, body });
    const ok = body.chat_id !== '67890';
    res.writeHead(ok ? 200 : 403, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(ok ? { ok: true, result: { message_id: 1 } } : { ok: false }));
  });
  let website;

  try {
    await new Promise((resolve, reject) => {
      const deadline = setTimeout(() => reject(new Error(`Backend did not start: ${output}`)), 10000);
      const check = () => {
        if (output.includes('API berjalan')) {
          clearTimeout(deadline);
          resolve();
        } else if (backend.exitCode !== null) {
          clearTimeout(deadline);
          reject(new Error(`Backend exited: ${output}`));
        } else setTimeout(check, 50);
      };
      check();
    });
    const login = async (username, password) => {
      const response = await fetch(`${base}/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password }) });
      assert.equal(response.status, 200);
      return (await response.json()).token;
    };
    const admin = await login('admin', 'test-admin');
    const guard = await login('penjaga', 'test-guard');
    const request = (method, token, body, suffix = '') => fetch(`${base}/telegram-recipients${suffix}`, {
      method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), 'Content-Type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });

    assert.equal((await request('GET')).status, 401);
    assert.equal((await request('POST', guard, { name: 'Guard', chatId: '123' })).status, 403);
    assert.equal((await request('POST', admin, { name: 'Invalid', chatId: '@username' })).status, 400);
    assert.equal((await request('POST', admin, { name: 'Test A', chatId: '12345' })).status, 201);
    assert.equal((await request('POST', admin, { name: 'Test B', chatId: '67890' })).status, 201);
    assert.equal((await request('POST', admin, { name: 'Duplicate', chatId: '12345' })).status, 409);

    await new Promise((resolve) => mock.listen(0, '127.0.0.1', resolve));
    const apiBase = `http://127.0.0.1:${mock.address().port}`;
    let delivery;
    website = createServer({
      dataDir: dir, dbPath,
      sendRegistrationNotification: (registration) => {
        delivery = notifyRegistration({ dbPath, token: 'test-token', apiBase, registration });
        return delivery;
      },
    });
    await new Promise((resolve) => website.listen(0, '127.0.0.1', resolve));
    const websiteUrl = `http://127.0.0.1:${website.address().port}`;
    const submit = (body) => fetch(`${websiteUrl}/daftar`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    assert.equal((await submit({ fullName: 'Test' })).status, 400);
    assert.equal(calls.length, 0);
    const response = await submit({
      kost: 'Alya', fullName: 'Test Person', nik: '1234567890123456', address: 'Test address',
      phone: '08123456789', guardianName: 'Test Guardian', guardianPhone: '08123456789',
      ktpImage: fakeKtp, agreement: true,
    });
    assert.equal(response.status, 200);
    const result = await response.json();
    await delivery;
    assert.match(await readFile(path.join(dir, 'registrations.jsonl'), 'utf8'), new RegExp(result.id));
    assert.equal(calls.length, 2);
    assert.deepEqual(calls.map((call) => call.body.chat_id).sort(), ['12345', '67890']);
    for (const call of calls) {
      assert.equal(call.path, '/bottest-token/sendMessage');
      assert.match(call.body.text, /Kost Putri: Alya/);
      assert.match(call.body.text, new RegExp(result.id));
      assert.doesNotMatch(call.body.text, /Test Person|1234567890123456|08123456789|Test address/);
    }

    assert.equal((await request('DELETE', admin, undefined, '/12345')).status, 200);
    assert.equal((await request('DELETE', admin, undefined, '/12345')).status, 404);
    assert.deepEqual((await (await request('GET', admin)).json()).recipients, [{ chatId: '67890', name: 'Test B' }]);
  } finally {
    if (website) {
      await new Promise((resolve) => website.close(resolve));
      await website.flushAccessLogs();
    }
    if (mock.listening) await new Promise((resolve) => mock.close(resolve));
    if (backend.exitCode === null) {
      backend.kill();
      await once(backend, 'exit');
    }
    await rm(dir, { recursive: true, force: true });
  }
});

test('Telegram failures do not reject notification delivery', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'kost-telegram-failure-'));
  const dbPath = path.join(dir, 'kost.db');
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(dbPath);
  db.exec("CREATE TABLE telegram_recipients (chat_id TEXT PRIMARY KEY, name TEXT); INSERT INTO telegram_recipients VALUES ('12345', 'Test')");
  db.close();
  const mock = createHttpServer((_req, res) => {
    res.writeHead(403, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: false }));
  });
  await new Promise((resolve) => mock.listen(0, '127.0.0.1', resolve));
  try {
    await notifyRegistration({
      dbPath, token: 'test-token', apiBase: `http://127.0.0.1:${mock.address().port}`,
      registration: { id: 'reg_test', kost: 'Kost Putri: Alya' },
    });
  } finally {
    await new Promise((resolve) => mock.close(resolve));
    await rm(dir, { recursive: true, force: true });
  }
});
