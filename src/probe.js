import * as THREE from 'three';

// Samples are taken in simulation time. The line and highlight never enter PhysX.
export class MotionProbe {
  constructor(scene, camera, controls) {
    this.camera = camera;
    this.controls = controls;
    this.card = document.getElementById('probeCard');
    this.badge = document.getElementById('pickedBadge');
    this.follow = document.getElementById('follow');
    this.trail = document.getElementById('trail');
    this.positions = new Float32Array(360 * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geometry.setDrawRange(0, 0);
    this.line = new THREE.Line(geometry, new THREE.LineBasicMaterial({ color: 0xffbe63 }));
    this.line.frustumCulled = false;
    this.marker = new THREE.BoxHelper(undefined, 0x4dffdb);
    this.marker.material.transparent = true;
    this.marker.material.opacity = 0.8;
    this.marker.visible = false;
    scene.add(this.line, this.marker);
    this.trail.onchange = () => { this.line.visible = this.trail.checked; };
    document.getElementById('clearPick').onclick = () => this.clear();
  }

  clear() {
    this.record = null;
    this.follow.checked = false;
    this.card.hidden = true;
    this.marker.visible = false;
    this.count = 0;
    this.line.geometry.setDrawRange(0, 0);
  }

  select(record) {
    this.clear();
    this.record = record;
    if (!record) return;
    this.card.hidden = false;
    this.marker.visible = true;
    this.marker.setFromObject(record.mesh);
    this.sample();
    this.render();
  }

  sample() {
    if (!this.record) return;
    const mesh = this.record.mesh;
    if (this.follow.checked) {
      this.camera.position.sub(this.controls.target).add(mesh.position);
      this.controls.target.copy(mesh.position);
    }
    this.marker.update();
    if (this.count === 360) {
      this.positions.copyWithin(0, 3);
      this.count--;
    }
    mesh.position.toArray(this.positions, 3 * this.count++);
    this.line.geometry.setDrawRange(0, this.count);
    this.line.geometry.attributes.position.needsUpdate = true;
  }

  render() {
    if (!this.record) return;
    const { actor, mesh, label } = this.record;
    const v = actor.getLinearVelocity();
    const speed = Math.hypot(v.get_x(), v.get_y(), v.get_z());
    const pos = mesh.position.toArray().map(n => n.toFixed(2)).join(', ');
    this.badge.textContent = `${label}   ${actor.getMass().toFixed(2)} kg\n(${pos}) m\n|v|  ${speed.toFixed(2)} m/s`;
  }
}

export function axisWidget(canvas, camera) {
  const ctx = canvas.getContext('2d');
  const directions = [new THREE.Vector3(1,0,0),new THREE.Vector3(0,1,0),new THREE.Vector3(0,0,1)];
  const previous = new THREE.Quaternion(0, 0, 0, 0);
  return () => {
    if (previous.equals(camera.quaternion)) return;
    previous.copy(camera.quaternion);
    const inverse = previous.clone().invert();
    ctx.clearRect(0,0,152,152);
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.font = 'bold 20px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    directions.forEach((axis, i) => {
      const { x,y } = axis.clone().applyQuaternion(inverse);
      const color = ['#ff9188','#59dcc5','#78aeff'][i];
      ctx.strokeStyle = ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(76,76);
      ctx.lineTo(76+x*45,76-y*45);
      ctx.stroke();
      ctx.fillText('XYZ'[i],76+x*61,76-y*61);
    });
  };
}
