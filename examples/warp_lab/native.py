"""Run the same galactic flyby with native NVIDIA Warp on a CPU or CUDA device."""

import argparse
import csv
import math
from pathlib import Path

import numpy as np
import warp as wp

import kernels

DT, PASSAGE, END = 1 / 120, 360, 960
MYR = math.sqrt((3.08567758e20) ** 3 / 1.3271244e31) / 3.15576e13
wp.set_module_options({"enable_backward": False, "fuse_fp": False}, module=kernels)


def centres(peri, ratio, frame):
    """Barycentric centre states, in units of 10 kpc and 47.1483 Myr."""
    q, mu = peri / 10, 1 + ratio
    t = (frame - PASSAGE) * DT
    d = 2 * math.sinh(math.asinh(1.5 * t * math.sqrt(mu / (2 * q**3))) / 3)
    x, z = q * (1 - d**2), 2 * q * d
    speed = math.sqrt(2 * mu / q) / (1 + d**2)
    a, b = -ratio / mu, 1 / mu
    return (wp.vec3(a * x, 0, a * z), wp.vec3(b * x, 0, b * z),
            wp.vec3(-a * d * speed, 0, a * speed), wp.vec3(-b * d * speed, 0, b * speed))


def simulate(device, stars=32768, peri=14, ratio=0.8, tilt=25, steps=END, sample=None, substeps=1):
    """An optional callback receives synchronized host samples every six steps."""
    if not (stars >= 2 and stars % 2 == 0 and 0 <= steps <= END and 8 <= peri <= 28
            and 0.25 <= ratio <= 1.5 and 0 <= tilt <= 180 and substeps in (1, 2, 4)):
        raise ValueError("Invalid encounter parameters")
    with wp.ScopedDevice(device):
        x = wp.empty(stars, dtype=wp.vec3)
        v = wp.empty_like(x)
        start = centres(peri, ratio, 0)
        wp.launch(kernels.seed_disks, stars, [x, v, stars // 2, ratio, math.radians(tilt), *start])
        old = start[:2]
        for step in range(steps + 1):
            if step:
                for i in range(1, substeps + 1):
                    new = centres(peri, ratio, step - 1 + i / substeps)[:2]
                    wp.launch(kernels.tide, stars, [x, v, ratio, DT / substeps, *old, *new])
                    old = new
            if sample is not None and (step % 6 == 0 or step == steps):
                sample(step, old, x.numpy())
        wp.synchronize_device(device)
        return x.numpy().copy(), v.numpy().copy()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--device", choices=["auto", "cpu", "cuda"], default="auto")
    parser.add_argument("--stars", type=int, default=32768, choices=[4096, 16384, 32768, 65536])
    parser.add_argument("--peri", type=int, default=14, help="Pericentre in kpc (8 to 28)")
    parser.add_argument("--ratio", type=float, default=0.8, help="Mass B / mass A (0.25 to 1.5)")
    parser.add_argument("--tilt", type=int, default=25, help="Inclination of disk B in degrees (0 to 180)")
    parser.add_argument("--steps", type=int, default=END, help="Stop at an outer frame (0 to 960)")
    parser.add_argument("--substeps", type=int, choices=[1, 2, 4], default=1, help="Verlet substeps per frame")
    parser.add_argument("--csv", type=Path, help="Save a new measurement file")
    args = parser.parse_args()
    device = wp.get_preferred_device() if args.device == "auto" else wp.get_device(args.device)
    rows = []

    def record(frame, pair, positions):
        a, b = np.array(pair, dtype=np.float64)
        first, second = np.split(positions, 2)
        pct_a = 100 * np.mean(np.linalg.norm(first - a, axis=1) > 1.5)
        pct_b = 100 * np.mean(np.linalg.norm(second - b, axis=1) > 1.5)
        rows.append((frame, (frame - PASSAGE) * DT * MYR, 10 * np.linalg.norm(b - a),
                     pct_a, pct_b, args.stars, args.peri, args.ratio, args.tilt))

    x, v = simulate(device, args.stars, args.peri, args.ratio, args.tilt, args.steps, record, args.substeps)
    if not (np.isfinite(x).all() and np.isfinite(v).all()):
        raise ValueError("Non-finite tracer state")
    print(f"{device} · {device.name} · {args.stars} tracers · frame {args.steps} · {args.substeps} substep(s)")
    print("t = %.3f Myr, separation = %.3f kpc, outside 15 kpc = %.3f%% / %.3f%%" % rows[-1][1:5])
    if args.csv:
        with args.csv.open("x", encoding="utf-8", newline="") as stream:
            writer = csv.writer(stream)
            writer.writerow(["frame", "time_Myr", "separation_kpc", "primary_outside_15kpc_pct",
                             "companion_outside_15kpc_pct", "stars", "peri_kpc", "mass_ratio", "tilt_deg"] +
                            (["substeps", "step_Myr"] if args.substeps > 1 else []))
            extra = (args.substeps, DT * MYR / args.substeps) if args.substeps > 1 else ()
            writer.writerows(row + extra for row in rows)


if __name__ == "__main__":
    main()
