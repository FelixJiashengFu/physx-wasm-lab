# PhysX Lab

[中文指南](README.zh-CN.md) · [中文实验手册](./docs/experiments.zh-CN.md) · [GitHub Pages](https://felixjiashengfu.github.io/physx-wasm-lab/) · [Download offline HTML](https://github.com/FelixJiashengFu/physx-wasm-lab/releases/latest/download/PhysX-Lab.html) · [Sample sweep CSV](examples/bridge-load.csv)

Explore **36 experiment topics** with NVIDIA PhysX 5.12.0 WebAssembly and Three.js. The interface switches between English and Chinese.

- **[Workbench](https://felixjiashengfu.github.io/physx-wasm-lab/)** lets you manipulate 3D models and replay the last 12 seconds. Start with three ion beams in the magnetic sector, or open a double slit in the wave tank.
- **[Measurement mode](https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=bridge&lang=en)** provides detailed measurements for 12 of those topics. Pin one run as a reference or [sweep a parameter](#try-a-load-test) across two solvers. The cable-stayed bridge uses a rolling ball to measure midspan sag.

[Run locally](#run-locally) · [Build a standalone HTML file](#standalone-build) · [Tests](#development)

![PhysX Lab. Three beams entering the magnetic sector and striking the detector at different positions.](./docs/sector.png)

## Four scales and 12 new experiments

Choose a scale in the library to open its first experiment. **All 36** restores the full list. Follow a link below to open a specific setup.

| Mode | Experiment 1 | Experiment 2 | Experiment 3 |
| --- | --- | --- | --- |
| **Micro** | [Vibrating sieve](https://felixjiashengfu.github.io/physx-wasm-lab/#sieve) | [Bead settling](https://felixjiashengfu.github.io/physx-wasm-lab/#settling) | [Droplet sorter](https://felixjiashengfu.github.io/physx-wasm-lab/#deflector) |
| **Everyday** | [Pool break](https://felixjiashengfu.github.io/physx-wasm-lab/#breakshot) | [Coupled carts](https://felixjiashengfu.github.io/physx-wasm-lab/#beats) | [Loop the loop](https://felixjiashengfu.github.io/physx-wasm-lab/#loop) |
| **Engineering** | [Rockfall barrier](https://felixjiashengfu.github.io/physx-wasm-lab/#rockfall) | [Skyscraper dampers](https://felixjiashengfu.github.io/physx-wasm-lab/#damper) | [Maglev launch](https://felixjiashengfu.github.io/physx-wasm-lab/#launch) |
| **Celestial** | [Binary stars](https://felixjiashengfu.github.io/physx-wasm-lab/#binary) | [Hohmann transfer](https://felixjiashengfu.github.io/physx-wasm-lab/#transfer) | [Jupiter flyby](https://felixjiashengfu.github.io/physx-wasm-lab/#flyby) |

[<img src="assets/sieve.webp" width="23%" alt="Vibrating sieve">](https://felixjiashengfu.github.io/physx-wasm-lab/#sieve) [<img src="assets/breakshot.webp" width="23%" alt="Pool break">](https://felixjiashengfu.github.io/physx-wasm-lab/#breakshot) [<img src="assets/rockfall.webp" width="23%" alt="Rockfall barrier">](https://felixjiashengfu.github.io/physx-wasm-lab/#rockfall) [<img src="assets/binary.webp" width="23%" alt="Binary stars">](https://felixjiashengfu.github.io/physx-wasm-lab/#binary)

**Try a comparison.** Under Earth gravity, launch into the loop at 9 and 14 m/s. Then switch to the Jupiter flyby. Change the side from +1 to −1 and compare heliocentric speed changes after exit.

Open **Experiment notes & units** for scaling and assumptions. The caption displays physical time. The transport clock counts timeline seconds. CSV `sim_time_s` and JSON `simTimeSec` give physical seconds. New JSON snapshots include `scale` and SI body states. Measurement keys identify their own units. The micro labs, pool and loop take four PhysX substeps per sample. Engineering uses 100 m and 10 s per model unit. The three two-body demonstrations use local frames and enlarged stars or spacecraft. The scale ranges describe experiment families. Each model has its own geometry, dynamics and conversion factors.

## Six scalable many-body experiments

Choose a **dynamic body count** in the experiment panel. The middle setting is the default. Switching counts restarts that experiment. Copy a setup link to share the scale, solver and slider values. The highest settings may run slower than real time. All six add measurements to the 60 Hz CSV and the JSON snapshot’s `measurements` object. A blank CSV cell means that an event has yet to occur.

| Workbench | Dynamic bodies | Experiment |
| --- | ---: | --- |
| [Mass spectrometer](https://felixjiashengfu.github.io/physx-wasm-lab/#spectrometer) | 768 / 3,072 / 9,216 | Set the speed spread to zero. For unit positive charge and masses of 1, 1.5 and 2 kg, double the field from 1.6 to 3.2 T. The mean impact distances should halve. |
| [Diffraction tank](https://felixjiashengfu.github.io/physx-wasm-lab/#diffraction) | 1,080 / 2,460 / 6,240 | Compare one and two apertures at 2.4 Hz. The dotted line samples spatial RMS displacement. Close the slits and watch the transmitted waves decay. |
| [Gas piston](https://felixjiashengfu.github.io/physx-wasm-lab/#compression) | 588 / 2,000 / 7,168 | Halve the volume and let the thermal speed relax. Compare the estimated kinetic pressure at each endpoint. |
| [Gyroscope array](https://felixjiashengfu.github.io/physx-wasm-lab/#gyroscopes) | 112 / 302 / 1,022 | Reverse axial spin. Compare signed azimuths of the counter-rotating pair and count upward-pointing axes across the bank. |
| [Parachute fleet](https://felixjiashengfu.github.io/physx-wasm-lab/#parachutes) | 288 / 1,152 / 3,200 | Apply a gust to 144–1,600 tethered canopy–payload pairs. Compare first landing times and downwind displacement for two mass classes. |
| [Magnetic domains](https://felixjiashengfu.github.io/physx-wasm-lab/#domains) | 768 / 3,072 / 6,912 | Set the field to +40, wait, return to zero and then try −40. Plot mean horizontal magnetization against field from the CSV to inspect remanence. |

The sector uses scaled, non-interacting test charges. It rotates velocity in the field and recycles particles at the detector. The tank is a driven scalar spring lattice with damped edges. Gas pressure comes from drift-corrected velocity variance in a weak thermal bath. Gyroscopes use annular inertia and spherical collision envelopes. Parachutes model quadratic drag with one tension-only tether per pair. The domain model uses planar rotors, nearest-neighbour coupling and local easy axes. The energy trace excludes field, coupling and spring energies.

## Five more large experiments

Use the scene library or append the fragment in the first column to the app URL. **Export → Copy setup link** captures the current numerical setup and solver for a fresh run. A link inherits the host's access rules.

| Scene | Experiment | What to measure |
| --- | --- | --- |
| `#suspension` | Load a **36 m span** with 2–8 trucks of 0.5–8 t. Vary the stiffness of 60 hangers, cut hangers in groups of 12, or rupture the middle hinge. | Compare maximum downward deflection of the 30 deck panels before and after cutting. |
| `#sluice` | Set up **864–4,320 individual grains**, then lift or close the motorized gate. Change the speed and size of the opening. | Compare the number of grains in the collection basin at the same simulated time. |
| `#rover` | Drive a **900 kg six-wheel rover** through seven gates on a ramp and staggered obstacles. Engage autopilot to repeat a lap. | Watch suspension travel, speed, gate count and laps. |
| `#ships` | Load a freighter with **84 unsecured containers**. Vary wave amplitude and heading or apply a roll impulse. | Compare roll angle and cargo centers off deck under head and beam seas. |
| `#fabric` | Set wind speed and yaw on a membrane with **540 physical nodes and 1,589 constraints**. Open the seam and draw the edges back together. | Inspect deflection, slit length and the 34 released connections during playback. |

## Four comparison experiments

| Workbench scene | Try this |
| --- | --- |
| `#bridge` | Roll a ball across 16 hinged deck panels. Compare midspan sag at two loads on the cable-stayed bridge. |
| `#quake` | Drive a shake table horizontally. Which of the three towers stays upright as amplitude increases? |
| `#projectile` | Vary launch angle and compare the predicted trajectory with the sampled first landing. |
| `#collision` | Send a cart down a frictionless track. Compare velocity and momentum after impact at two values of restitution. |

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

## Workbench controls and data

| Control | Action |
| --- | --- |
| Drag, right-drag, wheel | Orbit, pan, zoom. On touch screens, drag or pinch. |
| 1 / 2 / 3 / 4 | Inspect a body, grab and throw it, fire a sphere, or apply an impulse at the nearest PhysX ray hit. |
| Space | Shoot toward the center. Projectiles use speculative continuous collision detection. |
| P / . / R / F | Pause or play, advance one 1/60 s step, reset the scene, restore the camera. |
| WASD or arrow keys / B | Drive or brake in the rover scene. The on-screen buttons also accept simultaneous touches. |
| Timeline | Scrub up to 12 seconds of recent poses, play them back and return to the live solver. |
| Scope | Hover, touch or use arrow keys to inspect a six-second window. Expand to see live joint states or the fastest four bodies. |

- The workbench samples every 1/60 timeline second. Scaled scenes convert time and may take several physics steps per sample. Rendering has its own cadence. Stress tests can run slower than wall time on less powerful devices. Lower the grain count or disable debug lines to reduce load.
- **CSV** holds up to 60 seconds of samples. Rigid-body energy includes translation, rotation and gravitational potential. The orbit scene includes the softened central potential. These channels exclude work by actuators, spring energy, aerodynamic energy and fluid energy. Joint angles use degrees in the UI and radians in data exports.
- **JSON** exports live body and joint states, including velocities and orientations. **PNG** saves the 3D viewport. Setup links restart an experiment from its parameters. They omit past actions, current body poses and vehicle progress.
- **Playback is view-only.** Seeking changes render transforms and the scope while leaving PhysX untouched. Replacing a setup, breaking structural connections, or evicting old projectiles can shorten the available history. Switching between TGS and PGS rebuilds the scene. The same seeded initial inputs support comparisons between the two solvers.
- Friction and restitution sliders control the shared material. Individual demonstrations also use dedicated contact materials, damping and solver settings.

### Physical scope

PhysX handles the bodies, contacts, constraints and integration. The suspension bridge has a prescribed main cable curve, tension-only spring hangers and guided truck traction. The rover uses six ray-sampled spring and tire forces. The dam models **granular flow**. The membrane approximates pressure from relative wind on a deforming mesh. The ship uses sampled buoyancy and damping over a prescribed wave field. These educational models do not predict structural safety or resolve coupled fluid dynamics.

## Measurement mode

Use the scene library to enter measurement mode, or open `measure.html?scene=bridge`. Existing links such as `?scene=wave&count=12` still open the measurement view. For friction experiments, the workbench has five fixed materials while measurement mode has two adjustable lanes. For pendulum waves, the workbench compares the first and last periods while measurement mode lets you vary the number and length of the pendulums.

![Pendulum wave in the interactive lab](docs/wave.png)

### Try a load test

1. Choose **Cable-stayed bridge**. Press **R** to restart and watch a 24 kg ball cross the span. The two middle panels define the midspan sag relative to the starting deck.
2. Select **Pin run**. Change the mass to 48 kg and release the slider. The solid trace shows the new measurement and the dashed trace shows the previous run. Press **P** to pause or resume.
3. Select **Sweep**. Choose 2–50 kg, nine points and both solvers. Select **Run sweep** for 18 independent six-second trials in a separate WASM instance. Export all values with **CSV**. Closing the dialog returns to the original experiment.

![Peak sag for nine loads and two solvers](docs/sweep.png)

In the [example run](examples/bridge-load.csv), the 50 kg load produced 23.42 cm peak sag under TGS and 24.33 cm under PGS. Each trial used a 3.5 m/s launch, 550 N/m stays, Earth gravity and 10 default position iterations. These results describe the numerical model. The bridge uses hinged rigid panels and tension-only elastic stays. It cannot predict real structural capacity.

### Compare runs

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

### Measurement controls and data

- Drag the background to orbit, right-drag to pan, and scroll or pinch to zoom. Use **C** to reset the camera and **F** for focus mode. On narrow screens use the menu to switch scenes.
- Press **1–4** to probe, grab, shoot or apply a point impulse. A probe shows mass, position, speed and up to six seconds of trail. You can select a body by name in the paginated state table. The sliders icon beside Blast controls ball mass, speed, blast radius and kick.
- Use **P** to pause, **.** to advance exactly 1/60 s and **Space** to shoot from the center when the canvas is focused. Initial-condition sliders restart a trial. Gravity, materials, drive gains and other live controls act on the current run.
- The scope records each simulation step, independently of rendering. It retains 30 s plus the starting endpoint, at most 1,801 samples. Hover or use arrow keys, Shift + arrows, Home and End. A pinned reference survives restarts in one scene. Selecting another experiment clears it.
- **CSV** exports the current window including the experiment signal or all four joint records. **JSON** captures the active configuration, ordinary dynamic body poses and velocities, and articulation joint states. The camera icon saves the 3D view as a **PNG**.
- **Share setup** copies a URL for hosted pages or a parameter string for a standalone file. Paste either into another copy and choose **Load setup**. It restarts from the chosen conditions. It does not restore live positions, spawned bodies or previous measurements.

### Interpreting the measurements

In measurement mode the energy sum includes translational kinetic energy and uniform gravitational potential of ordinary dynamic bodies relative to y = 0. Rotation, elastic energy, the orbital potential and articulation links are excluded. The orbital attraction is softened near the core. The cradle uses 10 cm clearance to resolve successive contacts. Projectile landings are estimated from discrete steps and can fall outside the visible range in low gravity. The pendulum estimate includes finite bob inertia and a finite-angle approximation.

Simulated time can lag wall time on slower machines. The render loop caps catch-up at six steps per frame. Solver timings depend on browser clock precision. The arm and wrecking chain use at least 16 position and 4 velocity iterations, and the cradle uses at least 20 and 6. Material sliders change the default material only.

## Run locally

The runtime files, fonts and icons are included in the repository. Use a modern browser with WebGL 2, WebAssembly and import maps. Run `python start.py` from the project directory, or double-click **Start Lab.cmd** on Windows with Python on PATH. To choose a specific port instead, run this command and open [localhost:3000](http://localhost:3000/).

```sh
python3 -m http.server 3000 --bind 127.0.0.1
```

Try [a lighter suspension bridge load](http://localhost:3000/#suspension?c0=1&c1=4&c2=28) and [a heavier load](http://localhost:3000/#suspension?c0=6&c1=4&c2=28). The static site also works in a subdirectory. Serve `.mjs` as JavaScript and `.wasm` as `application/wasm`. Opening the source HTML files via `file://` will prevent module or WASM loading in most browsers.

## Standalone build

The [download link](https://github.com/FelixJiashengFu/physx-wasm-lab/releases/latest/download/PhysX-Lab.html) points to the latest published release. Merging changes into `main` does not update that file automatically. To build both modes from this checkout, use Node.js 22 or later and npm.

```sh
npm ci
npm run offline
```

Open **dist/PhysX-Lab.html** directly with a browser that also supports gzip decompression. The file embeds the engine, images and licenses. To serve the separate static distribution over HTTP, use `python dist/start.py`.

## Development

After `npm ci`, run the tests with these commands. Use `npm run vendor` to regenerate the checked-in browser assets from the pinned packages.

```sh
npm test
npx playwright install chromium
npm run test:browser
```

The Node tests execute the WASM build and cover scene cleanup, raycasting, thin-wall collisions, replay, exports and physical behavior in both solvers. The measurement browser suite checks numerical results, batch cancellation, pointer hits, downloads, mobile controls and opening the standalone build with networking disabled. Set `CHROME_PATH` to an existing browser executable or use the default Windows Chrome installation.

For a separate workbench check, install Python Playwright and Chromium, then run `python tests/browser.py`. It starts a temporary loopback server. Set `CHROMIUM` to an existing browser executable if needed.

- [Engine and scene lifecycle](./src/physx-bridge.js) · [Studio renderer](./src/studio.js) · [Tools](./src/tools.js)
- [Large experiments](./src/large/) · [Core scenes](./src/scenes.js) · [Pendulums, ramps and beads](./src/experiments.js)
- [Measurement mode](./src/measure/) · [Experiment catalog](./src/catalog.js) · [Parameter sweeps](./src/sweep.js)
- [Pose history](./src/history.js) · [Sampling and exports](./src/telemetry-data.js) · [Interactive scope](./src/telemetry.js)
- [Companion OpenUSD example](./examples/ovphysx_08_demo.py) for Linux or Windows with `ovphysx`, `physx-usd-schemas` and `newton-usd-schemas`. This optional Python workflow is independent of the browser.

## Credits

Project code is [MIT licensed](./LICENSE). Third-party files retain their own notices. [PhysX](./vendor/physx/PhysX-LICENSE.md) · [physx-js-webidl 2.9.1](./vendor/physx/LICENSE) · [Three.js r170](./vendor/three/LICENSE) · [Lucide](./vendor/icons/LICENSE) · [Inter](./vendor/fonts/Inter-LICENSE) · [JetBrains Mono](./vendor/fonts/JetBrainsMono-LICENSE).

The standalone build also includes the [PhysX BSD-3-Clause license](licenses/PhysX.txt), [WebIDL bindings license](licenses/physx-js-webidl.txt) and [Three.js license](licenses/Three.txt). The [bindings project](https://github.com/fabmax/physx-js-webidl) targets [NVIDIA PhysX](https://github.com/NVIDIA-Omniverse/PhysX). [Three.js](https://threejs.org/) renders the scenes.
