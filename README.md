# VR-screenshot

Builds Figure 2 from the running apps: three panels in one row, sized for print.

| Panel | Shows | Source app |
|---|---|---|
| (A) | Matrix transformation and basis: a 3x3 matrix applied to a cube, a point cloud and the basis arrows e1, e2, e3 | VR-tutor page with the tutor off |
| (B) | Scene-aware AI Tutor: one replayed turn of a recorded session | VR-tutor page |
| (C) | Quantum gates as rotations: H then S pressed on the Gates station, shown on its Bloch sphere | Quantum Theory Labs, VR room (`vr.html`) |

Each panel is a capture of the real app's own VR scene, with line widths and labels sized
for print. The build chooses only the framing, which scene parts are hidden, and the backdrop
colour (`backdrop` per panel; see `lib/tint.mjs`). Pale backdrops for print on white paper are
mist, mint, lilac and blush, and use each app's light look; dark ones are sapphire, teal, amethyst,
rose and graphite.
`backdropLighten` (0 to 1) makes a backdrop lighter and quieter. Nothing is drawn by hand; rerun the build whenever an app changes.

Panels A and B keep the WebXR visualizer's scene parts (space grid, axes, motion trails, cyan and
orange points); `hide` and `colors` per panel choose what is shown and in which colour.

For a sense of depth, each panel's backdrop has a horizon (`horizon`, the height of the bright band
as a fraction of the panel), and panels A and B stand over a fading floor grid with a soft shadow
(`floor`). The floor is drawn only for the figure; remove `floor` to leave it out.

Panel A uses the 3x3 `matrix` given in `figure.config.json` (remove it to use the named `preset`).
Panel C presses the `gates` listed there, in order, starting from `start`.

Panel A can show hands (`a.hands`): the app's own hand model, posed for the picture as in its grab
mode, with the right hand closed on a data point. They are posed by the build, not recorded from a
headset; remove `a.hands` to leave them out. Panel B (`b.hand`) shows a right hand pointing at a scene
object, and panel C (`c.hand`) a right hand pressing the last gate. The quantum app has no hand model,
so panel C draws the linear algebra app's model (`lib/hand.mjs`) into its room.

## Set up (once)

Needs Node.js 22 or newer and Chrome or Edge installed.

```
npm install
```

## Build the figure

1. Start VR-tutor in its own folder (`npm run server` in one window, `npm run dev` in another).
2. In this folder:

```
npm run figure
```

Results are written to `output/`: `figure2.png` (600 dpi), `figure2.pdf`, and the three `panel-*.png` files.

Single steps: `npm run panel:a`, `npm run panel:b`, `npm run panel:c`, `npm run compose`.

## Panel B: use a real tutor session

Until you supply a recording, panel B replays a bundled sample dialogue and the figure is
stamped SAMPLE DIALOGUE.

1. Talk with the tutor in VR-tutor as usual. Its backend saves each session to
   `VR-tutor/server/logs/<session>.jsonl`.
2. List the turns in a log and pick one:

```
npm run turns -- --log C:\path\to\VR-tutor\server\logs\<session>.jsonl
```

3. Build with it (`--turn` takes a number, or `last` for the last turn where the tutor spoke and acted):

```
npm run figure -- --log C:\path\to\<session>.jsonl --turn 3
```

The capture restores the scene as it was for that turn, replays the tutor's recorded actions
through the app's own validated tools, and shows the recorded words. Long replies are
shortened at a sentence end. Session logs are not committed to this repo.

## Adjust the look

Edit `figure.config.json`: camera angle and zoom, animation step, matrix preset, line width,
point size, type size, panel titles, figure width and dpi. Any value can also be given on the
command line for a single panel, for example `npm run panel:a -- --t 3 --yawDeg -20`.

## Where the apps are read from

| Setting | Default | Override |
|---|---|---|
| VR-tutor page | `http://localhost:5173/vr.html` | `--tutorUrl` or `FIG_TUTOR_URL` |
| Quantum Theory Labs | `https://shanem73.github.io/quantum-theory/` | `--quantumUrl` or `FIG_QUANTUM_URL` |

Other environment settings: `FIG_CHROME` (full path to a browser if none is found),
`FIG_SOFTWARE_GL=1` (machines without a graphics card).

A figure built from the bundled sample dialogue carries a small "SAMPLE DIALOGUE" marker on panel B.
`b.sampleMarker: false` in `figure.config.json` switches the marker off; the exchange shown is then
still the sample, so say so in the caption.
