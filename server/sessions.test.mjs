import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { readSessions } from './sessions.mjs';

// Made-up homes only; the real ~/.claude is never read here.
function makeHome(withSessions = true) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'opisina-test-'));
  if (withSessions) fs.mkdirSync(path.join(home, 'sessions'));
  return home;
}

function writeSession(home, file, fields) {
  fs.writeFileSync(path.join(home, 'sessions', file), JSON.stringify(fields));
}

function writeTranscript(home, cwd, sessionId, lines) {
  const dir = path.join(home, 'projects', cwd.replace(/[^A-Za-z0-9]/g, '-'));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${sessionId}.jsonl`), lines.map((l) => JSON.stringify(l)).join('\n') + '\n');
}

const live = (over) => ({
  pid: process.pid,
  kind: 'interactive',
  status: 'idle',
  statusUpdatedAt: 1000,
  updatedAt: 900,
  startedAt: 500,
  ...over,
});

test('maps statuses to busy, waiting and idle', () => {
  const home = makeHome();
  const cwd = path.join(home, 'work', 'shop');
  writeSession(home, 'a.json', live({ sessionId: 'a', name: 'a', cwd, status: 'busy' }));
  writeSession(home, 'b.json', live({ sessionId: 'b', name: 'b', cwd, status: 'waiting', waitingFor: 'approve Bash' }));
  writeSession(home, 'c.json', live({ sessionId: 'c', name: 'c', cwd, status: 'shell' }));
  writeSession(home, 'd.json', live({ sessionId: 'd', name: 'd', cwd, status: 'weird' }));
  writeSession(home, 'e.json', live({ sessionId: 'e', name: 'e', cwd, status: 'waiting' }));
  const byId = Object.fromEntries(readSessions({ home }).map((s) => [s.id, s]));
  assert.equal(byId.a.state, 'busy');
  assert.equal(byId.a.since, 1000);
  assert.equal(byId.a.startedAt, 500);
  assert.equal(byId.b.state, 'waiting');
  assert.equal(byId.b.waitingFor, 'approve Bash');
  assert.equal(byId.c.state, 'idle');
  assert.equal(byId.d.state, 'idle');
  assert.equal(byId.d.waitingFor, '');
  assert.equal(byId.e.waitingFor, 'the user');
});

test('drops dead pids, non-interactive sessions and half-written files', async () => {
  const home = makeHome();
  const child = spawn(process.execPath, ['-e', '']);
  await new Promise((resolve) => child.on('exit', resolve));
  writeSession(home, 'dead.json', live({ pid: child.pid, sessionId: 'dead', name: 'dead', cwd: home }));
  writeSession(home, 'bg.json', live({ kind: 'background', sessionId: 'bg', name: 'bg', cwd: home }));
  fs.writeFileSync(path.join(home, 'sessions', 'half.json'), '{"pid":');
  fs.writeFileSync(path.join(home, 'sessions', 'x.key'), 'not json');
  writeSession(home, 'ok.json', live({ sessionId: 'ok', name: 'ok', cwd: home }));
  assert.deepEqual(readSessions({ home }).map((s) => s.id), ['ok']);
});

test('reads title, last typed prompt and last reply, skipping noise and tool results', () => {
  const home = makeHome();
  const cwd = path.join(home, 'work', 'shop');
  writeSession(home, 's.json', live({ sessionId: 'sid', name: 'shop', cwd }));
  writeTranscript(home, cwd, 'sid', [
    { type: 'ai-title', aiTitle: 'Fix tax rounding' },
    { type: 'user', message: { role: 'user', content: 'first prompt' } },
    { type: 'assistant', message: { content: [{ type: 'text', text: 'first reply' }] } },
    { type: 'user', message: { role: 'user', content: '<system-reminder>noise</system-reminder>' } },
    { type: 'user', message: { role: 'user', content: '<command-name>/clear</command-name>' } },
    { type: 'user', isMeta: true, message: { role: 'user', content: 'meta text' } },
    { type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'x', content: 'ok' }] } },
    { type: 'assistant', message: { content: [{ type: 'tool_use', id: 'x', name: 'Bash', input: {} }] } },
    { type: 'user', message: { role: 'user', content: 'last   typed\nprompt' } },
    { type: 'assistant', message: { content: [{ type: 'text', text: 'final reply' }] } },
  ]);
  const [s] = readSessions({ home });
  assert.equal(s.title, 'Fix tax rounding');
  assert.equal(s.prompt, 'last typed prompt');
  assert.equal(s.reply, 'final reply');
});

test('finds the prompt of a long turn, reads appended lines, and counts a handed-over task as a prompt', () => {
  const home = makeHome();
  const cwd = path.join(home, 'work', 'shop');
  writeSession(home, 's.json', live({ sessionId: 'sid', name: 'shop', cwd }));
  // 5 MB of tool results after the prompt: more than the tail that is read first.
  const toolResult = { type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'x', content: 'o'.repeat(100_000) }] } };
  writeTranscript(home, cwd, 'sid', [
    { type: 'user', message: { role: 'user', content: 'the prompt far back' } },
    ...Array.from({ length: 50 }, () => toolResult),
    { type: 'assistant', message: { content: [{ type: 'text', text: 'still working' }] } },
  ]);
  let [s] = readSessions({ home });
  assert.equal(s.prompt, 'the prompt far back');
  assert.equal(s.reply, 'still working');

  const file = path.join(home, 'projects', cwd.replace(/[^A-Za-z0-9]/g, '-'), 'sid.jsonl');
  const append = (line) => fs.appendFileSync(file, JSON.stringify(line) + '\n');
  append({ type: 'assistant', message: { content: [{ type: 'text', text: 'done' }] } });
  [s] = readSessions({ home });
  assert.equal(s.prompt, 'the prompt far back'); // kept from the first read
  assert.equal(s.reply, 'done');

  append({ type: 'user', isMeta: true, origin: { kind: 'peer', body: 'Handoff: fix the footer' }, message: { role: 'user', content: 'wrapped' } });
  [s] = readSessions({ home });
  assert.equal(s.prompt, 'Handoff: fix the footer');
});

test('caps prompt and reply at 2000 characters', () => {
  const home = makeHome();
  const cwd = path.join(home, 'work', 'shop');
  writeSession(home, 's.json', live({ sessionId: 'sid', name: 'shop', cwd }));
  writeTranscript(home, cwd, 'sid', [
    { type: 'user', message: { role: 'user', content: 'p'.repeat(3000) } },
    { type: 'assistant', message: { content: [{ type: 'text', text: 'r'.repeat(3000) }] } },
  ]);
  const [s] = readSessions({ home });
  assert.equal(s.prompt.length, 2000);
  assert.equal(s.reply.length, 2000);
});

test('shortens the home folder in cwd to ~', () => {
  const home = makeHome();
  writeSession(home, 's.json', live({ sessionId: 'sid', name: 'x', cwd: path.join(os.homedir(), 'code', 'shop') }));
  const [s] = readSessions({ home });
  assert.equal(s.cwd, path.join('~', 'code', 'shop'));
  assert.equal(s.prompt, '');
  assert.equal(s.reply, '');
  assert.equal(s.title, '');
});

test('marks the orch by the orch-session file, or by name when orchName is given', () => {
  const home = makeHome();
  writeSession(home, 'a.json', live({ sessionId: 'a', name: 'alpha', cwd: home }));
  writeSession(home, 'b.json', live({ sessionId: 'b', name: 'Beta', cwd: home }));
  fs.writeFileSync(path.join(home, 'orch-session'), 'a\n');
  const orchIds = (opts) => readSessions({ home, ...opts }).filter((s) => s.orch).map((s) => s.id);
  assert.deepEqual(orchIds({}), ['a']);
  assert.deepEqual(orchIds({ orchName: 'beta' }), ['b']);
});

test('returns an empty list when there is no sessions folder', () => {
  assert.deepEqual(readSessions({ home: makeHome(false) }), []);
});
