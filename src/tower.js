import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// The bevels and inlaid dots are cosmetic. Collision extents are the exact outer
// dimensions of each piece, including the bevel.
function bevel(entry, size, radius) {
  entry.mesh.geometry.dispose();
  entry.mesh.geometry = new RoundedBoxGeometry(...size, 2, radius);
  return entry.mesh;
}

function markTile(mesh, index) {
  const color = 0xfff3d9;
  const patterns = [[], [0], [1, 4], [1, 0, 4], [1, 2, 3, 4], [1, 2, 3, 4, 0], [1, 2, 3, 4, 5, 6]];
  const spots = [
    [0, 0],
    [-1, 1],
    [1, 1],
    [-1, -1],
    [1, -1],
    [-1, 0],
    [1, 0],
  ];
  const centers = [];
  for (const face of [-1, 1]) {
    for (const half of [-1, 1]) {
      const value = ((index * 3 + half * 2 + 7) % 6) + 1;
      for (const spot of patterns[value]) {
        const [u, v] = spots[spot];
        centers.push([face * 0.106, 0.415 * half + 0.21 * v, 0.207 * u]);
      }
    }
  }
  const dots = new THREE.InstancedMesh(
    new THREE.CircleGeometry(0.063, 12).rotateY(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }),
    centers.length,
  );
  centers.forEach((center, i) => dots.setMatrixAt(i, new THREE.Matrix4().makeTranslation(...center)));
  mesh.add(dots);
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.213, 0.018, 0.74),
    new THREE.MeshStandardMaterial({ color: 0xc74309 }),
  );
  mesh.add(stripe);
}

export function buildStackScene(bridge, camera, controls, { layers = 9, kick = 3.4 } = {}) {
  const height = 0.61;
  const colors = [0x195aff, 0x2674ff, 0xf4f8ff, 0xdbe7fb, 0x0a4ee7];
  const size = [1.56, height, 0.77];
  for (let layer = 0; layer < layers; layer++) {
    for (let i = 0; i < 8; i++) {
      const u = ((i % 2) - 0.5) * 1.585;
      const v = (Math.floor(i / 2) - 1.5) * 0.792;
      const odd = layer % 2;
      const blue = layer % 4 === 0 || layer % 4 === 1;
      const color = colors[blue ? [0, 1, 4][(layer + i + Math.floor(i / 2)) % 3] : 2 + (i % 2)];
      const entry = bridge.createDynamicActor({
        dims: size,
        pos: [2.2 + (odd ? -v : u), (layer + 0.5) * height + 0.002, -1.25 + (odd ? u : v)],
        rotEuler: [0, (odd * Math.PI) / 2, 0],
        color,
        density: 1.6,
        roughness: 0.29,
        metalness: 0.08,
        label: 'Block_' + (layer * 8 + i + 1),
      });
      bevel(entry, size, 0.053);
    }
  }

  const path = new THREE.CatmullRomCurve3(
    [
      [-2.03, 0, 3.78],
      [-4.3, 0, 3.25],
      [-4.85, 0, 1.48],
      [-3.78, 0, 0.13],
      [-1.75, 0, -0.25],
      [-0.68, 0, -1.05],
      [0.28, 0, -1.2],
    ].map((p) => new THREE.Vector3(...p)),
  );
  const tiles = [];
  const tileSize = [0.21, 1.66, 0.86];
  for (let i = 0; i < 16; i++) {
    const p = path.getPointAt(i / 15);
    const tangent = path.getTangentAt(i / 15);
    const tile = bridge.createDynamicActor({
      dims: tileSize,
      pos: [p.x, 0.831, p.z],
      rotEuler: [0, Math.atan2(-tangent.z, tangent.x), 0],
      color: [0xff590b, 0xff6d0b, 0xff811c, 0xff9718][Math.floor(i / 4)],
      density: 3.8,
      roughness: 0.33,
      metalness: 0.05,
      label: 'Domino_' + (i + 1),
    });
    markTile(bevel(tile, tileSize, 0.045), i);
    tiles.push(tile);
  }

  const extra = Math.max(0, layers - 9);
  controls.target.set(-1.06, 1.78 + extra * 0.31, 0.8);
  camera.position.set(-5.9 - extra * 0.21, 9 + extra * 0.62, 14.2 + extra * 0.72);
  controls.update();

  return {
    id: 'stack',
    tiles,
    setKick(v) {
      kick = v;
    },
    start() {
      const { x, z } = path.getTangentAt(0);
      const first = tiles[0].actor;
      first.setLinearVelocity(bridge.scratchVec(x * kick, 0, z * kick), true);
      first.setAngularVelocity(bridge.scratchVec(z * kick, 0, -x * kick), true);
    },
    fallen() {
      return tiles.filter((t) => t.mesh.position.y < 0.65).length;
    },
  };
}
