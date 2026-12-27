import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname } from 'node:path';

export async function launch({ webgl = true } = {}) {
  const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
  return chromium.launch({
    executablePath: process.env.CHROME_PATH || (existsSync(chrome) ? chrome : undefined),
    args: [webgl ? '--enable-unsafe-swiftshader' : '--disable-webgl'],
  });
}

// Exercise module workers, relative URLs and MIME handling over real loopback HTTP.
// Serve only site assets. Mount under a subpath like the GitHub Pages project.
export async function serve(root = new URL('../', import.meta.url)) {
  const prefix = '/physx-wasm-lab/';
  const types = {
    '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.css': 'text/css',
    '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.webp': 'image/webp', '.svg': 'image/svg+xml',
    '.json': 'application/json',
  };
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname === prefix + '_bench') {
        res.writeHead(200, { 'Content-Type': 'text/html' });
        return res.end('<!doctype html><link rel="icon" href="data:,"><title>Physics benchmark</title>');
      }
      if (!url.pathname.startsWith(prefix)) throw Error();
      const path = url.pathname.slice(prefix.length) || 'index.html';
      if (!/^(?:(?:vendor|src|assets)\/[\w./-]+|(?:compare|measure|warp|index)\.html)$/.test(path) || path.includes('..')) throw Error();
      const data = await readFile(new URL(path, root));
      res.writeHead(200, { 'Content-Type': types[extname(path)] ?? 'application/octet-stream' });
      res.end(data);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  return { base: 'http://127.0.0.1:' + server.address().port + prefix, close: () => server.close() };
}
