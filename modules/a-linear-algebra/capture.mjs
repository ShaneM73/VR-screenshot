// Panel A (module A2): the immersive linear algebra scene. A 3x3 matrix has just been
// applied: the cube, the point cloud and the space grid are carried along, and the three
// basis arrows e1, e2, e3 have landed on the matrix's columns.
//
// Everything in the picture is the app's own scene in its dark look; only the backdrop
// colour and the framing are chosen here.
import { loadConfig, launch, savePanel } from '../../lib/common.mjs';
import { openTutor, poseScene, playTo, presetIndex } from '../../lib/tutorPage.mjs';
import { applyTint, tint } from '../../lib/tint.mjs';

export async function capturePanelA(browser, cfg) {
  const a = cfg.a;
  const { page, errors } = await openTutor(browser, cfg, {
    tutor: 'off', figure: 'a', sky: 'clear', bg: tint(a.backdrop).light ? 'light' : 'dark', labelscale: a.labelScale, linewidth: a.lineWidth, pointscale: a.pointScale, pixelratio: a.pixelRatio,
  });
  await applyTint(page, a.backdrop, { lighten: a.backdropLighten, clear: true });
  await page.evaluate((i) => window.vrTutor.bridge.loadPreset(i), presetIndex(a.preset));
  if (a.matrix) await page.evaluate((rows) => window.vrTutor.bridge.setMatrix(rows), a.matrix); // a custom matrix instead of the preset
  await poseScene(page, a);
  await playTo(page, a.tEnd, a.steps);
  await poseScene(page, a);

  const state = await page.evaluate(() => {
    const raw = window.vrTutor.bridge.raw();
    return { t: raw.t, matrix: raw.matrix.map((r) => r.map((v) => +v.toFixed(2))) };
  });
  console.log(`panel A: ${a.matrix ? 'custom matrix' : 'preset ' + a.preset}, t = ${state.t}, matrix ${JSON.stringify(state.matrix)}`);
  return savePanel(page, 'a', errors);
}

if (process.argv[1] && /a-linear-algebra[\\/]capture\.mjs$/.test(process.argv[1])) {
  const cfg = loadConfig('a');
  const browser = await launch();
  try { await capturePanelA(browser, cfg); } finally { await browser.close(); }
}
