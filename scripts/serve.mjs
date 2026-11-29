// Local production-like server: serves dist/ and the /api functions on one origin.
// Usage: npm run build && node scripts/serve.mjs   (PORT, STRIPE_SECRET_KEY, ACCESS_TOKEN_SECRET env)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const PORT = Number(process.env.PORT || 3007);
const routes = {};
for (const name of ['checkout', 'verify', 'restore', 'session', 'lead']) {
  routes[`/api/${name}`] = (await import(path.join(root, 'api', `${name}.js`))).default;
}
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (routes[url.pathname]) return routes[url.pathname](req, res);
    let file = path.join(dist, decodeURIComponent(url.pathname));
    if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(dist, 'index.html');
    res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
    fs.createReadStream(file).pipe(res);
  })
  .listen(PORT, () => console.log(`LawAid AI on http://localhost:${PORT}`));
