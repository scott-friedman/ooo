// Builds gallery/scott-friedman-resume.pdf (not committed: the repo is public and Scott wants no PDF published yet) from the resume panel as the site renders it, so the PDF
// never drifts from the page. Run from gallery/ with a local server on :8765:
//   python3 -m http.server 8765 & node tools/resume-pdf/make.js
// Plain one-pager: name, contact, bio, experience, something i built, education. No icons or demos.
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto('http://127.0.0.1:8765/index.html'); await p.waitForTimeout(600);
  await p.click('.tile[data-id="resume"]'); await p.waitForTimeout(1200);
  const data = await p.evaluate(() => {
    const t = s => s?.textContent.replace(/\s+/g, ' ').trim() || '';
    const rs = document.querySelector('.rs'); const out = { bio: t(rs.querySelector('.rs-bio')), secs: [] };
    let cur = null;
    for (const n of rs.children) {
      if (n.classList.contains('pg-hd')) { cur = { hd: t(n), jobs: [] }; out.secs.push(cur); continue; }
      if (!cur || !n.matches('ul')) continue;
      for (const li of n.querySelectorAll(':scope > li')) cur.jobs.push({
        role: (li.querySelector('.pg-role')?.firstChild?.textContent || '').trim(), org: t(li.querySelector('.pg-org')), when: t(li.querySelector('.pg-when')),
        bullets: [...li.querySelectorAll(':scope > ul > li')].map(t) });
    }
    return out;
  });
  const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const html = `<!doctype html><meta charset="utf-8"><style>
    @page{size:letter;margin:0.6in 0.7in}
    body{font:10.5pt/1.5 "Helvetica Neue",Helvetica,Arial,sans-serif;color:#1a1a1a;margin:0}
    h1{font-size:22pt;font-weight:400;margin:0}
    .c{color:#666;margin:2px 0 14px} .c a{color:#666;text-decoration:none}
    .bio{margin:0 0 6px}
    h2{font-size:8.5pt;font-weight:400;letter-spacing:.08em;text-transform:uppercase;color:#888;border-bottom:1px solid #e5e5e5;padding-bottom:3px;margin:16px 0 6px}
    .j{margin:0 0 10px;break-inside:avoid} .h{display:flex;justify-content:space-between} .o{color:#666}
    ul{margin:4px 0 0;padding-left:16px} li{margin:2px 0}
  </style>
  <h1>Scott Friedman</h1>
  <p class="c"><a href="mailto:scott@foobos.net">scott@foobos.net</a> · <a href="https://scottfriedman.ooo">scottfriedman.ooo</a> · Denver, CO</p>
  <p class="bio">${esc(data.bio)}</p>
  ${data.secs.map(s => `<h2>${esc(s.hd)}</h2>${s.jobs.map(j => `<div class="j"><div class="h"><b style="font-weight:500">${esc(j.role)}</b><span class="o">${esc(j.when)}</span></div><div class="o">${esc(j.org)}</div>${j.bullets.length ? `<ul>${j.bullets.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>`).join('')}`).join('')}`;
  const q = await b.newPage(); await q.setContent(html);
  await q.pdf({ path: path.join(__dirname, '../../scott-friedman-resume.pdf'), format: 'Letter', printBackground: true, margin: { top: '0.6in', bottom: '0.6in', left: '0.7in', right: '0.7in' } });
  console.log(JSON.stringify({ secs: data.secs.map(s => [s.hd, s.jobs.length]) }));
  await b.close();
})();
