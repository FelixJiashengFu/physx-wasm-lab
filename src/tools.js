import * as THREE from 'three';

const MAX_PROJECTILES = 28;

function line(scene, capacity, color) {
  const geometry = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3);
  geometry.setAttribute('position', positions.setUsage(THREE.DynamicDrawUsage));
  const mesh = new THREE.Line(geometry, new THREE.LineBasicMaterial({ color, toneMapped: false }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
  return mesh;
}

export function createTools({
  canvas,
  studio,
  bridge,
  history,
  enabled,
  speed,
  radius,
  onPick,
  onChange,
  onLimit,
}) {
  const { scene, controls, camera } = studio;
  const caster = new THREE.Raycaster();
  const plane = new THREE.Plane();
  const point = new THREE.Vector3();
  const offset = new THREE.Vector3();
  const target = new THREE.Vector3();
  const acceleration = new THREE.Vector3();
  let pointer = null;
  let selected = null;
  let dragging = false;
  let shotId = 0;

  const outline = new THREE.BoxHelper(undefined, 0x00accf);
  outline.material.depthTest = false;
  outline.material.depthWrite = false;
  outline.renderOrder = 2;
  outline.visible = false;
  const tether = line(scene, 2, 0x0879ee);
  const trail = line(scene, 181, 0x7a43ff);
  const marker = new THREE.Mesh(
    new THREE.SphereGeometry(0.085, 12, 8),
    new THREE.MeshBasicMaterial({ color: 0xff701d }),
  );
  marker.visible = false;
  scene.add(outline, marker);

  const ringGeometry = new THREE.RingGeometry(0.94, 1, 80);
  const rings = [];

  function blast(center, reach, impulse) {
    if (!enabled()) return;
    bridge.applyPointBlast(center, reach, impulse);
    // A small, reusable pool covers bursts without allocating on every click.
    let ring = rings.find((r) => !r.visible);
    if (!ring && rings.length < 6) {
      ring = new THREE.Mesh(
        ringGeometry,
        new THREE.MeshBasicMaterial({
          color: 0xff7114,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      scene.add(ring);
      rings.push(ring);
    }
    ring ??= rings.reduce((a, b) => (a.userData.age > b.userData.age ? a : b));
    ring.visible = true;
    ring.position.copy(center);
    ring.position.y = Math.max(0.04, center.y);
    ring.scale.setScalar(0.2);
    ring.userData = { age: 0, reach };
    ring.material.opacity = 0.9;
    onChange();
  }

  function cancelGesture() {
    pointer = null;
    if (!dragging) return;
    controls.enabled = true;
    marker.visible = tether.visible = dragging = false;
    canvas.classList.remove('grabbing');
  }

  function select(record) {
    studio.invalidate();
    selected = record;
    outline.object = selected?.mesh;
    outline.visible = Boolean(selected);
    trail.visible = false;
    onPick(selected);
  }

  function validateSelection() {
    // PhysX may recycle a released actor's address immediately.
    if (selected && bridge.actorByPtr.get(selected.actor.ptr) !== selected) {
      cancelGesture();
      select(null);
    }
  }

  function fire({ origin, direction }) {
    if (!enabled()) return;
    cancelGesture();
    if (bridge.projectiles.length >= MAX_PROJECTILES) {
      bridge.removeDynamicEntry(bridge.projectiles[0]);
      validateSelection();
    }
    if (bridge.dynamicEntries.length >= bridge.bodyLimit) return onLimit();
    point.copy(origin).addScaledVector(direction, 1.4);
    point.y = Math.max(0.45, point.y);
    const ball = bridge.createDynamicActor({
      type: 'sphere',
      dims: [0.42],
      pos: point.toArray(),
      mass: 18,
      material: bridge.heavyMaterial,
      color: 0xc0d0ea,
      metalness: 0.9,
      roughness: 0.14,
      label: 'Shot_' + ++shotId,
      isProjectile: true,
    });
    const v = speed();
    ball.actor.setLinearVelocity(bridge.scratchVec(direction.x * v, direction.y * v, direction.z * v), true);
    bridge.projectiles.push(ball);
    select(bridge.actorByPtr.get(ball.ptr));
    onChange();
  }

  function pointerRay(ev) {
    const rect = canvas.getBoundingClientRect();
    caster.setFromCamera(
      {
        x: ((ev.clientX - rect.left) / rect.width) * 2 - 1,
        y: 1 - ((ev.clientY - rect.top) / rect.height) * 2,
      },
      camera,
    );
    return caster.ray;
  }

  // OrbitControls owns pointer capture and release. Allow it to see the first
  // down event before suspending rotation. Restore it in the capture phase
  // before a second finger arrives, so pinch and pan keep both pointers.
  canvas.addEventListener(
    'pointerdown',
    (ev) => {
      if (pointer && ev.pointerId !== pointer.id) cancelGesture();
    },
    true,
  );
  canvas.addEventListener('pointerdown', (ev) => {
    if (!enabled() || !ev.isPrimary || ev.button !== 0 || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
    pointer = { id: ev.pointerId, x: ev.clientX, y: ev.clientY };
    if (canvas.dataset.tool !== 'grab') return;
    const ray = pointerRay(ev);
    const hit = bridge.raycast(ray.origin, ray.direction);
    select(hit?.record ?? null);
    if (!selected || selected.isArticulationLink) return;
    plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(point), hit.position);
    offset.subVectors(selected.mesh.position, hit.position);
    target.copy(selected.mesh.position);
    controls.enabled = false;
    dragging = true;
    canvas.classList.add('grabbing');
  });

  function moved(ev) {
    return Math.hypot(ev.clientX - pointer.x, ev.clientY - pointer.y) >= (ev.pointerType === 'touch' ? 8 : 5);
  }

  canvas.addEventListener('pointermove', (ev) => {
    if (pointer?.id !== ev.pointerId) return;
    if (!enabled() || (!dragging && moved(ev))) return cancelGesture();
    if (dragging && pointerRay(ev).intersectPlane(plane, point)) {
      target.addVectors(point, offset);
      target.y = Math.max(0.05, target.y);
    }
  });
  canvas.addEventListener('pointerup', (ev) => {
    if (pointer?.id !== ev.pointerId) return;
    const click = !dragging && ev.button === 0 && !moved(ev);
    cancelGesture();
    if (!click || !enabled()) return;
    const ray = pointerRay(ev);
    if (canvas.dataset.tool === 'shoot') return fire(ray);
    const hit = bridge.raycast(ray.origin, ray.direction);
    select(hit?.record ?? null);
    if (canvas.dataset.tool === 'blast' && hit) blast(hit.position, radius(), 36);
  });
  for (const type of ['pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(type, (ev) => {
      if (pointer?.id === ev.pointerId) cancelGesture();
    });
  }
  window.addEventListener('blur', cancelGesture);

  function beforeStep() {
    validateSelection();
    if (!dragging) return;
    if (!enabled()) return cancelGesture();
    const { actor } = selected;
    const p = actor.getGlobalPose().get_p();
    const v = actor.getLinearVelocity();
    // Mass-scaled spring plus damping, capped at 260 m/s² for stability.
    acceleration
      .set(
        (target.x - p.get_x()) * 85 - v.get_x() * 12.5,
        (target.y - p.get_y()) * 85 - v.get_y() * 12.5,
        (target.z - p.get_z()) * 85 - v.get_z() * 12.5,
      )
      .clampLength(0, 260)
      .multiplyScalar(actor.getMass());
    actor.addForce(
      bridge.scratchVec(acceleration.x, acceleration.y, acceleration.z),
      bridge.PhysX.PxForceModeEnum.eFORCE,
      true,
    );
  }

  function update(dt, trailsEnabled) {
    for (const ring of rings) {
      if (!ring.visible) continue;
      studio.invalidate();
      const t = Math.min(1, (ring.userData.age += dt) / 0.55);
      ring.scale.setScalar(0.2 + t * (ring.userData.reach - 0.2));
      ring.material.opacity = (1 - t) * 0.9;
      ring.visible = t < 1;
    }
    validateSelection();
    if (!selected) return;
    if (!enabled() && dragging) cancelGesture();
    outline.update();
    if (dragging) {
      studio.invalidate();
      const positions = tether.geometry.attributes.position;
      selected.mesh.position.toArray(positions.array, 0);
      target.toArray(positions.array, 3);
      positions.needsUpdate = true;
      marker.position.copy(target);
      marker.visible = tether.visible = true;
    }
    const positions = trail.geometry.attributes.position;
    const count = trailsEnabled ? history.trail(selected.mesh, positions.array) : 0;
    trail.visible = count > 1;
    if (trail.visible) {
      positions.needsUpdate = true;
      trail.geometry.setDrawRange(0, count);
    }
  }

  return {
    setTool(id) {
      cancelGesture();
      canvas.dataset.tool = id;
    },
    clear() {
      cancelGesture();
      select(null);
      for (const ring of rings) ring.visible = false;
    },
    beforeStep,
    update,
    shoot() {
      caster.setFromCamera({ x: 0, y: 0 }, camera);
      fire(caster.ray);
    },
    blastCenter: (center) => blast(center, 22, 32),
  };
}
