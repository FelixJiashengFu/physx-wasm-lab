"""Build a small standalone WASM module from the pinned Warp CPU generator."""
from importlib import metadata
from pathlib import Path
import re
import subprocess
import sys
import tempfile

import warp as wp
import kernels

HERE = Path(__file__).resolve().parent
TARGET = HERE.parents[1] / "vendor" / "engines"


def generate():
    # _run_codegen is internal to Warp. Pin it and fail loudly on ABI changes.
    if wp.__version__ != "1.20.1" or metadata.version("ziglang") != "0.14.1":
        raise RuntimeError("Install examples/warp_lab/requirements.txt to rebuild the Warp module")
    module = kernels.tide.module
    options = module.resolve_options(wp.config, block_dim=1)
    options.update(output_arch=None, enable_backward=False, fuse_fp=False)
    source = module._run_codegen(options, is_cpu=True)[0]
    shim = (HERE / "browser.cpp").read_text(encoding="utf-8")
    shim = re.sub(r"@(\w+)@", lambda m: getattr(kernels, m[1]).get_mangled_name(), shim)
    return source + "\n" + shim


def main():
    native = Path(wp.__file__).parent / "native"
    with tempfile.TemporaryDirectory() as folder:
        cpp = Path(folder) / "lab.cpp"
        obj = cpp.with_suffix(".o")
        binary = Path(folder) / "warp.wasm"
        imports = Path(folder) / "imports.txt"
        imports.write_text("sinf\ncosf\n", encoding="ascii", newline="\n")
        cpp.write_text(generate(), encoding="utf-8")
        # Warp's clang-only half conversion uses _Float16, unavailable on
        # wasm32. Select the native fallback declarations. No half code is used.
        subprocess.run([
            sys.executable, "-m", "ziglang", "clang", "-target", "wasm32-unknown-unknown",
            "-std=c++17", "-O3", "-DNDEBUG", "-U__clang__", "-ffp-contract=off",
            "-fno-math-errno", "-fno-exceptions", "-fno-rtti", "-nostdlib",
            "-mbulk-memory", "-I", str(native), "-c", str(cpp), "-o", str(obj),
        ], check=True)
        subprocess.run([
            sys.executable, "-m", "ziglang", "wasm-ld", "--no-entry", "--strip-all",
            "--export=__wasm_call_ctors", "--allow-undefined-file=" + str(imports),
            str(obj), "-o", str(binary),
        ], check=True)
        # A browser provides only the two trigonometric functions used at seed time.
        subprocess.run(["node", "-e", """
          const module = new WebAssembly.Module(require('fs').readFileSync(process.argv[1]));
          new WebAssembly.Instance(module, {env: {sinf: Math.sin, cosf: Math.cos}});
        """, str(binary)], check=True)
        (TARGET / "warp.wasm").write_bytes(binary.read_bytes())
        print("Generated warp.wasm", binary.stat().st_size, "bytes")
    license_file = metadata.distribution("warp-lang").files
    license_path = next(f for f in license_file if str(f).endswith(".dist-info/licenses/LICENSE.md"))
    (TARGET / "warp-LICENSE.txt").write_bytes(license_path.locate().read_bytes())


if __name__ == "__main__":
    main()
