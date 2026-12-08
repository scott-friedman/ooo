// admin.html: songs, tot's photos and the old site's tools.
// Sign-in is Firebase email/password; only users listed under admins/ get in.
// Songs live in content/sounds (read by the gallery and the 3D room). Tot's
// photos live in room-api, which checks this same sign-in.

firebase.initializeApp(getFirebaseConfig('main'));
const db = firebase.database();
const auth = firebase.auth();

const ROOM_API = 'https://room-api.s-friedman.workers.dev';
const $ = (id) => document.getElementById(id);

function say(id, text, err = false) {
  const node = $(id);
  node.textContent = text;
  node.classList.toggle('err', err);
}

function h(tag, attrs, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'on') for (const [ev, fn] of Object.entries(v)) node.addEventListener(ev, fn);
    else node.setAttribute(k, v);
  }
  node.append(...kids);
  return node;
}

// ---------- sign in ----------

$('signin-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('signin-btn').disabled = true;
  say('signin-status', '');
  try {
    await auth.signInWithEmailAndPassword($('email').value.trim(), $('password').value);
  } catch (err) {
    const msg = {
      'auth/user-not-found': 'Wrong email or password.',
      'auth/wrong-password': 'Wrong email or password.',
      'auth/invalid-credential': 'Wrong email or password.',
      'auth/invalid-login-credentials': 'Wrong email or password.',
      'auth/too-many-requests': 'Too many tries. Wait a minute and try again.',
    }[err.code] || err.message;
    say('signin-status', msg, true);
  }
  $('signin-btn').disabled = false;
});

$('signout').addEventListener('click', () => auth.signOut());

auth.onAuthStateChanged(async (user) => {
  if (user) {
    const isAdmin = (await db.ref('admins/' + user.uid).once('value').catch(() => null))?.val() === true;
    if (!isAdmin) {
      await auth.signOut();
      say('signin-status', 'This account is not an admin.', true);
      return;
    }
    // The old site's sticky notes and figurines read this flag to show admin controls.
    localStorage.setItem('admin_auth', 'true');
    $('signin').hidden = true;
    $('panel').hidden = false;
    loadSongs();
    loadTot();
    watchCommandCenter();
  } else {
    localStorage.removeItem('admin_auth');
    $('panel').hidden = true;
    $('signin').hidden = false;
  }
});

// ---------- songs ----------

let songs = [];

function songType(url) {
  return /dropbox(usercontent)?\.com/.test(url) ? 'dropbox' : 'audio';
}

function markDirty() {
  $('save-songs').disabled = false;
  say('songs-status', 'Unsaved changes.');
}

function renderSongs() {
  const list = $('songs');
  list.replaceChildren(...songs.map((s, i) => {
    const move = (to) => {
      if (to < 0 || to >= songs.length) return;
      songs.splice(to, 0, songs.splice(i, 1)[0]);
      renderSongs();
      markDirty();
    };
    return h('li', { class: 'song' },
      h('input', { type: 'text', value: s.title, placeholder: 'title', 'aria-label': 'song title',
        on: { input: (e) => { s.title = e.target.value; markDirty(); } } }),
      h('input', { class: 'url', type: 'url', value: s.url, placeholder: 'https://www.dropbox.com/…', 'aria-label': 'song link',
        on: { input: (e) => { s.url = e.target.value; markDirty(); } } }),
      h('span', { class: 'moves' },
        h('button', { class: 'quiet', type: 'button', 'aria-label': 'move up', on: { click: () => move(i - 1) } }, '↑'),
        h('button', { class: 'quiet', type: 'button', 'aria-label': 'move down', on: { click: () => move(i + 1) } }, '↓'),
        h('button', { class: 'quiet', type: 'button', 'aria-label': 'remove song',
          on: { click: () => { songs.splice(i, 1); renderSongs(); markDirty(); } } }, 'remove')));
  }));
  if (!songs.length) list.replaceChildren(h('li', { class: 'mute small', style: 'padding:8px 0' }, 'No songs yet.'));
}

async function loadSongs() {
  const raw = (await db.ref('content/sounds').once('value')).val();
  const list = Array.isArray(raw) ? raw : Object.values(raw || {});
  songs = list.filter(Boolean).map((s) => ({ title: s.title || '', url: s.url || '' }));
  renderSongs();
}

$('add-song').addEventListener('click', () => {
  songs.push({ title: '', url: '' });
  renderSongs();
  $('songs').querySelector('li:last-child input')?.focus();
});

$('save-songs').addEventListener('click', async () => {
  const clean = songs
    .map((s) => ({ title: s.title.trim(), url: s.url.trim() }))
    .filter((s) => s.title || s.url);
  const bad = clean.find((s) => !s.url.startsWith('https://'));
  if (bad) return say('songs-status', `"${bad.title || 'untitled'}" needs a link that starts with https://`, true);
  $('save-songs').disabled = true;
  try {
    // Write only content/sounds: the old site's other content stays as it is.
    await db.ref('content/sounds').set(clean.map((s) => ({ ...s, artist: '', type: songType(s.url) })));
    songs = clean;
    renderSongs();
    say('songs-status', 'Saved.');
  } catch (err) {
    $('save-songs').disabled = false;
    say('songs-status', err.message, true);
  }
});

