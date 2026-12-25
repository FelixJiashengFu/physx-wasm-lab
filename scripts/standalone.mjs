// Run after offline.mjs. The result can be opened over file:// without a server.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const dist = new URL('../dist/', import.meta.url);
const file = name => new URL(name, dist);
const read = name => readFileSync(file(name), 'utf8');
const html = read('index.html');

function replaceRequired(source, pattern, replacement) {
  if (!source.match(pattern)) throw Error('Unexpected offline build layout, missing ' + pattern);
  return source.replace(pattern, () => replacement);
}

// These functions are embedded in the output. Keep them independent of Node and the build scope.
function unpack(id) {
  const payload = document.getElementById(id);
  const binary = atob(payload.textContent);
  payload.remove();
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')));
}

async function startLab() {
  if (!globalThis.DecompressionStream || !HTMLScriptElement.supports?.('importmap')) {
    throw Error('请升级浏览器 · This edition requires gzip decompression and JavaScript import maps.');
  }
  const sources = await unpack('lab-modules').json();
  const imports = {};
  try {
    for (const [name, text] of Object.entries(sources)) {
      imports[name] = URL.createObjectURL(new Blob([text], { type: 'text/javascript' }));
    }
    const map = document.createElement('script');
    map.type = 'importmap';
    map.textContent = JSON.stringify({ imports });
    document.head.append(map);
    await import('lab/main.js');
  } finally {
    for (const url of Object.values(imports)) URL.revokeObjectURL(url);
  }
}

const modules = {};
const importMap = /<script type="importmap">([\s\S]*?)<\/script>/;
const { imports } = JSON.parse(html.match(importMap)[1]);
for (const [key, path] of Object.entries(imports)) {
  if (!key.endsWith('/')) {
    modules[key] = read(path);
    continue;
  }
  for (const relative of readdirSync(file(path), { recursive: true })) {
    const name = relative.replaceAll('\\', '/');
    if (name.endsWith('.js')) modules[key + name] = read(path + name);
  }
}

// Blob modules have no base directory. Resolve app imports by name and give Emscripten
// both its bytes and a locator so it won't resolve the WASM relative to import.meta.url.
for (const name of readdirSync(file('src')).filter(name => name.endsWith('.js'))) {
  modules['lab/' + name] = read('src/' + name).replace(/(\bfrom\s+['"])\.\//g, '$1lab/');
}
modules['lab/physx-core'] = modules['physx-js-webidl'];
modules['physx-js-webidl'] = `
  import initialize from 'lab/physx-core';
  ${unpack}
  const wasmBinary = new Uint8Array(await unpack('lab-wasm').arrayBuffer());
  export default async function start(options = {}) {
    return initialize({ ...options, wasmBinary, locateFile: name => name });
  }
`;
const previews = {};
for (const name of readdirSync(file('src/previews')).filter(name => name.endsWith('.webp'))) {
  previews[name.slice(0, -5)] = 'data:image/webp;base64,' + readFileSync(file('src/previews/' + name)).toString('base64');
}
modules['lab/main.js'] = 'const embeddedPreviews = ' + JSON.stringify(previews) + ';\n' +
  replaceRequired(modules['lab/main.js'], /\.\/src\/previews\/\$\{id\}\.webp/, '${embeddedPreviews[id]}');

function payload(id, data) {
  const encoded = gzipSync(data, { level: 9 }).toString('base64');
  return `<script type="application/octet-stream" id="${id}">${encoded}</script>`;
}
const notices = ['LICENSE', ...readdirSync(file('licenses')).map(name => 'licenses/' + name)]
  .map(name => name + '\n\n' + read(name)).join('\n\n')
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;');
const wasm = readFileSync(file(imports['physx-js-webidl'].replace(/\.mjs$/, '.wasm')));
const bootstrap = [
  `<pre id="licenses" hidden>${notices}</pre>`,
  payload('lab-modules', JSON.stringify(modules)),
  payload('lab-wasm', wasm),
  '<script>', unpack, startLab, 'startLab()',
].join('\n');

// Retain index.html's startup failure handler for WebGL, import and WASM errors.
let output = replaceRequired(html, importMap, '');
output = replaceRequired(output, /<link rel="stylesheet" href="\.\/src\/styles\.css"\s*\/?>/,
  '<style>' + read('src/styles.css') + '</style>');
output = replaceRequired(output, /<script type="module">\s*import\(['"]\.\/src\/main\.js['"]\)/, bootstrap);
output = output.replace('请检查 WebGL 2、网络或使用离线版。Check WebGL 2, network access or use the offline build.',
  '请检查 WebGL 2，或升级浏览器。Check WebGL 2 or update your browser.');
writeFileSync(file('PhysX-Lab.html'), output);
console.log('Created dist/PhysX-Lab.html (' + (Buffer.byteLength(output) / 1048576).toFixed(2) + ' MiB)');
