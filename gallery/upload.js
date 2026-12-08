// Upload page for tot's photo strip (upload.html). Every photo is drawn onto
// a canvas and re-encoded as JPEG here, which drops all metadata (GPS
// included) before anything leaves the device. room-api also refuses a JPEG
// that still carries EXIF.
import { API_BASE, el } from './live.js';

const FULL_EDGE = 1600; // longest side of the full image, px
const THUMB_EDGE = 480; // the square thumbnail, px
const KEY = 'totUploadCode';

const $ = (id) => document.getElementById(id);
const code = $('code'), files = $('files'), send = $('send'), status = $('status');

try { code.value = localStorage.getItem(KEY) || ''; } catch {}
code.addEventListener('change', () => { try { localStorage.setItem(KEY, code.value.trim()); } catch {} });

function say(text, err = false) {
  status.textContent = text;
  status.classList.toggle('err', err);
}

files.addEventListener('change', () => {
  const n = files.files.length;
  $('pick-text').textContent = n ? `${n} photo${n === 1 ? '' : 's'} chosen` : 'tap to choose photos';
  $('count').textContent = '';
  send.disabled = !n;
});

// Decode with the photo's orientation applied, then redraw onto a canvas.
async function decode(file) {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    // Some browsers can't decode HEIC in createImageBitmap; an <img> often can.
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

function toJpegBase64(canvas, quality) {
  return new Promise((resolve, reject) => canvas.toBlob(async (blob) => {
    if (!blob) return reject(new Error('Could not encode the photo.'));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    resolve(btoa(bin));
  }, 'image/jpeg', quality));
}

async function prepare(file) {
  const src = await decode(file);
  const w = src.width, h = src.height;
  const scale = Math.min(1, FULL_EDGE / Math.max(w, h));
  const full = document.createElement('canvas');
  full.width = Math.round(w * scale);
  full.height = Math.round(h * scale);
  full.getContext('2d').drawImage(src, 0, 0, full.width, full.height);

  const side = Math.min(w, h);
  const thumb = document.createElement('canvas');
  thumb.width = thumb.height = Math.min(THUMB_EDGE, side);
  thumb.getContext('2d').drawImage(src, (w - side) / 2, (h - side) / 2, side, side, 0, 0, thumb.width, thumb.height);

  return { full: await toJpegBase64(full, 0.85), thumb: await toJpegBase64(thumb, 0.8) };
}

async function api(method, path, body) {
  const res = await fetch(API_BASE + path, {
    method,
    headers: { Authorization: `Bearer ${code.value.trim()}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch {}
  if (!res.ok) throw new Error(data?.error || `Failed (${res.status}).`);
  return data;
}

send.addEventListener('click', async () => {
  if (!code.value.trim()) { say('Enter the passcode first.', true); code.focus(); return; }
  try { localStorage.setItem(KEY, code.value.trim()); } catch {}
  const list = [...files.files];
  send.disabled = true;
  let done = 0;
  for (const file of list) {
    say(`Uploading ${done + 1} of ${list.length}…`);
    try {
      const img = await prepare(file);
      await api('POST', '/tot/photos', { ...img, title: $('title').value.trim() });
      done++;
    } catch (err) {
      say(`${file.name}: ${err.message}`, true);
      send.disabled = false;
      await load();
      return;
    }
  }
  say(`Uploaded ${done} photo${done === 1 ? '' : 's'}.`);
  files.value = '';
  $('pick-text').textContent = 'tap to choose photos';
  await load();
});

async function load() {
  const grid = $('grid');
  let data = null;
  try { data = await (await fetch(`${API_BASE}/tot/photos?fresh=${Date.now()}`)).json(); } catch {}
  const photos = data?.photos || [];
  if (!photos.length) { grid.replaceChildren(el('p', { class: 'mute' }, 'No photos yet.')); return; }
  grid.replaceChildren(...photos.map((p) => {
    const remove = el('button', { class: 'quiet', type: 'button', 'aria-label': 'remove this photo' }, 'remove');
    remove.addEventListener('click', async () => {
      if (!code.value.trim()) { say('Enter the passcode first.', true); return; }
      remove.disabled = true;
      try { await api('DELETE', `/tot/photos/${p.id}`); say('Removed.'); await load(); }
      catch (err) { say(err.message, true); remove.disabled = false; }
    });
    return el('figure', null,
      el('img', { src: p.thumb, alt: p.title || 'tot', loading: 'lazy' }),
      el('figcaption', null, el('span', null, p.title || ''), remove));
  }));
}

load();
