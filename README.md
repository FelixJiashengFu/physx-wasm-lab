# PhysX Lab

**14 interactive 3D experiments** running NVIDIA PhysX 5.12.0 WebAssembly and Three.js in a browser. Drive a six-wheel rover, load a suspension bridge, tear a flexible membrane, follow a dam release or test a cargo ship in a beam sea.

[中文实验手册](./docs/experiments.zh-CN.md) · [GitHub Pages](https://felixjiashengfu.github.io/physx-wasm-lab/) · [Run locally](#run-locally) · [Tests](#development)

![PhysX Lab. Two trucks on the instrumented suspension bridge, scene library, time controls and live scope.](./docs/workbench.png)

## Five large experiments

Use the scene library or append the fragment in the first column to the app URL. **Export → Copy setup link** captures the current numerical setup and solver for a fresh run. A link inherits the host's access rules. Use your own public deployment when sharing outside a private preview.

| Scene | Experiment | What to measure |
| --- | --- | --- |
| `#suspension` | Load a **36 m span** with 2–8 trucks of 0.5–8 t. Vary the stiffness of 60 hangers, cut hangers in groups of 12, or rupture the middle hinge. | Compare maximum downward deflection of the 30 deck panels before and after cutting. |
| `#sluice` | Set up **864–4,320 individual grains**, then lift or close the motorized gate. Change the speed and size of the opening. | Compare the number of grains in the collection basin at the same simulated time. |
| `#rover` | Drive a **900 kg six-wheel rover** through seven gates on a ramp and staggered obstacles. Engage autopilot to repeat a lap. | Watch suspension travel, speed, gate count and laps. |
| `#ships` | Load a freighter with **84 unsecured containers**. Vary wave amplitude and heading or apply a roll impulse. | Compare roll angle and cargo centers off deck under head and beam seas. |
| `#fabric` | Set wind speed and yaw on a membrane with **540 physical nodes and 1,589 constraints**. Open the seam and draw the edges back together. | Inspect deflection, slit length and the 34 released connections during playback. |

## Nine core experiments

| Scene | Try this |
| --- | --- |
| `#pendulum` | Release 12 different pendulum lengths together. Compare the measured first and last periods. |
| `#friction` | Increase the five-lane incline from 24° to 45°. Compare sliding distances against each lane's fixed friction coefficient. |
| `#galton` | Offset the feed on an eight-row Galton board. Compare first entries across nine bins, up to 96 beads. |
| `#stack` | Set the tower height and the initial speed of a 16-tile chain, then push the first domino. The default tower has 72 blocks. |
| `#articulation` | Tune PD gains or manually drive a four-axis reduced-coordinate arm. Compare commanded and actual angles. |
| `#wrecking` | Vary the mass of a six-link wrecking ball and watch it strike a three-level structure. |
| `#cradle` | Release one, two or three steel balls on planar revolute joints. |
| `#pachinko` | Reverse the motor paddles under a 65-body chute. The gap between the ramps lets the pieces reach the paddles. |
| `#orbital` | Vary the softened central field in zero gravity and inject more orbiting bodies. |

## Run locally

Serve the project root over HTTP. A modern browser with **WebGL 2**, WebAssembly and import maps is required. The runtime files, fonts and icons are local, so a downloaded copy can run without internet access. Opening `index.html` via `file://` will prevent module or WASM loading in most browsers.

```sh
python3 -m http.server 3000
```

Open [localhost:3000](http://localhost:3000/). For a quick comparison, try [a lighter bridge load](http://localhost:3000/#suspension?c0=1&c1=4&c2=28) and [a heavier load](http://localhost:3000/#suspension?c0=6&c1=4&c2=28). The static distribution also works in a subdirectory. Serve `.mjs` as JavaScript and `.wasm` as `application/wasm`.

## Controls and measurements

| Control | Action |
| --- | --- |
| Drag, right-drag, wheel | Orbit, pan, zoom. On touch screens, drag or pinch. |
| 1 / 2 / 3 / 4 | Inspect a body, grab and throw it, fire a sphere, or apply an impulse at the nearest PhysX ray hit. |
| Space | Shoot toward the center. Projectiles use speculative continuous collision detection. |
| P / . / R / F | Pause or play, advance one 1/60 s step, reset the scene, restore the camera. |
| WASD or arrow keys / B | Drive or brake in the rover scene. The on-screen buttons also accept simultaneous touches. |
| Timeline | Scrub up to 12 seconds of recent poses, play them back and return to the live solver. |
| Scope | Hover, touch or use arrow keys to inspect a six-second window. Expand to see live joint states or the fastest four bodies. |

- The simulation advances in fixed 1/60 s increments. Telemetry samples every step. Rendering has its own cadence. Stress tests can run slower than wall time on less powerful devices. Lower the grain count or disable debug lines to reduce load.
- **CSV** holds up to 60 seconds of samples. Rigid-body energy includes translation, rotation and gravitational potential. The orbit scene includes the softened central potential. These channels exclude work by actuators, spring energy, aerodynamic energy and fluid energy. Joint angles use degrees in the UI and radians in data exports.
- **JSON** exports live body and joint states, including velocities and orientations. **PNG** saves the 3D viewport. Setup links restart an experiment from its parameters. They omit past actions, current body poses and vehicle progress.
- **Playback is view-only.** Seeking changes render transforms and the scope while leaving PhysX untouched. Replacing a setup, breaking structural connections, or evicting old projectiles can shorten the available history. Switching between TGS and PGS rebuilds the scene. The same seeded initial inputs support comparisons between the two solvers.
- Friction and restitution sliders control the shared material. Individual demonstrations also use dedicated contact materials, damping and solver settings.

### Physical scope

PhysX handles the bodies, contacts, constraints and integration. The bridge has a prescribed main cable curve, tension-only spring hangers and guided truck traction. The rover uses six ray-sampled spring and tire forces. The dam models **granular flow**. The membrane approximates pressure from relative wind on a deforming mesh. The ship uses sampled buoyancy and damping over a prescribed wave field. These educational models do not predict structural safety or resolve coupled fluid dynamics.

## Development

Runtime dependencies are checked into `vendor/`. Node is only needed for tests and regenerating the browser distribution. Use Node 22 or later.

```sh
npm ci
npm test
npm run vendor
```

The Node tests execute the actual WASM build, including scene cleanup, raycasting, thin-wall collisions, replay, data exports and physical behavior in both solvers. For a separate WebGL interaction check, install Python Playwright and Chromium, then run `python tests/browser.py`. It starts a temporary loopback server. Set `CHROMIUM` to an existing browser executable if needed.

- [Engine and scene lifecycle](./src/physx-bridge.js) · [Studio renderer](./src/studio.js) · [Tools](./src/tools.js)
- [Large experiments](./src/large/) · [Core scenes](./src/scenes.js) · [Measurement experiments](./src/experiments.js)
- [Pose history](./src/history.js) · [Sampling and exports](./src/telemetry-data.js) · [Interactive scope](./src/telemetry.js)
- [Companion OpenUSD example](./examples/ovphysx_08_demo.py) for Linux or Windows with `ovphysx`, `physx-usd-schemas` and `newton-usd-schemas`. This optional Python workflow is independent of the browser.

## Credits

Project code is [MIT licensed](./LICENSE). Third-party files retain their own notices. [PhysX](./vendor/physx/PhysX-LICENSE.md) · [physx-js-webidl 2.9.1](./vendor/physx/LICENSE) · [Three.js r170](./vendor/three/LICENSE) · [Lucide](./vendor/icons/LICENSE) · [Inter](./vendor/fonts/Inter-LICENSE) · [JetBrains Mono](./vendor/fonts/JetBrainsMono-LICENSE).
