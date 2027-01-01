<h1 align="center"><img src="assets/mark.svg" width="32" alt=""> PhysX Lab</h1>

<p align="center">
  Run paired galaxy flybys with <strong>NVIDIA Warp</strong> and compare <strong>33 physics engine configurations</strong> frame by frame in your browser.
</p>

<p align="center">
  <a href="https://felixjiashengfu.github.io/physx-wasm-lab/warp.html?lang=en&amp;tilt=25&amp;vs=155&amp;frame=600&amp;paused=1"><img src="docs/gallery/flyby-link-en.svg" height="38" alt="Try NVIDIA Warp"></a> &nbsp;
  <a href="https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&amp;dim=3&amp;a=physx&amp;b=warp&amp;case=stack&amp;count=48&amp;hz=60&amp;trials=9&amp;chart=gap&amp;frame=46"><img src="docs/gallery/compare-link-en.svg" height="38" alt="Compare engines"></a> &nbsp;
  <a href="https://github.com/FelixJiashengFu/physx-wasm-lab/releases/latest/download/PhysX-Lab.html"><img src="docs/gallery/offline-en.svg" height="38" alt="Offline HTML"></a>
</p>

<p align="center"><a href="https://github.com/FelixJiashengFu/physx-wasm-lab#start-of-content" title="Open the repository and select Star at the top right"><img src=".github/star.svg" width="192" height="36" alt="Star on GitHub · physx-wasm-lab"></a></p>

<p align="center">
  <a href="README.zh-CN.md">简体中文</a> ·
  <a href="https://github.com/FelixJiashengFu/physx-wasm-lab/releases/tag/v1.3.0">v1.3.0</a> ·
  <a href="https://felixjiashengfu.github.io/physx-wasm-lab/">36&nbsp;PhysX&nbsp;experiments</a> ·
  <a href="https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=bridge&amp;lang=en">12&nbsp;measurement&nbsp;topics</a> ·
  <a href="https://github.com/FelixJiashengFu/physx-wasm-lab/releases/latest/download/PhysX-Lab-source.zip">Source&nbsp;ZIP</a>
</p>

<a name="nvidia-warp"></a>

## NVIDIA Warp galactic flyby

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <a href="https://felixjiashengfu.github.io/physx-wasm-lab/warp.html?lang=en&amp;tilt=25&amp;frame=600&amp;paused=1"><img src="docs/gallery/warp-prograde.png" width="100%" alt="A long orange tidal tail curves below the two galaxy cores."></a><br>
      <a href="https://felixjiashengfu.github.io/physx-wasm-lab/warp.html?lang=en&amp;tilt=25&amp;frame=600&amp;paused=1"><strong>Prograde · 25°</strong></a><br>
      <strong>37.63%</strong> beyond 15&nbsp;kpc
    </td>
    <td width="50%" align="center" valign="top">
      <a href="https://felixjiashengfu.github.io/physx-wasm-lab/warp.html?lang=en&amp;tilt=155&amp;frame=600&amp;paused=1"><img src="docs/gallery/warp-retrograde.png" width="100%" alt="The orange disk stays compact while the blue tidal tail keeps the same shape."></a><br>
      <a href="https://felixjiashengfu.github.io/physx-wasm-lab/warp.html?lang=en&amp;tilt=155&amp;frame=600&amp;paused=1"><strong>Retrograde · 155°</strong></a><br>
      <strong>11.25%</strong> beyond 15&nbsp;kpc
    </td>
  </tr>
</table>

