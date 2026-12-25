# PhysX 5.12.0 WASM Lab

Interactive 3D physics laboratory running **genuine NVIDIA PhysX 5.12.0** (compiled to WebAssembly via [`physx-js-webidl`](https://github.com/fabmax/physx-js-webidl)) right in the browser with **Three.js PBR (`RoomEnvironment`)** rendering, live solver comparison (`TGS` vs `PGS`), real PhysX raycast interaction, and a 60 Hz real-time telemetry oscilloscope.

> **Live Demo (GitHub Pages)**: [https://felixjiashengfu.github.io/physx-wasm-lab/](https://felixjiashengfu.github.io/physx-wasm-lab/)

---

## Highlights

- **Real NVIDIA PhysX 5.12.0 C++ Solver in WebAssembly** — zero fake JS physics; runs natively on macOS, Windows, and Linux browsers without requiring an NVIDIA GPU.
- **6 Flagship Physics Scenes**:
  1. **Rigid Tower & Dominoes (`stack`)**: 72-block layered tower + 16-domino S-curve cascade demonstrating TGS stacking stability and `isSleeping()` optimization.
  2. **4-DOF Robotic Articulation (`articulation`)**: `PxArticulationReducedCoordinate` (Featherstone reduced-coordinate multibody dynamics) with live **PD Stiffness / Damping** tuning, 3 trajectory modes (`Table Sweep`, `Sine Wave`, `Manual`), and real-time `q_cmd` vs `q` joint tracking plots.
  3. **Wrecking Ball & 3-Tier Citadel (`wrecking`)**: 6-link `PxSphericalJoint` chain with cone limits swinging a mass-configurable steel wrecking ball through a pillared masonry citadel.
  4. **Newton's Cradle (`cradle`)**: 5 polished high-restitution steel spheres (`e = 0.988`) constrained via planar `PxRevoluteJoint`s with 1 / 2 / 3-ball release presets and live kinetic/potential energy tracking.
  5. **Kinematic Spinners & Mixed Chute (`pachinko`)**: Counter-rotating `eKINEMATIC` motor paddles (`setKinematicTarget`) churning 65 mixed `PxBoxGeometry` / `PxSphereGeometry` / `PxCapsuleGeometry` actors.
  6. **Zero-G Orbital Gravity Well (`orbital`)**: Microgravity (`g = 0`) + central inverse-square gravitational attractor (`addForce`) swirling 55 orbiting bodies with asteroid injection.
- **3 Real-Time PhysX Interaction Tools**:
  - **Shoot Heavy Steel Ball**: Click canvas or press `Space` to launch dense projectiles.
  - **PhysX Raycast Grab & Throw**: Casts a real `pxScene.raycast()` (`PxRaycastBuffer10`) to pick any dynamic body, inspect its live mass/position/velocity, and fling it using a damped spring tether.
  - **Point Blast**: Click anywhere to detonate a localized radial impulse shockwave right at the raycast hit point.
- **Solver & Diagnostics Suite**:
  - Switch live between **TGS** (PhysX 5 default Temporal Gauss-Seidel) and **PGS** (legacy Projected Gauss-Seidel), plus adjustable solver iteration counts.
  - Toggle **PhysX Debug Wireframe & Contact Normals** streamed straight from `pxScene.getRenderBuffer()`.
  - Export full rigid-body & articulation state tensors to **JSON** (`Export Pose JSON`).
  - Full **中文 / English** bilingual UI toggle.
- **Companion `ovphysx 0.8.1` Python Demo**: Includes [`examples/ovphysx_08_demo.py`](./examples/ovphysx_08_demo.py) for headless OpenUSD + Warp/PyTorch simulation on Linux/Windows hosts.

---

## Architecture

```text
physx-wasm-lab/
├── index.html                 # Entry shell & Three.js import map (zero build step)
├── src/
│   ├── main.js                # Three.js PBR studio, Raycast Grab / Shoot / Blast tools, loop
│   ├── physx-bridge.js        # PhysX 5.12.0 WASM loader, TGS/PGS scene factory, Raycast10, debug lines
│   ├── scenes.js              # 6 interactive PhysX 5.12.0 presets
│   ├── telemetry.js           # 60 Hz Canvas oscilloscope (KE/PE/Step ms & Joint q_cmd/q) + JSON export
│   ├── i18n.js                # Bilingual ZH / EN dictionary
│   └── styles.css             # Dark engineering studio glassmorphic UI
└── examples/
    └── ovphysx_08_demo.py     # Official-API ovphysx 0.8.1 Python headless USD example (Linux/Windows)
```

---

## Run Locally

No build tools or `npm install` required — serve the root directory with any static HTTP server:

```bash
git clone https://github.com/FelixJiashengFu/physx-wasm-lab.git
cd physx-wasm-lab
python3 -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000).

---

## Headless OpenUSD Python Workflow (`ovphysx 0.8.1`)

On Linux (`x86_64` / `aarch64`) or Windows (`x64`) with optional NVIDIA CUDA acceleration:

```bash
pip install ovphysx physx-usd-schemas newton-usd-schemas
python examples/ovphysx_08_demo.py
```

---

## Credits & License

- Physics Engine: [NVIDIA-Omniverse/PhysX](https://github.com/NVIDIA-Omniverse/PhysX) (BSD-3-Clause)
- WebAssembly Bindings: [fabmax/physx-js-webidl](https://github.com/fabmax/physx-js-webidl) (`2.9.1` / PhysX `5.12.0`)
- 3D Rendering: [Three.js](https://threejs.org/) (`0.170.0`)
- Project License: [MIT](./LICENSE)
