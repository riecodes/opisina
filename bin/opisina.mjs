#!/usr/bin/env node
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { startServer } from '../server/server.mjs';
import { readSessions } from '../server/sessions.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const HELP = `opisina: a live 3D office for your Claude Code sessions

Usage: opisina [options]

Options:
  --demo          show made-up sessions instead of your own
  --port <n>      port to listen on (default 4310, or any free port if it is taken)
  --orch <name>   the session that is the orchestrator
  --staff <n>     idle staff at the free desks, at most n (default 8, 0 for none)
  --no-open       do not open the browser
  -h, --help      show this help
  -v, --version   show the version`;

function fail(msg) {
  console.error(`opisina: ${msg}`);
  console.error(HELP);
  process.exit(1);
}

let values;
try {
  ({ values } = parseArgs({
    options: {
      demo: { type: 'boolean' },
      port: { type: 'string' },
      'no-open': { type: 'boolean' },
      orch: { type: 'string' },
      staff: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
      version: { type: 'boolean', short: 'v' },
    },
    allowPositionals: false,
  }));
} catch (err) {
  fail(err.message);
}

if (values.help) {
  console.log(HELP);
  process.exit(0);
}
if (values.version) {
  console.log(JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version);
  process.exit(0);
}

let port;
if (values.port !== undefined) {
  if (!/^\d+$/.test(values.port) || Number(values.port) > 65535) fail(`--port must be a number from 0 to 65535, got "${values.port}"`);
  port = Number(values.port);
}
if (values.staff !== undefined && !/^\d{1,3}$/.test(values.staff)) fail(`--staff must be a number from 0 to 999, got "${values.staff}"`);
const staff = values.staff === undefined ? undefined : Number(values.staff);

const dist = path.join(ROOT, 'dist');
if (!fs.existsSync(path.join(dist, 'index.html'))) {
  console.error('opisina: the page is not built. Run `npm run build` first.');
  process.exit(1);
}

const demo = Boolean(values.demo);
let server;
try {
  server = await startServer({ port, demo, staff, orchName: values.orch, dist });
} catch (err) {
  console.error(`opisina: ${err.message}${port !== undefined ? '. Try another with --port.' : ''}`);
  process.exit(1);
}

const url = `http://localhost:${server.address().port}`;
if (demo) {
  console.log(`opisina: ${url} (demo)`);
} else {
  const count = readSessions({ orchName: values.orch }).length;
  console.log(`opisina: ${url} (${count} ${count === 1 ? 'session' : 'sessions'})`);
  if (!fs.existsSync(path.join(os.homedir(), '.claude', 'sessions'))) {
    console.log('No Claude Code sessions found in ~/.claude yet. Try --demo to see the office with made-up sessions.');
  }
}

if (!values['no-open']) openBrowser(url);

// Never crashes the CLI: opening a browser is a nicety.
function openBrowser(target) {
  const win = process.platform === 'win32';
  const [cmd, args] =
    process.platform === 'darwin' ? ['open', [target]] : win ? ['cmd', ['/c', `start "" ${target}`]] : ['xdg-open', [target]];
  try {
    const child = spawn(cmd, args, { detached: true, stdio: 'ignore', windowsVerbatimArguments: win });
    child.on('error', () => {});
    child.unref();
  } catch {}
}
