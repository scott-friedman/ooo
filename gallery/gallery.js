// Gallery prototype: three layouts over one item list, sprite icons that turn
// toward the cursor, and a detail view with a live, draggable 3D model.
import { ITEMS } from './items.js';
{
const FRAMES = 15, MID = (FRAMES - 1) / 2;
const $ = s => document.querySelector(s);
const view = $('#view');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDate = d => { const [y, m, dd] = d.split('-').map(Number); return new Date(y, m - 1, dd).toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(y !== new Date().getFullYear() && { year: 'numeric' }) }).toLowerCase(); };
const me = ITEMS.filter(i => i.kind === 'me');
const places = ITEMS.filter(i => i.kind === 'place').sort((a, b) => b.date.localeCompare(a.date));

// ---------- tiles ----------
const tile = (it, opts = {}) => {
  const sub = it.kind === 'place' ? `${it.when || fmtDate(it.date)} · ${it.where}` : '';
  const art = it.views
    ? `<span class="icon views" data-n="${it.views.length}">${it.views.map((v, k) => `<img alt="" src="${esc(v)}" style="opacity:${k === (it.views.length - 1) / 2 ? 1 : 0}">`).join('')}</span>`
    : it.png
    ? `<span class="icon flat" style="background-image:url('${esc(it.png)}')"></span>`
    : `<span class="icon" style="background-image:url('sprites/${esc(it.id)}.webp');background-size:${FRAMES * 100}% 100%"></span>`;
  return `<button class="tile" data-id="${esc(it.id)}"${opts.style ? ` style="${opts.style}"` : ''}>${art}<span class="lbl">${esc(it.name)}${sub ? `<i>${esc(sub)}</i>` : ''}</span></button>`;
};
const grid = list => `<div class="grid">${list.map(i => tile(i)).join('')}</div>`;

// ---------- layouts ----------
const L = {
  sections() {
    return `<section class="sec"><h2>me</h2>${grid(me)}</section>
      <section class="sec show-labels"><h2>places <span>${places.length} collected</span></h2>${grid(places)}</section>`;
  },
  _mixedOrder() {
    // newest places first, with a "me" object every third slot so neither kind clumps
    const out = []; let m = 0, p = 0;
    while (m < me.length || p < places.length) {
      if (p < places.length) out.push(places[p++]);
      if (p < places.length) out.push(places[p++]);
      if (m < me.length) out.push(me[m++]);
    }
    return out;
  },
  mixed() { return `<section class="sec">${grid(L._mixedOrder())}</section>`; },
  filter() {
    // one mixed grid with an all / me / places switch; reuses the mixed order
    const list = L._mixedOrder().filter(i => filterKind === 'all' || i.kind === filterKind);
    const b = k => `<button class="chip" data-f="${k}" aria-pressed="${filterKind === k}">${k === 'place' ? 'places' : k}</button>`;
    return `<div class="chips" role="group" aria-label="Filter">${b('all')}${b('me')}${b('place')}</div><section class="sec">${grid(list)}</section>`;
  },
  shelves() {
    // horizontal rows you swipe through: me, then places grouped by stretch of life
    const groups = [['me', me], ...Object.entries(places.reduce((o, p) => ((o[p.group || p.where] ||= []).push(p), o), {}))];
    return groups.map(([name, list]) => `<section class="sec row"><h2>${esc(name)} <span>${list.length}</span></h2><div class="rail">${list.map(i => tile(i)).join('')}</div></section>`).join('');
  },
  atlas() {
    return `<div class="atlas" id="atlas-field"><svg aria-hidden="true"><path class="route" id="route"/></svg></div>
      <section class="sec shelf"><h2>carried along</h2>${grid(me)}</section>`;
  },
};

