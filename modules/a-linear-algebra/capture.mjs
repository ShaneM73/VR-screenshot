// Panel A: the linear algebra scene. A 3x3 matrix shown as rotate, scale, rotate (SVD),
// captured part-way through, with the singular-vector arrows called out.
import { loadConfig, launch, savePanel } from '../../lib/common.mjs';
import { openTutor, poseScene } from '../../lib/tutorPage.mjs';
import { arrowTips, drawCallouts, drawLegend, ink } from '../../lib/callouts.mjs';

const SUB = ['₁', '₂', '₃'];

export async function capturePanelA(browser, cfg) {
  const a = cfg.a;
  const { page, errors } = await openTutor(browser, cfg, {
    tutor: 'off', figure: 'a', labels: 'off', linewidth: a.lineWidth, pointscale: a.pointScale,
  });
  await poseScene(page, a);

  const state = await page.evaluate(() => {
    const raw = window.vrTutor.bridge.raw();
    return { t: raw.t, sigma: raw.svd.S.map((v) => Math.abs(v)) };
  });

  // Callouts: one per singular vector, pushed outward from the origin along the arrow's direction.
  const { origin, tips } = await arrowTips(page, ['v1', 'v2', 'v3']);
  const { cssWidth: W, cssHeight: H } = cfg.panel;
  const items = Object.entries(tips).map(([name, tip], i) => {
    const place = a.callouts && a.callouts[name];
    let at = place;
    if (!at) {
      const dx = tip.xy[0] - origin[0], dy = tip.xy[1] - origin[1];
      const len = Math.hypot(dx, dy) || 1;
      at = [origin[0] + (dx / len) * a.calloutRadius, origin[1] + (dy / len) * a.calloutRadius];
    }
    at = [Math.min(W - 95, Math.max(95, at[0])), Math.min(H - 22, Math.max(22, at[1]))];
    return { tip: tip.xy, at, color: ink(tip.color), html: `v${SUB[i]} &nbsp;σ${SUB[i]} = ${state.sigma[i].toFixed(2)}` };
  });
  await drawCallouts(page, items, { fontPx: a.fontPx });
  await drawLegend(page, [
    { swatch: '#7d8ea3', text: 'before', outline: true },
    { swatch: '#f0483e', text: 'after rotate + scale', outline: true },
  ], { fontPx: a.fontPx - 3 });

  console.log(`panel A state: preset ${a.preset}, t = ${state.t}, singular values ${state.sigma.map((v) => v.toFixed(2)).join(', ')}`);
  return savePanel(page, 'a', errors);
}

if (process.argv[1] && /a-linear-algebra[\\/]capture\.mjs$/.test(process.argv[1])) {
  const cfg = loadConfig('a');
  const browser = await launch();
  try { await capturePanelA(browser, cfg); } finally { await browser.close(); }
}
