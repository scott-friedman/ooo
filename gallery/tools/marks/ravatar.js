const { chromium } = require('playwright'); const fs = require('fs'); const http = require('http'); const path = require('path');
const N = 36, S = 144;
const srv = http.createServer((q, s) => { const f = path.join(__dirname, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { if (e) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.webp') ? 'image/webp' : 'text/html' }); s.end(b); }); }).listen(8777);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage(); p.on('requestfailed', q => console.log('fail', q.url())); p.on('response', q => q.status() >= 400 && console.log('404', q.url())); p.on('pageerror', e => console.log('err', e.message)); p.on('console', m => console.log('log', m.text()));
  await p.goto(`http://127.0.0.1:8777/avatar.html?s=${S}`); await p.waitForFunction(() => window.ready, null, { timeout: 20000 });
  fs.mkdirSync('/tmp/af', { recursive: true });
  for (let k = 0; k < N; k++) { const u = await p.evaluate(a => window.frame(a), k / N * Math.PI * 2); fs.writeFileSync(`/tmp/af/${String(k).padStart(2, '0')}.png`, Buffer.from(u.split(',')[1], 'base64')); }
  await b.close(); srv.close(); console.log('done');
})();
