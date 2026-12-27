// Lab-authored contact kernels generated from examples/warp_lab/kernels.py.
// Positions and velocities are advanced in WASM. No reference poses or CUDA timings.
export default async function init({ loadWarp, vectors }, { wasmBinary }) {
  const instantiate = await loadWarp(wasmBinary);
  // A profile runs many fresh worlds in sequence. Keep at most one unused
  // reactor instead of reserving a new WASM address space for every trial.
  let spare;
  return ({ bodies, dt, gravity, restitution, friction }) => {
    let wasm = spare ?? instantiate();
    spare = null;
    const n = bodies.length;
    if (!n || n > wasm.maxBodies()) throw Error('Unsupported Warp body count');
    const x = vectors(wasm, 'positions', n);
    const v = vectors(wasm, 'velocities', n);
    const half = vectors(wasm, 'extents', n);
    const inv = new Float32Array(wasm.memory.buffer, wasm.inverseMass(), n);
    const balls = Number(bodies[0].ball);
    bodies.forEach((b, i) => {
      x.set([b.x, b.y, b.z], 3 * i);
      v.set([b.vx, b.vy, b.vz ?? 0], 3 * i);
      half.set([b.hx, b.hy, b.hz], 3 * i);
      inv[i] = b.mass ? 1 / b.mass : 0;
    });
    return {
      step() { wasm.step(n, balls, dt, gravity, restitution, friction); },
      read(i) { return [x[3 * i], x[3 * i + 1], x[3 * i + 2], 0, 0, 0, 1]; },
      dispose() {
        // Body inputs are all rewritten above. Each substep fills its contact
        // lists and scratch poses before reading them.
        if (wasm) spare = wasm;
        wasm = null;
      },
    };
  };
}
