import { profiles, resources } from './catalog.js';
import { settings } from './protocol.js';
import { checkRecording } from './results.js';

function script(name) {
  return globalThis.labScripts?.['lab/src/compare/' + name] ?? new URL('./' + name, import.meta.url).href;
}

// Shared entry point for the interactive lab and the Playwright benchmark.
// Only catalog entries can determine module paths, never raw query parameters.
export async function runProfile(id, input, { signal, onProgress, timeout = 120000 } = {}) {
  const profile = profiles.find(p => p.id === id);
  if (!profile) throw Error('Unknown engine');
  const config = settings(input);
  signal?.throwIfAborted();
  const paths = {
    protocol: script('protocol.js'),
    adapter: script('adapters/' + profile.adapter + '.js'),
  };
  const urls = [];
  let worker, timer, abort;
  try {
    for (const [key, path] of Object.entries(resources(profile))) {
      if (!path) continue;
      if (globalThis.labEngineAsset) {
        paths[key] = await globalThis.labEngineAsset(path);
        urls.push(paths[key]);
      } else {
        paths[key] = new URL('../../' + path, import.meta.url).href;
      }
    }
    signal?.throwIfAborted();
    worker = new Worker(script('engine-worker.js'), { type: 'module', name: 'lab-' + profile.id });
    const result = await new Promise((resolve, reject) => {
      abort = () => reject(signal.reason);
      timer = setTimeout(() => reject(Error('Engine timeout')), timeout);
      signal?.addEventListener('abort', abort, { once: true });
      worker.onerror = event => reject(Error(event.message || 'Worker failed'));
      worker.onmessageerror = () => reject(Error('Worker communication failed'));
      worker.onmessage = ({ data }) => {
        if (data.error) reject(Error(data.detail || data.error));
        else if (data.result) resolve({ ...data.result, id, config });
        else onProgress?.(data);
      };
      worker.postMessage({ profile, config, paths });
    });
    return checkRecording(result);
  } finally {
    clearTimeout(timer);
    if (abort) signal?.removeEventListener('abort', abort);
    worker?.terminate();
    for (const url of urls) URL.revokeObjectURL(url);
  }
}
