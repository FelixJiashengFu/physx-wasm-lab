import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import * as THREE from 'three';
import PhysXModule from '../vendor/physx/physx-js-webidl.mjs';
import { PhysXBridge } from '../src/physx-bridge.js';

// The WebIDL build targets browsers only. Give its factory a separate browser-like
// global scope, leaving Node's globals untouched, and supply the real WASM bytes.
// A factory expression runs as a script in vm, so provide its ESM URL explicitly.
const loadPhysX = runInNewContext('(' + PhysXModule.toString().replaceAll('import.meta.url', 'moduleUrl') + ')', {
  moduleUrl: new URL('../vendor/physx/physx-js-webidl.mjs', import.meta.url).href,
  window: {},
  URL,
  console,
  TextDecoder,
  TextEncoder,
  performance,
  setTimeout,
  clearTimeout,
});

export async function makeBridge() {
  const bridge = new PhysXBridge(new THREE.Scene(), new THREE.Group());
  await bridge.init(async (options) =>
    loadPhysX({
      ...options,
      wasmBinary: await readFile(new URL(options.locateFile('physx-js-webidl.wasm'))),
    }),
  );
  return bridge;
}
