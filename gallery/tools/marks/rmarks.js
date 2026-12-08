const { chromium } = require('playwright'); const fs = require('fs'); const http = require('http'); const path = require('path');
const mode = process.argv[2], N = 36;
const ct = f => f.endsWith('.js') ? 'text/javascript' : f.endsWith('.png') ? 'image/png' : 'text/html';
const srv = http.createServer((q, s) => { const f = path.join(__dirname, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { if (e) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': ct(f) }); s.end(b); }); }).listen(8779);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage(); p.on('pageerror', e => console.log('err', e.message));
  await p.goto(`http://127.0.0.1:8779/marks.html?m=${mode}`); await p.waitForFunction(() => window.ready, null, { timeout: 30000 });
  fs.mkdirSync(`/tmp/m-${mode}`, { recursive: true });
  for (let k = 0; k < N; k++) { const u = await p.evaluate(a => window.frame(a), k / N * Math.PI * 2); fs.writeFileSync(`/tmp/m-${mode}/${String(k).padStart(2, '0')}.png`, Buffer.from(u.split(',')[1], 'base64')); }
  await b.close(); srv.close(); console.log('done', mode);
})();
