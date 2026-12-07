// Local server: serves the built page and pushes the office over SSE, one snapshot per change.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readSessions } from './sessions.mjs';
import { demoSessions } from './demo.mjs';

const DEFAULT_PORT = 4310;
const HERE = path.dirname(fileURLToPath(import.meta.url));
// Transcripts are private: only the local machine's own names may reach the server (DNS rebinding).
const HOST_OK = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
};

function text(res, status, msg) {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(msg);
}

/**
 * Resolves to the listening server. With no `port`, it tries 4310 and then any free port.
 * With an explicit `port`, it listens there or rejects.
 * `staff` is how many free desks idle staff may take; the page draws them.
 * @param {{ port?: number, demo?: boolean, staff?: number, home?: string, orchName?: string, dist?: string }} [opts]
 * @returns {Promise<http.Server>}
 */
export function startServer({ port, demo = false, staff = 8, home, orchName, dist = path.join(HERE, '..', 'dist') } = {}) {
  const root = path.resolve(dist);
  const clients = new Set();
  let timer = null;
  let last = '';
  let ticks = 0;

  const payload = () => JSON.stringify({ demo, staff, sessions: demo ? demoSessions(Date.now()) : readSessions({ home, orchName }) });
  const sendAll = (chunk) => {
    for (const res of clients) res.write(chunk);
  };

  // Runs only while a client is connected.
  function tick() {
    if (++ticks % 25 === 0) sendAll(': ping\n\n'); // keeps proxies and browsers from timing out
    const json = payload();
    if (json !== last) {
      last = json;
      sendAll(`data: ${json}\n\n`);
    }
  }

  function events(res) {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
    const json = payload();
    res.write(`data: ${json}\n\n`);
    // With others already connected, leave `last` alone: the next tick still owes them this change.
    if (clients.size === 0) last = json;
    clients.add(res);
    if (!timer) timer = setInterval(tick, 1000);
    res.on('close', () => {
      clients.delete(res);
      if (clients.size === 0) {
        clearInterval(timer);
        timer = null;
      }
    });
  }

  function file(req, res, pathname) {
    let rel;
    try {
      rel = decodeURIComponent(pathname);
    } catch {
      return text(res, 404, 'Not found');
    }
    if (rel === '/') rel = '/index.html';
    const abs = path.join(root, rel);
    if (rel.includes('\0') || !abs.startsWith(root + path.sep)) return text(res, 404, 'Not found');
    fs.stat(abs, (err, st) => {
      if (err || !st.isFile()) return text(res, 404, 'Not found');
      res.writeHead(200, {
        'Content-Type': TYPES[path.extname(abs).toLowerCase()] || 'application/octet-stream',
        'Content-Length': st.size,
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
      });
      if (req.method === 'HEAD') return res.end();
      fs.createReadStream(abs).on('error', () => res.destroy()).pipe(res);
    });
  }

  const server = http.createServer((req, res) => {
    if (!HOST_OK.test(req.headers.host || '')) return text(res, 403, 'Forbidden');
    if (req.method !== 'GET' && req.method !== 'HEAD') return text(res, 404, 'Not found');
    const pathname = req.url.split('?')[0];
    if (pathname === '/events' && req.method === 'GET') return events(res);
    return file(req, res, pathname);
  });

  const listen = (p) =>
    new Promise((ok, fail) => {
      const onError = (err) => fail(err);
      server.once('error', onError);
      server.listen(p, '127.0.0.1', () => {
        server.off('error', onError);
        ok();
      });
    });

  return (async () => {
    if (port === undefined) {
      try {
        await listen(DEFAULT_PORT);
      } catch (e) {
        if (e.code !== 'EADDRINUSE') throw e;
        await listen(0);
      }
    } else {
      try {
        await listen(port);
      } catch (e) {
        if (e.code === 'EADDRINUSE') throw new Error(`port ${port} is already in use`);
        throw e;
      }
    }
    return server;
  })();
}
