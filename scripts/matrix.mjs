// Run one browser at a time so concurrent solvers do not contend for CPU.
import { spawnSync } from 'node:child_process';
import { options } from '../src/compare/protocol.js';

for (const hz of options.hz) {
  for (const count of options.count) {
    console.log('\n' + count + ' boxes at ' + hz + ' Hz');
    const run = spawnSync(process.execPath, [
      'scripts/benchmark.mjs', '--trials', '9', '--count', String(count), '--hz', String(hz),
      ...process.argv.slice(2),
    ], { stdio: 'inherit' });
    if (run.error) throw run.error;
    if (run.status !== 0) process.exitCode = 1;
  }
}
