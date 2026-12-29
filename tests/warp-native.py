"""Optional parity check. Run with the Python environment from examples/warp_lab."""

import json
from pathlib import Path
import subprocess
import sys

import numpy as np
import warp as wp

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "examples" / "warp_lab"))
import kernels
import native


def references():
    # Use the shipped JS protocol for all setup values, including masses and half extents.
    result = subprocess.run(["node", "--input-type=module"], input="""
        import { readFileSync } from 'node:fs';
        import * as runtime from './src/warp/runtime.js';
        import { encounter, END } from './src/warp/encounter.js';
        import init from './src/compare/adapters/warp.js';
        import { capture, cases, scene } from './src/compare/protocol.js';
        const wasmBinary = readFileSync('vendor/engines/warp.wasm');
        const create = await init(runtime, { wasmBinary });
        const recordings = cases.map(id => {
          const spec = scene(id, 3, { count: 24, hz: 60 });
          return { spec, data: Array.from(capture(create, spec)) };
        });
        const instantiate = await runtime.loadWarp(wasmBinary);
        const flybys = [{}, { stars: 4096, tilt: 155, substeps: 2 },
          { stars: 4096, peri: 9, tilt: 135, ratio: 1.25, substeps: 4 }].map(config => {
          const model = encounter(instantiate(), config);
          model.move(END);
          return { config, samples: model.samples };
        });
        console.log(JSON.stringify({ recordings, flybys }));
    """, cwd=ROOT, capture_output=True, check=True, text=True)
    return json.loads(result.stdout)


def replay(spec):
    bodies = spec["bodies"]
    n = len(bodies)
    balls = int(bodies[0]["ball"])

    def vectors(*keys):
        return wp.array([[b.get(k, 0.0) for k in keys] for b in bodies], dtype=wp.vec3)

    x, v, half = vectors("x", "y", "z"), vectors("vx", "vy", "vz"), vectors("hx", "hy", "hz")
    tmp_x, tmp_v = wp.empty_like(x), wp.empty_like(v)
    inv = wp.array([1 / b["mass"] if b["mass"] else 0 for b in bodies], dtype=wp.float32)
    pairs = wp.empty(n * n, dtype=wp.int32)
    args = [half, inv, pairs, n, balls, spec["restitution"], spec["friction"]]
    for frame in range(spec["steps"] + 1):
        if frame:
            for _ in range(2):
                wp.launch(kernels.advance, n, [x, v, inv, spec["gravity"], spec["dt"] / 2])
                wp.launch(kernels.find_pairs, n, [x, half, pairs, n])
                for _ in range(1 if balls else 8):
                    wp.launch(kernels.project, n, [x, v, *args, tmp_x, tmp_v])
                    wp.launch(kernels.project, n, [tmp_x, tmp_v, *args, x, v])
        yield x.numpy()[:spec["dynamic"]].copy()


def check(device, reference):
    with wp.ScopedDevice(device):
        for recording in reference["recordings"]:
            spec = recording["spec"]
            ref = np.reshape(recording["data"], (-1, spec["dynamic"], 7))[:, :, :3]
            current = np.array(list(replay(spec)))
            np.testing.assert_allclose(current, ref, rtol=0, atol=2e-5)
            print(device, spec["id"], "max coordinate error (m)", np.max(abs(current - ref)))
        observed = []

        def record(frame, pair, x):
            a, b = np.array(pair, dtype=np.float64)
            first, second = np.split(x, 2)
            observed.append([100 * np.mean(np.linalg.norm(first - a, axis=1) > 1.5),
                             100 * np.mean(np.linalg.norm(second - b, axis=1) > 1.5)])

        for flyby in reference["flybys"]:
            observed.clear()
            x, v = native.simulate(device, sample=record, **flyby["config"])
            np.testing.assert_equal(np.isfinite(x).all() and np.isfinite(v).all(), True)
            ref = np.array([[row["primaryPct"], row["companionPct"]] for row in flyby["samples"]])
            np.testing.assert_allclose(observed, ref, rtol=0, atol=0.05)
            print(device, flyby["config"], len(ref), "flyby samples, max difference (percentage points)",
                  np.max(abs(observed - ref)))


if __name__ == "__main__":
    reference = references()
    for target in ["cpu", *wp.get_cuda_devices()[:1]]:
        check(target, reference)
