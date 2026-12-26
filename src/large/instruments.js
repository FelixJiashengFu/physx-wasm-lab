import * as THREE from 'three';

// One draw per geometry, with the same instance buffer for live and scrubbed poses.
export function instances(b, geometry, count, color = 0xffffff) {
  const mesh = new THREE.InstancedMesh(
    geometry, new THREE.MeshStandardMaterial({ color, roughness: 0.34, metalness: 0.16 }), count,
  );
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.castShadow = mesh.receiveShadow = true;
  b.simGroup.add(mesh);
  return mesh;
}

export function housing(b) {
  const parts = [];
  const block = (size, pos, color) => parts.push({ size, pos, color });
  function assemble() {
    const mesh = instances(b, new THREE.BoxGeometry(), parts.length);
    const m = new THREE.Matrix4();
    const tint = new THREE.Color();
    parts.forEach(({ size, pos, color }, i) => {
      mesh.setMatrixAt(i, m.makeScale(...size).setPosition(...pos));
      mesh.setColorAt(i, tint.setHex(color));
    });
    return mesh;
  }
  return { block, assemble };
}

// Supplement pose-only playback with small derived measurements, e.g. a
// detector's cumulative counts. The live scene recomputes them on return.
export function memory() {
  const values = new Array(721);
  let shown;
  return {
    record(time, data) {
      shown = data;
      values[Math.round(time * 60) % values.length] = data;
    },
    seek(time) {
      shown = values[Math.round(time * 60) % values.length];
    },
    read: () => shown,
  };
}
