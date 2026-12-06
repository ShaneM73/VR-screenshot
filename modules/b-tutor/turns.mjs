// Lists the turns in a session log so you can choose one for panel B.
//   npm run turns -- --log path/to/session.jsonl
import path from 'node:path';
import { ROOT, loadConfig } from '../../lib/common.mjs';
import { readSession, formatCall, ACTIONS, shorten } from '../../lib/sessionLog.mjs';

const cfg = loadConfig('b');
const { sample, turns } = readSession(path.resolve(ROOT, String(cfg.b.log)));
if (sample) console.log('(this is the bundled SAMPLE dialogue, not a recorded session)\n');
for (const t of turns) {
  const acts = t.tools.filter((x) => x.ok && ACTIONS.has(x.name)).map(formatCall);
  console.log(`turn ${t.index}`);
  console.log(`  student: ${shorten(t.student, 90)}`);
  console.log(`  tutor:   ${shorten(t.tutor.join(' '), 140) || '(no reply recorded)'}`);
  console.log(`  actions: ${acts.join(', ') || '(none)'}\n`);
}
