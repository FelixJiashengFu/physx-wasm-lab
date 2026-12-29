// Run after offline.mjs. Bundle the four views into a single file:// entry.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { posix } from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { profiles, resources } from '../src/compare/catalog.js';

const dist = new URL('../dist/', import.meta.url);
const file = (name) => new URL(name, dist);
// Windows checkouts may mix LF and CRLF. Normalize source text (including
// functions embedded via toString) before compressing. Never rewrite binaries.
const lf = text => text.replaceAll('\r\n', '\n');
const read = name => lf(readFileSync(file(name), 'utf8'));
const list = dir => readdirSync(file(dir), { recursive: true }).map(name => name.replaceAll('\\', '/')).sort();
const dataUri = (name, type) => {
  const bytes = type === 'image/svg+xml' ? Buffer.from(read(name)) : readFileSync(file(name));
  return 'data:' + type + ';base64,' + bytes.toString('base64');
};

// These functions are embedded in the output. Keep them independent of Node and the build scope.
function unpack(id, keep = false) {
  const payload = document.getElementById(id);
  const binary = atob(payload.textContent);
  if (!keep) payload.remove();
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')));
}

async function startLab() {
  if (!globalThis.DecompressionStream || !HTMLScriptElement.supports?.('importmap')) {
    throw Error('请升级浏览器 · This edition requires gzip decompression and JavaScript import maps.');
  }
  const { modules, previews, workbench, measure, compare, warp } = await unpack('lab-modules').json();
  const query = new URLSearchParams(location.search);
  const view = query.get('view') === 'warp' ? warp
    : query.get('view') === 'compare' ? compare
    : ['scene', 'paused', 'solver', 'lang', 'gravSlider'].some((key) => query.has(key))
    ? measure
    : workbench;
  globalThis.labPreviews = previews;
  const style = document.createElement('style');
  style.textContent = view.css;
  document.head.append(style);
  document.getElementById('loadingOverlay').outerHTML = view.body;

  const imports = {};
  try {
    for (const [name, text] of Object.entries(modules)) {
      imports[name] = URL.createObjectURL(new Blob([text], { type: 'text/javascript' }));
    }
    const map = document.createElement('script');
    map.type = 'importmap';
    map.textContent = JSON.stringify({ imports });
    document.head.append(map);
    // Unpack one prelinked worker at a time. No nested file imports or
    // multi-megabyte module URLs need to cross an opaque origin.
    if (view === compare) {
      globalThis.labEngineWorker = async (library, wasmPath) => {
        const source = await unpack('worker-' + library, true).blob();
        const id = library === 'physx' ? 'lab-wasm' : wasmPath;
        const wasm = id ? await unpack(id, true).arrayBuffer() : null;
        return { source: source.slice(0, source.size, 'text/javascript'), wasm };
      };
    }
    // This is the same payload used by the Warp comparison worker.
    if (view === warp) {
      globalThis.labWarpWasm = await unpack('vendor/engines/warp.wasm').arrayBuffer();
      globalThis.labScanSource = warp.scan;
    }
    await import(view.entry);
  } finally {
    for (const url of Object.values(imports)) URL.revokeObjectURL(url);
  }
}

function view(name, entry, stylesheet) {
  const html = read(name);
  const body = html.match(/<body>([\s\S]+)<\/body>/)[1].replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '');
  const css = read(stylesheet).replace(
    /url\(['"]?([^'")]+\.woff2)['"]?\)/g,
    (_, path) => 'url(' + dataUri(posix.join(posix.dirname(stylesheet), path), 'font/woff2') + ')',
  );
  return { entry, body, css };
}

const workbench = view('index.html', 'lab/src/main.js', 'src/styles.css');
const measure = view('measure.html', 'lab/src/measure/main.js', 'src/measure/styles.css');
const compare = view('compare.html', 'lab/src/compare/main.js', 'src/compare/styles.css');
const warp = view('warp.html', 'lab/src/warp/main.js', 'src/warp/styles.css');
warp.css = compare.css + '\n' + warp.css;
// file: workers cannot import relative module paths. Ship the same scan
// and WASM host code as a self-contained worker, with no remote requests.
warp.scan = (await build({
  entryPoints: [fileURLToPath(file('src/warp/scan-worker.js'))],
  bundle: true, write: false, format: 'iife', platform: 'browser', target: 'es2020',
})).outputFiles[0].text;
const logo = dataUri('assets/mark.svg', 'image/svg+xml');
// Prefix symbol IDs so fragment references cannot collide with control IDs.
const sprite = read('vendor/icons/sprite.svg')
  .replace('<svg ', '<svg style="display:none" aria-hidden="true" ')
  .replaceAll('<symbol id="', '<symbol id="lucide-');
workbench.body = sprite + workbench.body.replaceAll('./assets/mark.svg', logo);
compare.body = compare.body.replaceAll('./assets/mark.svg', logo);
warp.body = warp.body.replaceAll('./assets/mark.svg', logo);

