// Each world gets a private, fixed-size WASM memory. No worker-global state.
export async function loadWarp(wasmBinary) {
  const module = await WebAssembly.compile(wasmBinary);
  return () => {
    const wasm = new WebAssembly.Instance(module, { env: { sinf: Math.sin, cosf: Math.cos } }).exports;
    // Explicit reactor initialization keeps the linker from reinitializing
    // the C++ vector arrays on every exported call.
    wasm.__wasm_call_ctors();
    return wasm;
  };
}

export function vectors(wasm, name, count) {
  return new Float32Array(wasm.memory.buffer, wasm[name](), 3 * count);
}
