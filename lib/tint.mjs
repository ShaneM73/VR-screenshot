// Backdrop colours. Each panel keeps the app's own dark, glowing scene and gets a
// different jewel-tone backdrop, so the three read as one set.
//
// The app's canvas is laid over a CSS gradient with "screen" blending: black areas of the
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

export async function applyTint(page, name, { canvas = 'canvas', centre = '50% 30%', surface = 'html, body' } = {}) {
  const t = tint(name);
  await page.addStyleTag({ content: `
    ${surface} { background: radial-gradient(125% 100% at ${centre}, ${t.inner} 0%, ${t.mid} 52%, ${t.outer} 100%) !important; }
    ${canvas} { mix-blend-mode: screen !important; }
  ` });
  return t;
}
