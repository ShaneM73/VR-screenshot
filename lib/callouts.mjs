// Callout labels drawn over a capture: real type at an exact print size, with a
// leader line to the object. Positions come from projecting scene objects to the screen.

/** Screen positions (CSS px) of the scene origin and of each named element (an arrow's tip, or an object's centre). */
export async function arrowTips(page, names) {
  return page.evaluate((names) => {
    const { bridge } = window.vrTutor;
    const V3 = bridge.THREE.Vector3;
    const w = innerWidth, h = innerHeight;
    bridge.camera.updateMatrixWorld();
    bridge.root.updateMatrixWorld(true);
    const toScreen = (v) => { v.project(bridge.camera); return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h]; };
    const out = { origin: toScreen(bridge.root.localToWorld(new V3(0, 0, 0))), tips: {} };
    for (const n of names) {
      const a = bridge.refs[n];
      if (!a) continue;
      if (a.cone) { // an arrow: point at its tip
        out.tips[n] = { xy: toScreen(a.localToWorld(new V3(0, a.cone.position.y, 0))), color: '#' + a.cone.material.color.getHexString() };
      } else {      // anything else: point at its centre
        const c = a.material && a.material.color ? '#' + a.material.color.getHexString() : '#334466';
        out.tips[n] = { xy: toScreen(a.getWorldPosition(new V3())), color: c };
      }
    }
    return out;
  }, names);
}

/**
 * items: [{ html, tip:[x,y], color, at:[x,y], ring? }]   at = where the label's centre goes; ring = radius of a circle drawn at the tip
 * Draws an SVG leader from each tip to its label and the label text with a white halo.
 */
export async function drawCallouts(page, items, { fontPx = 25 } = {}) {
  await page.evaluate(({ items, fontPx }) => {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('style', 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:50');
    document.body.appendChild(svg);
    for (const it of items) {
      const div = document.createElement('div');
      div.innerHTML = it.html;
      div.setAttribute('style',
        `position:fixed;left:${it.at[0]}px;top:${it.at[1]}px;transform:translate(-50%,-50%);z-index:51;white-space:nowrap;` +
        `font:600 ${fontPx}px "Segoe UI",Arial,sans-serif;color:${it.color};padding:1px 7px;border-radius:6px;` +
        'background:rgba(255,255,255,0.82);');
      document.body.appendChild(div);
      // keep the whole label inside the panel
      const r = div.getBoundingClientRect(), m = 6;
      let [x, y] = it.at;
      if (r.left < m) x += m - r.left;
      if (r.right > innerWidth - m) x -= r.right - (innerWidth - m);
      if (r.top < m) y += m - r.top;
      if (r.bottom > innerHeight - m) y -= r.bottom - (innerHeight - m);
      div.style.left = x + 'px'; div.style.top = y + 'px';
      const line = document.createElementNS(NS, 'line');
      line.setAttribute('x1', it.tip[0]); line.setAttribute('y1', it.tip[1]);
      line.setAttribute('x2', x); line.setAttribute('y2', y);
      line.setAttribute('stroke', it.color); line.setAttribute('stroke-width', '2');
      svg.appendChild(line);
      const dot = document.createElementNS(NS, 'circle');
      dot.setAttribute('cx', it.tip[0]); dot.setAttribute('cy', it.tip[1]); dot.setAttribute('r', it.ring || 0);
      dot.setAttribute('fill', 'none'); dot.setAttribute('stroke', it.color); dot.setAttribute('stroke-width', '2.5');
      if (it.ring) svg.appendChild(dot);
    }
  }, { items, fontPx });
}

/** Darken a colour so label text stays readable on a light background. */
export function ink(hex, k = 0.62) {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * k).toString(16).padStart(2, '0'));
  return '#' + c.join('');
}

/** Small legend box in a corner. entries: [{ swatch: css colour, text, outline?: true }] */
export async function drawLegend(page, entries, { fontPx = 22, corner = 'left:10px;bottom:10px' } = {}) {
  await page.evaluate(({ entries, fontPx, corner }) => {
    const box = document.createElement('div');
    box.setAttribute('style', `position:fixed;${corner};z-index:52;font:500 ${fontPx}px "Segoe UI",Arial,sans-serif;color:#1b2440;` +
      'background:rgba(255,255,255,0.82);border-radius:8px;padding:5px 10px;line-height:1.3');
    for (const e of entries) {
      const row = document.createElement('div');
      const sw = document.createElement('span');
      sw.setAttribute('style', `display:inline-block;width:${fontPx * 0.7}px;height:${fontPx * 0.7}px;margin-right:8px;border-radius:${e.outline ? 2 : 50}%;` +
        (e.outline ? `border:3px solid ${e.swatch};box-sizing:border-box` : `background:${e.swatch}`));
      row.append(sw, document.createTextNode(e.text));
      box.appendChild(row);
    }
    document.body.appendChild(box);
  }, { entries, fontPx, corner });
}
