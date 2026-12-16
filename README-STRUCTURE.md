# Source layout

The file tree is ready for a static host. The classic scripts share the existing `window.GR` namespace and load in the order specified by `index.html`.

| File | Responsibility |
| --- | --- |
| `index.html` | Menus, original vector lettering and icons, HUD, touch buttons, script order |
| `css/style.css` | Responsive layouts, safe areas, controls, race telemetry, vignette and finish screens |
| `vendor/three.min.js` | Original bundled Three.js r160.1, MIT |
| `js/tracks.js` | Original course samples, racing line, width, grades, projection and track audits |
| `js/audio.js` | Original synthesised engines, rain, music and item sounds |
| `js/cars.js` | Unchanged racer data, item list, stat formulas and taunts, plus procedural vehicles, drivers, paint and tire shadows |
| `js/rainway.js` | Track ribbons and barriers, road material, lane paint, puddles, headlamps and shared noise atlas |
| `js/city.js` | Masonry atlas, hospital, cathedral, guardians, towers, chemical plant and dock cranes |
| `js/trackside.js` | Street furniture, illuminated signs, gantries, chevrons, lamp shafts and the suspension bridge |
| `js/weather.js` | Sky dome, original winged searchlight silhouette, wind-driven rain and steam vents |
| `js/wake.js` | Pooled boost trails, sparks, tire spray and the Ortho spin effect |
| `js/lighting.js` | Optional reflected camera, HDR render targets, bloom and final color pass |
| `js/world.js` | Scene assembly, fog, lights, quality propagation, item meshes, celebrations and disposal on course changes |
| `js/game.js` | State, race logic, AI, controls, camera, menus, HUD, best times and adaptive quality |
| `test/playtest.mjs` | Playwright smoke test for desktop and touch navigation, race actions and errors |
| `package.json`, `package-lock.json` | Optional development scripts and locked Playwright dependency |
| `.gitignore` | Local dependencies, test images and temporary files |

The race and renderer share a frame loop. Visual effects have their own seeded randomness. The road follows the original circuit samples. Banking and bridge pitch are render transforms. The quality controller changes pixel count, mesh detail and effects without changing physics, AI or race timing rules.
