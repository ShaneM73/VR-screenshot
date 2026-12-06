// Opens the VR-tutor page in its print-figure view and waits for its handle.
import { panelPage, withQuery, reach } from './common.mjs';

const PRESETS = ['symmetric', 'rotation_scale', 'shear_scale'];

export async function openTutor(browser, cfg, query) {
  const { page, errors } = await panelPage(browser, cfg.panel);
  await reach(page, withQuery(cfg.sources.tutorUrl, { bg: 'light', ...query }), 'the VR-tutor page');
  try {
    await page.waitForFunction(() => window.vrTutor && window.vrTutor.bridge, null, { timeout: 20000 });
  } catch {
    throw new Error('The VR-tutor page opened but its figure view did not start. Update VR-tutor (git pull) so it supports ?figure=1.');
  }
  await page.waitForTimeout(800); // first frames, textures
  return { page, errors };
}

/** Put the scene in a known state and pose. Works with or without the tutor loaded. */
export async function poseScene(page, { preset, t, yawDeg = 0, pitchDeg = 0, zoom = 0.55, position = [0, 1.6, -2.0], hide = [], viewOffset = [0, 0] }) {
  await page.evaluate(({ presetIndex, t, yaw, pitch, zoom, position, hide, viewOffset }) => {
    const b = window.vrTutor.bridge;
    if (presetIndex >= 0) b.loadPreset(presetIndex);
    b.root.position.set(...position);
    b.root.rotation.set(pitch, yaw, 0);
    b.setView({ scale: zoom });
    if (typeof t === 'number') b.setT(t);
    // Slide the picture inside the frame without changing its perspective (positive y moves the scene up).
    b.camera.setViewOffset(innerWidth, innerHeight, viewOffset[0], viewOffset[1], innerWidth, innerHeight);
    for (const name of hide) if (b.refs[name]) b.refs[name].visible = false; // declutter for small print size
  }, { hide, viewOffset, presetIndex: PRESETS.indexOf(preset), t, yaw: (yawDeg * Math.PI) / 180, pitch: (pitchDeg * Math.PI) / 180, zoom, position });
  await page.waitForTimeout(500);
}
