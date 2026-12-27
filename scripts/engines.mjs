// npm run vendor builds a static, CDN-free site. Keep third-party code
// separate from the readable adapters, and never import all solvers at startup.
import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { build } from 'esbuild';
import { profiles, resources } from '../src/compare/catalog.js';

const root = 'vendor/engines/';
await mkdir(root, { recursive: true });
// Ammo has no matching upstream npm release. Verify the pinned sources from
// kripken/ammo.js c8779e6, ignoring only our appended ESM export.
const ammo = await readFile(root + 'ammo.mjs', 'utf8');
const pins = [
  [ammo.replace(/\nexport default Ammo;\r?\n$/, ''), '8481c5250507d3f2c0cecff7cc55a34727f52f96590a2304556a43ca4cf4e0b3'],
  [await readFile(root + 'ammo.wasm'), 'de36b300b25d244a79ae56ef0e7fee5efe2a3281f346a134945eef0b2fbaa5d8'],
];
for (const [bytes, digest] of pins) {
  if (createHash('sha256').update(bytes).digest('hex') !== digest) throw Error('Unexpected Ammo build');
}
const entries = {
  jolt: 'dist/jolt-physics.wasm.js',
  bullet: 'dist/bullet.js',
  mujoco: 'mujoco.js',
  box3d: 'dist/box3d.mjs',
  box2d: 'dist/es/Box2D.js',
  box2d3: 'build/dist/es/compat/Box2D.compat.mjs',
  liquidfun: 'dist/es/Box2D.js',
  rapier3d: 'dist/rapier.mjs',
  rapier2d: 'dist/rapier.mjs',
  oimophysics: 'OimoPhysics.js',
  ode: 'lib/libode.js',
};
const notices = {
  box2d: 'LICENSE.zlib.txt', liquidfun: 'LICENSE.zlib.txt',
  planck: 'LICENSE.txt', physicsjs: 'MIT-LICENSE.txt',
};
for (const item of profiles) {
  const { library, pkg, version } = item;
  if (library === 'physx' || library === 'ammo' || library === 'warp') continue; // separate build recipes
  const folder = 'node_modules/' + pkg + '/';
  const meta = JSON.parse(await readFile(folder + 'package.json'));
  if (meta.version !== version) throw Error('Check catalog version for ' + pkg);
  const paths = resources(item);
  if (entries[library]) {
    const src = folder + entries[library];
    if (library === 'ode') {
      await writeFile(paths.module, await readFile(src, 'utf8') + '\nexport default ODE;\n');
    } else {
      await copyFile(src, paths.module);
    }
    if (paths.wasm) await copyFile(src.replace(/\.m?js$/, '.wasm'), paths.wasm);
  } else {
    const path = folder + (library === 'bearing2d' ? 'src/2d/bearing2d.js' : meta.module || meta.main);
    const input = { entryPoints: [path] };
    if (library === 'bearing3d') {
      // The lab explicitly sets workers: 0. Avoid resolving a never-used
      // nested worker relative to the opaque URL in the standalone edition.
      input.plugins = [{
        name: 'bearing-single-thread',
        setup(builder) {
          builder.onLoad({ filter: /[\\/]world\.js$/ }, async args => {
            const source = await readFile(args.path, 'utf8');
            const contents = source.replace("new URL('./worker.js', import.meta.url)", 'null');
            if (contents === source) throw Error('Review Bearing single-thread bundle');
            return { contents, loader: 'js' };
          });
        },
      }];
    }
    if (library === 'bumpr') {
      delete input.entryPoints;
      input.stdin = {
        contents: "export * from '@1pizzateam/bumpr'; export { Vec2 } from '@1pizzateam/spock';",
        resolveDir: process.cwd(),
      };
    }
    if (library === 'chipmunk') {
      // In 6.1.2 the empty static tree path passes an extra receiver to
      // collideStatic(staticIndex, callback), which breaks free flight.
      const original = await readFile(path, 'utf8');
      const contents = original.replace('this.collideStatic(this, staticIndex, func)', 'this.collideStatic(staticIndex, func)');
      if (original === contents) throw Error('Review Chipmunk compatibility patch');
      delete input.entryPoints;
      input.stdin = { contents, sourcefile: path };
    }
    await build({
      ...input,
      bundle: true, format: 'esm', platform: 'browser', target: 'es2020',
      minify: true, legalComments: 'inline', outfile: paths.module,
      banner: { js: '// Browser bundle of ' + pkg + ' ' + version + ' · see accompanying notices in vendor/engines' },
    });
  }

  // A few upstream packages omit their license files. Those notices are
  // checked in separately, alongside the Ammo build and core engine licenses.
  if (['ode', 'oimophysics', 'mujoco', 'physengine', 'triforge'].includes(library)) continue;
  const license = root + library + '-LICENSE.txt';
  if (library === 'chipmunk') {
    const text = await readFile(folder + 'cp.js', 'utf8');
    const notices = new Set(text.match(/\/\* Copyright[\s\S]+?\*\//g));
    await writeFile(license, [...notices].join('\n') + '\n');
  } else {
    await copyFile(folder + (notices[library] || 'LICENSE'), license);
  }
}
await copyFile('node_modules/box3d-wasm/LICENSE.box3d.txt', root + 'box3d-core-LICENSE');
await copyFile('node_modules/@1pizzateam/spock/LICENSE', root + 'spock-LICENSE');
await copyFile('node_modules/@flare-engine/dynamics/NOTICE', root + 'flare-NOTICE');
await copyFile('node_modules/@flare-engine/math/LICENSE', root + 'flare-math-LICENSE');
await copyFile('node_modules/@flare-engine/math/NOTICE', root + 'flare-math-NOTICE');
await copyFile('node_modules/bullet-ts/THIRD_PARTY_NOTICES.md', root + 'bullet-ts-NOTICES.md');
for (const name of await readdir('node_modules/bullet-ts/licenses')) {
  await copyFile('node_modules/bullet-ts/licenses/' + name, root + 'bullet-ts-' + name);
}
for (const pkg of ['poly-decomp-es', 'math']) {
  await copyFile('node_modules/' + pkg + '/LICENSE', root + pkg + '-LICENSE');
}
