# Third-party notices

What in Bullet TS comes from somewhere else, and under which licence. The licence texts are in
[`licenses/`](licenses/), and the build stops if one of them differs from the copy in the pinned
sources. Bullet TS's own code is under the MIT licence in [`LICENSE`](LICENSE).

## In the package

### Bullet Physics

https://github.com/bulletphysics/bullet3 — zlib licence, `licenses/bullet3-LICENSE.txt`, authors
in `licenses/bullet3-AUTHORS.txt`.

`dist/bullet.wasm` is Bullet's C++ source compiled to WebAssembly, unmodified: the commit recorded
in `dist/build-manifest.json`, fetched from the repository above. The bindings and
`dist/bullet.d.ts` are generated from Bullet's headers, and the documentation comments in the
declarations are Bullet's.

### Emscripten and the libraries it links

https://emscripten.org — MIT licence or University of Illinois/NCSA licence, at your choice:
`licenses/emscripten-LICENSE.txt`.

`dist/bullet.js` is written by Emscripten's linker and its WebIDL binder from the generated
interface definition, then minified by the Closure Compiler: it holds their runtime support code.
`dist/bullet.wasm` also holds what Emscripten linked from its system libraries. For this build
the linker's trace (`-Wl,--trace`) names:

| Library | Origin | Licence |
|---|---|---|
| `libc` | [musl](https://musl.libc.org), with Emscripten's additions | MIT, `licenses/musl-COPYRIGHT.txt` |
| `libc++`, `libc++abi`, `libclang_rt.builtins` | [LLVM](https://llvm.org) | Apache-2.0 with LLVM exceptions, `licenses/llvm-*-LICENSE.txt` |
| `libdlmalloc` | Doug Lea's allocator | Public domain (CC0) |
| `libemcc`, `libnoexit`, `libstubs` | Emscripten | As Emscripten |

## Used to build and test, not in the package

[yaml](https://github.com/eemeli/yaml) (ISC) reads the policy;
[TypeScript](https://www.typescriptlang.org) (Apache-2.0) checks the generated declarations;
[Playwright](https://playwright.dev) (Apache-2.0) runs the browser test; CMake (BSD-3-Clause) and
Ninja (Apache-2.0) run the compilation. The header parser is Clang, from the Emscripten SDK. The
generator is this repository's own code, and nothing it emits is under a third party's licence.

## Earlier releases

This file describes the current source. Each published version carries, inside its package, the
notices that applied to it: those of 0.1.0 and 0.2.0 list more than this file does.