// Place items by real location, then nudge apart so nearby spots don't overlap.
function layoutAtlas() {
  const box = $('#atlas-field'); if (!box) return;
  const narrow = box.clientWidth < 700;
  const pts = places.map(p => p.ll);
  const lat = pts.map(p => p[0]), lon = pts.map(p => p[1]);
  const [la0, la1, lo0, lo1] = [Math.min(...lat), Math.max(...lat), Math.min(...lon), Math.max(...lon)];
  const cell = Math.min(168, Math.max(104, innerWidth * 0.12)); // mirrors --cell in gallery.css
  const W = box.clientWidth, H = narrow ? places.length * cell * 0.95 + cell * 0.8 : box.clientHeight;
  box.style.height = narrow ? H + 'px' : '';
  const pad = cell * 0.6;
  // Blend true position with rank order so a dense city (four spots in Denver)
  // spreads out while the long empty stretch of the drive still reads as distance.
  const rank = (arr, v) => arr.length > 1 ? [...arr].sort((a, b) => a - b).indexOf(v) / (arr.length - 1) : 0.5;
  const nodes = places.map(p => {
    const u = 0.45 * ((p.ll[1] - lo0) / (lo1 - lo0 || 1)) + 0.55 * rank(lon, p.ll[1]);
    const v = 0.5 * ((p.ll[0] - la0) / (la1 - la0 || 1)) + 0.5 * rank(lat, p.ll[0]);
    // wide screens: west to east across; narrow: east (start of the trip) at top
    return { p, x: pad + u * (W - 2 * pad), y: pad + (0.1 + (1 - v) * 0.8) * (H - 2 * pad) };
  });
  if (narrow) { // phones: the trip reads top to bottom, zigzagging, oldest first
    [...nodes].sort((a, b) => a.p.date.localeCompare(b.p.date)).forEach((n, i) => { n.x = W * (i % 2 ? 0.7 : 0.3); n.y = cell * 0.9 + i * cell * 0.95; });
  }
  // separate as boxes (icon plus two label lines), not circles
  const bw = cell * 1.05, bh = cell * 1.25;
  for (let k = 0; k < (narrow ? 0 : 200); k++) for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
    const a = nodes[i], b = nodes[j]; const dx = b.x - a.x, dy = b.y - a.y;
    const ox = bw - Math.abs(dx), oy = bh - Math.abs(dy);
    if (ox > 0 && oy > 0) {
      if (ox / bw < oy / bh) { const m = (ox / 2) * (dx < 0 ? -1 : 1); a.x -= m; b.x += m; }
      else { const m = (oy / 2) * (dy < 0 ? -1 : 1); a.y -= m; b.y += m; }
    }
  }
  nodes.forEach(n => { n.x = Math.min(W - pad / 2, Math.max(pad / 2, n.x)); n.y = Math.min(H - pad / 2, Math.max(cell * 0.82 * 0.6 + 8, n.y)); });
  box.querySelectorAll('.tile,.city').forEach(e => e.remove());
  box.insertAdjacentHTML('beforeend', nodes.map(n => tile(n.p, { style: `left:${n.x}px;top:${n.y}px` })).join(''));
  const chron = [...nodes].sort((a, b) => a.p.date.localeCompare(b.p.date));
  $('#route').setAttribute('d', chron.map((n, i) => `${i ? 'L' : 'M'}${n.x.toFixed(1)} ${n.y.toFixed(1)}`).join(''));
  box.classList.add('show-labels');
  watchTiles();
}

let current = 'sections', filterKind = 'all';
function render() {
  const h = location.hash.slice(1);
  current = L[h] && h[0] !== '_' ? h : 'sections';
  document.querySelectorAll('.layouts a').forEach(a => a.toggleAttribute('aria-current', a.dataset.l === current));
  view.innerHTML = L[current]();
  if (current === 'atlas') layoutAtlas();
  watchTiles();
}
const atlasRO = new ResizeObserver(() => { if (current === 'atlas') layoutAtlas(); });
atlasRO.observe(view);

// ---------- icons turn toward the cursor ----------
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(hover: none)').matches;
let px = innerWidth / 2, py = innerHeight * 0.35;
addEventListener('pointermove', e => { px = e.clientX; py = e.clientY; }, { passive: true });
const live = new Map(); // element -> state
const tileIO = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) live.set(e.target, live.get(e.target) || { f: MID, t: 0, ty: 0 }); else live.delete(e.target);
}), { rootMargin: '100px' });
function watchTiles() { live.clear(); tileIO.disconnect(); view.querySelectorAll('.tile .icon').forEach(el => tileIO.observe(el)); }
function tick() {
  for (const [el, s] of live) {
    const r = el.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let nx, ny;
    if (coarse) { nx = (cy / innerHeight - 0.5) * 1.6; ny = 0; } // phones: icons turn as they scroll past
    else { nx = Math.max(-1, Math.min(1, (px - cx) / (innerWidth * 0.45))); ny = Math.max(-1, Math.min(1, (py - cy) / (innerHeight * 0.6))); }
    s.f += ((MID + nx * MID) - s.f) * 0.12;
    s.ty += (ny - s.ty) * 0.12;
    if (el.classList.contains('views')) {
      // several real renders of the object at different angles: crossfade the two nearest
      const imgs = el.children, n = imgs.length, pos = (s.f / (FRAMES - 1)) * (n - 1);
      const a = Math.floor(pos), t = pos - a;
      for (let k = 0; k < n; k++) imgs[k].style.opacity = k === a ? 1 - t : k === a + 1 ? t : 0;
      el.style.transform = `translate(${(s.f - MID) / MID * 3}px, ${s.ty * 3}px) perspective(600px) rotateX(${-s.ty * 4}deg)`;
    } else if (el.classList.contains('flat')) {
      el.style.transform = `perspective(600px) rotateY(${(s.f - MID) / MID * 14}deg) rotateX(${-s.ty * 8}deg)`;
    } else {
      const fr = Math.round(s.f);
      el.style.backgroundPosition = `${(fr / (FRAMES - 1)) * 100}% 0`;
      el.style.transform = `translate(${(s.f - MID) / MID * 3}px, ${s.ty * 3}px) perspective(600px) rotateX(${-s.ty * 6}deg)`;
    }
  }
  if (!reduce) requestAnimationFrame(tick);
}
if (reduce) setInterval(tick, 500); else requestAnimationFrame(tick);

