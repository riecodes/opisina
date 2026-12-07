import { test } from 'node:test';
import assert from 'node:assert/strict';
import { demoSessions } from './demo.mjs';

const SESSION_KEYS = ['id', 'name', 'title', 'cwd', 'state', 'waitingFor', 'since', 'startedAt', 'prompt', 'reply', 'orch'];
const NOW = Date.UTC(2026, 5, 1);

test('demo sessions are the same for the same clock', () => {
  assert.deepEqual(demoSessions(NOW), demoSessions(NOW));
});

test('every demo session has the Session shape, one orch, and valid states', () => {
  const list = demoSessions(NOW);
  assert.ok(list.length > 0);
  for (const s of list) {
    assert.deepEqual(Object.keys(s).sort(), [...SESSION_KEYS].sort());
    assert.ok(['busy', 'idle', 'waiting'].includes(s.state), s.state);
    if (s.state !== 'waiting') assert.equal(s.waitingFor, '');
  }
  assert.equal(list.filter((s) => s.orch).length, 1);
});
