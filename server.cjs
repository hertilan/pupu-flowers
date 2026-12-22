// Optional cPanel/Passenger entrypoint. Select server.cjs as the startup file.
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');

for (const candidate of [
  path.join(__dirname, 'node_modules'),
  path.resolve(__dirname, '../nodevenv/pupuflowers/22/lib/node_modules'),
]) {
  try {
    const resolved = fs.realpathSync(candidate);
    if (!module.paths.includes(resolved)) module.paths.unshift(resolved);
  } catch { /* Ignore missing candidate */ }
}

function ensureReadableDir(dir) {
  try {
    fs.chmodSync(dir, 0o755);
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) ensureReadableDir(full);
      else fs.chmodSync(full, 0o644);
    }
  } catch { /* Ignore if already readable or missing */ }
}

ensureReadableDir(path.join(__dirname, '.next'));

const next = require('next');
const port = Number(process.env.PORT || 3000);
const hostname = process.env.HOSTNAME || '127.0.0.1';
const app = next({ dev: false, hostname, port });
const handle = app.getRequestHandler();
app.prepare().then(() => {
  http.createServer((req, res) => {
    handle(req, res).catch(() => { res.statusCode = 500; res.end('Internal server error'); });
  }).listen(port, hostname);
}).catch((err) => { console.error('Unable to start Pupu Flowers:', err); process.exit(1); });
