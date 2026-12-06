// Panel C: Quantum Theory Labs, entanglement station.
// Two Bloch spheres for a partly entangled pair, with the state readout.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, loadConfig, launch, panelPage, savePanel, withQuery, reach } from '../../lib/common.mjs';

// Print-figure view of the page: scene and state card only, type sized for a 2.1 inch panel.
const FIGURE_CSS = `
  .topbar, .panel > *:not(.card), .foot, .cap, .card .label, .card .row.mono .qb { display: none !important; }
  html, body { background: #fff !important; overflow: hidden !important; }
  .lab, .body { display: block !important; height: 100vh !important; padding: 0 !important; margin: 0 !important; }
  .view { position: absolute !important; left: 0 !important; top: 0 !important; width: 100vw !important;
          height: calc(100vh - 118px) !important; min-height: 0 !important; border: 0 !important; border-radius: 0 !important; }
  .panel { position: absolute !important; left: 0; right: 0; bottom: 0; height: 118px; width: auto !important;
           padding: 6px 10px 10px !important; border: 0 !important; background: transparent !important; overflow: hidden !important; }
  .card { padding: 8px 16px !important; margin: 0 !important; }
  .ket { font-size: 33px !important; line-height: 1.3 !important; }
  .card .row.mono { font-size: 25px !important; gap: 28px !important; flex-wrap: nowrap !important; margin-top: 2px !important; }
`;

export async function capturePanelC(browser, cfg) {
  const { page, errors } = await panelPage(browser, cfg.panel);

  // The page loads three.js from a CDN. Serve the same version from node_modules so capture works offline.
  const three = path.join(ROOT, 'node_modules', 'three-r160');
  await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (route) => {
    const rel = new URL(route.request().url()).pathname.replace('/npm/three@0.160.0/', '');
    const file = path.join(three, rel);
    return fs.existsSync(file) ? route.fulfill({ path: file, contentType: 'text/javascript' }) : route.continue();
  });

  const base = cfg.sources.quantumUrl.endsWith('/') ? cfg.sources.quantumUrl : cfg.sources.quantumUrl + '/';
  await reach(page, withQuery(new URL('entanglement.html', base).toString(), { theme: 'light' }), 'Quantum Theory Labs');
  await page.addStyleTag({ content: FIGURE_CSS });
  await page.waitForSelector('#view canvas');

  // Partly entangled state: turn qubit A by beta, then CNOT (the page's own slider).
  await page.locator('#beta').evaluate((el, beta) => {
    el.value = String(beta);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, cfg.c.betaDeg);
  await page.evaluate(() => window.dispatchEvent(new Event('resize')));
  await page.waitForTimeout(400);

  // Move the camera in so the spheres fill the panel and their labels print at a readable size.
  const box = await page.locator('#view canvas').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  for (let i = 0; i < cfg.c.zoomSteps; i++) { await page.mouse.wheel(0, -120); await page.waitForTimeout(60); }
  await page.mouse.move(2, 2);
  await page.waitForTimeout(1500); // let the camera and arrows settle

  const state = await page.evaluate(() => ({
    ket: document.getElementById('ket')?.textContent.trim(),
    concurrence: document.getElementById('conc')?.textContent.trim(),
  }));
  console.log(`panel C state: ${state.ket}   C = ${state.concurrence}`);
  return savePanel(page, 'c', errors);
}

if (process.argv[1] && /c-quantum[\\/]capture\.mjs$/.test(process.argv[1])) {
  const cfg = loadConfig('c');
  const browser = await launch();
  try { await capturePanelC(browser, cfg); } finally { await browser.close(); }
}
