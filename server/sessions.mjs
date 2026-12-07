// Reads the Claude Code sessions running on this machine: ~/.claude/sessions/<pid>.json says
// who is running and in what state, and the tail of each transcript gives the title, the last
// prompt and the last reply. Read only; nothing here writes under ~/.claude.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const TAIL = 2 * 1024 * 1024; // transcripts grow to hundreds of MB; the recent part is usually enough
const LOOK_BACK = 64 * 1024 * 1024; // how far back to look for the prompt of a long turn
const MAX_TEXT = 2000;
// Harness wrappers (commands, reminders, task notices) are not what the user typed.
const NOISE = ['<command-', '<local-command', '<system-reminder', '<task-notification', '<bash-', '[Request interrupted', 'Caveat:', 'This session is being continued'];

/** @typedef {{ title: string, prompt: string, reply: string }} Transcript */
// `offset` is where the next unread line starts, so a growing transcript is read once.
/** @type {Map<string, { mtimeMs: number, size: number, offset: number, info: Transcript }>} */
const cache = new Map();

// ponytail: a pid check only. A crashed session whose pid the OS gave to another process
// would still show; compare the process start time if that ever bites.
function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === 'EPERM';
  }
}

function readRange(fd, start, end) {
  const buf = Buffer.alloc(end - start);
  fs.readSync(fd, buf, 0, buf.length, start);
  return buf;
}

// Text the user typed: string content, or text blocks (tool results are not typed).
function typed(msg) {
  const c = msg?.content;
  if (typeof c === 'string') return c;
  if (Array.isArray(c)) return c.filter((b) => b?.type === 'text').map((b) => b.text ?? '').join(' ');
  return '';
}

// Folds transcript lines, oldest first, into `info`: later lines win.
function fold(info, text) {
  for (const line of text.split('\n')) {
    let j;
    try {
      j = JSON.parse(line);
    } catch {
      continue; // blank, or a fragment of a line cut at a chunk edge
    }
    const type = j?.type;
    if (type === 'ai-title' || type === 'custom-title' || type === 'summary') {
      info.title = j.customTitle || j.aiTitle || j.summary || info.title;
    }
    if (type === 'user' && !j.isSidechain) {
      // A task handed over by another session is this session's prompt as much as typed text is.
      const raw = j.origin?.kind === 'peer' ? j.origin.body : j.isMeta ? '' : typed(j.message);
      // Pasted text counts as typed; harness wrappers do not.
      const t = String(raw ?? '').replace(/<\/?pasted_content[^>]*>/g, '').replace(/\s+/g, ' ').trim();
      if (t && !NOISE.some((n) => t.startsWith(n))) info.prompt = t.slice(0, MAX_TEXT);
    }
    if (type === 'assistant' && !j.isSidechain && Array.isArray(j.message?.content)) {
      for (const b of j.message.content) {
        if (b?.type === 'text' && typeof b.text === 'string' && b.text.trim()) info.reply = b.text.trim().slice(0, MAX_TEXT);
      }
    }
  }
  return info;
}

const NL = 10;

