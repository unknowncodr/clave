// A stand-in CatRack Host Agent for the tests: the same WebSocket protocol, with sample servers.
// No packages needed. Run:  node tests/mock-agent.js   (listens on 127.0.0.1:8068, token "test-token-for-clave")
const http = require('http'), crypto = require('crypto'), fs = require('fs'), path = require('path'), vm = require('vm');
const PORT = +process.env.PORT || 8068, TOKEN = 'test-token-for-clave';

// load the browser's sample agent and data, and run them here
const ctx = { window: {}, console, setTimeout, setInterval, clearInterval, clearTimeout, Date, Math, JSON, Map, Set, URL };
vm.createContext(ctx);
for (const f of ['samples.js', 'agent.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'site', 'shared', f), 'utf8'), ctx);
ctx.ClaveSamples = ctx.window.ClaveSamples;
vm.runInContext('var ClaveSamples = window.ClaveSamples;', ctx);
const SERVERS = () => [
  { name: 'Survival', version: '1.21.1', port: 25565, ramMB: 6144, icon: null, status: 'online', crowd: 4 },
  { name: 'Creative', version: '26.3', port: 25566, ramMB: null, icon: null, status: 'online', crowd: 1 },
  { name: 'Old Faithful', version: '1.8.9', port: 25567, ramMB: 2048, icon: null, status: 'offline' },
  { name: 'Modpack', version: '1.20.1', port: 25568, ramMB: 8192, icon: null, status: 'offline' },
];

function frame(text) {
  const data = Buffer.from(text), n = data.length;
  const head = n < 126 ? Buffer.from([0x81, n]) : n < 65536 ? Buffer.from([0x81, 126, n >> 8, n & 255]) : Buffer.concat([Buffer.from([0x81, 127, 0, 0, 0, 0]), Buffer.from([n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255])]);
  return Buffer.concat([head, data]);
}
function readFrames(buf, onText) {
  let off = 0;
  while (buf.length - off >= 2) {
    const op = buf[off] & 15; let len = buf[off + 1] & 127, p = off + 2;
    if (len === 126) { if (buf.length < p + 2) break; len = buf.readUInt16BE(p); p += 2; } else if (len === 127) { if (buf.length < p + 8) break; len = Number(buf.readBigUInt64BE(p)); p += 8; }
    if (buf.length < p + 4 + len) break;
    const mask = buf.slice(p, p + 4), data = Buffer.from(buf.slice(p + 4, p + 4 + len)).map((b, i) => b ^ mask[i % 4]);
    off = p + 4 + len;
    if (op === 8) return { off, close: true };
    if (op === 1) onText(data.toString());
  }
  return { off };
}

const server = http.createServer((req, res) => {
  if (req.url === '/status') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ status: 'online', time: new Date().toISOString() })); }
  res.writeHead(404); res.end('Not found');
});
server.on('upgrade', (req, socket) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname !== '/ws' || url.searchParams.get('token') !== TOKEN) { socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n'); return socket.destroy(); }
  const accept = crypto.createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
  const link = new ctx.window.ClaveAgent.SampleLink(SERVERS());
  const base = link.receive.bind(link);
  link.receive = msg => { base(msg); if (!socket.destroyed) socket.write(frame(JSON.stringify(msg))); };
  link.connect();
  let buf = Buffer.alloc(0);
  socket.on('data', d => { buf = Buffer.concat([buf, d]); const r = readFrames(buf, t => { try { link.send(JSON.parse(t)); } catch { /* bad JSON */ } }); buf = buf.slice(r.off); if (r.close) socket.end(); });
  socket.on('close', () => link.close()); socket.on('error', () => link.close());
});
server.listen(PORT, '127.0.0.1', () => console.log(`Mock agent on http://127.0.0.1:${PORT}, token ${TOKEN}`));