**What happened to the orange tail?** Both views show 32,768 tracers at the same instant, 94.3 million years after closest approach. Only the companion disk’s tilt changes. In the prograde run, **37.63%** of its orange tracers lie more than 15 kpc from its centre. In the retrograde run, that share falls to **11.25%**. [Open both runs together](https://felixjiashengfu.github.io/physx-wasm-lab/warp.html?lang=en&tilt=25&vs=155&frame=600&paused=1) and use one timeline and camera to follow the tails.

The [flyby](https://felixjiashengfu.github.io/physx-wasm-lab/warp.html?lang=en) supports up to **65,536 tracers**. We wrote the [simulation kernels](examples/warp_lab/kernels.py) in [NVIDIA Warp](https://github.com/NVIDIA/warp). Your browser runs them on the CPU via WebAssembly. The [Python example](docs/warp.md#reproduce--本机复算) runs the same kernels on CPU or CUDA.

**Does a larger tilt always weaken the tail?** Run the 15-tilt sweep. At frame 600 the lowest sampled fraction is 8.44% at 135°. At 180° it rises to 15.73%. Distance alone cannot establish escape. Explore the [time map](docs/gallery/tilt-map-en.png), [2,415 samples](examples/warp-tilts.csv) and [180 runs at different step sizes and tracer counts](docs/quantitative.md).

[Flyby controls and chart](docs/gallery/warp-en.png) · [Download 161 samples](https://github.com/FelixJiashengFu/physx-wasm-lab/releases/latest/download/Warp-Flyby.csv) · [Model and assumptions](docs/warp.md)

<a name="compare-physics-engines"></a>

## Compare 33 physics engine configurations

**[3D · 17 configurations](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=3&a=physx&b=warp&case=stack&count=48&hz=60&trials=9)** — Compare PhysX TGS and NVIDIA Warp · Lab on a 48-box stack. Drag the timeline to inspect both simulations at the same step.

**[2D · 16 configurations](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=2&a=box2d3&b=matter&case=bounce&trials=9)** — Drop the same ball in Box2D v3 and Matter.js. Compare the first rebound, then try a projectile or a two-ball collision.

[Inspect frame 46](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=3&a=physx&b=warp&case=stack&count=48&hz=60&trials=9&chart=gap&frame=46). The mean heights differ by only 1.98 mm, yet the root mean square (RMS) distance between matching centres reaches 23.18 mm. Box 42 differs by 54.41 mm. Select **A vs B** to jump to the first threshold crossing or peak, or **Ideal error** for flight, rebound and collision. The [frame CSV](examples/physx-warp-stack.csv) contains all 181 frames.

Choose **Run group** for the current dimension or **Run all** for all 33. Export timings and measurements as CSV or JSON. The count includes different bindings, ports and solver settings. For example, PhysX TGS and PGS share the same engine.

<details>
<summary><strong>Open any of the 33 configurations</strong></summary>

Each link opens the stack with the selected configuration on side A. Side B uses PhysX TGS in 3D or Box2D v3 in 2D. Selecting either reference pairs it with Warp or Matter.js, respectively.

**3D · 17**

- WebAssembly (10) — [PhysX · TGS](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=3&a=physx&b=warp&case=stack) · [PhysX · PGS](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=3&a=physx-pgs&b=physx&case=stack) · [NVIDIA Warp · Lab](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=3&a=warp&b=physx&case=stack) · [Rapier 3D](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=3&a=rapier3d&b=physx&case=stack) · [Jolt](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=3&a=jolt&b=physx&case=stack) · [Bullet · Ammo.js](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=3&a=ammo&b=physx&case=stack) · [Bullet · Bullet TS](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=3&a=bullet&b=physx&case=stack) · [MuJoCo](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=3&a=mujoco&b=physx&case=stack) · [Box3D](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=3&a=box3d&b=physx&case=stack) · [ODE.js](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=3&a=ode&b=physx&case=stack)

- JavaScript (7) — [Cannon-es](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=3&a=cannon&b=physx&case=stack) · [OimoPhysics](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=3&a=oimophysics&b=physx&case=stack) · [Oimo.js](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=3&a=oimo&b=physx&case=stack) · [Crashcat](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=3&a=crashcat&b=physx&case=stack) · [Goblin Physics](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=3&a=goblin&b=physx&case=stack) · [Bearing 3D](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=3&a=bearing3d&b=physx&case=stack) · [Triforge](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=3&a=triforge&b=physx&case=stack)

**2D · 16**

- WebAssembly (4) — [Rapier 2D](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=2&a=rapier2d&b=box2d3&case=stack) · [Box2D v3](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=2&a=box2d3&b=matter&case=stack) · [Box2D v2](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=2&a=box2d&b=box2d3&case=stack) · [LiquidFun](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=2&a=liquidfun&b=box2d3&case=stack)

- JavaScript (12) — [Box2D.ts](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=2&a=box2dts&b=box2d3&case=stack) · [Planck.js](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=2&a=planck&b=box2d3&case=stack) · [Matter.js](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=2&a=matter&b=box2d3&case=stack) · [p2-es](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=2&a=p2&b=box2d3&case=stack) · [Chipmunk.js](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=2&a=chipmunk&b=box2d3&case=stack) · [Nape.js](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=2&a=nape&b=box2d3&case=stack) · [PhysicsJS](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=2&a=physicsjs&b=box2d3&case=stack) · [Bearing 2D](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=2&a=bearing2d&b=box2d3&case=stack) · [Nexus2D](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=2&a=nexus&b=box2d3&case=stack) · [PhysEngine](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=2&a=physengine&b=box2d3&case=stack) · [BumpR](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=2&a=bumpr&b=box2d3&case=stack) · [Flare](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=2&a=flare&b=box2d3&case=stack)

[Versions, solver settings and licenses](docs/benchmarks/engines.md)

</details>

<a href="https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&amp;dim=3&amp;a=physx&amp;b=warp&amp;case=stack&amp;count=48&amp;hz=60&amp;trials=9&amp;chart=gap&amp;frame=46"><img src="docs/gallery/compare-en.png" width="100%" alt="Frame 46 of the stack. Circles identify box 42, with RMS and maximum distances below."></a>

**Reading the Warp comparison.** The lab’s Warp solver keeps boxes axis-aligned. PhysX also computes rotation. The times in this screenshot come from one browser run. See the [144 paired trials](docs/warp.md#paired-browser-runs) at 60 and 120 Hz for medians and quartiles. These are CPU measurements.

<details>
<summary><strong>Original benchmark · 32 configurations and 2,304 timed trials</strong></summary>

The [original benchmark](docs/benchmarks/README.md) predates the Warp trials. It ran on a Ryzen 9 9950X3D, Windows x64 and headless Chrome 159 on 26 December 2026. Each timing below is the median **milliseconds per step** across nine fresh worlds at 60 Hz. Flight error measures distance from the exact position after one second. [Raw CSV and JSON](docs/benchmarks/data/)

<!-- benchmark-summary:start -->
| Group | Selected profile | 48 boxes | 48-box Q1–Q3 | 192 boxes | Flight error (mm) |
|---|---|---:|---:|---:|---:|
| 3D | PhysX · TGS | 0.069 | 0.068–0.093 | 0.389 | 8.172 |
| 3D | PhysX · PGS | 0.055 | 0.048–0.074 | 0.277 | 81.750 |
| 3D | Box3D | 0.058 | 0.056–0.070 | 0.226 | 20.434 |
| 3D | Rapier 3D | 0.146 | 0.141–0.147 | 0.536 | 20.434 |
| 3D | Jolt | 0.491 | 0.471–0.495 | 1.978 | 81.750 |
| 3D | Bullet · Ammo.js | 0.115 | 0.105–0.136 | 0.463 | 81.750 |
| 3D | MuJoCo | 0.248 | 0.202–0.251 | 0.979 | 81.750 |
| 3D | Cannon-es | 0.521 | 0.499–0.526 | 2.240 | 81.750 |
| 2D | Box2D v3 | 0.038 | 0.037–0.038 | 0.081 | 20.434 |
| 2D | Box2D v2 | 0.037 | 0.033–0.040 | 0.136 | 81.750 |
| 2D | Matter.js | 0.042 | 0.042–0.043 | 0.173 | 81.750 |
| 2D | Rapier 2D | 0.049 | 0.048–0.058 | 0.255 | 20.434 |
<!-- benchmark-summary:end -->

**What changed with the workload?** At 48 boxes, PhysX PGS took 0.055 ms per step and Box3D took 0.058 ms. Their middle 50% intervals overlapped. At 192 boxes the medians were 0.277 and 0.226 ms. In the separate projectile experiment, PhysX TGS had an 8.17 mm endpoint error versus 81.75 mm for PGS. The lower step time did not predict lower error.

**Check the stack before comparing speed.** At 48 boxes and 60 Hz, all 48 Triforge centres and 42 Nexus2D centres ended outside the slab or below ground. PhysicsJS and BumpR produced lower stacks. These rows remain flagged in the [complete results](docs/benchmarks/results.md). The archive covers **2,304 timed trials** across 24–192 boxes and 60/120 Hz, with quartiles and individual trial times.

</details>

Flare supports only box stacks. MuJoCo retains compliant contacts. The [comparison guide](docs/benchmarks/engines.md) documents the solver settings, bindings and limitations.

<p align="center">
  <a href="#nvidia-warp-galactic-flyby">Warp</a> ·
  <a href="#compare-33-physics-engine-configurations">Benchmarks</a> ·
  <a href="#physx-experiments-across-four-scales">Gallery</a> ·
  <a href="#experiment-index">Index</a> ·
  <a href="#workbench-controls-and-data">Controls</a> ·
  <a href="#measurement-mode">Measure</a> ·
  <a href="#run-locally">Downloads</a>
</p>

<a name="four-scales-and-12-new-experiments"></a>

## PhysX experiments across four scales

Select a screenshot for a closer look, or open the experiment from its title. All four views were captured in the live workbench.

<table>
  <tr>
    <td width="50%" valign="top">
      <strong>01 · Micro</strong><br>
      <a href="https://felixjiashengfu.github.io/physx-wasm-lab/#sieve">Vibrating sieve</a><br>
      <a href="docs/gallery/sieve-en.webp"><img src="docs/gallery/sieve-en.webp" width="100%" alt="Cyan beads drop through the slots while larger orange beads remain on the moving screen."></a>
      <br>
      At 0.55 mm, 51 cyan beads have passed through the sieve. All 120 orange beads remain above it.
    </td>
    <td width="50%" valign="top">
      <strong>02 · Everyday</strong><br>
      <a href="https://felixjiashengfu.github.io/physx-wasm-lab/#loop">Loop the loop</a><br>
      <a href="docs/gallery/loop-en.webp"><img src="docs/gallery/loop-en.webp" width="100%" alt="An orange ball launched at 14 m/s approaches the top of the circular track."></a>
      <br>
      At 14 m/s the ball nears the top. Try 9 m/s and watch where contact breaks.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <strong>03 · Engineering</strong><br>
      <a href="https://felixjiashengfu.github.io/physx-wasm-lab/#rockfall">Rockfall barrier</a><br>
      <a href="docs/gallery/rockfall-en.webp"><img src="docs/gallery/rockfall-en.webp" width="100%" alt="A field of falling rocks approaches a striped barrier above the road."></a>
      <br>
      A 100 m barrier stands between 72 rocks and the road. Lower it and compare the count.
    </td>
    <td width="50%" valign="top">
      <strong>04 · Celestial</strong><br>
      <a href="https://felixjiashengfu.github.io/physx-wasm-lab/#transfer">Hohmann transfer</a><br>
      <a href="docs/gallery/transfer-en.webp"><img src="docs/gallery/transfer-en.webp" width="100%" alt="A spacecraft reaches the outer orbit after a second burn near apoapsis."></a>
      <br>
      At 18,000 km from Earth’s centre, the probe fires again. What if it skips this burn?
    </td>
  </tr>
</table>

<details>
<summary><strong>Binary stars · measure the orbital period</strong></summary>

<a href="https://felixjiashengfu.github.io/physx-wasm-lab/#binary?c0=0.85&amp;c1=1.1&amp;speed=2"><img src="docs/gallery/binary-orbit.webp" width="100%" alt="Two stars in the binary experiment, with their shared centre of mass marked in white"></a>

<p align="center">
  <a href="https://felixjiashengfu.github.io/physx-wasm-lab/#binary?c0=0.85&amp;c1=1.1&amp;speed=2">Run the binary experiment</a> · With the stars 1.1 AU apart and a 0.85 M☉ companion, one orbit took <strong>309.8 simulated days</strong>.
</p>

</details>

### The 12 scale experiments

Choose a scale in the library to open its first experiment. **All 36** restores the full list. Follow a link below to open a specific setup.

| Mode | Experiment 1 | Experiment 2 | Experiment 3 |
| --- | --- | --- | --- |
| [<img src="assets/sieve.webp" alt="Vibrating sieve" width="78">](https://felixjiashengfu.github.io/physx-wasm-lab/#sieve)<br>**Micro** | [Vibrating sieve](https://felixjiashengfu.github.io/physx-wasm-lab/#sieve) | [Bead settling](https://felixjiashengfu.github.io/physx-wasm-lab/#settling) | [Droplet sorter](https://felixjiashengfu.github.io/physx-wasm-lab/#deflector) |
| [<img src="assets/breakshot.webp" alt="Pool break" width="78">](https://felixjiashengfu.github.io/physx-wasm-lab/#breakshot)<br>**Everyday** | [Pool break](https://felixjiashengfu.github.io/physx-wasm-lab/#breakshot) | [Coupled carts](https://felixjiashengfu.github.io/physx-wasm-lab/#beats) | [Loop the loop](https://felixjiashengfu.github.io/physx-wasm-lab/#loop) |
| [<img src="assets/rockfall.webp" alt="Rockfall barrier" width="78">](https://felixjiashengfu.github.io/physx-wasm-lab/#rockfall)<br>**Engineering** | [Rockfall barrier](https://felixjiashengfu.github.io/physx-wasm-lab/#rockfall) | [Skyscraper dampers](https://felixjiashengfu.github.io/physx-wasm-lab/#damper) | [Maglev launch](https://felixjiashengfu.github.io/physx-wasm-lab/#launch) |
| [<img src="assets/binary.webp" alt="Binary stars" width="78">](https://felixjiashengfu.github.io/physx-wasm-lab/#binary)<br>**Celestial** | [Binary stars](https://felixjiashengfu.github.io/physx-wasm-lab/#binary) | [Hohmann transfer](https://felixjiashengfu.github.io/physx-wasm-lab/#transfer) | [Jupiter flyby](https://felixjiashengfu.github.io/physx-wasm-lab/#flyby) |

> **Try a comparison.** Under Earth gravity, launch into the loop at [9 m/s](https://felixjiashengfu.github.io/physx-wasm-lab/#loop?c0=9) and [14 m/s](https://felixjiashengfu.github.io/physx-wasm-lab/#loop?c0=14). Then switch to the [Jupiter flyby](https://felixjiashengfu.github.io/physx-wasm-lab/#flyby). Change the side from +1 to −1 and compare heliocentric speed changes after exit.

<details>
<summary><strong>How to read physical time, timeline time and SI exports</strong></summary>

Open **Experiment notes & units** for scaling and assumptions. The caption displays physical time. The transport clock counts timeline seconds. CSV `sim_time_s` and JSON `simTimeSec` give physical seconds. New JSON snapshots include `scale` and SI body states. Measurement keys identify their own units. The micro labs, pool and loop take four PhysX substeps per sample. Engineering uses 100 m and 10 s per model unit. The three two-body demonstrations use local frames and enlarged stars or spacecraft. The scale ranges describe experiment families. Each model has its own geometry, dynamics and conversion factors.

</details>

## Experiment index

The workbench and measurement mode use NVIDIA PhysX 5.12.0 WebAssembly and Three.js. The 24 experiments below and the [12 scale experiments](#the-12-scale-experiments) make up the full library. Use the top bar to switch between English and Chinese.

- **[Workbench](https://felixjiashengfu.github.io/physx-wasm-lab/)** lets you manipulate 3D models and replay the last 12 seconds. Start with three ion beams in the magnetic sector, or open a double slit in the wave tank.
- **[Measurement mode](https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=bridge&lang=en)** provides detailed measurements for 12 of those topics. Pin one run as a reference or [sweep a parameter](#try-a-load-test) across two solvers. The cable-stayed bridge uses a rolling ball to measure midspan sag.

![PhysX Lab. Three beams entering the magnetic sector and striking the detector at different positions.](./docs/sector.png)

<a name="six-scalable-many-body-experiments"></a>

<details>
<summary><strong>Six scalable many-body experiments · up to 9,216 bodies</strong></summary>

Choose a **dynamic body count** in the experiment panel. The middle setting is the default. Switching counts restarts that experiment. Copy a setup link to share the scale, solver and slider values. The highest settings may run slower than real time. All six add measurements to the 60 Hz CSV and the JSON snapshot’s `measurements` object. A blank CSV cell means that an event has yet to occur.

| Workbench | Dynamic bodies | Experiment |
| --- | ---: | --- |
| [Mass spectrometer](https://felixjiashengfu.github.io/physx-wasm-lab/#spectrometer) | 768 / 3,072 / 9,216 | Set the speed spread to zero. For unit positive charge and masses of 1, 1.5 and 2 kg, double the field from 1.6 to 3.2 T. The mean impact distances should halve. |
| [Diffraction tank](https://felixjiashengfu.github.io/physx-wasm-lab/#diffraction) | 1,080 / 2,460 / 6,240 | Compare one and two apertures at 2.4 Hz. The dotted line samples spatial RMS displacement. Close the slits and watch the transmitted waves decay. |
| [Gas piston](https://felixjiashengfu.github.io/physx-wasm-lab/#compression) | 588 / 2,000 / 7,168 | Halve the volume and let the thermal speed relax. Compare the estimated kinetic pressure at each endpoint. |
| [Gyroscope array](https://felixjiashengfu.github.io/physx-wasm-lab/#gyroscopes) | 112 / 302 / 1,022 | Reverse axial spin. Compare signed azimuths of the counter-rotating pair and count upward-pointing axes across the bank. |
| [Parachute fleet](https://felixjiashengfu.github.io/physx-wasm-lab/#parachutes) | 288 / 1,152 / 3,200 | Apply a gust to 144–1,600 tethered canopy–payload pairs. Compare mean first landing times and downwind displacement for two mass classes. |
| [Magnetic domains](https://felixjiashengfu.github.io/physx-wasm-lab/#domains) | 768 / 3,072 / 6,912 | Set the field to +40, wait, return to zero and then try −40. Plot mean horizontal magnetization against field from the CSV to inspect remanence. |

**What the six models compute**

The sector uses scaled, non-interacting test charges. It rotates velocity in the field and recycles particles at the detector. The tank is a driven scalar spring lattice with damped edges. Gas pressure comes from drift-corrected velocity variance in a weak thermal bath. Gyroscopes use annular inertia and spherical collision envelopes. Parachutes model quadratic drag with one tension-only tether per pair. The domain model uses planar rotors, nearest-neighbour coupling and local easy axes. The energy trace excludes field, coupling and spring energies.

</details>

<a name="five-more-large-experiments"></a>

<details>
<summary><strong>Five more large experiments · bridges, grains, vehicles, waves and fabric</strong></summary>

Use the scene library or append the fragment in the first column to the app URL. **Export → Copy setup link** captures the current numerical setup and solver for a fresh run. A link inherits the host's access rules.

| Scene | Experiment | What to measure |
| --- | --- | --- |
| [Suspension bridge](https://felixjiashengfu.github.io/physx-wasm-lab/#suspension)<br><code>#suspension</code> | Load a **36 m span** with 2–8 trucks of 0.5–8 t. Vary the stiffness of 60 hangers, cut hangers in groups of 12, or rupture the middle hinge. | Compare maximum downward deflection of the 30 deck panels before and after cutting. |
| [Granular dam](https://felixjiashengfu.github.io/physx-wasm-lab/#sluice)<br><code>#sluice</code> | Set up **864–4,320 individual grains**, then lift or close the motorized gate. Change the speed and size of the opening. | Compare the number of grains in the collection basin at the same simulated time. |
| [Rover course](https://felixjiashengfu.github.io/physx-wasm-lab/#rover)<br><code>#rover</code> | Drive a **900 kg six-wheel rover** through seven gates on a ramp and staggered obstacles. Engage autopilot to repeat a lap. | Watch suspension travel, speed, gate count and laps. |
| [Cargo at sea](https://felixjiashengfu.github.io/physx-wasm-lab/#ships)<br><code>#ships</code> | Load a freighter with **84 unsecured containers**. Vary wave amplitude and heading or apply a roll impulse. | Compare roll angle and cargo centers off deck under head and beam seas. |
| [Wind tunnel](https://felixjiashengfu.github.io/physx-wasm-lab/#fabric)<br><code>#fabric</code> | Set wind speed and yaw on a membrane with **540 physical nodes and 1,589 constraints**. Open the seam and draw the edges back together. | Inspect deflection, slit length and the 34 released connections during playback. |

</details>

<a name="four-comparison-experiments"></a>

<details>
<summary><strong>Four comparison experiments · loads, shaking, trajectories and collisions</strong></summary>

| Workbench scene | Try this |
| --- | --- |
| [Cable-stayed bridge](https://felixjiashengfu.github.io/physx-wasm-lab/#bridge)<br><code>#bridge</code> | Roll a ball across 16 hinged deck panels. Compare midspan sag at two loads on the cable-stayed bridge. |
| [Shake table](https://felixjiashengfu.github.io/physx-wasm-lab/#quake)<br><code>#quake</code> | Drive a shake table horizontally. Which of the three towers stays upright as amplitude increases? |
| [Projectile range](https://felixjiashengfu.github.io/physx-wasm-lab/#projectile)<br><code>#projectile</code> | Vary launch angle and compare the predicted trajectory with the sampled first landing. |
| [Air track](https://felixjiashengfu.github.io/physx-wasm-lab/#collision)<br><code>#collision</code> | Send a cart down a frictionless track. Compare velocity and momentum after impact at two values of restitution. |

</details>

<a name="nine-core-experiments"></a>

<details>
<summary><strong>Nine core experiments · pendulums, friction, robots and more</strong></summary>

| Workbench scene | Try this |
| --- | --- |
| [Pendulum wave](https://felixjiashengfu.github.io/physx-wasm-lab/#pendulum)<br><code>#pendulum</code> | Release 12 different pendulum lengths together. Compare the measured first and last periods. |
| [Inclined planes](https://felixjiashengfu.github.io/physx-wasm-lab/#friction)<br><code>#friction</code> | Increase the five-lane incline from 24° to 45°. Compare sliding distances against each lane's fixed friction coefficient. |
| [Galton board](https://felixjiashengfu.github.io/physx-wasm-lab/#galton)<br><code>#galton</code> | Offset the feed on an eight-row Galton board. Compare first entries across nine bins, up to 96 beads. |
| [Domino tower](https://felixjiashengfu.github.io/physx-wasm-lab/#stack)<br><code>#stack</code> | Set the tower height and the initial speed of a 16-tile chain, then push the first domino. The default tower has 72 blocks. |
| [Robotic arm](https://felixjiashengfu.github.io/physx-wasm-lab/#articulation)<br><code>#articulation</code> | Tune PD gains or manually drive a four-axis reduced-coordinate arm. Compare commanded and actual angles. |
| [Wrecking ball](https://felixjiashengfu.github.io/physx-wasm-lab/#wrecking)<br><code>#wrecking</code> | Vary the mass of a six-link wrecking ball and watch it strike a three-level structure. |
| [Newton’s cradle](https://felixjiashengfu.github.io/physx-wasm-lab/#cradle)<br><code>#cradle</code> | Release one, two or three steel balls on planar revolute joints. |
| [Motor chute](https://felixjiashengfu.github.io/physx-wasm-lab/#pachinko)<br><code>#pachinko</code> | Reverse the motor paddles under a 65-body chute. The gap between the ramps lets the pieces reach the paddles. |
| [Gravity well](https://felixjiashengfu.github.io/physx-wasm-lab/#orbital)<br><code>#orbital</code> | Vary the softened central field in zero gravity and inject more orbiting bodies. |

</details>

## Workbench controls and data

Press <kbd>/</kbd> to search by Chinese or English name or scene ID. Enter opens the first match. Try `beats`, expand the scope, and select **Interval**. Drag across the trace for endpoint values, mean, extrema and their times. The [1–3.5 s example](docs/gallery/interval-en.png) contains 151 samples. Interval CSV saves all channels for that selection. In replay, the snapshot ends at the displayed frame.

| Control | Action |
| --- | --- |
| Drag, right-drag, wheel | Orbit, pan, zoom. On touch screens, drag or pinch. |
| <kbd>1</kbd> / <kbd>2</kbd> / <kbd>3</kbd> / <kbd>4</kbd> | Inspect a body, grab and throw it, fire a sphere, or apply an impulse at the nearest PhysX ray hit. |
| <kbd>Space</kbd> | Shoot toward the center. Projectiles use speculative continuous collision detection. |
| <kbd>P</kbd> / <kbd>.</kbd> / <kbd>R</kbd> / <kbd>F</kbd> | Pause or play, advance one 1/60 s timeline step, reset the scene, restore the camera. |
| <kbd>WASD</kbd> or arrow keys / <kbd>B</kbd> | Drive or brake in the rover scene. The on-screen buttons also accept simultaneous touches. |
| Timeline | Scrub up to 12 seconds of recent poses, play them back and return to the live solver. |
| Scope | Hover, touch or use arrow keys to inspect a six-second window. Expand to see live joint states or the fastest four bodies. |

<details>
<summary><strong>Sampling, exports and playback</strong></summary>

- The workbench samples every 1/60 timeline second. Scaled scenes convert time and may take several physics steps per sample. Rendering has its own cadence. Stress tests can run slower than wall time on less powerful devices. Lower the grain count or disable debug lines to reduce load.
- **CSV** holds up to 60 timeline seconds of samples. Rigid-body energy includes translation, rotation and gravitational potential. The orbit scene includes the softened central potential. The coupled carts and tower damper include elastic potential. The celestial scenes include gravitational potential. Other spring energies, actuator work, aerodynamic energy and fluid energy are excluded. The live scope shows joint angles in degrees. Interval analysis and exported data use radians.
- **JSON** exports live body and joint states, including velocities and orientations. **PNG** saves the 3D viewport. Setup links restart an experiment from its parameters. They omit past actions, current body poses and vehicle progress.
- **Playback is view-only.** Seeking changes render transforms and the scope while leaving PhysX untouched. Replacing a setup, breaking structural connections, or evicting old projectiles can shorten the available history. Switching between TGS and PGS rebuilds the scene. The same seeded initial inputs support comparisons between the two solvers.
- Friction and restitution sliders control the shared material. Individual demonstrations also use dedicated contact materials, damping and solver settings.

</details>

<a name="physical-scope"></a>

<details>
<summary><strong>Physical scope</strong></summary>

PhysX handles the bodies, contacts, constraints and integration. The suspension bridge has a prescribed main cable curve, tension-only spring hangers and guided truck traction. The rover uses six ray-sampled spring and tire forces. The dam models **granular flow**. The membrane approximates pressure from relative wind on a deforming mesh. The ship uses sampled buoyancy and damping over a prescribed wave field. These educational models do not predict structural safety or resolve coupled fluid dynamics.

</details>

## Measurement mode

Use the scene library to enter measurement mode, or open `measure.html?scene=bridge`. Existing links such as `?scene=wave&count=12` still open the measurement view. For friction experiments, the workbench has five fixed materials while measurement mode has two adjustable lanes. For pendulum waves, the workbench compares the first and last periods while measurement mode lets you vary the number and length of the pendulums.

[![Pendulum wave in the interactive lab](docs/wave.png)](https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=wave&lang=en)

### Try a load test

[Open the bridge test](https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=bridge&lang=en) · [Sample sweep CSV](examples/bridge-load.csv)

1. Choose **Cable-stayed bridge**. Press <kbd>R</kbd> to restart and watch a 24 kg ball cross the span. The two middle panels define the midspan sag relative to the starting deck.
2. Select **Pin run**. Change the mass to 48 kg and release the slider. The solid trace shows the new measurement and the dashed trace shows the previous run. Press <kbd>P</kbd> to pause or resume.
3. Select **Sweep**. Choose 2–50 kg, nine points, 60 Hz and both solvers. Select **Run sweep** for 18 independent six-second trials in a separate WASM instance. Export all values with **CSV**. Closing the dialog returns to the original experiment.

![Peak sag for nine loads and two solvers](docs/sweep.png)

> In the [example run](examples/bridge-load.csv), the 50 kg load produced 23.42 cm peak sag under TGS and 24.33 cm under PGS. Each trial used a 3.5 m/s launch, 550 N/m stays, Earth gravity and 10 default position iterations. These results describe the numerical model. The bridge uses hinged rigid panels and tension-only elastic stays. It cannot predict real structural capacity.

### Compare runs

[Open the two-rate pendulum sweep](https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=wave&lang=en&paused=1&sweep=length&sweepRate=both&sweepCount=9) and select **Run sweep**. All six sweeps support 60 Hz, 120 Hz or both. Differences match the same solver and parameter value. Pendulum, projectile, incline and cart experiments also offer **Measured − ideal**. **Share sweep** restores the range, point count, rates and solvers. See the [residual plot](docs/gallery/sweep-en.png) and [216 trials](examples/step-rates/).

The first six experiments support automatic sweeps. The next six report live measurements.

| Scene | What to investigate | Sweep output and duration |
| --- | --- | --- |
| [Cable-stayed bridge](https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=bridge&lang=en) | Vary mass, speed or stay stiffness | Peak midspan sag, 6 s |
| [Shake table](https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=quake&lang=en) | Compare three stack widths under the same horizontal drive | Narrow stack’s top-block height at 8 s |
| [Projectile range](https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=projectile&lang=en) | Compare the analytical path at launch with the sampled trajectory | Estimated first landing range, 8 s |
| [Incline race](https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=incline&lang=en) | Adjust slope and friction on two 8 m lanes | Time for sled A to finish, 8 s |
| [Air track](https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=collision&lang=en) | Change cart masses, incoming speed and restitution | Cart B velocity after first contact, 4 s |
| [Pendulum wave](https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=wave&lang=en) | Vary release angle, maximum length and number of bobs | Longest pendulum’s period, 10 s |
| [Domino tower](https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=stack&lang=en) | Adjust tower height and starting impulse. Count tilted dominoes and displaced blocks | Live measurements |
| [Wrecking ball](https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=wrecking&lang=en) | Compare the effect of ball mass on a three-tier structure | Live ball position |
| [Newton’s cradle](https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=cradle&lang=en) | Release one to three balls and compare the outer bobs | End angles and right bob velocity |
| [Robot arm](https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=articulation&lang=en) | Adjust four drives, stiffness, damping and trajectory | Joint angles, targets and velocities |
| [Rotary chute](https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=pachinko&lang=en) | Adjust the speed of counter-rotating paddles | Mean speed and basin occupancy |
| [Gravity well](https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=orbital&lang=en) | Repeat an initial swarm with a seed, change the field strength or add bodies | Orbital radius of the first body |

Sweep points snap to the slider increments. Duplicate points collapse. An unfinished measurement is a dash in the table and a blank CSV field. Sweeps start from a clean setup and exclude user interactions. Changing solvers in the main view restarts the scene.

<a name="measurement-controls-and-data"></a>

<details>
<summary><strong>Measurement controls and data</strong></summary>

- Drag the background to orbit, right-drag to pan, and scroll or pinch to zoom. Use <kbd>C</kbd> to reset the camera and <kbd>F</kbd> for focus mode. On narrow screens use the menu to switch scenes.
- Press <kbd>1–4</kbd> to probe, grab, shoot or apply a point impulse. A probe shows mass, position, speed and up to six seconds of trail. You can select a body by name in the paginated state table. The sliders icon beside Blast controls ball mass, speed, blast radius and kick.
- Use <kbd>P</kbd> to pause, <kbd>.</kbd> to advance exactly 1/60 s and <kbd>Space</kbd> to shoot from the center when the canvas is focused. Initial-condition sliders restart a trial. Gravity, materials, drive gains and other live controls act on the current run.
- The scope records each simulation step, independently of rendering. It retains 30 s plus the starting endpoint, at most 1,801 samples. Hover or use arrow keys, Shift + arrows, Home and End. A pinned reference survives restarts in one scene. Selecting another experiment clears it.
- **CSV** exports the current window including the experiment signal or all four joint records. **JSON** captures the active configuration, ordinary dynamic body poses and velocities, and articulation joint states. The camera icon saves the 3D view as a **PNG**.
- **Share setup** copies a URL for hosted pages or a parameter string for a standalone file. Paste either into another copy and choose **Load setup**. It restarts from the chosen conditions. It does not restore live positions, spawned bodies or previous measurements.

</details>

<a name="interpreting-the-measurements"></a>

<details>
<summary><strong>Interpreting the measurements</strong></summary>

In measurement mode the energy sum includes translational kinetic energy and uniform gravitational potential of ordinary dynamic bodies relative to y = 0. Rotation, elastic energy, the orbital potential and articulation links are excluded. The orbital attraction is softened near the core. The cradle uses 10 cm clearance to resolve successive contacts. Projectile landings are estimated from discrete steps and can fall outside the visible range in low gravity. The [pendulum prediction](docs/quantitative.md) includes the bob’s inertia and uses the full finite-angle period.

Simulated time can lag wall time on slower machines. The render loop caps catch-up at six steps per frame. Solver timings depend on browser clock precision. The arm and wrecking chain use at least 16 position and 4 velocity iterations, and the cradle uses at least 20 and 6. Material sliders change the default material only.

</details>

[Run locally](#run-locally) · [Build a standalone HTML file](#standalone-build) · [Tests](#development)

## Run locally

**[v1.3.0](https://github.com/FelixJiashengFu/physx-wasm-lab/releases/tag/v1.3.0) includes synchronized flybys, frame diagnostics, interval measurements and two-rate sweeps.** Download the single HTML file and open it in a modern browser. Choose **Warp galaxies** or **Compare engines** in the scene library. This file runs without Python, Node.js or a network connection.

| File | Use |
| --- | --- |
| [`PhysX-Lab.html`](https://github.com/FelixJiashengFu/physx-wasm-lab/releases/latest/download/PhysX-Lab.html) | Open directly to use all four views offline, including Warp and the 33 configurations. |
| [`PhysX-Lab-offline.zip`](https://github.com/FelixJiashengFu/physx-wasm-lab/releases/latest/download/PhysX-Lab-offline.zip) | Standalone HTML, static site, launchers and guides. |
| [`PhysX-Lab-source.zip`](https://github.com/FelixJiashengFu/physx-wasm-lab/releases/latest/download/PhysX-Lab-source.zip) | Full source, Warp kernels, Python example, build scripts and tests. |
| [`Warp-Flyby.csv`](https://github.com/FelixJiashengFu/physx-wasm-lab/releases/latest/download/Warp-Flyby.csv) | 161 samples from the default flyby with 32,768 tracers. |
| [`Bridge-Load-18.csv`](https://github.com/FelixJiashengFu/physx-wasm-lab/releases/latest/download/Bridge-Load-18.csv) | Nine bridge loads measured with both PhysX solvers. |
| [`Warp-Pair.csv`](https://github.com/FelixJiashengFu/physx-wasm-lab/releases/latest/download/Warp-Pair.csv) | 161 paired samples at 25° and 155°. |
| [`Warp-15-Tilts.csv`](https://github.com/FelixJiashengFu/physx-wasm-lab/releases/latest/download/Warp-15-Tilts.csv) | 15 tilts at 161 times in the companion heatmap. |
| [`Warp-Refinement-180.csv`](https://github.com/FelixJiashengFu/physx-wasm-lab/releases/latest/download/Warp-Refinement-180.csv) | Four tracer counts, three integration settings and 15 tilts. |
| [`PhysX-Warp-Frames.csv`](https://github.com/FelixJiashengFu/physx-wasm-lab/releases/latest/download/PhysX-Warp-Frames.csv) | Frame-by-frame centre differences for 48 boxes. |
| [`PhysX-Step-Rates-216.zip`](https://github.com/FelixJiashengFu/physx-wasm-lab/releases/latest/download/PhysX-Step-Rates-216.zip) | 216 trials across six sweeps with reference and step-size differences. |
| [`SHA256SUMS.txt`](https://github.com/FelixJiashengFu/physx-wasm-lab/releases/latest/download/SHA256SUMS.txt) | SHA-256 digests for the ten downloads above. |

The runtime files, fonts and icons are included in the repository. Use a modern browser with WebGL 2, WebAssembly and import maps. Run `python start.py` from the project directory, or double-click **Start Lab.cmd** on Windows with Python on PATH. To choose a specific port instead, run this command and open [localhost:3000](http://localhost:3000/).

```sh
python3 -m http.server 3000 --bind 127.0.0.1
```

Try [a lighter suspension bridge load](http://localhost:3000/#suspension?c0=1&c1=4&c2=28) and [a heavier load](http://localhost:3000/#suspension?c0=6&c1=4&c2=28). The static site also works in a subdirectory. Serve `.mjs` as JavaScript and `.wasm` as `application/wasm`. Opening the source HTML files via `file://` will prevent module or WASM loading in most browsers.

## Standalone build

To rebuild the standalone HTML from source, use Node.js 22 or later and npm. The browser build includes the compiled Warp module. See the [native Warp guide](docs/warp.md) to run on CPU or CUDA or to rebuild the kernels.

```sh
npm ci
npm run offline
```

Open **dist/PhysX-Lab.html** directly in a modern browser that supports gzip decompression. The file embeds the engines, images and licenses. To serve the static distribution over HTTP, use `python dist/start.py`. The online site loads engines on demand. Without WebGL 2, the comparison page offers an XY projection and the flyby uses Canvas 2D.

## Development

After `npm ci`, run the tests with these commands. Use `npm run vendor` to regenerate the npm-based browser assets from the pinned packages.

```sh
npm test
npx playwright install chromium
npm run test:browser
npm run test:compare
npm run test:warp
npm run check:benchmarks
npm run benchmark -- --count 48 --hz 60 --trials 9
```

The [reproduction guide](docs/quantitative.md) explains the measurements and limitations. These optional checks rerun 180 flybys and 216 PhysX trials and can take several minutes.

```sh
npm run check:warp-study
npm run check:step-rates
```

Use `npm run benchmark:matrix` to repeat all eight workloads or `npm run benchmark:matrix -- physx warp` for the paired comparison. Runs write to `output/` and leave the archived snapshot unchanged. See the [protocol](docs/benchmarks/README.md) for timing boundaries and solver differences.

The Node tests execute the WASM build and cover scene cleanup, raycasting, thin-wall collisions, replay, exports and physical behavior in both solvers. The measurement browser suite checks numerical results, batch cancellation, pointer hits, downloads, mobile controls and opening the standalone build with networking disabled. Set `CHROME_PATH` to an existing browser executable or use the default Windows Chrome installation.

For a separate workbench check, install Python Playwright and Chromium, then run `python tests/browser.py`. It starts a temporary loopback server. Set `CHROMIUM` to an existing browser executable if needed.

### Source map

- [Warp flyby](warp.html) · [Warp kernels](examples/warp_lab/) · [Browser model](src/warp/) · [Comparison adapter](src/compare/adapters/warp.js) · [Warp notice](vendor/engines/warp-NOTICE)

- [Engine comparison](compare.html) · [Profiles](src/compare/catalog.js) · [Adapters](src/compare/adapters/) · [Benchmark protocol](src/compare/protocol.js)

- [Scale profiles](src/scales/profiles.js) · [Micro](src/scales/micro.js) · [Everyday](src/scales/bench.js) · [Engineering](src/scales/engineering.js) · [Celestial](src/scales/celestial.js)
- [Engine and scene lifecycle](./src/physx-bridge.js) · [Studio renderer](./src/studio.js) · [Tools](./src/tools.js)
- [Large experiments](./src/large/) · [Core scenes](./src/scenes.js) · [Pendulums, ramps and beads](./src/experiments.js)
- [Measurement mode](./src/measure/) · [Experiment catalog](./src/catalog.js) · [Parameter sweeps](./src/sweep.js)
- [Pose history](./src/history.js) · [Sampling and exports](./src/telemetry-data.js) · [Interactive scope](./src/telemetry.js)
- [Companion OpenUSD example](./examples/ovphysx_08_demo.py) for Linux or Windows with `ovphysx`, `physx-usd-schemas` and `newton-usd-schemas`. This optional Python workflow is independent of the browser.

## Credits

See [comparison engine sources and versions](docs/benchmarks/engines.md) and [third-party notices](vendor/engines/) for the additional JS and WASM runtimes.

Project code is [MIT licensed](./LICENSE). Third-party files retain their own notices. [PhysX](./vendor/physx/PhysX-LICENSE.md) · [physx-js-webidl 2.9.1](./vendor/physx/LICENSE) · [Three.js r170](./vendor/three/LICENSE) · [Lucide](./vendor/icons/LICENSE) · [Inter](./vendor/fonts/Inter-LICENSE) · [JetBrains Mono](./vendor/fonts/JetBrainsMono-LICENSE).

The standalone build also includes the [PhysX BSD-3-Clause license](licenses/PhysX.txt), [WebIDL bindings license](licenses/physx-js-webidl.txt) and [Three.js license](licenses/Three.txt). The [bindings project](https://github.com/fabmax/physx-js-webidl) targets [NVIDIA PhysX](https://github.com/NVIDIA-Omniverse/PhysX). [Three.js](https://threejs.org/) renders the scenes.
