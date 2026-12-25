import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// Load the offline import map and WASM, without starting the interactive lab.
export async function verifySweep(browser) {
  const dist = new URL('../dist/', import.meta.url);
  const html = await readFile(new URL('index.html', dist), 'utf8');
  const map = html.match(/<script\s+type=["']importmap["']\s*>[\s\S]*?<\/script>/i)?.[0];
  assert.ok(map, 'Offline build needs the import map from index.html');
  const origin = 'http://lab.test';
  const page = await browser.newPage({ serviceWorkers: 'block' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  let trials = 0;
  try {
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html>' + map });
      if (url.pathname === '/favicon.ico') return route.fulfill({ status: 204 });
      if (!/^\/(src|vendor)\/[\w./-]+\.(m?js|wasm)$/.test(url.pathname)) return route.abort();
      return route.fulfill({
        path: fileURLToPath(new URL('.' + url.pathname, dist)),
        contentType: url.pathname.endsWith('.wasm') ? 'application/wasm' : 'application/javascript',
      });
    });
    await page.goto(origin);

    const both = ['TGS', 'PGS'];
    async function sweep(scene, key, points, { overrides = {}, solvers = ['TGS'], gravity = -9.81, cancel = false } = {}) {
      const result = await page.evaluate(async ({ scene, key, points, overrides, solvers, gravity, cancel }) => {
        const { runSweep } = await import('./src/sweep.js');
        const { defaults } = await import('./src/catalog.js');
        const controller = new AbortController();
        const events = [];
        try {
          const rows = await runSweep({
            scene, key, points, solvers, gravity, iterations: 10, signal: controller.signal,
            values: { ...defaults(scene), ...overrides },
            onResult(row) {
              events.push({ ...row });
              if (cancel) controller.abort();
            },
          });
          return { rows, events };
        } catch (e) {
          if (!cancel || e.name !== 'AbortError') throw e;
          return { aborted: true, events };
        }
      }, { scene, key, points, overrides, solvers, gravity, cancel });
      if (cancel) {
        assert.ok(result.aborted, 'Cancelled sweep must reject with AbortError');
        assert.equal(result.events.length, 1, 'No results may be emitted after abort');
        return;
      }
      assert.deepEqual(result.rows, result.events, scene + ' progress must match the returned results');
      assert.equal(result.rows.length, solvers.length * points.length, scene + ' must sample the full grid');
      trials += result.rows.length;
      for (const solver of solvers) {
        const xs = result.rows.filter(row => row.solver === solver).map(row => row.x);
        assert.deepEqual(xs.sort((a, b) => a - b), [...points].sort((a, b) => a - b), scene + ' ' + solver);
      }
      return result.rows;
    }
    function near(row, expected, tolerance, metric) {
      const label = metric + ' ' + row.solver + ' at x=' + row.x;
      assert.ok(Number.isFinite(row.y) && Math.abs(row.y - expected) <= tolerance,
        label + ' expected ' + expected + ' ± ' + tolerance + ', got ' + row.y);
    }

    const loads = await sweep('bridge', 'mass', [4, 24, 46], { solvers: both });
    const slopes = await sweep('incline', 'angle', [12, 28, 42], { solvers: both, overrides: { frictionA: 0 } });
    for (const solver of both) {
      const series = rows => rows.filter(r => r.solver === solver).sort((a, b) => a.x - b.x).map(r => r.y);
      const [light, mid, heavy] = series(loads);
      assert.ok(0 < light && light < mid && mid < heavy && heavy < 100, solver + ' peak sag in cm ' + series(loads));
      const [slow, moderate, fast] = series(slopes);
      assert.ok(slow > moderate && moderate > fast, solver + ' incline time in seconds ' + series(slopes));
    }
    for (const row of slopes) near(row, Math.sqrt(16 / (9.81 * Math.sin(row.x * Math.PI / 180))), 0.04, '8 m slide');
    const held = await sweep('incline', 'angle', [12, 22], { overrides: { frictionA: 1 } });
    for (const row of held) assert.equal(row.y, null, 'Unfinished slides have no finish time');

    const shots = await sweep('projectile', 'speed', [6, 8], { gravity: -3.71, overrides: { angle: 45, height: 1.8 } });
    for (const row of shots) {
      const v = row.x / Math.sqrt(2);
      near(row, v * (v + Math.sqrt(v * v + 2 * 3.71 * 1.8)) / 3.71, 0.2, 'range under reduced gravity');
    }
    const air = await sweep('projectile', 'speed', [6], { gravity: 0 });
    assert.equal(air[0].y, null, 'Horizontal displacement in zero gravity is not a landing range');

    const wave = await sweep('wave', 'length', [3.2, 4.5], { overrides: { angle: 35 } });
    const angle = 35 * Math.PI / 180;
    for (const row of wave) {
      const length = row.x + 0.4 * 0.327 ** 2 / row.x;
      const period = 2 * Math.PI * Math.sqrt(length / 9.81) * (1 + angle ** 2 / 16 + 11 * angle ** 4 / 3072);
      near(row, period, 0.05, 'finite-angle period');
    }
    const roofs = await sweep('quake', 'floors', [4, 9], { overrides: { amplitude: 0 } });
    for (const row of roofs) near(row, 0.85 + (row.x - 0.5) * 0.53, 0.04, 'unshaken roof height');

    // Abort a batch mid-grid and immediately start another on the same page.
    await sweep('collision', 'restitution', [0, 0.5, 1], { cancel: true });
    const carts = await sweep('collision', 'restitution', [0, 0.5, 1], {
      solvers: both, overrides: { massA: 2, massB: 3, speed: 4 },
    });
    for (const row of carts) near(row, (1 + row.x) * 2 * 4 / (2 + 3), 0.06, 'cart B velocity after first impact');
    assert.deepEqual(errors, []);
    console.log(trials + ' batch measurements and mid-sweep cancellation passed');
  } finally {
    await page.close();
  }
}
