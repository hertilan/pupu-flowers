// Optional cPanel/Passenger entrypoint. Select server.cjs as the startup file.
const http = require('node:http');
const next = require('next');
const port = Number(process.env.PORT || 3000);
const hostname = process.env.HOSTNAME || '127.0.0.1';
const app = next({ dev: false, hostname, port });
const handle = app.getRequestHandler();
app.prepare().then(() => {
  http.createServer((req, res) => {
    handle(req, res).catch(() => { res.statusCode = 500; res.end('Internal server error'); });
  }).listen(port, hostname);
}).catch(() => { console.error('Unable to start Pupu Flowers. Check configuration and build output.'); process.exit(1); });
