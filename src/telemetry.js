export class TelemetryOscilloscope {
  constructor(canvas, legendEl, headEl, bodyEl) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.legendEl = legendEl;
    this.headEl = headEl;
    this.bodyEl = bodyEl;

    this.maxSamples = 140;
    this.mode = 'rigid'; // 'rigid' | 'articulation'
    this.seriesA = []; // KE or J2_cmd
    this.seriesB = []; // PE or J2_act
    this.seriesC = []; // stepMs or J3_act
  }

  reset(mode) {
    this.mode = mode;
    this.seriesA = [];
    this.seriesB = [];
    this.seriesC = [];
  }

  pushSample(bridge, sceneCtx, lastStepMs) {
    if (this.mode === 'articulation' && sceneCtx?.joints?.length >= 3) {
      const j2 = sceneCtx.joints[1];
      const j3 = sceneCtx.joints[2];
      this.seriesA.push(j2.targetRad);
      this.seriesB.push(j2.joint.getJointPosition(j2.axis));
      this.seriesC.push(j3.joint.getJointPosition(j3.axis));
    } else {
      const e = bridge.computeMechanicalEnergy();
      this.seriesA.push(e.ke);
      this.seriesB.push(e.pe);
      this.seriesC.push(lastStepMs);
    }

    if (this.seriesA.length > this.maxSamples) {
      this.seriesA.shift();
      this.seriesB.shift();
      this.seriesC.shift();
    }
  }

  renderScope(lang) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.canvas.clientWidth || 320;
    const h = this.canvas.clientHeight || 92;
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Subtle background grid
    ctx.strokeStyle = 'rgba(148, 179, 214, 0.09)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const y = (h * i) / 4;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const n = this.seriesA.length;
    if (n < 2) return;

    const plotLine = (data, minV, maxV, color, dashed = false) => {
      const span = Math.max(1e-4, maxV - minV);
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      if (dashed) ctx.setLineDash([4, 3]);
      ctx.beginPath();
      for (let i = 0; i < data.length; i++) {
        const x = (i / (this.maxSamples - 1)) * (w - 8) + 4;
        const norm = (data[i] - minV) / span;
        const y = h - 7 - Math.max(0, Math.min(1, norm)) * (h - 14);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    };

    if (this.mode === 'articulation') {
      plotLine(this.seriesA, -2.2, 2.2, '#f59e0b', true);
      plotLine(this.seriesB, -2.2, 2.2, '#97e316', false);
      plotLine(this.seriesC, -2.2, 2.2, '#38bdf8', false);

      const lastCmd = this.seriesA[n - 1]?.toFixed(2) ?? '0.00';
      const lastJ2 = this.seriesB[n - 1]?.toFixed(2) ?? '0.00';
      const lastJ3 = this.seriesC[n - 1]?.toFixed(2) ?? '0.00';
      this.legendEl.innerHTML = `
        <span><i class="legend-swatch" style="background:#f59e0b"></i>J2_cmd ${lastCmd}</span>
        <span><i class="legend-swatch" style="background:#97e316"></i>J2_q ${lastJ2}</span>
        <span><i class="legend-swatch" style="background:#38bdf8"></i>J3_q ${lastJ3}</span>
      `;
    } else {
      let maxEnergy = 10;
      for (let i = 0; i < n; i++) {
        if (this.seriesA[i] > maxEnergy) maxEnergy = this.seriesA[i];
        if (this.seriesB[i] > maxEnergy) maxEnergy = this.seriesB[i];
      }
      maxEnergy *= 1.12;
      let maxMs = 1.5;
      for (let i = 0; i < n; i++) {
        if (this.seriesC[i] > maxMs) maxMs = this.seriesC[i];
      }

      plotLine(this.seriesB, 0, maxEnergy, '#38bdf8', false);
      plotLine(this.seriesA, 0, maxEnergy, '#97e316', false);
      plotLine(this.seriesC, 0, maxMs * 1.15, '#fb7185', true);

      const ke = this.seriesA[n - 1] ?? 0;
      const pe = this.seriesB[n - 1] ?? 0;
      const ms = this.seriesC[n - 1] ?? 0;
      const keLabel = lang === 'zh' ? '动能' : 'KE';
      const peLabel = lang === 'zh' ? '势能' : 'PE';
      this.legendEl.innerHTML = `
        <span><i class="legend-swatch" style="background:#97e316"></i>${keLabel} ${ke.toFixed(0)}J</span>
        <span><i class="legend-swatch" style="background:#38bdf8"></i>${peLabel} ${pe.toFixed(0)}J</span>
        <span><i class="legend-swatch" style="background:#fb7185"></i>Step ${ms.toFixed(2)}ms</span>
      `;
    }
  }

  renderTable(bridge, sceneCtx, t) {
    if (this.mode === 'articulation' && sceneCtx?.joints) {
      this.headEl.innerHTML = `<tr><th>${t.thJoint}</th><th>${t.thQCmd}</th><th>${t.thQAct}</th><th>${t.thQVel}</th></tr>`;
      this.bodyEl.innerHTML = sceneCtx.joints
        .map((jm) => {
          const q = jm.joint.getJointPosition(jm.axis);
          const qd = jm.joint.getJointVelocity(jm.axis);
          return `<tr>
            <td>${jm.name}</td>
            <td>${jm.targetRad.toFixed(2)}</td>
            <td>${q.toFixed(2)}</td>
            <td>${qd.toFixed(2)}</td>
          </tr>`;
        })
        .join('');
    } else {
      this.headEl.innerHTML = `<tr><th>${t.thBody}</th><th>${t.thPos}</th><th>${t.thSpeed}</th><th>${t.thState}</th></tr>`;
      const sample = bridge.dynamicEntries.slice(0, 4);
      if (sample.length === 0) {
        this.bodyEl.innerHTML = '<tr><td colspan="4" style="color:var(--text-muted);">--</td></tr>';
        return;
      }
      this.bodyEl.innerHTML = sample
        .map((entry) => {
          const p = entry.actor.getGlobalPose().get_p();
          const lv = entry.actor.getLinearVelocity();
          const speed = Math.hypot(lv.get_x(), lv.get_y(), lv.get_z());
          const sleeping = entry.actor.isSleeping();
          return `<tr>
            <td>${entry.label}</td>
            <td>${p.get_x().toFixed(1)},${p.get_y().toFixed(1)},${p.get_z().toFixed(1)}</td>
            <td>${speed.toFixed(2)}</td>
            <td><span class="state-tag ${sleeping ? 'sleep' : 'active'}">${sleeping ? 'Sleep' : 'Active'}</span></td>
          </tr>`;
        })
        .join('');
    }
  }
}