const previews = {};
for (const dir of ['assets', 'src/previews']) {
  for (const name of readdirSync(file(dir)).filter(name => name.endsWith('.webp')).sort()) {
    const path = './' + dir + '/' + name;
    previews[path] = dataUri(path, 'image/webp');
  }
}

// Blob URLs have no base directory. Assign each source a stable import-map key
// and normalize imports relative to the original module, including nested views.
const modules = {};
for (const dir of ['src', 'vendor/three']) {
  for (const name of list(dir)) {
    if (!name.endsWith('.js')) continue;
    if (name.startsWith('compare/adapters/') || name === 'compare/engine-worker.js' || name === 'warp/scan-worker.js') continue;
    const path = dir + '/' + name;
    if (dir === 'vendor/three') {
      const key = name === 'three.module.min.js' ? 'three' : 'three/addons/' + name;
      modules[key] = read(path);
      continue;
    }
    modules['lab/' + path] = read(path)
      .replace(
        /(\bfrom\s+['"])(\.\.?\/[^'"]+)/g,
        (_, prefix, specifier) => prefix + 'lab/' + posix.join(posix.dirname(path), specifier),
      )
      .replaceAll('import.meta.url', 'document.baseURI');
  }
}

const physx = 'vendor/physx/physx-js-webidl';
// Inject WASM bytes once. The wrapper also handles the separate engine created
// by parameter sweeps, without a second file read or a network request.
modules['lab/physx-core'] = read(physx + '.mjs');
modules['lab/' + physx + '.mjs'] = `
  import initialize from 'lab/physx-core';
  ${lf(String(unpack))}
  const wasmBinary = new Uint8Array(await unpack('lab-wasm').arrayBuffer());
  export default async function start(options = {}) {
    return initialize({ ...options, wasmBinary, locateFile: name => name });
  }
`;

function payload(id, data) {
  const encoded = gzipSync(data, { level: 9 }).toString('base64');
  return `<script type="application/octet-stream" id="${id}">${encoded}</script>`;
}

const notices = [
  'LICENSE',
  ...list('vendor')
    .filter((name) => /LICENSE|NOTICE|COPYRIGHT|AUTHORS/.test(name))
    .map(name => 'vendor/' + name),
]
  .map((name) => name + '\n\n' + read(name))
  .join('\n\n')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;');

const workers = new Map();
for (const profile of profiles) {
  const { library, adapter } = profile;
  if (workers.has(library)) continue;
  const { module, wasm } = resources(profile);
  const bundled = await build({
    stdin: {
      resolveDir: fileURLToPath(dist),
      contents: `
        import * as protocol from './src/compare/protocol.js';
        import * as adapter from './src/compare/adapters/${adapter}.js';
        import * as library from './${module}';
        import './src/compare/engine-worker.js';
        self.labBindings = [protocol, adapter, library];
      `,
    },
    bundle: true, write: false, format: 'iife', platform: 'browser', target: 'es2020',
    define: { 'import.meta.url': 'self.location.href' },
    external: ['node:*', 'fs', 'path', 'url', 'module', 'crypto', 'worker_threads'],
    // Legacy loaders retain a guarded CommonJS branch and Oimo 1.0.9
    // defines multiplyScalar twice. Preserve upstream semantics unchanged.
    logOverride: ['ammo', 'ode'].includes(library) ? { 'commonjs-variable-in-esm': 'silent' }
      : library === 'oimo' ? { 'duplicate-object-key': 'silent' } : {},
    minifyWhitespace: true, legalComments: 'inline',
  });
  const source = payload('worker-' + library, bundled.outputFiles[0].contents);
  const binary = wasm && library !== 'physx' ? payload(wasm, readFileSync(file(wasm))) : '';
  workers.set(library, source + binary);
}

const output = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>PhysX Lab</title>
  <link rel="icon" href="${logo}">
</head>
<body>
  <p id="loadingOverlay">正在启动 PhysX Lab… · Starting PhysX Lab…</p>
  <pre id="licenses" hidden>${notices}</pre>
  ${payload('lab-modules', JSON.stringify({ modules, previews, workbench, measure, compare, warp }))}
  ${payload('lab-wasm', readFileSync(file(physx + '.wasm')))}
  ${[...workers.values()].join('\n')}
  <script>
  ${lf(String(unpack))}
  ${lf(String(startLab))}
  startLab().catch(error => {
    const box = document.createElement('pre');
    box.style.cssText = 'position:fixed;inset:0;background:white;color:#1e3045;padding:1rem;white-space:pre-wrap';
    box.textContent = '无法启动仿真 · Check WebGL 2 and browser support.\\n' + error.message;
    document.body.replaceChildren(box);
    console.error(error);
  });
  </script>
</body>
</html>`;
writeFileSync(file('PhysX-Lab.html'), output);
console.log('Created dist/PhysX-Lab.html (' + (Buffer.byteLength(output) / 1048576).toFixed(2) + ' MiB)');
