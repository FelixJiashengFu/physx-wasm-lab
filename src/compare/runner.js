import { profiles, resources } from './catalog.js';
import { settings } from './protocol.js';
import { checkRecording } from './results.js';

// Shared entry point for the interactive lab and the Playwright benchmark.
// Only catalog entries can determine module paths, never raw query parameters.
export async function runProfile(id, input, { signal, onProgress, timeout = 120000 } = {}) {
  const profile = profiles.find(p => p.id === id);
  if (!profile) throw Error('Unknown engine');
  const config = settings(input);
  signal?.throwIfAborted();
  const assets = {
    protocol: 'src/compare/protocol.js',
    adapter: 'src/compare/adapters/' + profile.adapter + '.js',
    ...resources(profile),
  };
  const paths = {};
  let worker, timer, abort, localUrl;
  try {
    if (globalThis.labEngineWorker) {
      const { source, wasm } = await globalThis.labEngineWorker(profile.library, assets.wasm);
      localUrl = URL.createObjectURL(source);
      paths.wasm = wasm;
    } else {
      for (const [key, path] of Object.entries(assets)) {
        if (path) paths[key] = new URL('../../' + path, import.meta.url).href;
      }
    }
    signal?.throwIfAborted();
    worker = new Worker(localUrl || new URL('./engine-worker.js', import.meta.url), { name: 'lab-' + profile.id });
    const result = await new Promise((resolve, reject) => {
      abort = () => reject(signal.reason);
      timer = setTimeout(() => reject(Error('Engine timeout')), timeout);
      signal?.addEventListener('abort', abort, { once: true });
      worker.onerror = event => reject(Error(event.message || 'Worker failed'));
      worker.onmessageerror = () => reject(Error('Worker communication failed'));
      worker.onmessage = ({ data }) => {
        if (data.error) reject(Error(data.error + (data.detail ? '\n' + data.detail : '')));
        else if (data.result) resolve({ ...data.result, id, config });
        else onProgress?.(data);
      };
      worker.postMessage({ profile, config, paths }, paths.wasm instanceof ArrayBuffer ? [paths.wasm] : []);
    });
    return checkRecording(result);
  } finally {
    clearTimeout(timer);
    if (abort) signal?.removeEventListener('abort', abort);
    worker?.terminate();
    if (localUrl) URL.revokeObjectURL(localUrl);
  }
}