export function exportSceneSnapshotJson(bridge, sceneCtx, sceneId, simTime) {
  const payload = {
    engine: `NVIDIA PhysX ${bridge.versionString} (WASM)`,
    solver: bridge.solverType,
    solverIterations: { pos: bridge.solverPosIters, vel: bridge.solverVelIters },
    scene: sceneId,
    simTimeSec: Number(simTime.toFixed(4)),
    gravity: [0, bridge.gravityY, 0],
    rigidBodies: bridge.dynamicEntries.map((e) => {
      const pose = e.actor.getGlobalPose();
      const p = pose.get_p();
      const q = pose.get_q();
      const lv = e.actor.getLinearVelocity();
      const av = e.actor.getAngularVelocity();
      return {
        label: e.label,
        mass: Number(e.actor.getMass().toFixed(4)),
        sleeping: e.actor.isSleeping(),
        position: [Number(p.get_x().toFixed(4)), Number(p.get_y().toFixed(4)), Number(p.get_z().toFixed(4))],
        quaternion: [Number(q.get_x().toFixed(4)), Number(q.get_y().toFixed(4)), Number(q.get_z().toFixed(4)), Number(q.get_w().toFixed(4))],
        linearVelocity: [Number(lv.get_x().toFixed(4)), Number(lv.get_y().toFixed(4)), Number(lv.get_z().toFixed(4))],
        angularVelocity: [Number(av.get_x().toFixed(4)), Number(av.get_y().toFixed(4)), Number(av.get_z().toFixed(4))],
      };
    }),
    articulationJoints: sceneCtx?.joints
      ? sceneCtx.joints.map((jm) => ({
          name: jm.name,
          targetRad: Number(jm.targetRad.toFixed(4)),
          positionRad: Number(jm.joint.getJointPosition(jm.axis).toFixed(4)),
          velocityRadPerSec: Number(jm.joint.getJointVelocity(jm.axis).toFixed(4)),
        }))
      : [],
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `physx_${sceneId}_t${simTime.toFixed(1)}s.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
