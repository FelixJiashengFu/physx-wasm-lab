// MJCF uses compliant constraints. MuJoCo has no direct Newtonian coefficient
// of restitution. Keep its default contact law and report observed rebound.
export default async function init({ default: load }, wasm) {
  const M = await load(wasm);
  return ({ bodies, dt, gravity, friction }) => {
    const xml = bodies.map(({ x, y, z, ball, hx, hy, hz, mass }) => {
      const shape = ball ? 'type="sphere" size="' + hx + '"' : 'type="box" size="' + [hx, hy, hz].join(' ') + '"';
      return '<body pos="' + [x, y, z].join(' ') + '">' + (mass ? '<freejoint/>' : '')
        + '<geom ' + shape + ' mass="' + mass + '" friction="' + friction + ' 0 0"/></body>';
    }).join('');
    const model = M.MjModel.from_xml_string('<mujoco><option timestep="' + dt + '" gravity="0 ' + gravity
      + ' 0"/><worldbody>' + xml + '</worldbody></mujoco>');
    const data = new M.MjData(model);
    bodies.forEach(({ mass, vx, vy }, i) => {
      if (mass) data.qvel.set([vx, vy], i * 6);
    });
    return {
      step: () => M.mj_step(model, data),
      read(i) {
        const q = data.qpos, j = 7 * i;
        return [q[j], q[j + 1], q[j + 2], q[j + 4], q[j + 5], q[j + 6], q[j + 3]];
      },
      dispose() { data.delete(); model.delete(); },
    };
  };
}
