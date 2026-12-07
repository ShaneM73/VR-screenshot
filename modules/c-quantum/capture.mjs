// Panel C (module A3): Quantum Theory Labs, the Gates station of its VR room.
// A qubit starts at |0>, then gates are pressed in order on the station's own 3D console;
// the Bloch sphere shows the state arrow after each rotation.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, loadConfig, launch, panelPage, savePanel, reach } from '../../lib/common.mjs';
import { applyTint, tint } from '../../lib/tint.mjs';
import { buildHand } from '../../lib/hand.mjs';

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

  // Remember what the app writes on each of its canvases, so the info panel can be re-set in larger type later.
  // With textDarken set, every piece of text the app draws (labels, buttons, panel) is drawn in a darker
  // shade of its own colour, so small type survives printing. White text on a pressed button is left alone.
  await page.addInitScript((darken) => {
    const P = CanvasRenderingContext2D.prototype, fill = P.fillText, clear = P.clearRect;
    const darker = (style) => {
      if (typeof style !== 'string' || !darken) return style;
      const m = style.match(/^#([0-9a-f]{6})$/i) || null, n = style.match(/^rgba?\(([^)]+)\)$/i);
      let rgb = m ? [1, 3, 5].map((i) => parseInt(style.slice(i, i + 2), 16)) : n ? n[1].split(',').slice(0, 3).map(Number) : null;
      if (!rgb || Math.min(...rgb) > 235) return style;
      return `rgb(${rgb.map((v) => Math.round(v * (1 - darken))).join(',')})`;
    };
    P.clearRect = function (...a) { this.canvas.__text = []; return clear.apply(this, a); };
    P.fillText = function (text, x, y, ...r) {
      (this.canvas.__text ||= []).push({ text: String(text), font: this.font, x, y });
      const keep = this.fillStyle; this.fillStyle = darker(keep);
      const out = fill.call(this, text, x, y, ...r); this.fillStyle = keep; return out;
    };
  }, c.textDarken || 0);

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
  await applyTint(page, c.backdrop, { centre: '50% 35%', surface: '#xr', canvas: '#xr canvas', lighten: c.backdropLighten, horizon: c.horizon });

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

  // The station's info panel is set for reading inside a headset and is too small in print.
  // Re-set the same words the app wrote, in larger and darker type. No wording is changed.
  if (c.infoText) await page.evaluate(({ station, o }) => {
    let mesh = null;
    window.__qtl.stations[station].S.traverse((m) => {
      const g = m.geometry && m.geometry.parameters;
      if (m.isMesh && g && Math.abs(g.width - 0.9) < 1e-6 && Math.abs(g.height - 1.05) < 1e-6) mesh = m;
    });
    if (!mesh) return;
    const cv = mesh.material.map.image, said = cv.__text || [], g = cv.getContext('2d');
    if (said.length < 3) return;
    const W = cv.width, H = cv.height, pad = said[0].x;
    const px = (f) => parseFloat(f.match(/([\d.]+)px/)[1]), family = (f) => f.slice(f.indexOf('px') + 2).trim();
    const [title, big, ...body] = said;
    const bodyPx = px(body[0].font) * o.scale, uiFont = family(body[0].font);
    // The app wrapped its opening sentence for the smaller type: join its pieces again.
    const paras = [];
    let first = true; // only the opening sentence is running text; the lines after the gap are one fact each
    for (const b of body) {
      if (!b.text) first = false;
      if (first && paras.length) paras[paras.length - 1] += ' ' + b.text; else paras.push(b.text);
    }
    // Repaint: clear with the panel's own background by redrawing only over the text area.
    const bg = g.getImageData(Math.round(W / 2), H - Math.round(pad), 1, 1).data;
    g.fillStyle = `rgba(${bg[0]},${bg[1]},${bg[2]},${bg[3] / 255})`;
    g.save(); g.globalCompositeOperation = 'copy'; g.beginPath(); g.rect(pad * 0.6, pad * 0.6, W - pad * 1.2, H - pad * 1.2); g.clip(); g.fillRect(0, 0, W, H); g.restore();
    g.textBaseline = 'top'; g.textAlign = 'left';
    let y = pad;
    const line = (text, font, size, color, gap) => { g.font = font.replace(/[\d.]+px/, size + 'px'); g.fillStyle = color; g.fillText(text, pad, y); y += size * gap; };
    { let size = px(title.font) * o.titleScale;
      g.font = title.font.replace(/[\d.]+px/, size + 'px'); size *= Math.min(1, (W - 2 * pad) / g.measureText(title.text).width);
      line(title.text, title.font, size, o.titleColor, 1.3); }
    if (o.headline !== false) {
      let bigPx = px(big.font) * o.scale;
      g.font = big.font.replace(/[\d.]+px/, bigPx + 'px');
      bigPx *= Math.min(1, (W - 2 * pad) / g.measureText(big.text).width); // the headline formula must fit on one line
      line(big.text, big.font, bigPx, o.ink, 1.45);
    } else y += bodyPx * 0.25;
    // Show only the lines asked for (by how they start); the app separates P(0) and P(1) with a wide space.
    const shown = (o.keep ? paras.filter((p, i) => (i === 0 && o.intro) || o.keep.some((k) => p.startsWith(k))) : paras).flatMap((p) => (o.splitWide ? p.split('\u3000') : [p]));
    if (o.keep && o.intro && shown.length > 1) shown.splice(1, 0, ''); // a small gap after the opening sentence
    for (const p of shown) {
      if (!p) { y += bodyPx * 0.5; continue; }
      if (o.keep && !(o.intro && p === paras[0])) { // short facts: one line each, shrunk only if it would not fit
        g.font = `${o.weight || 400} ${bodyPx}px ${uiFont}`;
        const size = bodyPx * Math.min(1, (W - 2 * pad) / g.measureText(p).width);
        line(p, `${o.weight || 400} ${size}px ${uiFont}`, size, o.ink, bodyPx / size * 1.42);
        continue;
      }
      g.font = `400 ${bodyPx}px ${uiFont}`;
      let row = '';
      const rows = [];
      for (const w of p.split(' ')) { const t = row ? row + ' ' + w : w; if (g.measureText(t).width > W - 2 * pad && row) { rows.push(row); row = w; } else row = t; }
      rows.push(row);
      for (const r of rows) { if (y + bodyPx > H - pad * 0.5) break; line(r, `400 ${bodyPx}px ${uiFont}`, bodyPx, o.ink, 1.38); }
    }
    cv.__text = said; // keep the record of the app's own text
    mesh.material.map.needsUpdate = true;
    if (o.panelScale) mesh.scale.setScalar(o.panelScale);
    if (o.panelShift) { mesh.position.x += o.panelShift[0]; mesh.position.y += o.panelShift[1]; }
  }, { station: STATION, o: c.infoText });
  // Sized for a headset, the state labels and gate buttons are too small in print: enlarge them in place.
  await page.evaluate(({ station, labelScale, consoleScale, consoleShift }) => {
    const S = window.__qtl.stations[station].S;
    S.traverse((o) => {
      if (o.isSprite && labelScale) o.scale.multiplyScalar(labelScale);
      if (o.userData && o.userData.buttons && consoleScale) { o.scale.setScalar(consoleScale); o.position.y += consoleShift || 0; }
    });
  }, { station: STATION, labelScale: c.labelScale || 0, consoleScale: c.consoleScale || 0, consoleShift: c.consoleShift || 0 });
  await page.waitForTimeout(800);

  // A right hand pressing the last gate. This app has no hand model, so the linear algebra app's
  // model (lib/hand.mjs) is drawn into the room by the build and posed with the index finger on the button.
  if (c.hand) {
    await page.evaluate(async ({ station, h, label, build }) => {
      const THREE = await import('three');
      const S = window.__qtl.stations[station].S;
      let scene = S; while (scene.parent) scene = scene.parent;
      let button = null, camera = null;
      S.traverse((o) => { if (o.userData && o.userData.button && o.userData.button.label === label) button = o; });
      scene.traverse((o) => { if (o.isCamera) camera = camera || o; });
      if (!button) return;
      const hand = new Function('THREE', `${build}; return buildHand(THREE);`)(THREE);
      hand.pose(h);
      hand.grp.scale.setScalar(h.scale);
      // turn the hand relative to the viewer: with no turn the fingers point away from the camera, palm down
      const view = window.__qtlCamera || camera;
      const q = new THREE.Quaternion();
      if (view) view.getWorldQuaternion(q); else q.setFromEuler(new THREE.Euler(0, Math.PI, 0));
      hand.grp.quaternion.copy(q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...h.euler, 'YXZ')));
      const tip = new THREE.Vector3(...hand.indexTip).multiplyScalar(h.scale).applyQuaternion(hand.grp.quaternion);
      hand.grp.position.copy(button.getWorldPosition(new THREE.Vector3())).sub(tip);
      scene.add(hand.grp);
    }, { station: STATION, h: c.hand, label: c.hand.press || c.gates[c.gates.length - 1], build: buildHand.toString() });
    await page.waitForTimeout(800);
  }

  console.log(`panel C: start ${c.start}, gates ${c.gates.join(' then ')}`);
  return savePanel(page, 'c', errors);
}

if (process.argv[1] && /c-quantum[\\/]capture\.mjs$/.test(process.argv[1])) {
  const cfg = loadConfig('c');
  const browser = await launch();
  try { await capturePanelC(browser, cfg); } finally { await browser.close(); }
}
