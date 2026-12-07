// Opens the VR-tutor page in its print-figure view and waits for its handle.
import { panelPage, withQuery, reach } from './common.mjs';

const PRESETS = ['symmetric', 'rotation_scale', 'shear_scale'];

export async function openTutor(browser, cfg, query) {
  const { page, errors } = await panelPage(browser, cfg.panel);
  await reach(page, withQuery(cfg.sources.tutorUrl, { bg: 'dark', ...query }), 'the VR-tutor page');
  try {
    await page.waitForFunction(() => window.vrTutor && window.vrTutor.bridge, null, { timeout: 20000 });
  } catch {
    throw new Error('The VR-tutor page opened but its figure view did not start. Update VR-tutor (git pull) so it supports ?figure=1.');
  }
  await page.waitForTimeout(1500); // first frames, sky photo
  return { page, errors };
}

export const presetIndex = (name) => PRESETS.indexOf(name);

/** Camera pose and decluttering. Call again after anything that rebuilds the scene. */
export async function poseScene(page, { yawDeg = 0, pitchDeg = 0, zoom = 0.55, position = [0, 1.6, -2.0], hide = [], viewOffset = [0, 0], colors = {}, floor = null }) {
  await page.evaluate(({ yaw, pitch, zoom, position, hide, viewOffset, colors, floor }) => {
    const b = window.vrTutor.bridge;
    b.root.position.set(...position);
    b.root.rotation.set(pitch, yaw, 0);
    b.setView({ scale: zoom });
    // Slide the picture inside the frame without changing its perspective (positive y moves the scene up).
    b.camera.setViewOffset(innerWidth, innerHeight, viewOffset[0], viewOffset[1], innerWidth, innerHeight);
    if (b.stageFloor) b.stageFloor(floor); // a fading floor grid and soft shadow under the scene, for depth
    for (const name of hide) if (b.refs[name]) b.refs[name].visible = false;
    // Colour overrides, e.g. the original WebXR cyan for the starting points: { "points-original": ["#00b8e6", 0.85] }
    for (const [name, [hex, opacity]] of Object.entries(colors)) {
      const m = b.refs[name] && b.refs[name].material;
      if (m) { m.color.set(hex); if (opacity !== undefined) { m.opacity = opacity; m.transparent = opacity < 1; } }
    }
  }, { yaw: (yawDeg * Math.PI) / 180, pitch: (pitchDeg * Math.PI) / 180, zoom, position, hide, viewOffset, colors, floor });
  await page.waitForTimeout(400);
}

/** Play the animation from 0 to tEnd in small steps, as a student scrubbing would, so the motion trails are drawn. */
export async function playTo(page, tEnd, steps = 60) {
  for (let i = 1; i <= steps; i++) {
    await page.evaluate((t) => window.vrTutor.bridge.setT(t), (tEnd * i) / steps);
    await page.waitForTimeout(45);
  }
  await page.waitForTimeout(600);
}
