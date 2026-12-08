// MSJ-210: static server for dist/ with gzip, like Firebase Hosting. Measurement only (qualify workflow).
// Usage: node scripts/serve-dist.mjs dist 4174
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
const root = path.resolve(process.argv[2]); const port = Number(process.argv[3] || 4174);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain' };
http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let f = path.join(root, p);
  if (!f.startsWith(root)) { res.writeHead(403).end(); return; }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f) && fs.existsSync(f + '.html')) f += '.html';
  if (!fs.existsSync(f)) f = path.join(root, 'index.html');
  const ext = path.extname(f); const body = fs.readFileSync(f);
  // Match on the extension: the old check tested the MIME type, and 'text/javascript' does not contain "js",
  // so the JS bundles were measured uncompressed (Firebase serves them compressed).
  const gz = /gzip/.test(req.headers['accept-encoding'] || '') && /^\.(html|js|mjs|css|json|svg|xml|txt|webmanifest)$/.test(ext);
  res.writeHead(200, { 'Content-Type': types[ext] || 'application/octet-stream', ...(gz ? { 'Content-Encoding': 'gzip' } : {}), 'Cache-Control': 'no-cache' });
  res.end(gz ? zlib.gzipSync(body) : body);
}).listen(port);
