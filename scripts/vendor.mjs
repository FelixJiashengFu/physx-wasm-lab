// Repeatable, no-build distribution. Keep the upstream notices alongside these files.
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

async function copy(source, output) {
  const path = 'vendor/' + output;
  await mkdir(dirname(path), { recursive: true });
  await copyFile('node_modules/' + source, path);
}

for (const ext of ['mjs', 'wasm']) {
  const name = 'physx-js-webidl.' + ext;
  await copy('physx-js-webidl/' + name, 'physx/' + name);
}
await copy('three/LICENSE', 'three/LICENSE');
await copy('three/build/three.module.min.js', 'three/three.module.min.js');
for (const addon of [
  'environments/RoomEnvironment.js',
  'controls/OrbitControls.js',
  'geometries/RoundedBoxGeometry.js',
]) {
  await copy('three/examples/jsm/' + addon, 'three/' + addon);
}

await copy('@fontsource-variable/inter/LICENSE', 'fonts/Inter-LICENSE');
await copy('@fontsource-variable/inter/files/inter-latin-wght-normal.woff2', 'fonts/inter.woff2');
await copy('@fontsource/jetbrains-mono/LICENSE', 'fonts/JetBrainsMono-LICENSE');
await copy('@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2', 'fonts/mono.woff2');
await copy('lucide-static/LICENSE', 'icons/LICENSE');
const markup = await readFile('index.html', 'utf8');
const names = new Set([...markup.matchAll(/data-icon="([a-z0-9-]+)"/g)].map((m) => m[1]));
for (const name of ['play', 'pause', 'maximize', 'minimize']) names.add(name);
const symbols = await Promise.all(
  [...names].map(async (name) => {
    const source = await readFile('node_modules/lucide-static/icons/' + name + '.svg', 'utf8');
    const contents = source.match(/<svg[^>]*>([\s\S]+)<\/svg>/)[1];
    return '<symbol id="' + name + '" viewBox="0 0 24 24">' + contents + '</symbol>';
  }),
);
await writeFile(
  'vendor/icons/sprite.svg',
  '<svg xmlns="http://www.w3.org/2000/svg">\n' + symbols.join('\n') + '\n</svg>\n',
);
