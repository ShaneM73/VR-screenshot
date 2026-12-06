// Reads a VR-tutor session log (one JSON object per line, written by the tutor backend
// to server/logs/<session>.jsonl) and splits it into turns.
//
// A turn starts at each student message and holds everything up to the next one:
//   { index, student, tutor: [text...], tools: [{ name, args, before }] }
import fs from 'node:fs';

export function parseSession(text) {
  const entries = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    try { entries.push(JSON.parse(line)); } catch { /* skip a damaged line */ }
  }
  const sample = entries.some((e) => e.type === 'meta' && e.sample);
  const turns = [];
  let cur = null;
  for (const e of entries) {
    if (e.type === 'student_message') {
      cur = { index: turns.length + 1, student: String(e.text || '').trim(), tutor: [], tools: [] };
      turns.push(cur);
    } else if (!cur) {
      continue;
    } else if (e.type === 'tutor_message' && e.text && String(e.text).trim()) {
      cur.tutor.push(String(e.text).trim());
    } else if (e.type === 'tool_call' && e.name) {
      cur.tools.push({ name: e.name, args: e.args || {}, before: e.before || null, ok: !(e.result && e.result.ok === false) });
    }
  }
  return { sample, turns };
}

export function readSession(file) {
  if (!fs.existsSync(file)) throw new Error(`Session log not found: ${file}`);
  return parseSession(fs.readFileSync(file, 'utf8'));
}

/** which: a 1-based number, or "last" = the last turn in which the tutor both spoke and acted. */
export function pickTurn(turns, which = 'last') {
  if (!turns.length) throw new Error('The session log has no student messages.');
  if (which === 'last' || which === undefined) {
    const good = turns.filter((t) => t.tutor.length && t.tools.some((x) => x.ok && ACTIONS.has(x.name)));
    return good.at(-1) || turns.filter((t) => t.tutor.length).at(-1) || turns.at(-1);
  }
  const t = turns[Number(which) - 1];
  if (!t) throw new Error(`Turn ${which} does not exist. The log has ${turns.length} turns; run "npm run turns" to list them.`);
  return t;
}

/** Tools that visibly change the scene (reading the state or looking things up does not). */
export const ACTIONS = new Set(['set_mode', 'animate_t', 'load_preset', 'set_matrix', 'set_plane_count', 'set_plane',
  'highlight', 'show_label', 'focus_view', 'show_concept']);

/** Shorten to at most max characters, preferring to stop at the end of a sentence. */
export function shorten(text, max) {
  const t = text.replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const stop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('? '), cut.lastIndexOf('! '));
  if (stop > max * 0.5) return cut.slice(0, stop + 1);
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:]$/, '') + '…';
}

/** highlight {target:"v1"} -> highlight(v1) */
export function formatCall({ name, args }) {
  const vals = Object.entries(args || {})
    .filter(([k]) => k !== 'seconds')
    .map(([, v]) => (typeof v === 'string' ? (/^[\w.-]+$/.test(v) ? v : `"${v}"`) : Array.isArray(v) ? '[…]' : String(v)));
  return `${name}(${vals.join(', ')})`;
}
