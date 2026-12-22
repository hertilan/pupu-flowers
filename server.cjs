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