// ---------- detail view ----------
const det = $('#detail'), stage = $('#d-stage');
let order = [], idx = 0, three = null, lastFocus = null;
view.addEventListener('click', e => {
  const c = e.target.closest('.chip');
  if (c) { filterKind = c.dataset.f; render(); return; }
  const t = e.target.closest('.tile'); if (!t) return;
  order = [...view.querySelectorAll('.tile')].map(x => x.dataset.id);
  lastFocus = t; open(order.indexOf(t.dataset.id));
});
function open(i) {
  idx = (i + order.length) % order.length;
  const it = ITEMS.find(x => x.id === order[idx]);
  $('#d-kind').textContent = it.kind === 'place' ? 'place' : 'me';
  $('#d-name').textContent = it.name;
  $('#d-meta').textContent = it.kind === 'place' ? `collected ${it.when || fmtDate(it.date)} · ${it.where}` : '';
  $('#d-line').textContent = it.line || '';
  $('#d-sample').hidden = !it.sample;
  det.hidden = false; document.body.style.overflow = 'hidden';
  $('#d-close').focus();
  show3d(it);
}
function close() { det.hidden = true; document.body.style.overflow = ''; three?.stop(); lastFocus?.focus(); }
$('#d-close').onclick = close;
$('#d-prev').onclick = () => open(idx - 1);
$('#d-next').onclick = () => open(idx + 1);
addEventListener('keydown', e => {
  if (det.hidden) return;
  if (e.key === 'Escape') close();
  if (e.key === 'ArrowLeft') open(idx - 1);
  if (e.key === 'ArrowRight') open(idx + 1);
});

async function show3d(it) {
  stage.querySelectorAll('img').forEach(n => n.remove());
  const loading = $('#d-loading');
  if ((it.png || it.views) && !it.glb) { three?.stop(); three?.hide(); loading.hidden = true; stage.insertAdjacentHTML('beforeend', `<img alt="" src="${esc(it.png || it.views[(it.views.length - 1) / 2 | 0])}">`); return; }
  loading.hidden = false; loading.textContent = 'loading model';
  try {
    three ||= await makeViewer();
    await three.show(it);
    loading.hidden = true;
  } catch (err) { loading.textContent = 'model could not load: ' + (err && err.message || err); console.error(err); }
}

// Fetch the model ourselves and parse it in memory. The artifact preview can't serve
// .glb, so there it ships as base64 text (.b64.txt). Textures go through plain <img>
// blob: URLs instead of fetch(), which strict content-security policies refuse.
async function loadGLB(loader, url) {
  const r = await fetch(url); if (!r.ok) throw new Error(`model ${r.status}`);
  let buf;
  if (url.endsWith('.b64.txt')) { const bin = atob((await r.text()).trim()); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); buf = u.buffer; }
  else buf = await r.arrayBuffer();
  const cib = window.createImageBitmap;
  try { window.createImageBitmap = undefined; return await loader.parseAsync(buf, ''); }
  finally { window.createImageBitmap = cib; }
}

async function makeViewer() {
  const THREE = await import('three');
  const { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js');
  const { RoundedBoxGeometry } = await import('three/addons/geometries/RoundedBoxGeometry.js');
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const { OrbitControls } = await import('three/addons/controls/OrbitControls.js');
  const { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js');
  const { makeKit, normalize, makeStage } = await import('./models.js');
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  stage.prepend(renderer.domElement);
  const { scene, camera } = makeStage(THREE, RoomEnvironment, renderer);
  camera.position.set(0, 2.6, 7.2); const target = new THREE.Vector3(0, 0.9, 0);
  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { enableZoom: false, enablePan: false, enableDamping: true, dampingFactor: 0.08, autoRotate: !reduce, autoRotateSpeed: 1.4, minPolarAngle: 0.5, maxPolarAngle: 1.45 });
  controls.target.copy(target); controls.update();
  const kit = makeKit(THREE, RoundedBoxGeometry);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); const glbCache = {};
  let icon = null, run = false, tilt = 0;
  const size = () => { const r = stage.getBoundingClientRect(); renderer.setSize(r.width, r.height, false); camera.aspect = r.width / r.height; camera.updateProjectionMatrix(); };
  const sizeRO = new ResizeObserver(size); sizeRO.observe(stage);
  const loop = () => {
    if (!run) return;
    // subtle lean toward the cursor on top of the slow spin
    const ny = (py / innerHeight - 0.5); tilt += (ny * 0.25 - tilt) * 0.05;
    if (icon) icon.rotation.x = tilt;
    controls.update(); renderer.render(scene, camera); requestAnimationFrame(loop);
  };
  return {
    async show(it) {
      if (icon) scene.remove(icon);
      let obj;
      if (it.glb) { glbCache[it.glb] ||= await loadGLB(loader, it.glb); obj = glbCache[it.glb].scene.clone(); if (it.pose) obj.rotation.set(...it.pose); }
      else obj = kit.builders[it.model]();
      icon = normalize(THREE, obj, it.scale); scene.add(icon);
      renderer.domElement.hidden = false; size();
      if (!run) { run = true; loop(); }
    },
    stop() { run = false; },
    hide() { renderer.domElement.hidden = true; },
  };
}

addEventListener('hashchange', render);
render();
}
