import { mkdir, writeFile } from 'node:fs/promises';
import { arch, cpus, platform, release } from 'node:os';
import { parseArgs } from 'node:util';
import { launch, serve } from './compare-browser.mjs';
import { profiles } from '../src/compare/catalog.js';
import { settings, options } from '../src/compare/protocol.js';
import { csv, summary } from '../src/compare/results.js';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { count: { type: 'string' }, hz: { type: 'string' }, trials: { type: 'string' } },
});
for (const [k, v] of Object.entries(values)) {
  if (!options[k].includes(+v)) throw Error(k + ' must be one of ' + options[k].join(', '));
}
const config = settings(values);
const ids = positionals.length ? positionals : profiles.map(p => p.id);
if (!ids.every(id => profiles.some(p => p.id === id))) throw Error('Unknown profile');
if (new Set(ids).size !== ids.length) throw Error('Duplicate profile');
const browser = await launch();
const server = await serve();
try {
  const page = await browser.newPage();
  page.on('console', m => { if (['error', 'warning'].includes(m.type())) console.warn(m.text().slice(0, 360)); });
  page.on('pageerror', e => console.error(e.message));
  await page.goto(server.base + '_bench');
  const results = {
    protocol: 1, recorded: new Date().toISOString(), config,
    environment: { os: [platform(), release(), arch()].join(' '), cpu: cpus()[0].model.trim(),
      browser: 'Chromium ' + browser.version() + ' (headless)', node: process.version,
      crossOriginIsolated: await page.evaluate(() => crossOriginIsolated) },
    rows: [],
  };
  console.log('Profile        ms/step   err-mm   bounce   impact   mean-y    min-y    max-y    escaped');
  for (const id of ids) {
    try {
      const { metrics, timing } = await page.evaluate(async ({ id, config }) => {
        const { runProfile } = await import('./src/compare/runner.js');
        const { timing, metrics } = await runProfile(id, config);
        return { metrics, timing };
      }, { id, config });
      results.rows.push(summary({ id, metrics, timing }));
      const numbers = [timing.medianMs, metrics.flightErrorMm, metrics.effectiveE, metrics.relativeE,
        metrics.meanY, metrics.minY, metrics.maxY, metrics.escaped].map(n => n?.toFixed(4) ?? '—');
      console.log(id.padEnd(14), ...numbers);
    } catch (error) {
      process.exitCode = 1;
      console.error(id, error.message.slice(0, 650));
      results.rows.push(summary({ id, error: error.message.split('\n')[0] }));
    }
  }
  await mkdir('output', { recursive: true });
  const out = 'output/engines-' + config.count + '-' + config.hz + (positionals.length ? '-subset' : '');
  await writeFile(out + '.json', JSON.stringify(results, null, 2) + '\n');
  await writeFile(out + '.csv', csv(results));
  console.log('Saved ' + out + '.json');
} finally {
  await browser.close();
  server.close();
}
