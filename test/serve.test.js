import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createStaticServer } from '../tools/serve.mjs';

let base;
let rootDir;
let server;
let port;

function rawGet(requestPath) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: requestPath, method: 'GET' }, (res) => {
      let body = '';
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => resolve({ status: res.statusCode, type: res.headers['content-type'], body }));
    });
    req.on('error', reject);
    req.end();
  });
}

before(async () => {
  base = fs.mkdtempSync(path.join(os.tmpdir(), 'pot-serve-'));
  rootDir = path.join(base, 'site');
  fs.mkdirSync(rootDir);
  fs.writeFileSync(path.join(rootDir, 'index.html'), '<h1>hi</h1>');
  fs.writeFileSync(path.join(rootDir, 'app.js'), 'export const x = 1;');
  fs.writeFileSync(path.join(base, 'secret.txt'), 'top secret');
  server = createStaticServer(rootDir);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  port = server.address().port;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  fs.rmSync(base, { recursive: true, force: true });
});

test('serves index.html with 200 and html content type', async () => {
  const res = await rawGet('/index.html');
  assert.equal(res.status, 200);
  assert.match(res.type, /text\/html/);
  assert.equal(res.body, '<h1>hi</h1>');
});

test('serves / as index.html', async () => {
  const res = await rawGet('/');
  assert.equal(res.status, 200);
  assert.equal(res.body, '<h1>hi</h1>');
});

test('serves js files with a javascript content type', async () => {
  const res = await rawGet('/app.js');
  assert.equal(res.status, 200);
  assert.match(res.type, /javascript/);
});

test('returns 404 for a missing file', async () => {
  const res = await rawGet('/nope.html');
  assert.equal(res.status, 404);
});

test('blocks path traversal outside the root', async () => {
  const res = await rawGet('/../secret.txt');
  assert.ok(res.status === 403 || res.status === 404, `status was ${res.status}`);
  assert.doesNotMatch(res.body, /top secret/);
});
