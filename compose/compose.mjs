// Assembles the three panels into Figure 2: one row, (A) (B) (C) labels, a short title
// under each panel. Writes output/figure2.png (at the configured dpi) and output/figure2.pdf.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, OUT, loadConfig, launch } from '../lib/common.mjs';

const CSS_PER_IN = 96;

export async function composeFigure(browser, cfg, { draftNote = '' } = {}) {
  const f = cfg.figure, p = cfg.panel;
  const panelW = (f.widthIn - 2 * f.gapIn) / 3;         // inches
  const panelH = panelW * (p.heightIn / p.widthIn);
  const titleH = 0.2;
  const totalH = panelH + titleH;
  for (const k of ['a', 'b', 'c']) {
    if (!fs.existsSync(path.join(OUT, `panel-${k}.png`))) throw new Error(`output/panel-${k}.png is missing. Run "npm run panel:${k}" first.`);
  }
  const img = (k) => pathToFileURL(path.join(OUT, `panel-${k}.png`)).href + `?v=${fs.statSync(path.join(OUT, `panel-${k}.png`)).mtimeMs}`;
  const cell = (k) => `
    <figure style="width:${panelW}in">
      <div class="frame" style="height:${panelH}in">
        <img src="${img(k)}" alt="">
        <span class="tag">(${k.toUpperCase()})</span>
        ${k === 'b' && draftNote ? `<span class="draft">${draftNote}</span>` : ''}
      </div>
      <figcaption style="height:${titleH}in">${f.titles[k]}</figcaption>
    </figure>`;
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
    @page { size: ${f.widthIn}in ${totalH}in; margin: 0; }
    html, body { margin: 0; padding: 0; background: #fff; }
    body { width: ${f.widthIn}in; height: ${totalH}in; display: flex; gap: ${f.gapIn}in; font-family: Arial, Helvetica, sans-serif; overflow: hidden; }
    figure { margin: 0; flex: none; }
    .frame { position: relative; box-sizing: border-box; border: 0.6pt solid #9aa3b8; overflow: hidden; }
    .frame img { display: block; width: 100%; height: 100%; object-fit: cover; }
    .tag { position: absolute; left: 0; top: 0; font-weight: 700; font-size: 9pt; color: #111; background: rgba(255,255,255,0.9);
           padding: 1pt 4pt 1.5pt 3pt; border-bottom-right-radius: 4pt; }
    .draft { position: absolute; right: 0; top: 0; font-size: 4.5pt; font-weight: 600; letter-spacing: 0.2pt; color: #8a5a2b; background: rgba(253,240,222,0.92); padding: 0.8pt 3pt; border-bottom-left-radius: 3pt; }
    figcaption { display: flex; align-items: center; justify-content: center; font-size: 7.5pt; color: #111; text-align: center; }
  </style></head><body>${cell('a')}${cell('b')}${cell('c')}</body></html>`;

  fs.mkdirSync(OUT, { recursive: true });
  const htmlFile = path.join(OUT, 'figure2.html');
  fs.writeFileSync(htmlFile, html);

  const context = await browser.newContext({
    viewport: { width: Math.round(f.widthIn * CSS_PER_IN), height: Math.ceil(totalH * CSS_PER_IN) },
    deviceScaleFactor: f.dpi / CSS_PER_IN,
  });
  const page = await context.newPage();
  await page.goto(pathToFileURL(htmlFile).href);
  await page.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0));
  const png = path.join(OUT, 'figure2.png');
  await page.screenshot({ path: png, clip: { x: 0, y: 0, width: f.widthIn * CSS_PER_IN, height: totalH * CSS_PER_IN } });
  const pdf = path.join(OUT, 'figure2.pdf');
  await page.pdf({ path: pdf, width: `${f.widthIn}in`, height: `${totalH}in`, printBackground: true, pageRanges: '1' });
  await context.close();
  console.log(`saved ${path.relative(ROOT, png)}  (${f.widthIn} x ${totalH.toFixed(2)} in at ${f.dpi} dpi)`);
  console.log(`saved ${path.relative(ROOT, pdf)}`);
  return { png, pdf, heightIn: totalH };
}

if (process.argv[1] && /compose[\\/]compose\.mjs$/.test(process.argv[1])) {
  const cfg = loadConfig('figure');
  const browser = await launch();
  // Composing on its own must still mark a figure whose panel B came from the bundled sample dialogue.
  const { readSession } = await import('../lib/sessionLog.mjs');
  const { ROOT } = await import('../lib/common.mjs');
  const { default: path } = await import('node:path');
  const sample = readSession(path.resolve(ROOT, String(cfg.b.log))).sample;
  try { await composeFigure(browser, cfg, { draftNote: process.env.FIG_DRAFT_NOTE || (sample && cfg.b.sampleMarker !== false ? 'SAMPLE DIALOGUE' : '') }); } finally { await browser.close(); }
}
