# PhysX Lab

[中文指南](README.zh-CN.md) · [GitHub Pages](https://felixjiashengfu.github.io/physx-wasm-lab/) · [Download offline HTML](https://github.com/FelixJiashengFu/physx-wasm-lab/releases/latest/download/PhysX-Lab.html) · [Sample sweep CSV](examples/bridge-load.csv)

Run twelve interactive experiments with NVIDIA PhysX 5.12.0 in WebAssembly and Three.js. Watch the apparatus, select a body to trace its motion, and compare trials on the same time axis. The interface switches between English and Chinese.

![Pendulum wave in the interactive lab](docs/wave.png)

## Try a load test

1. Choose **Cable-stayed bridge**. Press **R** to restart and watch a 24 kg ball cross the span. The two middle panels define the midspan sag relative to the starting deck.
2. Select **Pin run**. Change the mass to 48 kg and release the slider. The solid trace shows the new measurement and the dashed trace shows the previous run. Press **P** to pause or resume.
3. Select **Sweep**. Use 2–50 kg, nine points and both solvers. This starts 18 independent six-second trials in a separate WASM instance. Export all values with **CSV**. Closing the dialog returns to the original experiment.

![Peak sag for nine loads and two solvers](docs/sweep.png)

In the [example run](examples/bridge-load.csv), the 50 kg load produced 23.42 cm peak sag under TGS and 24.33 cm under PGS. Each trial used a 3.5 m/s launch, 550 N/m stays, Earth gravity and 10 default position iterations. These results describe the numerical model. The bridge uses hinged rigid panels and tension-only elastic stays. It cannot predict real structural capacity.

## Experiment library

| Scene | What to investigate | Sweep output and duration |
| --- | --- | --- |
| Cable-stayed bridge | Vary mass, speed or stay stiffness | Peak midspan sag, 6 s |
| Shake table | Compare three stack widths under the same horizontal drive | Narrow stack’s top-block height at 8 s |
| Projectile range | Compare the analytical path at launch with the sampled trajectory | Estimated first landing range, 8 s |
| Incline race | Adjust slope and friction on two 8 m lanes | Time for sled A to finish, 8 s |
| Air track | Change cart masses, incoming speed and restitution | Cart B velocity after first contact, 4 s |
| Pendulum wave | Vary release angle, maximum length and number of bobs | Longest pendulum’s period, 10 s |
| Domino tower | Adjust tower height and starting impulse. Count tilted dominoes and displaced blocks | Live measurements |
| Wrecking ball | Compare the effect of ball mass on a three-tier structure | Live ball position |
| Newton’s cradle | Release one to three balls and compare the outer bobs | End angles and right bob velocity |
| Robot arm | Adjust four drives, stiffness, damping and trajectory | Joint angles, targets and velocities |
| Rotary chute | Adjust the speed of counter-rotating paddles | Mean speed and basin occupancy |
| Gravity well | Repeat an initial swarm with a seed, change the field strength or add bodies | Orbital radius of the first body |

Sweep points snap to the slider increments. Duplicate points collapse. An unfinished measurement is a dash in the table and a blank CSV field. Sweeps start from a clean setup and exclude user interactions. Changing solvers in the main view restarts the scene.

## Controls and data

- Drag the background to orbit, right-drag to pan, and scroll or pinch to zoom. Use **C** to reset the camera and **F** for focus mode. On narrow screens use the menu to switch scenes.
- Press **1–4** to probe, grab, shoot or apply a point impulse. A probe shows mass, position, speed and up to six seconds of trail. You can select a body by name in the paginated state table. The sliders icon beside Blast controls ball mass, speed, blast radius and kick.
- Use **P** to pause, **.** to advance exactly 1/60 s and **Space** to shoot from the center when the canvas is focused. Initial-condition sliders restart a trial. Gravity, materials, drive gains and other live controls act on the current run.
- The scope records each simulation step, independently of rendering. It retains 30 s plus the starting endpoint, at most 1,801 samples. Hover or use arrow keys, Shift + arrows, Home and End. A pinned reference survives restarts in one scene. Selecting another experiment clears it.
- **CSV** exports the current window including the experiment signal or all four joint records. **JSON** captures the active configuration, ordinary dynamic body poses and velocities, and articulation joint states. The camera icon saves the 3D view as a **PNG**.
- **Share setup** copies a URL for hosted pages or a parameter string for a standalone file. Paste either into another copy and choose **Load setup**. It restarts from the chosen conditions. It does not restore live positions, spawned bodies or previous measurements.

### Interpreting the measurements

The energy sum includes translational kinetic energy and uniform gravitational potential of ordinary dynamic bodies relative to y = 0. Rotation, elastic energy, the orbital potential and articulation links are excluded. The orbital attraction is softened near the core. The cradle uses 10 cm clearance to resolve successive contacts. Projectile landings are estimated from discrete steps and can fall outside the visible range in low gravity. The pendulum estimate includes finite bob inertia and a finite-angle approximation.

Simulated time can lag wall time on slower machines. The render loop caps catch-up at six steps per frame. Solver timings depend on browser clock precision. The arm and wrecking chain use at least 16 position and 4 velocity iterations, and the cradle uses at least 20 and 6. Material sliders change the default material only.

## Run and test

The source entry point uses a pinned CDN import map. Serve the root over HTTP with Python 3, or double-click **Start Lab.cmd** on Windows with Python on PATH.

```sh
python start.py
```

For a self-contained build, use Node.js 22+ with npm.

```sh
npm ci
npm run offline
```

Open **dist/PhysX-Lab.html** directly with a modern browser supporting WebGL 2, WebAssembly, import maps and gzip decompression. It embeds the engine, images and licenses. The separate **dist/index.html** uses local dependencies and must be served over HTTP, for example with `python dist/start.py`.

```sh
npm test
npx playwright install chromium
npm run test:browser
```

The browser suite can also use the executable specified by `CHROME_PATH` or a standard Windows Chrome installation. It checks numerical results in both solvers, batch cancellation, real pointer hits, exports, the mobile layout and opening the standalone file with networking disabled.

[The optional Python example](examples/ovphysx_08_demo.py) uses ovphysx and OpenUSD separately from the browser. Its dependencies and launch command are in the file.

## Components and licenses

[PhysX](https://github.com/NVIDIA-Omniverse/PhysX) is distributed under [BSD-3-Clause](licenses/PhysX.txt). [physx-js-webidl 2.9.1](https://github.com/fabmax/physx-js-webidl) and [Three.js 0.170.0](https://threejs.org/) carry their own [binding](licenses/physx-js-webidl.txt) and [renderer](licenses/Three.txt) licenses. The lab is [MIT licensed](LICENSE).
