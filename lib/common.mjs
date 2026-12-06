// Shared helpers: configuration, browser launch, output paths.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const OUT = path.join(ROOT, 'output');

/** figure.config.json, with --key value pairs from the command line laid over one section. */
export function loadConfig(section) {
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'figure.config.json'), 'utf8'));
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) continue;
    const key = argv[i].slice(2);
    const raw = argv[i + 1] !== undefined && !argv[i + 1].startsWith('--') ? argv[++i] : 'true';
    const value = raw !== '' && !Number.isNaN(Number(raw)) ? Number(raw) : raw;
    if (key in cfg.sources) cfg.sources[key] = value;
    else if (section) cfg[section][key] = value;
  }
  // environment overrides, handy in CI or when the apps run elsewhere
  if (process.env.FIG_TUTOR_URL) cfg.sources.tutorUrl = process.env.FIG_TUTOR_URL;
  if (process.env.FIG_QUANTUM_URL) cfg.sources.quantumUrl = process.env.FIG_QUANTUM_URL;
  return cfg;
}

/**
 * Starts an installed Chrome or Edge without a window.
 *   FIG_CHROME       full path to a browser, if neither is found automatically
 *   FIG_SOFTWARE_GL  set to 1 on machines without a graphics card
 */
export async function launch() {
  const args = ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'];
  if (process.env.FIG_SOFTWARE_GL) args.push('--use-gl=angle', '--use-angle=swiftshader');
  const base = { headless: true, args };
  if (process.env.FIG_CHROME) return chromium.launch({ ...base, executablePath: process.env.FIG_CHROME });
  for (const channel of ['chrome', 'msedge']) {
    try { return await chromium.launch({ ...base, channel }); } catch { /* try the next one */ }
  }
  throw new Error('Could not start Chrome or Edge. Set FIG_CHROME to the full path of a Chromium-based browser.');
}

/** A page sized to one panel. Collects page errors so a broken capture is not saved silently. */
export async function panelPage(browser, panel) {
  const context = await browser.newContext({
    viewport: { width: panel.cssWidth, height: panel.cssHeight },
    deviceScaleFactor: panel.scale,
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return { page, errors };
}

export async function savePanel(page, name, errors = []) {
  if (errors.length) throw new Error(`The page reported errors, nothing saved:\n  ${errors.join('\n  ')}`);
  fs.mkdirSync(OUT, { recursive: true });
  const file = path.join(OUT, `panel-${name}.png`);
  await page.screenshot({ path: file });
  console.log(`saved ${path.relative(ROOT, file)}`);
  return file;
}

export function withQuery(url, params) {
  const u = new URL(url);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, String(v));
  return u.toString();
}

export async function reach(page, url, what) {
  try {
    await page.goto(url, { waitUntil: 'load', timeout: 30000 });
  } catch {
    throw new Error(`Could not open ${what} at ${url}. Is it running? See the README for how to start it.`);
  }
}
