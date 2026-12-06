// Backdrop colours. Each panel keeps the app's own dark, glowing scene and gets a
// different jewel-tone backdrop, so the three read as one set.
//
// Where the app can draw on a see-through canvas (clear: true) the gradient simply shows behind it.
// Otherwise the app's canvas is laid over the gradient with "screen" blending: black areas of the
// scene take the gradient's colour, lit objects keep their own. Nothing in the scene is recoloured.
export const TINTS = {
  sapphire: { inner: '#24449c', mid: '#0e1c4f', outer: '#050a1f', glass: '14,28,79',  accent: '#8fb0ff' },
  teal:     { inner: '#12727a', mid: '#083840', outer: '#031418', glass: '8,56,64',   accent: '#7fe6e0' },
  amethyst: { inner: '#5a35a0', mid: '#27175a', outer: '#0b0620', glass: '39,23,90',  accent: '#c9a8ff' },
  rose:     { inner: '#8f2f5e', mid: '#481535', outer: '#170512', glass: '72,21,53',  accent: '#ffa8cf' },
  graphite: { inner: '#3a4254', mid: '#1b2030', outer: '#07090f', glass: '27,32,48',  accent: '#c6d0e6' },
};

export function tint(name) {
  const t = TINTS[name];
  if (!t) throw new Error(`Unknown backdrop "${name}". Choose one of: ${Object.keys(TINTS).join(', ')}.`);
  return t;
}

// Mix a colour toward white: 0 keeps it, 1 is white. Used to make a backdrop lighter and quieter.
const hex2rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lift = (rgb, k) => rgb.map((v) => Math.round(v + (255 - v) * k));
export function lightened(t, k = 0) {
  const c = (h, kk) => `rgb(${lift(hex2rgb(h), kk).join(',')})`;
  // The dark edge is lifted more than the centre, so the vignette flattens as the backdrop lightens.
  return { ...t, inner: c(t.inner, k), mid: c(t.mid, k * 1.25), outer: c(t.outer, Math.min(1, k * 1.5)),
    glass: lift(t.glass.split(',').map(Number), k * 0.5).join(',') };
}

export async function applyTint(page, name, { canvas = 'canvas', centre = '50% 30%', surface = 'html, body', lighten = 0, clear = false } = {}) {
  const t = lightened(tint(name), lighten);
  await page.addStyleTag({ content: `
    ${surface} { background: radial-gradient(125% 100% at ${centre}, ${t.inner} 0%, ${t.mid} 52%, ${t.outer} 100%) !important; }
    ${canvas} { ${clear ? 'background: transparent !important;' : 'mix-blend-mode: screen !important;'} }
  ` });
  return t;
}
