// A single profile per worker isolates engine globals and frees the entire
// WASM heap on cancellation, error or completion, including legacy bindings.
self.onmessage = async ({ data }) => {
  const { profile, config, paths } = data;
  try {
    const [{ runSuite }, { default: init }, library, bytes] = await Promise.all([
      import(paths.protocol), import(paths.adapter), import(paths.module),
      paths.wasm ? fetch(paths.wasm).then(response => {
        if (!response.ok) throw Error('WASM HTTP ' + response.status);
        return response.arrayBuffer();
      }) : null,
    ]);
    const wasm = bytes ? { wasmBinary: new Uint8Array(bytes), locateFile: () => paths.wasm } : {};
    const create = await init(library, wasm, profile);
    const result = runSuite(create, profile, config, (stage, round) => {
      self.postMessage({ stage, round });
    });
    const transfer = Object.values(result.frames).map(array => array.buffer);
    self.postMessage({ result }, transfer);
  } catch (error) {
    self.postMessage({ error: String(error?.message || error), detail: error?.stack });
  }
};
