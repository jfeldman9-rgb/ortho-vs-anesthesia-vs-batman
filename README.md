# Ortho vs Anesthesia vs Batman

A three-lap night race through Gotham for Jason Feldman, DO, and the night shift. Four playable racers join Dr. Patel and Batman on a six-kart grid. Every new mesh, sign, effect and texture is generated locally.

## Play

Unzip the entire project. Open `index.html` in a WebGL-enabled desktop browser, or serve this folder with the command below and visit `http://localhost:8765/`.

```sh
python3 -m http.server 8765
```

For GitHub Pages, put the extracted project at the root of the chosen publishing folder. Keep `index.html`, `css/`, `js/` and `vendor/` together. The game uses relative paths and the bundled Three.js. No build, CDN or package installation is required to play.

On iPhone, open the hosted page in Safari. Tap **Start engines** to enable audio. Both orientations work. Landscape gives more room to see cars beside you.

| Action | Keyboard | Touch |
| --- | --- | --- |
| Accelerate / brake | W / S or ↑ / ↓ | Gas / Brake |
| Steer | A / D or ← / → | Left / right arrows |
| Drift | Hold Shift while turning | Hold Drift while turning |
| Boost | Space | Boost |
| Use item | E | Item |
| Pause / resume | Esc | Pause / Resume |

Use the arrow keys or A and D to choose a kart and course, then Enter to continue. The boost meter turns mint when boost is available. Pick up a glowing medical box to get a team item.

## Courses

- **Mercy Mile** runs through the hospital plaza and cathedral district, over the suspension bridge and into Vapor Alley.
- **Halogen Works** threads the chemical docks, refinery and an elevated bridge with a tighter approach.

Best times, audio preference and graphics choice use the original `ovb-save-v1` browser storage key. Existing times stay available on the same origin and browser profile. A different domain, a local file or a private session can have separate or temporary storage.

## Graphics

Use **Pause → Graphics**. Auto starts at Medium on phones, Low on detected software renderers and High on other desktops. It samples frame time, reduces effects under sustained load, then tests recovery after a longer stable interval. Automatic recovery on phones stops at Medium. Manual settings stay fixed.

| Setting | What changes |
| --- | --- |
| Low | Lower render resolution, fewer streaks, less steam and architectural trim. Keeps the searchlight, wet-road lighting, boost trails and player sparks. |
| Medium | Adds lamp shafts, rain ripples, denser steam, decoration and tire effects for the rest of the field. |
| High | Adds denser weather and HDR bloom on supported WebGL 2 devices. On compatible desktops it also renders a low-resolution reflection of the scene at street level. |

Road reflections use a lighter lamp projection on phones, on the raised bridge and whenever the second camera is disabled. The shafts use translucent geometry. Dynamic resolution applies only to the 3D canvas. The HUD, controls, simulation and item timing are independent of the graphics presets.

## Optional playtest

Install Node.js and Chrome, run `npm ci` in the extracted directory, then run `npm start` in one terminal and `npm test` in a second. To use another compatible Chromium executable set `CHROME_PATH`. Screenshots go to `test-results/` unless `TEST_OUTPUT` is set.

The playtest runs desktop navigation, a bot race, the ten item probes, wall containment, results, replay, pause and emulated phone input. It reports browser errors and exits with a failing status for failed checks. Its software rendering speed does not predict iPhone performance.
