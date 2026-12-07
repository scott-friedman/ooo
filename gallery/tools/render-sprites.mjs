// Usage: node gallery/tools/render-sprites.mjs [id ...]
// Needs: playwright, a local three@0.170.0 (THREE_DIR), PIL-free stitching via canvas.
// Serves the repo, routes the three.js CDN to the local copy, renders each item's
// frames in headless Chrome and writes gallery/sprites/<id>.webp (frames side by side).
import { chromium } from 'playwright';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const THREE_DIR = process.env.THREE_DIR;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.json': 'application/json' };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); }).listen(0);
const port = srv.address().port;
const { ITEMS } = await import(path.join(ROOT, 'gallery/items.js'));
const ids = process.argv.slice(2).length ? process.argv.slice(2) : ITEMS.filter(i => !i.png).map(i => i.id);
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
page.on('console', m => console.log('  [page]', m.text()));
page.on('pageerror', e => console.log('  [err]', e.message));
if (THREE_DIR) await page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**', r => { const rel = r.request().url().split('three@0.170.0/')[1]; r.fulfill({ path: path.join(THREE_DIR, rel), contentType: 'text/javascript' }); });
for (const id of ids) {
  await page.goto(`http://localhost:${port}/gallery/tools/render.html?id=${id}`);
  await page.waitForFunction(() => window.__frames, null, { timeout: 120000 });
  const webp = await page.evaluate(async () => {
    const imgs = await Promise.all(window.__frames.map(u => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.src = u; })));
    const c = document.createElement('canvas'); c.width = imgs[0].width * imgs.length; c.height = imgs[0].height;
    imgs.forEach((im, k) => c.getContext('2d').drawImage(im, k * im.width, 0));
    return c.toDataURL('image/webp', 0.86);
  });
  fs.writeFileSync(path.join(ROOT, `gallery/sprites/${id}.webp`), Buffer.from(webp.split(',')[1], 'base64'));
  console.log('rendered', id);
}
await browser.close(); srv.close();
