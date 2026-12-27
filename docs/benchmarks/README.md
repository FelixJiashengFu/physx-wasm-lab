# Browser physics benchmark

[简体中文](README.zh-CN.md) · [Open the comparison](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&trials=9) · [All results](results.md) · [Raw trials](data/) · [Implementations and licenses](engines.md)

The live lab runs **17 three-dimensional and 16 two-dimensional profiles**. The original archive below covers 16 in each dimension. The [NVIDIA Warp supplement](../warp.md#paired-browser-runs) contains 144 additional trials with Warp and PhysX TGS. A profile identifies one runtime, binding, dimension and solver choice. Several profiles share a codebase. The comparison is separate from the 36 PhysX workbench experiments and 12 measurement topics.

![Median step cost and interquartile range for 48 boxes at 60 Hz](timings.svg)

## What ran

One Chrome process ran at a time on Windows x64. Each profile ran in its own dedicated Web Worker. The eight settings combine 24, 48, 96 and 192 boxes with outer step rates of 60 and 120 Hz. Each profile completed nine timed trials per setting, for **2,304 timed trials**. Every JSON file records the UTC start time, CPU, OS, browser and configuration. The browser ran headless with no cross-origin isolation.

The browser and CLI use the same [scenario definitions](../../src/compare/protocol.js), [worker](../../src/compare/engine-worker.js) and [adapters](../../src/compare/adapters/). The UI defaults to five timed trials. Choose nine to match the archive.

**One reproducible counterexample.** In the two-ball test both Bullet builds reported an impact ratio near 0.800 at [60 Hz](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&case=collision&a=ammo&b=bullet&hz=60) and 1.000 at [120 Hz](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&case=collision&a=ammo&b=bullet&hz=120). A separate replay check found exit velocities near −0.6 and +2.6 m/s at 60 Hz, then −1 and +3 m/s at 120 Hz. Momentum stayed close to 2 kg·m/s in both cases. A smaller step improved the projectile error but did not bring this particular collision closer to the target.

| Experiment | Initial conditions | Reported value |
| --- | --- | --- |
| Projectile | A 1 kg ball of radius 0.5 m starts at (−2.5, 4) m with velocity (5, 2) m/s. No floor. | Euclidean distance in mm from the analytical endpoint (2.5, 1.095) m at 1 s. |
| Rebound | The same ball starts at rest with its centre at 5 m over a floor at 0. Target restitution 0.70. | Effective restitution estimated as √((first peak centre height − 0.5 m) / 4.5 m). Samples span 3 s. |
| Collision | Equal balls start at x = −2 and +2 m with velocities +3 and −1 m/s. Zero gravity. Target restitution 0.80. | Horizontal velocities from the final 0.25 s of a 1.5 s trial. Relative separation speed divided by 4 m/s and absolute momentum error. The reference exit velocities are −0.6 and +2.6 m/s. |
| Box stack | Six layers of 1 m boxes, 1 kg each. Target contact friction 0.5, restitution 0. Bottom centres start at y = 1.6 m. | Final centre heights, escaped count and RMS translational speed. Only this scene is timed. |

Except in the collision trial, gravity is −9.81 m/s² along Y. Initial orientations are identity. The stack uses 1.08 m column spacing, 1.12 m layer spacing and alternating ±0.035 m horizontal offsets. The ground is a 64 m wide slab with a 1 m thickness. In 2D there are N/6 columns. In 3D the stacks are two boxes deep at N = 24 or 48, four deep at N = 96 or 192. All dimensions use the same number of dynamic bodies. The 2D and 3D workloads have different constraints and contact graphs.

## Timing and interpretation

1. Load the actual engine and run the supported scenes once, saving every outer-step pose for playback and diagnostics. Flare supports only the stack.
2. Run another complete stack as an untimed warm-up.
3. Build a fresh stack per trial. Read `performance.now()` before and after 180 or 360 consecutive steps. This includes binding overhead, contact handling and the engine's internal substeps. Asset loading, compilation at initialization, scene setup, sampling, drawing and teardown are outside the interval. JIT and garbage collection can still affect a trial.
4. Divide each elapsed time by its step count. Report the median and linearly interpolated 25th and 75th percentiles across trial means. The raw `totalsMs` array contains **whole-trial** milliseconds. The chart uses a logarithmic scale.

The signed vertical displacement during flight depends on the integration rule. The endpoint error is an absolute distance. For the contact tests, the reported coefficients are observations of discrete motion. Material mixing, impact thresholds and compliant contacts vary. MuJoCo keeps its compliant contact model. Matter.js represents circles as polygons. See the [implementation notes](engines.md) before comparing outcomes.

An intact, level stack averages 3 m in centre height. At the final frame we flag centres below y = 0 or beyond the slab's horizontal extent as **escaped**. With no escapes, a minimum below 0.35 m or mean displacement above 0.30 m from 3 m is **displaced**. Otherwise, final-step RMS speed above 0.50 m/s is **moving**, and the rest are **near rest**. These diagnostics apply to the untimed recording, not every timed trial. They are simple checks, not stability proofs. An engine that loses bodies can do less collision work. Clock precision, machine load, sleeping, solver iterations and internal substeps can change the ordering. Avoid inferring a universal speed or accuracy ranking.

## Reproduce

Node.js 22+, npm and a modern Chromium browser are sufficient. Set `CHROME_PATH` for an existing browser or install the Playwright browser. The scripts start a temporary loopback server and run the published JavaScript and WASM without a CDN.

```sh
npm ci
npx playwright install chromium
npm run benchmark -- --count 48 --hz 60 --trials 9
npm run benchmark -- --count 192 --hz 120 --trials 5 physx jolt rapier3d
npm run benchmark:matrix
npm run test:compare
npm run check:benchmarks
```

For the optional compatibility tests, install the browsers with `npx playwright install chromium firefox webkit` and run `npm run test:compat`. The script exercises all 33 profiles over HTTP and from the standalone file, using a smaller 24-box workload. Chromium runs with WebGL disabled to cover the XY renderer. WebKit blocks HTTP requests explicitly since its Playwright offline switch can also block file navigation. These checks cover desktop browser engines. The archived timing data comes only from Chrome.

New measurements go to `output/`. A list of profile IDs produces a separate `-subset` file. The matrix runs serially. Keep other CPU-heavy tasks idle. The [archived CSV and JSON](data/) stay unchanged until a maintainer explicitly replaces them. After replacing a complete set, run `node scripts/benchmark-report.mjs` to rebuild the graph and tables. The check recomputes the quantiles, cross-checks the CSV against the JSON and checks the published chart and results against the raw data.
