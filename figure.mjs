// Builds all of Figure 2: captures the three panels, then composes them.
//   npm run figure
import { loadConfig, launch } from './lib/common.mjs';
import { capturePanelA } from './modules/a-linear-algebra/capture.mjs';
import { capturePanelB } from './modules/b-tutor/capture.mjs';
import { capturePanelC } from './modules/c-quantum/capture.mjs';
import { composeFigure } from './compose/compose.mjs';

const cfg = loadConfig();
const browser = await launch();
try {
  await capturePanelA(browser, cfg);
  const b = await capturePanelB(browser, cfg);
  await capturePanelC(browser, cfg);
  // A figure built from the bundled sample dialogue is marked so it cannot be mistaken for a real session.
  await composeFigure(browser, cfg, { draftNote: b.sample && cfg.b.sampleMarker !== false ? 'SAMPLE DIALOGUE' : '' });
  if (b.sample) console.log(`\nNote: panel B uses the bundled sample dialogue${cfg.b.sampleMarker !== false ? ' and is marked as such' : ' (marker switched off in figure.config.json)'}. Record a tutor session and pass --log to replace it.`);
} finally {
  await browser.close();
}
