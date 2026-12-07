// Panel C (module A3): Quantum Theory Labs, the Gates station of its VR room.
// A qubit starts at |0>, then gates are pressed in order on the station's own 3D console;
// the Bloch sphere shows the state arrow after each rotation.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, loadConfig, launch, panelPage, savePanel, reach } from '../../lib/common.mjs';
import { applyTint, tint } from '../../lib/tint.mjs';

const STATION = 2;        // 0 quaternions, 1 Hopf, 2 gates, 3 entanglement
const STATION_ANGLE = 180; // where the Gates station stands in the ring, in degrees

export async function capturePanelC(browser, cfg) {
  const c = cfg.c;
  const { page, errors } = await panelPage(browser, cfg.panel);

  // The page loads three.js from a CDN. Serve the same version from node_modules so capture works offline.
  const three = path.join(ROOT, 'node_modules', 'three-r160');
  await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (route) => {
    const rel = new URL(route.request().url()).pathname.replace('/npm/three@0.160.0/', '');
    const file = path.join(three, rel);
    return fs.existsSync(file) ? route.fulfill({ path: file, contentType: 'text/javascript' }) : route.continue();
  });

  const base = cfg.sources.quantumUrl.endsWith('/') ? cfg.sources.quantumUrl : cfg.sources.quantumUrl + '/';
  // The app's light look colours the Bloch sphere by latitude and the gate's path by angle.
  const light = tint(c.backdrop).light;
  await reach(page, new URL(light ? 'vr.html?theme=light' : 'vr.html', base).toString(), 'Quantum Theory Labs');
  try {
    await page.waitForFunction(() => window.__qtl && window.__qtl.stations && window.__qtl.stations.length === 4, null, { timeout: 20000 });
  } catch {
    throw new Error('The Quantum Theory Labs VR page opened but its stations did not load.');
  }

  // Turn to face the Gates station using the page's own control, then hide the 2D overlays.
  await page.click(`#turn [data-a="${STATION_ANGLE}"]`);
  await page.waitForTimeout(2500);
  await page.addStyleTag({ content: '.hud, #VRButton { display: none !important; }' });
  await applyTint(page, c.backdrop, { centre: '50% 35%', surface: '#xr', canvas: '#xr canvas', lighten: c.backdropLighten });

  // In the light look the room has a grey sky dome. Take it away and clear to white, so the
  // panel's own pale backdrop shows through as it does in the other two panels.
  if (light) await page.evaluate(() => {
    let scene = window.__qtl.stations[0].S; while (scene.parent) scene = scene.parent;
    scene.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.type === 'SphereGeometry' && o.geometry.parameters.radius >= 30) o.visible = false; });
    scene.background.set('#ffffff'); if (scene.fog) scene.fog.color.set('#ffffff');
  });

  // Bring the station closer, as a visitor can with the controller.
  await page.evaluate(({ station, c }) => {
    const st = window.__qtl.stations[station];
    st.dist = c.distance; st.zoom = c.zoom; st.lift = c.lift; st.side = c.side;
    st.place();
    st.rotate(c.turnModel[0], c.turnModel[1]); // turn the sphere so the state arrow is seen from the side
  }, { station: STATION, c });

  // Press the station's 3D buttons: the start state, then each gate, waiting for its rotation to finish.
  const press = async (label) => {
    const found = await page.evaluate(({ station, label }) => {
      let hit = null;
      window.__qtl.stations[station].S.traverse((o) => { if (o.userData && o.userData.button && o.userData.button.label === label) hit = o.userData.button; });
      if (hit) hit.press();
      return !!hit;
    }, { station: STATION, label });
    if (!found) throw new Error(`The Gates station has no button labelled "${label}".`);
    // The page advances its animation by at most 0.05 s per frame, so on a slow renderer a fixed
    // pause can end mid-rotation (and the next press is then ignored). Wait in frames instead.
    await page.evaluate((frames) => new Promise((done) => {
      let n = 0; const tick = () => (++n >= frames ? done() : requestAnimationFrame(tick)); requestAnimationFrame(tick);
    }), 220);
  };
  await press(c.start);
  for (const g of c.gates) await press(g);

  console.log(`panel C: start ${c.start}, gates ${c.gates.join(' then ')}`);
  return savePanel(page, 'c', errors);
}

if (process.argv[1] && /c-quantum[\\/]capture\.mjs$/.test(process.argv[1])) {
  const cfg = loadConfig('c');
  const browser = await launch();
  try { await capturePanelC(browser, cfg); } finally { await browser.close(); }
}
