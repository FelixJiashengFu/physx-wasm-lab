"""Headless OpenUSD physics simulation demo using NVIDIA ovphysx 0.8.1.

Requires Linux (x86_64 / aarch64) or Windows (x64):
    pip install ovphysx physx-usd-schemas newton-usd-schemas

Run:
    python examples/ovphysx_08_demo.py
"""

from pathlib import Path
import numpy as np
import ovstage
import ovphysx
from ovphysx import PhysX
from ovphysx.population import physics_population_descs
from ovphysx.samples.python_samples.schema_support import physx_schema_paths
from ovphysx.types import ObjectScope, SimObjectType


def read_rigid_body_attribute(physx: PhysX, attribute: str) -> np.ndarray:
    """Read a rigid-body attribute across all groups via the session read API."""
    columns = []
    with physx.read_sync(
        SimObjectType.RIGID_BODY, [attribute], scope=ObjectScope.ALL
    ) as result:
        for group in result.groups:
            if not group.is_delete and not group.is_array and group.tensors:
                # Copy before closing context; returned Warp arrays are scoped to `with`.
                columns.append(np.array(group.tensors[0].numpy(), dtype=np.float32))
    if not columns:
        raise RuntimeError(f"No rigid-body {attribute} tensors returned")
    return np.concatenate(columns, axis=0)


def main() -> None:
    usd_path = (
        Path(ovphysx.__file__).resolve().parent
        / "samples"
        / "data"
        / "boxes_falling_on_groundplane.usda"
    )
    if not usd_path.is_file():
        raise FileNotFoundError(f"Missing built-in ovphysx sample USD: {usd_path}")

    # 1. Register PhysX & Newton USD schemas prior to populating the stage.
    schema_roots = [str(p) for p in physx_schema_paths()]
    try:
        schema_roots.append(str(ovphysx.newton_schema_root()))
    except FileNotFoundError:
        pass
    ovstage.population.register_usd_schemas(schema_roots)

    # 2. Populate stage from USD and seal ordinal 1.
    stage = ovstage.Stage("physx-wasm-lab-ovphysx-demo")
    ovstage.population.open_usd_with_desc(
        stage,
        str(usd_path),
        ordinal=1,
        time=ovstage.population.DEFAULT_TIME,
        descs=physics_population_descs(rendering=True),
    )
    stage.advance_write_floor(ordinal=1).wait()

    # 3. Initialize PhysX session (comment out set_cpu_mode(True) on CUDA hosts).
    PhysX.set_cpu_mode(True)
    physx = PhysX()
    physx.wait_task(physx.attach_ovstage(stage, read_ordinal=1))
    physx.warmup()
    physx.wait_all()

    try:
        pos_init = read_rigid_body_attribute(physx, "position")
        print(f"Loaded {pos_init.shape[0]} rigid bodies. Initial body[0] pos = {pos_init[0]}")

        # 4. Write sideways velocity control via session write API.
        push_velocity = np.array([2.0, 0.0, 0.0], dtype=np.float32)
        with physx.write_sync(SimObjectType.RIGID_BODY, "linearVelocity") as session:
            for group in session.groups:
                if group.tensors:
                    group.tensors[0].assign(
                        np.tile(push_velocity, (group.prim_count, 1))
                    )
                    session.commit_sync(group)

        # 5. Advance 60 steps (1.0 s @ 60 Hz) and log state snapshots.
        dt = 1.0 / 60.0
        for step in range(1, 61):
            physx.step_sync(dt)
            if step in (1, 15, 30, 60):
                pos = read_rigid_body_attribute(physx, "position")
                vel = read_rigid_body_attribute(physx, "linearVelocity")
                print(
                    f"step {step:02d} (t={step*dt:.2f}s): "
                    f"body[0] pos={np.round(pos[0], 3)} vel={np.round(vel[0], 3)}"
                )
    finally:
        physx.wait_task(physx.detach_ovstage())
        stage.destroy()
        physx.destroy()
        print("Cleanup complete.")


if __name__ == "__main__":
    main()
