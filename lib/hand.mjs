// The linear algebra app's hand model (same box-built palm, fingers and thumb, same sizes),
// for drawing a posed hand into a page that has no hand model of its own. Runs inside the page.
//
// buildHand(THREE) -> { grp, pose({ curl, fingers }) }. Fingers point along -Z, palm faces down.
export function buildHand(THREE) {
  const grp = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffccaa, roughness: 0.85, metalness: 0 });
  const box = (w, h, d) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  const palm = box(0.085, 0.016, 0.090); palm.position.set(0, -0.010, 0.120); grp.add(palm);
  const defs = [[-0.030, [0.038, 0.030, 0.022]], [-0.010, [0.043, 0.033, 0.024]], [0.010, [0.040, 0.031, 0.022]], [0.030, [0.032, 0.025, 0.018]]];
  const chains = [];
  for (const [fx, [l0, l1, l2]] of defs) {
    const j0 = new THREE.Group(); j0.position.set(fx, -0.002, 0.075); grp.add(j0);
    const s0 = box(0.018, 0.016, l0); s0.position.z = -l0 / 2; j0.add(s0);
    const j1 = new THREE.Group(); j1.position.z = -l0; j0.add(j1);
    const s1 = box(0.016, 0.015, l1); s1.position.z = -l1 / 2; j1.add(s1);
    const j2 = new THREE.Group(); j2.position.z = -l1; j1.add(j2);
    const s2 = box(0.015, 0.014, l2); s2.position.z = -l2 / 2; j2.add(s2);
    chains.push([j0, j1, j2]);
  }
  const t0 = new THREE.Group(); t0.position.set(-0.050, -0.005, 0.108); t0.rotation.z = 0.42; t0.rotation.y = -0.28; grp.add(t0);
  const a = box(0.020, 0.018, 0.035); a.position.z = -0.0175; t0.add(a);
  const t1 = new THREE.Group(); t1.position.z = -0.035; t0.add(t1);
  const b = box(0.018, 0.016, 0.028); b.position.z = -0.014; t1.add(b);
  const pose = ({ curl = 0, fingers = [] } = {}) => {
    const c = [1.22, 1.48, 1.22];
    chains.forEach((chain, k) => { const t = fingers[k] ?? curl; for (let j = 0; j < 3; j++) chain[j].rotation.x = t * c[j]; });
    t0.rotation.x = curl * 0.75; t1.rotation.x = curl * 0.55;
  };
  return { grp, pose, indexTip: [-0.030, -0.002, -0.017] };
}