/** @returns {Transcript} */
function parseTranscript(file) {
  let st;
  try {
    st = fs.statSync(file);
  } catch {
    return { title: '', prompt: '', reply: '' };
  }
  const hit = cache.get(file);
  if (hit && hit.mtimeMs === st.mtimeMs && hit.size === st.size) return hit.info;

  const fd = fs.openSync(file, 'r');
  try {
    // Appended to since the last poll: read only the new lines. Otherwise start from the tail.
    const grew = Boolean(hit) && st.size >= hit.offset;
    const info = grew ? { ...hit.info } : { title: '', prompt: '', reply: '' };
    const start = grew ? hit.offset : Math.max(0, st.size - TAIL);
    let buf = readRange(fd, start, st.size);
    let head = !grew && start > 0 ? buf.indexOf(NL) + 1 : 0; // a tail starts mid-line
    const end = buf.lastIndexOf(NL) + 1; // a line still being written waits for the next poll
    fold(info, buf.toString('utf8', head, end));

    // A long turn pushes the prompt that started it out of the tail: look further back, once.
    let edge = start + head;
    while (!grew && !info.prompt && edge > 0 && st.size - edge < LOOK_BACK) {
      const from = Math.max(0, edge - 2 * TAIL);
      buf = readRange(fd, from, edge);
      head = from > 0 ? buf.indexOf(NL) + 1 : 0;
      if (head >= buf.length) head = 0; // one line bigger than the chunk: skip it
      const older = fold({ title: '', prompt: '', reply: '' }, buf.toString('utf8', head));
      info.prompt = older.prompt;
      info.title ||= older.title;
      info.reply ||= older.reply;
      edge = from + head;
    }

    cache.set(file, { mtimeMs: st.mtimeMs, size: st.size, offset: start + end, info });
    return info;
  } finally {
    fs.closeSync(fd);
  }
}

function toMs(v) {
  const n = typeof v === 'string' ? Date.parse(v) : v;
  return Number.isFinite(n) ? n : 0;
}

// "/home/me/code/x" -> "~/code/x"; only a whole leading folder counts.
function shortHome(cwd) {
  const h = os.homedir();
  if (!h || !cwd.startsWith(h)) return cwd;
  const rest = cwd.slice(h.length);
  return rest === '' || rest[0] === '/' || rest[0] === '\\' ? `~${rest}` : cwd;
}

function readOrchFile(home) {
  try {
    return fs.readFileSync(path.join(home, 'orch-session'), 'utf8').trim();
  } catch {
    return '';
  }
}

/**
 * @param {{ home?: string, orchName?: string }} [opts]
 * @returns {import('../src/types').Session[]}
 */
export function readSessions({ home = path.join(os.homedir(), '.claude'), orchName = '' } = {}) {
  const dir = path.join(home, 'sessions');
  let files;
  try {
    files = fs.readdirSync(dir);
  } catch {
    files = [];
  }
  const seen = new Set();
  const out = [];
  for (const f of files) {
    if (!f.endsWith('.json')) continue;
    let s;
    try {
      s = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    } catch {
      continue; // half-written while the session updates it; the next poll gets it
    }
    if (s?.kind !== 'interactive' || !(s.pid > 0) || !alive(s.pid) || typeof s.sessionId !== 'string') continue;

    const cwd = typeof s.cwd === 'string' ? s.cwd : '';
    const file = path.join(home, 'projects', cwd.replace(/[^A-Za-z0-9]/g, '-'), `${s.sessionId}.jsonl`);
    seen.add(file);
    const { title, prompt, reply } = parseTranscript(file);

    const state = s.status === 'waiting' ? 'waiting' : s.status === 'busy' ? 'busy' : 'idle';
    out.push({
      id: s.sessionId,
      name: s.name || path.basename(cwd),
      title,
      cwd: shortHome(cwd),
      state,
      waitingFor: state === 'waiting' ? s.waitingFor || 'the user' : '',
      since: toMs(s.statusUpdatedAt) || toMs(s.updatedAt) || toMs(s.startedAt),
      startedAt: toMs(s.startedAt),
      prompt,
      reply,
      orch: false,
    });
  }

  out.sort((a, b) => a.startedAt - b.startedAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  // The name wins; the orch-session file is the fallback.
  const byName = orchName ? out.find((s) => s.name.toLowerCase() === orchName.toLowerCase()) : undefined;
  const orchId = readOrchFile(home);
  const orch = byName ?? (orchId ? out.find((s) => s.id === orchId) : undefined);
  if (orch) orch.orch = true;

  // Drop cache entries for transcripts of sessions that are gone.
  for (const k of cache.keys()) if (!seen.has(k)) cache.delete(k);
  return out;
}
