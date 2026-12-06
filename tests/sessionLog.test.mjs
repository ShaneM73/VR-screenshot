import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseSession, pickTurn, shorten, formatCall } from '../lib/sessionLog.mjs';
import { ROOT } from '../lib/common.mjs';

const line = (o) => JSON.stringify(o);
const log = [
  line({ type: 'event', event: 'student_scrubbed_t' }),
  line({ type: 'student_message', text: ' hello ' }),
  line({ type: 'tutor_message', text: 'Hi. What would you like to explore?' }),
  line({ type: 'student_message', text: 'show me PCA' }),
  line({ type: 'tool_call', name: 'get_state', args: {}, result: { ok: true }, before: { mode: 0, t: 1 } }),
  line({ type: 'tool_call', name: 'set_mode', args: { mode: 3 }, result: { ok: true }, before: { mode: 0, t: 1 } }),
  line({ type: 'tool_call', name: 'highlight', args: { target: 'plane9' }, result: { ok: false, error: 'nope' }, before: { mode: 3 } }),
  '{ this line is damaged',
  line({ type: 'tutor_message', text: '' }),
  line({ type: 'tutor_message', text: 'Here is the point cloud.', voice: true }),
  line({ type: 'student_message', text: 'thanks' }),
  line({ type: 'tutor_message', text: 'You are welcome.' }),
].join('\r\n');

test('a log is split into turns; damaged lines and empty replies are skipped', () => {
  const { sample, turns } = parseSession(log);
  assert.equal(sample, false);
  assert.equal(turns.length, 3);
  assert.equal(turns[0].student, 'hello');
  assert.deepEqual(turns[1].tutor, ['Here is the point cloud.']);
  assert.deepEqual(turns[1].tools.map((t) => [t.name, t.ok]), [['get_state', true], ['set_mode', true], ['highlight', false]]);
  assert.deepEqual(turns[1].tools[1].before, { mode: 0, t: 1 });
});

test('"last" picks the last turn where the tutor spoke and acted; numbers pick exactly', () => {
  const { turns } = parseSession(log);
  assert.equal(pickTurn(turns, 'last').index, 2);
  assert.equal(pickTurn(turns, 3).index, 3);
  assert.throws(() => pickTurn(turns, 9), /Turn 9 does not exist/);
  assert.throws(() => pickTurn([], 'last'), /no student messages/);
});

test('long replies stop at a sentence end when they can, otherwise at a word with an ellipsis', () => {
  const t = 'Watch the blue arrow. It grows the most. That is the direction this matrix stretches hardest of all.';
  assert.equal(shorten(t, 200), t);
  assert.equal(shorten(t, 50), 'Watch the blue arrow. It grows the most.');
  assert.equal(shorten('one two three four five six seven eight nine ten', 20), 'one two three four…');
});

test('tool calls are shown compactly', () => {
  assert.equal(formatCall({ name: 'highlight', args: { target: 'v1', seconds: 6 } }), 'highlight(v1)');
  assert.equal(formatCall({ name: 'show_label', args: { text: 'stretched most', anchor: 'v1' } }), 'show_label("stretched most", v1)');
  assert.equal(formatCall({ name: 'set_matrix', args: { rows: [[1, 0], [0, 1]] } }), 'set_matrix([…])');
  assert.equal(formatCall({ name: 'get_state', args: {} }), 'get_state()');
});

test('the bundled dialogue is flagged as a sample', () => {
  const { sample, turns } = parseSession(fs.readFileSync(path.join(ROOT, 'sessions', 'sample-session.jsonl'), 'utf8'));
  assert.equal(sample, true);
  assert.equal(turns.length, 1);
});
