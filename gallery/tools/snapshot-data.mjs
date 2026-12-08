#!/usr/bin/env node
// Save the live panel data into <out>/data/ so a claude.ai artifact preview
// (which may not fetch other hosts or load remote images/audio) can show it.
// build-preview.sh runs this and sets data-snapshot="data/" on <html>; with
// that set, live.js reads data/<snapKey(url)> instead of the network.
//
// Usage: node gallery/tools/snapshot-data.mjs <out>
// Keep URLS in step with the getJSON/rtdb calls in panels.js.
import { mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { snapKey } from '../live.js';

const out = process.argv[2];
if (!out) { console.error('usage: snapshot-data.mjs <out>'); process.exit(1); }
const API = 'https://room-api.s-friedman.workers.dev';
const FB = 'https://scottfriedman-f400d-default-rtdb.firebaseio.com';
const URLS = [
  `${API}/spotify/stats`, `${API}/lifting`, `${API}/tesla/stats`, `${API}/records`,
  'https://foobos.net/api/public/users/scott/concerts',
  `${FB}/litterrobot/current.json`,
  `${FB}/litterrobot/history.json?orderBy="$key"&limitToLast=14`,
  `${FB}/content/sounds.json`,
  `${FB}/content/totPhotos.json`,
];
const DATA = join(out, 'data');
mkdirSync(join(DATA, 'thumbs'), { recursive: true });
mkdirSync(join(DATA, 'audio'), { recursive: true });
mkdirSync(join(DATA, 'photos'), { recursive: true });

async function bytes(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'ScottFriedmanOOO/1.0 +https://scottfriedman.ooo' } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

for (const url of URLS) {
  let body;
  try { body = JSON.parse((await bytes(url)).toString('utf8')); }
  catch (err) { console.error('skip', err.message); continue; }

  if (url.endsWith('/spotify/stats') && body) body.nowPlaying = null; // stale in a snapshot
  if (url.endsWith('/records') && body?.records) {
    for (const r of body.records) {
      if (!r.thumb) continue;
      try {
        writeFileSync(join(DATA, 'thumbs', `${r.id}.jpg`), await bytes(r.thumb));
        r.thumb = `data/thumbs/${r.id}.jpg`;
      } catch { r.thumb = null; }
      r.cover = null;
    }
  }
  if (url.includes('/content/sounds')) {
    const list = Array.isArray(body) ? body : Object.values(body || {});
    body = [];
    for (const [i, e] of list.entries()) {
      if (!e?.url?.startsWith('https://')) continue;
      const src = e.url.replace('www.dropbox.com', 'dl.dropboxusercontent.com').replace(/([?&])dl=0/, '$1dl=1');
      const m4a = join(DATA, 'audio', `${i}.src`), mp3 = join(DATA, 'audio', `${i}.mp3`);
      try {
        writeFileSync(m4a, await bytes(src.includes('dl=1') ? src : src + (src.includes('?') ? '&' : '?') + 'dl=1'));
        execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', m4a, '-codec:a', 'libmp3lame', '-q:a', '4', mp3]);
        execFileSync('rm', [m4a]);
        body.push({ ...e, type: 'audio', url: `data/audio/${i}.mp3` });
      } catch (err) { console.error('skip clip', e.title, err.message); }
    }
  }
  if (url.includes('/content/totPhotos')) {
    const list = Array.isArray(body) ? body : Object.values(body || {});
    body = [];
    const raw = u => u.replace('www.dropbox.com', 'dl.dropboxusercontent.com').replace(/([?&])dl=[01]/, '$1raw=1');
    for (const [i, e] of list.entries()) {
      if (!e?.url?.startsWith('https://')) continue;
      try {
        writeFileSync(join(DATA, 'photos', `${i}.jpg`), await bytes(raw(e.url)));
        if (e.thumb?.startsWith('https://')) writeFileSync(join(DATA, 'photos', `${i}-t.jpg`), await bytes(raw(e.thumb)));
        body.push({ ...e, url: `data/photos/${i}.jpg`, thumb: e.thumb ? `data/photos/${i}-t.jpg` : undefined });
      } catch (err) { console.error('skip photo', i, err.message); }
    }
  }
  writeFileSync(join(DATA, snapKey(url)), JSON.stringify(body));
  console.log('saved', snapKey(url));
}
writeFileSync(join(DATA, 'taken.txt'), new Date().toISOString() + '\n');
