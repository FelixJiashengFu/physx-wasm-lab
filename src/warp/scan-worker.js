import { loadWarp } from './runtime.js';
import { angles, scanRow } from './scan.js';

// The entire scan uses one private heap. A finished row contains only the
// 161 measurements, never the large particle or checkpoint buffers.
self.onmessage = async ({ data: { binary, config, start } }) => {
  try {
    const factory = await loadWarp(binary);
    const reactor = factory();
    for (const tilt of angles.slice(start)) {
      self.postMessage(scanRow(reactor, config, tilt));
    }
  } catch (error) {
    self.postMessage({ error: String(error.message || error) });
  }
};
