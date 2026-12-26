// A single profile per worker isolates engine globals and frees the entire
// WASM heap on cancellation, error or completion, including legacy bindings.
self.onmessage = async ({ data }) => {
  const { profile, config, paths } = data;
  try {
    const [[{ runSuite }, { default: init }, library], bytes] = await Promise.all([
      self.labBindings ?? Promise.all([import(paths.protocol), import(paths.adapter), import(paths.module)]),
      paths.wasm instanceof ArrayBuffer ? paths.wasm : paths.wasm ? fetch(paths.wasm).then(response => {
        if (!response.ok) throw Error('WASM HTTP ' + response.status);
        return response.arrayBuffer();
      }) : null,
    ]);
    // Some Emscripten builds ignore wasmBinary and try a second fetch.
    // Compile their provided bytes directly, even on opaque file origins.
    const wasm = {};
    if (bytes) {
      wasm.wasmBinary = new Uint8Array(bytes);
      wasm.locateFile = name => typeof paths.wasm === 'string' ? paths.wasm : name;
      if (['jolt', 'bullet', 'box2d3'].includes(profile.library)) {
        const module = await WebAssembly.compile(bytes);
        wasm.instantiateWasm = (imports, receive) => {
          const instance = new WebAssembly.Instance(module, imports);
          receive(instance, module);
          return instance.exports;
        };
      }
    }
    const create = await init(library, wasm, profile);
    const result = runSuite(create, profile, config, (stage, round) => {
      self.postMessage({ stage, round });
    });
    const transfer = Object.values(result.frames).map(array => array.buffer);
    self.postMessage({ result }, transfer);
  } catch (error) {
    self.postMessage({ error: String(error?.message || error).slice(0, 320), detail: error?.stack?.slice(0, 600) });
  } finally {
    self.close();
  }
};
