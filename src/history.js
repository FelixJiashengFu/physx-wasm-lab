// A bounded pose cache, independent of PhysX. Never teleport the live solver,
// rewind its constraints or infer velocities from presentation-time interpolation.
export class PoseHistory {
  constructor(capacity = 721) {
    this.capacity = capacity;
    this.clear();
  }

  clear() {
    this.tracks = new Map();
    this.last = -1;
    this.revision = 0;
    this.first = 0;
  }

  record(bridge, replace = false) {
    const frame = replace && this.last >= 0 ? this.last : ++this.last;
    this.first = Math.max(this.first, frame + 1 - this.capacity);
    this.revision++;
    // Spherical render proxies have no visible orientation. Keep only XYZ for
    // dense cloth and grains, reducing a 4,320-grain buffer from 83 to 36 MiB.
    const store = (mesh, stride = 7) => {
      const offset = (frame % this.capacity) * stride;
      if (!this.tracks.has(mesh)) {
        this.tracks.set(mesh, { from: frame, stride, data: new Float32Array(this.capacity * stride) });
      }
      const track = this.tracks.get(mesh);
      track.revision = this.revision;
      mesh.position.toArray(track.data, offset);
      if (stride === 7) mesh.quaternion.toArray(track.data, offset + 3);
    };
    for (const { mesh, pointVisual } of bridge.dynamicEntries) store(mesh, pointVisual ? 3 : 7);
    for (const { mesh } of bridge.kinematicEntries) store(mesh);
    for (const { links } of bridge.sceneArticulations) for (const { mesh } of links) store(mesh);
    for (const [mesh, track] of this.tracks) {
      if (track.revision !== this.revision) {
        // An evicted projectile no longer has a render mesh. Never show an
        // earlier frame with a missing body.
        this.tracks.delete(mesh);
        this.first = frame;
      }
    }
  }

  show(frame) {
    frame = Math.min(this.last, Math.max(this.first, frame));
    for (const [mesh, { from, data, stride }] of this.tracks) {
      const offset = (frame % this.capacity) * stride;
      mesh.visible = frame >= from;
      if (!mesh.visible) continue;
      mesh.position.fromArray(data, offset);
      if (stride === 7) mesh.quaternion.fromArray(data, offset + 3);
    }
  }

  trail(mesh, positions) {
    const track = this.tracks.get(mesh);
    if (!track) return 0;
    const start = Math.max(this.first, track.from, mesh.userData?.trailFrom ?? 0, this.last - positions.length / 3 + 1);
    for (let i = start; i <= this.last; i++) {
      const offset = (i % this.capacity) * track.stride;
      positions.set(track.data.subarray(offset, offset + 3), (i - start) * 3);
    }
    return this.last + 1 - start;
  }
}

export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
