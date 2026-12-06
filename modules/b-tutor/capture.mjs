// Panel B: the scene-aware AI Tutor. Replays one turn from a recorded tutor session:
// restores the scene as it was, runs the tutor's recorded actions through the app's own
// validated tools, and shows the recorded exchange.
import path from 'node:path';
import { ROOT, loadConfig, launch, savePanel } from '../../lib/common.mjs';
import { openTutor, poseScene } from '../../lib/tutorPage.mjs';
import { readSession, pickTurn, shorten, formatCall, ACTIONS } from '../../lib/sessionLog.mjs';
import { arrowTips, drawCallouts, ink } from '../../lib/callouts.mjs';

const pretty = (name) => name.replace(/^([a-z]+)(\d)$/, (_, w, d) => w + '\u2080\u2081\u2082\u2083\u2084\u2085\u2086'[d]);

const css = (b) => `
  .vt-chat { left: 0 !important; right: 0 !important; bottom: 0 !important; width: auto !important; max-width: none !important;
             border-radius: 0 !important; border-width: 2px 0 0 0 !important; font-family: "Segoe UI", Arial, sans-serif !important; }
  .vt-chat > *:not(:nth-child(2)) { display: none !important; }
  .vt-chat > :nth-child(2) { height: auto !important; overflow: visible !important; padding: 8px 14px 10px !important;
             font-size: ${b.fontPx}px !important; line-height: 1.22 !important; }
  .vt-chat > :nth-child(2) > div { margin-bottom: 4px !important; }
  .vt-chat .fig-call { font-family: Consolas, "Courier New", monospace !important; font-size: ${b.fontPx - 3}px !important; }
`;

export async function capturePanelB(browser, cfg) {
  const b = cfg.b;
  const session = readSession(path.resolve(ROOT, String(b.log)));
  const turn = pickTurn(session.turns, b.turn);
  const { page, errors } = await openTutor(browser, cfg, {
    figure: 'b', voice: 'off', demo: 'speaking', labels: 'off', linewidth: b.lineWidth, pointscale: b.pointScale,
  });

  // 1. Restore the scene to how it was when the student spoke, then replay the tutor's actions.
  const failures = await page.evaluate(async ({ turn }) => {
    const { bridge, api, controller } = window.vrTutor;
    const failed = [];
    const run = async (name, args) => { const r = await controller.callTool(name, args); if (r && r.ok === false) failed.push(`${name}: ${r.error}`); };
    const before = (turn.tools.find((t) => t.before) || {}).before;
    if (before) {
      if (typeof before.mode === 'number' && bridge.mode !== before.mode) await run('set_mode', { mode: before.mode });
      if (before.mode === 0 && before.preset) await run('load_preset', { name: before.preset });
      if (before.matrix && before.mode <= 2 && JSON.stringify(api.getState().matrix) !== JSON.stringify(before.matrix)) await run('set_matrix', { rows: before.matrix });
      if (before.mode === 4 && before.plane_count) await run('set_plane_count', { count: before.plane_count });
      if (typeof before.t === 'number' && before.mode !== 4) bridge.setT(before.t);
    }
    for (const t of turn.tools) {
      if (!t.ok) continue;
      const args = { ...t.args };
      if (t.name === 'highlight' || t.name === 'show_label') args.seconds = 30; // stay visible for the capture
      await run(t.name, args);
    }
    const start = performance.now();
    while (api.isAnimating() && performance.now() - start < 20000) await new Promise((r) => setTimeout(r, 100));
    return failed;
  }, { turn });
  if (failures.length) console.warn(`  some recorded actions could not be replayed:\n    ${failures.join('\n    ')}`);

  // 2. Pose the scene and the character for the panel.
  await poseScene(page, { ...b, preset: undefined, t: undefined });
  await page.evaluate(({ avatar }) => {
    const v = window.vrTutor;
    v.avatar.setHome(...avatar.position);
    v.avatar.group.scale.setScalar(avatar.scale);
  }, { avatar: b.avatar });

  // 3. Call out whatever the tutor highlighted, using the tutor's own label text where it set one.
  const labelText = Object.fromEntries(turn.tools.filter((t) => t.ok && t.name === 'show_label').map((t) => [t.args.anchor, t.args.text]));
  const highlighted = await page.evaluate(() => window.vrTutor.annotations.list());
  if (highlighted.length) {
    const { tips } = await arrowTips(page, highlighted);
    const { cssWidth: W } = cfg.panel;
    const items = Object.entries(tips).map(([name, tip]) => {
      // put the label just below the element so it does not cover it
      const at = [Math.min(W - 110, Math.max(110, tip.xy[0] + 10)), tip.xy[1] + b.calloutDrop];
      const text = labelText[name] ? `${pretty(name)}: ${labelText[name]}` : `${pretty(name)} highlighted`;
      return { tip: tip.xy, at, color: ink(tip.color), html: text, ring: 16 };
    });
    await drawCallouts(page, items, { fontPx: b.fontPx - 2 });
  }

  // 4. Show the recorded exchange in the tutor box, sized for print.
  const actions = turn.tools.filter((t) => t.ok && ACTIONS.has(t.name)).map(formatCall);
  await page.addStyleTag({ content: css(b) });
  await page.evaluate(({ student, tutor, actions }) => {
    const out = document.querySelector('.vt-chat > :nth-child(2)');
    out.innerHTML = '';
    const { chat } = window.vrTutor;
    chat.line('Student:', student, 'var(--you)');
    if (actions.length) chat.line('▸', actions.join('  ·  '), 'var(--tool)').classList.add('fig-call');
    chat.line('Tutor:', tutor, 'var(--tutor)');
  }, { student: shorten(turn.student, b.maxStudentChars), tutor: shorten(turn.tutor.join(' '), b.maxChars), actions });
  await page.waitForTimeout(600);

  console.log(`panel B: turn ${turn.index} of ${session.turns.length}${session.sample ? '  (SAMPLE dialogue, not a recorded session)' : ''}`);
  const file = await savePanel(page, 'b', errors);
  return { file, sample: session.sample };
}

if (process.argv[1] && /b-tutor[\\/]capture\.mjs$/.test(process.argv[1])) {
  const cfg = loadConfig('b');
  const browser = await launch();
  try { await capturePanelB(browser, cfg); } finally { await browser.close(); }
}
