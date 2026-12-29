// Serve the completed artifact with the same extensionless HTML paths and
// public module headers as GitHub Pages. For local development and tests.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const artifact = fileURLToPath(new URL('../_site/', import.meta.url));
const types = {
  '.zip': 'application/zip', '.txt': 'text/plain; charset=utf-8',
  '.rb': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.js': 'text/javascript',
  '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2',
  '.html': 'text/html; charset=utf-8', '.xml': 'application/xml', '.json': 'application/json',
  '.png': 'image/png', '.ico': 'image/x-icon', '.gif': 'image/gif', '.webp': 'image/webp'
};

export function serve(port = 0, host = '127.0.0.1', root = artifact) {
  const directory = resolve(root) + sep;
  const app = createServer(async (req, res) => {
    try {
      const path = decodeURIComponent(new URL(req.url, 'http://localhost/').pathname);
      const base = resolve(directory, '.' + path);
      if (base + sep === directory || base.startsWith(directory)) {
        for (const name of path.endsWith('/') ? [resolve(base, 'index.html')] : [base, base + '.html']) {
          try {
            const data = await readFile(name);
            if (name.endsWith('.zip')) res.setHeader('Content-Disposition', 'attachment');
            res.writeHead(200, { 'Content-Type': types[extname(name)] || 'application/octet-stream',
              'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-cache' });
            res.end(data);
            return;
          } catch (error) {
            if (!['ENOENT', 'EISDIR'].includes(error.code)) throw error;
          }
        }
      }
    } catch {
      res.writeHead(400).end();
      return;
    }
    res.writeHead(404).end('Not found');
  });
  return new Promise((accept, reject) => {
    app.once('error', reject);
    app.listen(port, host, () => accept({ app, base: 'http://127.0.0.1:' + app.address().port }));
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const { base } = process.argv[2] === '--preview'
    ? await serve(3000, '0.0.0.0', process.argv[3])
    : await serve(Number(process.env.PORT ?? 8080));
  console.log('Serving ' + base);
}
