// Panel B: the scene-aware AI Tutor. Replays one turn from a recorded tutor session:
// restores the scene as it was, runs the tutor's recorded actions through the app's own
// validated tools (so the scene really changes), and shows the recorded exchange.
import path from 'node:path';
import { ROOT, loadConfig, launch, savePanel } from '../../lib/common.mjs';
import { openTutor, poseScene } from '../../lib/tutorPage.mjs';
import { applyTint, tint } from '../../lib/tint.mjs';
import { readSession, pickTurn, shorten, formatCall, ACTIONS } from '../../lib/sessionLog.mjs';

const css = (b, t) => `
  .vt-chat { left: 0 !important; right: 0 !important; bottom: 0 !important; width: auto !important; max-width: none !important;
             border-radius: 0 !important; border-width: 2px 0 0 0 !important; border-color: ${t.accent}66 !important;
             background: linear-gradient(180deg, rgba(${t.glass},0.72), rgba(${t.glass},0.9)) !important;
             backdrop-filter: blur(6px); font-family: "Segoe UI", Arial, sans-serif !important;
             --you: ${t.accent}; --tutor: ${t.ink || '#f4f7ff'}; --tool: ${t.tool || '#ffd98a'}; color: ${t.ink || '#f4f7ff'} !important; }
  .vt-chat > *:not(:nth-child(2)) { display: none !important; }
  .vt-chat > :nth-child(2) { height: auto !important; overflow: visible !important; padding: 9px 14px 11px !important;
             font-size: ${b.fontPx}px !important; line-height: 1.22 !important; }
  .vt-chat > :nth-child(2) > div { margin-bottom: 4px !important; }
  .vt-chat .fig-call { font-family: Consolas, "Courier New", monospace !important; font-size: ${b.fontPx - 3}px !important; }
`;

export async function capturePanelB(browser, cfg) {
  const b = cfg.b;
  const session = readSession(path.resolve(ROOT, String(b.log)));
  const turn = pickTurn(session.turns, b.turn);
  const { page, errors } = await openTutor(browser, cfg, {
    figure: 'b', sky: 'clear', bg: tint(b.backdrop).light ? 'light' : 'dark', voice: 'off', demo: 'speaking', labelscale: b.labelScale, linewidth: b.lineWidth, dash: (b.dash || []).join(','), dashsize: (b.dashSize || [0.16, 0.11]).join(','), pointscale: b.pointScale, pixelratio: b.pixelRatio,
  });
  const t = await applyTint(page, b.backdrop, { centre: '60% 25%', lighten: b.backdropLighten, horizon: b.horizon, clear: true });

  // 1. Restore the scene to how it was when the student spoke.
  const restoreFailures = await page.evaluate(async ({ turn }) => {
    const { bridge, api, controller } = window.vrTutor;
    const failed = [];
    const run = async (name, args) => { const r = await controller.callTool(name, args); if (r && r.ok === false) failed.push(`${name}: ${r.error}`); };
    const before = (turn.tools.find((x) => x.before) || {}).before;
    if (before) {
      if (typeof before.mode === 'number' && bridge.mode !== before.mode) await run('set_mode', { mode: before.mode });
      if (before.mode === 0 && before.preset) await run('load_preset', { name: before.preset });
      if (before.matrix && before.mode <= 2 && JSON.stringify(api.getState().matrix) !== JSON.stringify(before.matrix)) await run('set_matrix', { rows: before.matrix });
      if (before.mode === 4 && before.plane_count) await run('set_plane_count', { count: before.plane_count });
      if (typeof before.t === 'number' && before.mode !== 4) bridge.setT(before.t);
    }
    return failed;
  }, { turn });
  await poseScene(page, b);
  await page.evaluate(({ avatar }) => {
    const v = window.vrTutor;
    v.avatar.setHome(...avatar.position);
    v.avatar.group.scale.setScalar(avatar.scale);
  }, { avatar: b.avatar });

  // 2. Replay the tutor's recorded actions and let any animation it started run to the end.
  const replayFailures = await page.evaluate(async ({ turn }) => {
    const { api, controller } = window.vrTutor;
    const failed = [];
    for (const x of turn.tools) {
      if (!x.ok) continue;
      const args = { ...x.args };
      if (x.name === 'highlight' || x.name === 'show_label') args.seconds = 30; // stay visible for the capture
      const r = await controller.callTool(x.name, args);
      if (r && r.ok === false) failed.push(`${x.name}: ${r.error}`);
    }
    const start = performance.now();
    while (api.isAnimating() && performance.now() - start < 30000) await new Promise((r) => setTimeout(r, 100));
    return failed;
  }, { turn });
  const failures = [...restoreFailures, ...replayFailures];
  if (failures.length) console.warn(`  some recorded actions could not be replayed:\n    ${failures.join('\n    ')}`);
  await poseScene(page, b); // re-hide anything a rebuild brought back

  // The student's right hand: the app's hand model, posed for the picture with the index finger on a scene object.
  if (b.hand) {
    await page.evaluate((h) => {
      const v = window.vrTutor.bridge, spec = { ...h };
      const ref = v.refs[h.pointAt];
      if (ref) { v.root.updateMatrixWorld(true); spec.touch = ref.getWorldPosition(new v.THREE.Vector3()).toArray(); }
      v.poseHands({ right: spec });
    }, b.hand);
    await page.waitForTimeout(400);
  }

  // 3. Show the recorded exchange in the tutor box, sized for print.
  const actions = turn.tools.filter((x) => x.ok && ACTIONS.has(x.name)).map(formatCall);
  await page.addStyleTag({ content: css(b, t) });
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
