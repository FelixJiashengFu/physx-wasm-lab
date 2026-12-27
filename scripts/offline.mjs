// The hosted and offline sites use the same pinned runtime files.
import { cpSync, mkdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const dist = new URL('dist/', root);
mkdirSync(dist, { recursive: true });
for (const name of [
  'index.html',
  'measure.html',
  'compare.html',
  'warp.html',
  'src',
  'assets',
  'vendor',
  'examples',
  'LICENSE',
  'licenses',
  'docs',
  'README.md',
  'README.zh-CN.md',
  'start.py',
  'Start Lab.cmd',
  '.nojekyll',
]) {
  cpSync(new URL(name, root), new URL(name, dist), {
    recursive: true, filter: path => !path.endsWith('__pycache__'),
  });
}
