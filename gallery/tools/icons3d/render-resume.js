const { chromium } = require('playwright'); const fs = require('fs'); const http = require('http'); const path = require('path');
const srv = http.createServer((q, s) => { const f = path.join(__dirname, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { if (e) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html' }); s.end(b); }); }).listen(8778);
const POSES = JSON.parse(process.argv[2] || '[[0,0,0]]');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage(); p.on('pageerror', e => console.log('err', e.message));
  await p.goto('http://127.0.0.1:8778/index.html'); await p.waitForFunction(() => window.ready, null, { timeout: 30000 });
  fs.mkdirSync('/tmp/rf', { recursive: true });
  for (const [k, pose] of POSES.entries()) { const u = await p.evaluate(a => window.frame(...a), pose); fs.writeFileSync(`/tmp/rf/${k}.png`, Buffer.from(u.split(',')[1], 'base64')); }
  await b.close(); srv.close(); console.log('done');
})();
