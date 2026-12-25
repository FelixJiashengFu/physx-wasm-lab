// Build an independent static site, keeping the checked-in entry point CDN-ready.
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const require = createRequire(import.meta.url);
const root = 'dist';
mkdirSync(root, { recursive: true });
for (const name of ['src','examples','LICENSE','licenses','docs','README.md','README.zh-CN.md','start.py','Start Lab.cmd']) {
  cpSync(name, join(root, name), { recursive: true });
}
const three = dirname(dirname(require.resolve('three')));
const physx = dirname(require.resolve('physx-js-webidl'));
for (const file of ['build/three.module.js', 'examples/jsm/controls/OrbitControls.js',
  'examples/jsm/environments/RoomEnvironment.js', 'examples/jsm/geometries/RoundedBoxGeometry.js']) {
  cpSync(join(three, file), join(root, 'vendor/three', file));
}
for (const ext of ['mjs', 'wasm']) {
  const file = 'physx-js-webidl.' + ext;
  cpSync(join(physx, file), join(root, 'vendor/physx-js-webidl', file));
}
const html = readFileSync('index.html', 'utf8')
  .replaceAll(/https:\/\/cdn\.jsdelivr\.net\/npm\/([\w-]+)@[\d.]+\//g, './vendor/$1/');
if (html.includes('https://cdn.')) throw Error('Offline entry still has CDN imports');
writeFileSync(join(root, 'index.html'), html);