// ---------- tot's photos ----------
// Every photo is drawn onto a canvas and re-encoded as JPEG here, which drops
// all metadata (GPS included) before anything leaves the device. room-api also
// refuses a JPEG that still has EXIF.

const FULL_EDGE = 1600;
const THUMB_EDGE = 480;

$('tot-files').addEventListener('change', () => {
  const n = $('tot-files').files.length;
  $('tot-pick').textContent = n ? `${n} photo${n === 1 ? '' : 's'} chosen` : 'choose photos';
  $('tot-send').disabled = !n;
  say('tot-status', '');
});

async function decode(file) {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    // Some browsers can't decode HEIC with createImageBitmap; an <img> often can.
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
  const w = src.width, hgt = src.height;
  const scale = Math.min(1, FULL_EDGE / Math.max(w, hgt));
  const full = document.createElement('canvas');
  full.width = Math.round(w * scale);
  full.height = Math.round(hgt * scale);
  full.getContext('2d').drawImage(src, 0, 0, full.width, full.height);
  const side = Math.min(w, hgt);
  const thumb = document.createElement('canvas');
  thumb.width = thumb.height = Math.min(THUMB_EDGE, side);
  thumb.getContext('2d').drawImage(src, (w - side) / 2, (hgt - side) / 2, side, side, 0, 0, thumb.width, thumb.height);
  return { full: await toJpegBase64(full, 0.85), thumb: await toJpegBase64(thumb, 0.8) };
}

async function totApi(method, path, body) {
  const token = await auth.currentUser.getIdToken();
  const res = await fetch(ROOM_API + path, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch {}
  if (!res.ok) throw new Error(data?.error || `Failed (${res.status}).`);
  return data;
}

$('tot-send').addEventListener('click', async () => {
  const files = [...$('tot-files').files];
  $('tot-send').disabled = true;
  let done = 0;
  for (const file of files) {
    say('tot-status', `Uploading ${done + 1} of ${files.length}…`);
    try {
      await totApi('POST', '/tot/photos', { ...(await prepare(file)), title: $('tot-title').value.trim() });
      done++;
    } catch (err) {
      say('tot-status', `${file.name}: ${err.message}`, true);
      $('tot-send').disabled = false;
      return loadTot();
    }
  }
  say('tot-status', `Uploaded ${done} photo${done === 1 ? '' : 's'}.`);
  $('tot-files').value = '';
  $('tot-title').value = '';
  $('tot-pick').textContent = 'choose photos';
  loadTot();
});

async function loadTot() {
  const grid = $('tot-grid');
  let photos = [];
  try { photos = (await (await fetch(`${ROOM_API}/tot/photos?fresh=${Date.now()}`)).json()).photos || []; } catch {}
  if (!photos.length) return grid.replaceChildren(h('p', { class: 'mute small' }, 'No photos yet.'));
  grid.replaceChildren(...photos.map((p) => {
    const remove = h('button', { class: 'quiet', type: 'button', 'aria-label': 'remove this photo' }, 'remove');
    remove.addEventListener('click', async () => {
      if (!confirm('Remove this photo from the strip?')) return;
      remove.disabled = true;
      try { await totApi('DELETE', `/tot/photos/${p.id}`); say('tot-status', 'Removed.'); loadTot(); }
      catch (err) { say('tot-status', err.message, true); remove.disabled = false; }
    });
    return h('figure', null,
      h('img', { src: p.thumb, alt: p.title || 'tot', loading: 'lazy' }),
      h('figcaption', null, h('span', null, p.title || ''), remove));
  }));
}

// ---------- old site ----------

let ccOn = false;
function watchCommandCenter() {
  db.ref('commandcenter/enabled').on('value', (snap) => {
    ccOn = snap.val() === true;
    $('cc-state').textContent = ccOn
      ? 'On: visitors can switch the home devices.'
      : 'Off: visitors can only look.';
    $('cc-toggle').textContent = ccOn ? 'turn off' : 'turn on';
    $('cc-toggle').disabled = false;
  });
}

$('cc-toggle').addEventListener('click', async () => {
  $('cc-toggle').disabled = true;
  try { await db.ref('commandcenter/enabled').set(!ccOn); }
  catch (err) { say('old-status', err.message, true); $('cc-toggle').disabled = false; }
});

$('clear-drawings').addEventListener('click', async () => {
  if (!confirm('Clear every drawing on every page? This cannot be undone.')) return;
  const pages = ['index', 'stickynotes', 'music', 'commandcenter', 'page'];
  const now = Date.now();
  try {
    await Promise.all(pages.flatMap((p) => [
      db.ref(`canvas_cleared/${p}`).set(now),
      db.ref(`strokes/${p}`).remove(),
    ]));
    say('old-status', 'Drawings cleared.');
  } catch (err) {
    say('old-status', err.message, true);
  }
});

$('clear-notes').addEventListener('click', async () => {
  if (!confirm('Remove every sticky note? This cannot be undone.')) return;
  try {
    await db.ref('stickynotes').remove();
    say('old-status', 'Sticky notes cleared.');
  } catch (err) {
    say('old-status', err.message, true);
  }
});
