import test from 'node:test';
import assert from 'node:assert/strict';
import { intervalChannels, intervalStats, captureWindow } from '../src/interval.js';
import { samplesCsv, SampleHistory } from '../src/telemetry-data.js';
import { I18N } from '../src/i18n.js';
import { displayScale, number } from '../src/interval-plot.js';
import { profileFor } from '../src/scales/profiles.js';

test('range endpoints are inclusive, signed and immune to missing readings', () => {
  const { mean, ...rest } = intervalStats([1, -2, null, 3, 3], 1, 4);
  assert.ok(Math.abs(mean - 4 / 3) < 1e-14);
  assert.deepEqual(rest, { min: 1, max: 3, count: 3, delta: 5 });
  assert.ok(Math.abs(intervalStats([1e25, 1, -1e25], 0, 2).mean - 1 / 3) < 1e-14);
  assert.deepEqual(intervalStats([null, undefined], 0, 1),
    { min: undefined, max: undefined, count: 0, mean: undefined, delta: undefined });
  assert.equal(intervalStats([null, 2, 3], 0, 2).delta, undefined);
  assert.deepEqual(intervalStats([-3], 0, 0), { min: 0, max: 0, count: 1, mean: -3, delta: 0 });
  assert.throws(() => intervalStats([0], 1, 0), RangeError);
  assert.throws(() => intervalStats([0], -1, 1), RangeError);
});

test('selection ends at replay time and survives live ring wrap and a scene change', () => {
  const history = new SampleHistory(5);
  let sensor = { visits: 1 };
  const ctx = { metrics: () => sensor, profile: profileFor('transfer') };
  const bridge = { dynamicEntries: [], gravityY: 0 };
  const push = i => history.pushSample(bridge, ctx, .25, i / 60);
  push(0);
  sensor.visits = 2;
  push(1);
  sensor = { visits: 3, late_J: 0 };
  push(2);
  push(3);
  const { rows, profile, seconds } = captureWindow(history, 2 / 60);
  assert.equal(rows.length, 3);
  assert.equal(seconds.at(-1), 2 / 60 * 2000);
  assert.deepEqual(rows.map(r => r.metrics.visits), [1, 2, 3]);
  const original = samplesCsv(rows, profile);
  for (let i = 4; i < 15; i++) push(i);
  assert.equal(history.recent(2, .01).length, 0);
  history.reset('articulation');
  assert.equal(samplesCsv(rows, profile), original);
  const [header, first, last] = samplesCsv(rows.slice(1), profile).trim().split('\r\n');
  assert.match(header, /scale_mode,visits,late_J$/);
  assert.match(first, /^33\.333333333,.*celestial,2,$/);
  assert.match(last, /^66\.666666667,.*celestial,3,0$/);
  const channels = intervalChannels(rows, I18N.zh);
  assert.ok(channels.every(c => c.label && !c.label.includes('undefined')));
  assert.deepEqual(rows.map(channels.find(c => c.key === 'metric:late_J').read), [undefined, undefined, 0]);
});

test('orbital variations stay distinguishable against a large negative offset', () => {
  const values = [-4.41007155e38, -4.41007211e38, -4.41007255e38];
  const { origin, precision } = displayScale(values);
  assert.equal(origin, values[0]);
  assert.equal(new Set(values.map(n => number(n, precision))).size, 3);
  assert.equal(displayScale([null, 0, 0]).origin, 0);
});

test('joint channels and downloads use radians even when the small scope shows degrees', () => {
  const row = { time: 2, joints: [{ targetRad: .1, positionRad: -.3, velocityRadPerSec: .2 }], stepMs: .4, count: 0 };
  const channels = intervalChannels([row], I18N.en);
  assert.equal(channels[0].read(row), -.3);
  assert.match(channels[0].label, /rad/);
  assert.match(samplesCsv([row]), /,0.1,-0.3,0.2/);
});
