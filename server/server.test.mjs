import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { startServer } from './server.mjs';

const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'opisina-dist-'));
fs.writeFileSync(path.join(dist, 'index.html'), '<!doctype html><title>test page</title>');

function get(port, reqPath, headers = {}) {
  return new Promise((resolve, reject) => {
    http
      .get({ host: '127.0.0.1', port, path: reqPath, headers }, (res) => {
        let body = '';
        res.on('data', (c) => (body += c));
        res.on('end', () => resolve({ status: res.statusCode, body }));
      })
      .on('error', reject);
  });
}

const close = (server) => new Promise((resolve) => server.close(resolve));

test('serves the page, and refuses traversal and foreign hosts', async () => {
  const server = await startServer({ port: 0, demo: true, dist });
  const { port, address } = server.address();
  try {
    assert.equal(address, '127.0.0.1');
    const page = await get(port, '/');
    assert.equal(page.status, 200);
    assert.match(page.body, /test page/);
    assert.equal((await get(port, '/%2e%2e/package.json')).status, 404);
    assert.equal((await get(port, '/', { Host: 'evil.example' })).status, 403);
  } finally {
    await close(server);
  }
});

test('the events stream opens with the demo snapshot', async () => {
  const server = await startServer({ port: 0, demo: true, staff: 3, dist });
  const { port } = server.address();
  try {
    const first = await new Promise((resolve, reject) => {
      http
        .get({ host: '127.0.0.1', port, path: '/events' }, (res) => {
          let buf = '';
          res.on('data', (c) => {
            buf += c;
            const end = buf.indexOf('\n\n');
            if (end !== -1) {
              res.destroy(); // the stream never ends on its own
              resolve(buf.slice(0, end));
            }
          });
          res.on('error', () => {}); // destroyed on purpose
        })
        .on('error', reject);
    });
    assert.ok(first.startsWith('data: '));
    const msg = JSON.parse(first.slice('data: '.length));
    assert.equal(msg.demo, true);
    assert.equal(msg.staff, 3);
    assert.ok(msg.sessions.length > 0);
  } finally {
    await close(server);
  }
});
