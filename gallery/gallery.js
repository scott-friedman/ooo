// Gallery prototype: several layouts over one item list. Icons turn toward the cursor
// by crossfading angle shots (or stepping a placeholder sprite strip); clicking one
// opens it big, where dragging turns it.
import { ITEMS } from './items.js';
import { track, viewStart, viewEnd } from './track.js';
{
const FRAMES = 15, MID = (FRAMES - 1) / 2;
// Angle shots step like stop motion (Scott's pick): show only the nearest shot, no
// crossfade. The cursor value is still smoothed, so steps come at an even pace.
function setViews(imgs, pos) {
  // pos is a frame number, or {a, b, m}: a crossfade from frame a to frame b, m of the way
  if (typeof pos === 'object') {
    // b fades in over a still-opaque a, then a fades out, so the image never goes see-through
    for (let k = 0; k < imgs.length; k++) imgs[k].style.opacity = k === pos.b ? Math.min(1, pos.m * 2) : k === pos.a ? Math.min(1, 2 - pos.m * 2) : 0;
    return;
  }
  const k0 = Math.round(Math.max(0, Math.min(imgs.length - 1, pos)));
  for (let k = 0; k < imgs.length; k++) imgs[k].style.opacity = k === k0 ? 1 : 0;
}
const $ = s => document.querySelector(s);
const view = $('#view');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDate = d => { const [y, m, dd] = d.split('-').map(Number); return new Date(y, m - 1, dd).toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(y !== new Date().getFullYear() && { year: 'numeric' }) }).toLowerCase(); };
const me = ITEMS.filter(i => i.kind === 'me');
const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches; // a mouse, not a finger
const places = ITEMS.filter(i => i.kind === 'place').sort((a, b) => b.date.localeCompare(a.date));

// ---------- tiles ----------
// The spotlight item (the resume) always sits first in the grid, through every shuffle, with a soft
// glow and its label showing: it's the main thing on the site (Scott 12/8)
const spotOn = it => !!it.spotlight;
const pinSpot = list => { const s = list.find(spotOn); return s ? [s, ...list.filter(x => x !== s)] : list; };
const tile = (it, opts = {}) => {
  const sub = it.kind === 'place' ? it.where : ''; // same as the open view: name, then place (the resume is just 'resume': the header says open to work, Scott 12/8)
  const art = it.pickup
    ? `<span class="icon flat fig-icon" style="background-image:url('${esc(it.png)}')"></span>`
    : it.anim
    ? (r => `<span class="icon views anim">${it.anim.frames.map((v, k) => `<img alt="" ${k !== r ? 'data-' : ''}src="${esc(v)}" style="opacity:${k === r ? 1 : 0}">`).join('')}</span>`)(it.anim.rest || 0)
    : it.views
    ? `<span class="icon views" data-n="${it.views.length}">${it.views.map((v, k) => `<img alt="" src="${esc(v)}" style="opacity:${k === (it.views.length - 1) / 2 ? 1 : 0}">`).join('')}</span>`
    : it.png
    ? `<span class="icon flat" style="background-image:url('${esc(it.png)}')"></span>`
    : `<span class="icon" style="background-image:url('sprites/${esc(it.id)}.webp');background-size:${FRAMES * 100}% 100%"></span>`;
  const name = it.pickup && FINE ? 'pick him up' : it.name;
  return `<button class="tile${it.pickup ? ' pickup' : ''}${spotOn(it) ? ' spot' : ''}" data-id="${esc(it.id)}"${opts.style ? ` style="${opts.style}"` : ''}>${art}<span class="lbl">${esc(name)}${sub ? `<i>${esc(sub)}</i>` : ''}</span></button>`;
};
const grid = list => `<div class="grid">${list.map(i => tile(i)).join('')}</div>`;

// ---------- layouts ----------
const L = {
  // the site: every item in one grid, shuffled on each visit, no labels or sections
  random() { return `<section class="sec">${grid(shuffled)}</section>`; },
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

const shuffle = a => a.map(i => [Math.random(), i]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
// the figurine is a cursor toy, so touch screens (no cursor) don't get his tile at all (Scott 12/8)
let shuffled = pinSpot(shuffle(ITEMS.filter(it => FINE || !it.pickup)));
// shuffle button: reorder the tiles in place and glide each one to its new spot (FLIP)
$('#shuffle').addEventListener('click', () => {
  track('shuffle_clicked');
  const g = view.querySelector('.grid'); if (!g) return;
  const tiles = [...g.children], before = new Map(tiles.map(t => [t, t.getBoundingClientRect()]));
  shuffled = pinSpot(shuffle(shuffled));
  shuffled.forEach(it => g.appendChild(g.querySelector(`.tile[data-id="${CSS.escape(it.id)}"]`)));
  if (reduce) return;
  for (const t of tiles) {
    const a = before.get(t), b = t.getBoundingClientRect();
    const dx = a.left - b.left, dy = a.top - b.top;
    if (!dx && !dy) continue;
    t.getAnimations().forEach(x => x.cancel());
    // start exactly where it was (fill backwards covers the stagger delay), dip a little mid-flight, settle
    t.animate([
      { transform: `translate(${dx}px, ${dy}px)` },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5}px) scale(.94)`, offset: 0.5 },
      { transform: 'none' },
    ], { duration: 760, easing: 'cubic-bezier(.45,0,.2,1)', delay: Math.random() * 90, fill: 'backwards' });
  }
});
// icon size slider (for everyone): --cell in px, remembered between visits; capped to the screen on phones
const sizeIn = $('#size');
// Phones fit only two cells at any px size, so there the slider picks a column count (4 to 1).
const setSize = v => {
  const r = document.documentElement.style;
  r.setProperty('--cell', `min(${v}px, 44vw)`);
  r.setProperty('--cols', v < 180 ? 4 : v < 240 ? 3 : v < 300 ? 2 : 1);
  sizeIn.value = v;
};
// Default (Scott 12/8): 2 across on a phone, 4 across on a computer, sized to the window.
// Stored under 'cell2' so the new default reaches people who moved the old slider.
const PHONE = matchMedia('(max-width:700px)');
const fourAcross = () => {
  const cs = getComputedStyle(view), w = (view.clientWidth || innerWidth) - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const gap = Math.min(24, Math.max(8, innerWidth * .016));
  return Math.floor((w - 3 * gap) / 4) - 1;
};
const defaultCell = () => PHONE.matches ? 240 : fourAcross();
const stored = +localStorage.getItem('cell2');
const v0 = stored || defaultCell();
sizeIn.max = Math.max(360, Math.ceil(v0 / 4) * 4);
setSize(v0);
if (!stored) addEventListener('resize', () => { if (!localStorage.getItem('cell2')) { const v = defaultCell(); sizeIn.max = Math.max(360, Math.ceil(v / 4) * 4); setSize(v); } });
sizeIn.addEventListener('input', () => { setSize(sizeIn.value); localStorage.setItem('cell2', sizeIn.value); });
let current = 'random', filterKind = 'all';
function render() {
  const h = location.hash.slice(1);
  current = L[h] && h[0] !== '_' ? h : 'random';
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
// The turn loop runs only while some icon is still easing toward its target; moving the
// cursor, scrolling, resizing or new tiles on screen start it again.
let ticking = false;
const kick = () => { if (ticking) return; ticking = true; reduce ? setTimeout(tick, 120) : requestAnimationFrame(tick); };
addEventListener('pointermove', e => { px = e.clientX; py = e.clientY; kick(); }, { passive: true });
addEventListener('scroll', kick, { passive: true });
addEventListener('resize', kick);
const live = new Map(); // element -> state
const tileIO = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) live.set(e.target, live.get(e.target) || { f: MID, t: 0, ty: 0 }); else live.delete(e.target);
  kick();
}), { rootMargin: '100px' });
function watchTiles() { requestAnimationFrame(() => typeof placeBeam === 'function' && placeBeam()); live.clear(); tileIO.disconnect(); view.querySelectorAll('.tile .icon').forEach(el => tileIO.observe(el)); watchAnims(); watchAmbient(); }
function tick() {
  let moving = false;
  for (const [el, s] of live) {
    const r = el.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let nx, ny;
    if (coarse) { nx = (cy / innerHeight - 0.5) * 1.6; ny = 0; } // phones: icons turn as they scroll past
    else { nx = Math.max(-1, Math.min(1, (px - cx) / (innerWidth * 0.45))); ny = Math.max(-1, Math.min(1, (py - cy) / (innerHeight * 0.6))); }
    const df = (MID + nx * MID) - s.f, dy = ny - s.ty;
    if (reduce) { s.f += df; s.ty += dy; } // no easing: jump straight to the pose
    else { s.f += df * 0.07; s.ty += dy * 0.12; if (Math.abs(df) > 0.01 || Math.abs(dy) > 0.002) moving = true; }
    if (el.classList.contains('anim')) {
      el.style.transform = `translate(${(s.f - MID) / MID * 3}px, ${s.ty * 3}px)`;
    } else if (el.classList.contains('views')) {
      // several real renders of the object at different angles: crossfade the two nearest
      setViews(el.children, (s.f / (FRAMES - 1)) * (el.children.length - 1));
      el.style.transform = `translate(${(s.f - MID) / MID * 3}px, ${s.ty * 3}px) perspective(600px) rotateX(${-s.ty * 4}deg)`;
    } else if (el.classList.contains('flat')) {
      el.style.transform = `perspective(600px) rotateY(${(s.f - MID) / MID * 14}deg) rotateX(${-s.ty * 8}deg)`;
    } else {
      const fr = Math.round(s.f);
      el.style.backgroundPosition = `${(fr / (FRAMES - 1)) * 100}% 0`;
      el.style.transform = `translate(${(s.f - MID) / MID * 3}px, ${s.ty * 3}px) perspective(600px) rotateX(${-s.ty * 6}deg)`;
    }
  }
  if (moving) requestAnimationFrame(tick); else ticking = false;
}
kick();

// ---------- stop-motion loops ----------
// An item with anim is a stop-motion loop: anim.frames are the distinct images and anim.seq
// is the timeline, a list of [frame, ms]. Each icon sits still on its idle frame (anim.rest,
// items.js), and only that frame loads with the page (Scott 12/8). Hovering an icon plays it
// once; in the big view a click plays it once. Either way it lands back on the idle frame.
// With no hover or click, a few icons on screen also play on their own (idle life, below).
// The other frames download quietly once the page has loaded and gone idle, so a first hover
// doesn't wait; phones fetch an icon's frames only when it first plays.
const seqOf = a => a.seq || a.frames.map((_, k) => [k, 1000 / (a.fps || 8)]);
const seqLen = q => q.reduce((t, [, d]) => t + d, 0);
function frameAt(q, t) {
  t %= seqLen(q);
  for (let i = 0; i < q.length; i++) {
    const [k, d, fade] = q[i];
    if (t < d) return fade ? { a: q[(i || q.length) - 1][0], b: k, m: t / d } : k;
    t -= d;
  }
  return 0;
}
const playing = new Map(); // el -> { q, t0, end }
// every frame loaded and decoded, so a pass never skips or flashes a frame
const framesReady = imgs => Promise.all([...imgs].map(img => {
  if (img.dataset.src) { img.src = img.dataset.src; img.removeAttribute('data-src'); }
  return img.decode ? img.decode().catch(() => {}) : Promise.resolve();
}));
// where one pass starts: just after the opening hold. An icon that idles on a later frame
// (a finished build) first shows frame 0 for a beat, so the pass reads as building it again.
const passStart = (q, rest) => q[0][1] - (rest ? Math.min(400, q[0][1]) : 0);
// one pass: from passStart to the end of the timeline, then back on the idle frame
function playOnce(el, it) {
  if (reduce || !it?.anim || playing.has(el)) return; // a pass already running finishes as it is
  const q = seqOf(it.anim), rest = it.anim.rest || 0, entry = { q, t0: null, end: 0, rest };
  playing.set(el, entry);
  framesReady(el.children).then(() => {
    if (playing.get(el) !== entry) return;
    entry.t0 = performance.now() - passStart(q, rest); entry.end = entry.t0 + seqLen(q);
    if (!playRaf) playRaf = requestAnimationFrame(playTick);
  });
}
let playRaf = 0;
function playTick(now) {
  playRaf = 0;
  for (const [el, e] of playing) {
    if (e.t0 === null) continue; // waiting for its frames
    if (now >= e.end || !el.isConnected) { setViews(el.children, e.rest); playing.delete(el); }
    else setViews(el.children, frameAt(e.q, now - e.t0));
  }
  if ([...playing.values()].some(e => e.t0 !== null)) playRaf = requestAnimationFrame(playTick);
}
const itemOf = el => ITEMS.find(x => x.id === el.closest('.tile').dataset.id);
view.addEventListener('pointerover', e => {
  if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return; // touch: no hover play
  const t = e.target.closest('.tile'); if (!t || t.contains(e.relatedTarget)) return;
  const el = t.querySelector('.anim'); if (el) playOnce(el, itemOf(el));
});
// after the page has loaded and gone idle, fetch the rest of every icon's frames at low priority
const idle = window.requestIdleCallback || (f => setTimeout(f, 600));
let prefetched = false;
function prefetchFrames() {
  // phones only play in the big view, so they fetch an icon's frames when it opens, not all up front (saves ~4 MB)
  if (prefetched || reduce || !FINE) return; prefetched = true;
  const imgs = [...view.querySelectorAll('.anim img[data-src]')];
  const next = () => { const img = imgs.shift(); if (!img) return; if (img.dataset.src) { img.fetchPriority = 'low'; img.src = img.dataset.src; img.removeAttribute('data-src'); } idle(next); };
  idle(next);
}
if (document.readyState === 'complete') setTimeout(prefetchFrames, 800); else addEventListener('load', () => setTimeout(prefetchFrames, 800));
const watchAnims = () => { if (prefetched) { prefetched = false; prefetchFrames(); } }; // a re-render brings new tiles: fetch theirs too

// ---------- idle life (Scott 12/8: icons move while idle, more on phones, which have no hover) ----------
// Every few seconds one icon on screen plays its pass, picked at random so nothing moves in
// step. Phones go more often and also play each icon once as it first scrolls into view, since
// that motion is their only hint that a tile is alive and tappable. Motion stops when the tab is
// hidden, when an item is open, and after a minute with no scroll, touch or mouse (saves
// battery and settles the page; WCAG 2.2.2), and never runs with reduced motion on.
const AMBIENT = FINE ? { min: 4500, max: 7500 } : { min: 1800, max: 3200 };
const QUIET_AFTER = 60000;
let lastActive = performance.now(), ambientTimer = 0, lastAmbient = null, firstLookAt = 0;
const inView = new Set(); // anim icons at least 60% on screen
const ambientIO = new IntersectionObserver(es => es.forEach(e => {
  if (e.intersectionRatio >= 0.6) {
    if (!inView.has(e.target) && !FINE && !e.target._seen) { // phones: a first look plays it, a beat apart from its neighbours
      e.target._seen = true;
      const now = performance.now(); firstLookAt = Math.max(now + 300, firstLookAt + 450 + Math.random() * 350); // one at a time, never all at once
      setTimeout(() => { if (inView.has(e.target) && ambientOK()) playOnce(e.target, itemOf(e.target)); }, firstLookAt - now);
    }
    inView.add(e.target);
  } else inView.delete(e.target);
}), { threshold: [0, 0.6] });
const ambientOK = () => !reduce && !document.hidden && det.hidden && performance.now() - lastActive < QUIET_AFTER;
function ambientTick() {
  ambientTimer = 0;
  if (!ambientOK()) return; // stays stopped until the person is back
  const pool = [...inView].filter(el => el.isConnected && !playing.has(el) && el !== lastAmbient);
  const el = pool[Math.floor(Math.random() * pool.length)];
  if (el) { lastAmbient = el; playOnce(el, itemOf(el)); }
  ambientSchedule();
}
function ambientSchedule(first) {
  if (reduce || ambientTimer) return;
  ambientTimer = setTimeout(ambientTick, first ? 1500 + Math.random() * 1000 : AMBIENT.min + Math.random() * (AMBIENT.max - AMBIENT.min));
}
const wake = () => { lastActive = performance.now(); ambientSchedule(); };
['pointermove', 'pointerdown', 'scroll', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, wake, { passive: true }));
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
function watchAmbient() {
  inView.clear(); ambientIO.disconnect();
  view.querySelectorAll('.tile .anim').forEach(el => ambientIO.observe(el));
  ambientSchedule(true);
}

// A small 3D mark that turns beside a job: a pre-rendered spin (icons/<name>-mark.webp, 36
// frames of 120px side by side; tools/marks/ renders them from the real logo with three.js).
const MARKS = { tesla: '<span class="mark3d" aria-hidden="true" style="background-image:url(icons/tesla-mark.webp)"></span>' };

// ---------- detail view ----------
const det = $('#detail'), stage = $('#d-stage'), panelEl = $('#d-panel');
const dKind = $('#d-kind'), dName = $('#d-name'), dMeta = $('#d-meta'), dLine = $('#d-line'), dSample = $('#d-sample');
const dNav = $('.d-nav'), dPrev = $('#d-prev'), dNext = $('#d-next');
// A row of every icon along the top of an open item, in the grid's current order (so a
// shuffle carries over), with the open one scrolled to the middle.
const strip = $('#d-strip');
let stripKey = '';
const thumb = it => {
  const src = it.anim ? it.anim.frames[it.anim.rest || 0] : it.views ? it.views[(it.views.length - 1) >> 1] : it.png;
  const art = src
    ? `<img alt="" src="${esc(src)}" loading="lazy" decoding="async">`
    : `<span class="d-th-sprite" style="background-image:url('sprites/${esc(it.id)}.webp');background-size:${FRAMES * 100}% 100%"></span>`;
  return `<button class="d-th" data-id="${esc(it.id)}" aria-label="${esc(it.name)}" title="${esc(it.name)}">${art}</button>`;
};
// Each icon appears once (Scott 12/8: no endless loop). The row scrolls normally, and the
// open item is scrolled toward the middle as far as the row's ends allow.
function buildStrip() {
  strip.hidden = false;
  strip.innerHTML = `<div class="ds-set">${order.map(id => thumb(ITEMS.find(x => x.id === id))).join('')}</div>`;
}
addEventListener('resize', () => { if (!strip.hidden && order.length) { stripKey = ''; syncStrip(true); } });
function syncStrip(first) {
  const key = order.join(',');
  if (key !== stripKey) { buildStrip(); stripKey = key; first = true; }
  strip.hidden = false;
  const id = order[idx], sr = strip.getBoundingClientRect();
  let on = null;
  for (const b of strip.querySelectorAll('.d-th')) {
    const a = b.dataset.id === id; b.classList.toggle('on', a);
    if (a) { b.setAttribute('aria-current', 'true'); on = b; } else b.removeAttribute('aria-current');
  }
  const r = on?.getBoundingClientRect();
  if (on) strip.scrollTo({ left: strip.scrollLeft + r.left - sr.left + r.width / 2 - sr.width / 2, behavior: first || reduce ? 'auto' : 'smooth' });
}
// a clicky mouse wheel only scrolls up/down; over the row, turn that into left/right
// (down = right). Trackpads are left alone: a sideways swipe already follows the fingers.
const isMouseWheel = e => e.deltaMode === 1 || (e.deltaX === 0 && e.wheelDeltaY && Math.abs(e.wheelDeltaY) % 120 === 0);
strip.addEventListener('wheel', e => {
  if (!isMouseWheel(e)) return;
  e.preventDefault();
  strip.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 16 : 1);
}, { passive: false });
strip.addEventListener('click', e => {
  const b = e.target.closest('.d-th'); if (!b) return;
  const i = order.indexOf(b.dataset.id); if (i >= 0 && i !== idx) open(i);
});
let order = [], idx = 0, lastFocus = null, panelsMod = null, panelSeq = 0, detailMode = 'item';
view.addEventListener('click', e => {
  const c = e.target.closest('.chip');
  if (c) { filterKind = c.dataset.f; render(); return; }
  const t = e.target.closest('.tile'); if (!t) return;
  if (t.classList.contains('pickup')) { if (FINE) figToggle(t); else { lastFocus = t; openItem('resume'); } return; }
  order = gridOrder();
  lastFocus = t; open(order.indexOf(t.dataset.id));
});
const gridOrder = () => [...view.querySelectorAll('.tile:not(.pickup)')].map(x => x.dataset.id);
// "about" is the resume: open that item in the gallery (falls back to the old about page if it is missing)
function openItem(id) {
  if (!det.hidden && detailMode === 'item' && order.includes(id)) return open(order.indexOf(id));
  order = gridOrder();
  if (!order.includes(id)) { if (!ITEMS.some(x => x.id === id)) return openPage('about'); order.push(id); }
  open(order.indexOf(id));
}
function mountPanel(kind, item, seq) {
  import('./panels.js').then(mod => {
    panelsMod = mod;
    if (det.hidden || seq !== panelSeq) return;
    panelEl.className = 'd-panel';
    mod.renderPanel(kind, panelEl, item);
  }).catch(() => {});
}
function open(i) {
  idx = (i + order.length) % order.length;
  const it = ITEMS.find(x => x.id === order[idx]);
  const seq = ++panelSeq;
  endShowcase();
  detailMode = 'item';
  det.classList.remove('is-page');
  panelsMod?.stopPanels();
  panelEl.textContent = '';
  stage.hidden = false;
  dKind.hidden = true; // every item is Scott's; a 'me' tag on each one says nothing
  dMeta.hidden = it.kind !== 'place';
  dLine.hidden = !it.line;
  dNav.hidden = false;
  dPrev.hidden = false;
  dNext.hidden = false;
  dKind.textContent = it.kind === 'place' ? 'place' : 'me';
  dName.textContent = it.title || it.name; // the resume opens as a resume: his name, not 'resume'
  det.classList.toggle('is-resume', it.panel === 'resume'); if (it.panel === 'resume') avSpin();
  dMeta.textContent = it.kind === 'place' ? it.where : '';
  dLine.textContent = it.line || '';
  for (const [text, mark] of it.jobs || []) { // earlier roles, one per line, each with a spinning mark
    const row = document.createElement('span'); row.className = 'd-job';
    const cut = text.lastIndexOf(' ') + 1; // keep the mark on the same line as the last word
    row.append(text.slice(0, cut));
    const tail = document.createElement('span'); tail.className = 'd-job-tail'; tail.textContent = text.slice(cut);
    if (MARKS[mark]) tail.insertAdjacentHTML('beforeend', MARKS[mark]);
    row.append(tail);
    dLine.append(row);
  }
  if (it.see) { // a link to another item in the gallery (lego -> the resume)
    const [label, id] = it.see, a = document.createElement('a');
    a.href = '#'; a.className = 'd-see'; a.textContent = label;
    a.addEventListener('click', e => { e.preventDefault(); const k = order.indexOf(id); if (k >= 0) open(k); });
    dLine.append(a);
  }
  if (it.link) { // a link out to a page of its own (family tree -> the dune demo)
    const [label, href] = it.link, a = document.createElement('a');
    a.href = href; a.target = '_blank'; a.rel = 'noopener'; a.className = 'd-see'; a.textContent = label;
    dLine.append(a);
  }
  dSample.hidden = !it.sample;
  const first = det.hidden;
  track('item_opened', { item: it.id, from: first ? 'grid' : 'detail' }); viewStart(it.id);
  det.hidden = false; document.body.style.overflow = 'hidden';
  syncStrip(first);
  if (first) $('#d-close').focus();
  showDetail(it);
  // flipping to an item (arrows, keys, the top row, a link) plays its pass once on arrival; opening from the grid stays still
  if (!first && it.anim) detailPlay(it);
  if (it.panel) mountPanel(it.panel, it, seq);
}
function openPage(kind) {
  const seq = ++panelSeq;
  detailMode = 'page';
  detailItem = null;
  det.classList.add('is-page');
  det.classList.remove('is-resume');
  panelsMod?.stopPanels();
  panelEl.textContent = '';
  stage.textContent = '';
  stage.hidden = true;
  dKind.hidden = true;
  dMeta.hidden = true;
  dLine.hidden = true;
  dSample.hidden = true;
  dNav.hidden = true;
  strip.hidden = true;
  dPrev.hidden = true;
  dNext.hidden = true;
  dKind.textContent = '';
  dMeta.textContent = '';
  dLine.textContent = '';
  dName.textContent = kind;
  track('item_opened', { item: kind, from: 'menu' }); viewStart(kind);
  det.hidden = false; document.body.style.overflow = 'hidden';
  $('#d-close').focus();
  mountPanel(kind, null, seq);
}
// ---------- LEGO tools showcase (resume only) ----------
// Scott's avatar: the Gemini turnaround (icons/scott-avatar-spin.webp, tools/avatar_spin.py) once it exists, else the relief turn
let avTried = false;
function avSpin() { if (avTried) return; avTried = true; const im = new Image(); im.onload = () => det.classList.add('av-spin'); im.src = 'icons/scott-avatar-spin.webp'; }
const dShow = $('#d-show');
let scMod = null;
function showcase(id) {
  track('showcase_played', { tool: id });
  import('./showcase.js').then(m => {
    scMod = m;
    if (det.hidden || detailItem?.panel !== 'resume') return;
    m.renderShowcase(dShow, id, { onPick: showcase, onClose: endShowcase });
    dShow.hidden = false; det.classList.add('sc-on'); det.scrollTo({ top: 0 });
    panelEl.querySelectorAll('.rs-tools button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sc === id)));
  });
}
function endShowcase() {
  if (scMod) scMod.stopShowcase(dShow);
  dShow.hidden = true; dShow.textContent = ''; det.classList.remove('sc-on');
  panelEl.querySelectorAll('.rs-tools button').forEach(b => b.setAttribute('aria-pressed', 'false'));
}
document.addEventListener('showcase', e => showcase(e.detail));
stage.addEventListener('click', () => { if (det.classList.contains('sc-on')) endShowcase(); });

function close() {
  viewEnd();
  endShowcase();
  panelSeq++;
  detailItem = null;
  panelsMod?.stopPanels();
  det.hidden = true; det.classList.remove('is-page'); document.body.style.overflow = ''; lastFocus?.focus();
}
document.querySelectorAll('.menu a[href="#about"], .menu a[href="#contact"]').forEach(a => {
  a.addEventListener('click', e => {
    e.preventDefault();
    lastFocus = a;
    const k = a.getAttribute('href').slice(1);
    if (k === 'about') openItem('resume'); else openPage(k);
  });
});
$('#d-close').onclick = close;
dPrev.onclick = () => open(idx - 1);
dNext.onclick = () => open(idx + 1);
addEventListener('keydown', e => {
  if (det.hidden) return;
  if (e.key === 'Escape') { close(); return; }
  if (detailMode !== 'item' || !order.length) return;
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (e.key === 'ArrowLeft') open(idx - 1);
  if (e.key === 'ArrowRight') open(idx + 1);
});

// The detail view is the same icon, big. With angle shots, it turns as you drag across
// it or move the cursor; a placeholder sprite strip turns the same way. No 3D models.
let detailItem = null, dragX = null, dAngle = 0.5, dTarget = 0.5;
let detailT0 = null, detailEnd = 0; // the big view's pass: runs on a click or when flipped to, then rests on the idle frame
function showDetail(it) {
  detailItem = it; dAngle = dTarget = 0.5; detailT0 = null;
  if (!detailRaf) detailRaf = requestAnimationFrame(detailTick);
  stage.innerHTML = it.anim
    ? `<div class="d-views d-anim">${it.anim.frames.map((v, k) => `<img alt="" src="${esc(v)}" style="opacity:${k === (it.anim.rest || 0) ? 1 : 0}">`).join('')}</div>`
    : it.views
    ? `<div class="d-views">${it.views.map((v, k) => `<img alt="" src="${esc(v)}" style="opacity:${k === (it.views.length - 1) / 2 ? 1 : 0}">`).join('')}</div>`
    : it.png ? `<img alt="" src="${esc(it.png)}">`
    : `<div class="d-sprite" style="background-image:url('sprites/${esc(it.id)}.webp');background-size:${FRAMES * 100}% 100%"></div>`;
}
function detailPlay(it) {
  const q = seqOf(it.anim), v = stage.querySelector('.d-anim'); if (!v || reduce) return;
  detailT0 = null;
  const rest = it.anim.rest || 0, st = passStart(q, rest);
  framesReady(v.children).then(() => { if (detailItem === it) { detailT0 = performance.now() - st; detailEnd = detailT0 + seqLen(q); } });
}
let downX = 0;
stage.addEventListener('pointerdown', e => { dragX = downX = e.clientX; stage.setPointerCapture(e.pointerId); });
stage.addEventListener('pointerup', e => {
  dragX = null;
  // a click (not a drag) on the big icon plays it once, unless it is mid-pass
  if (Math.abs(e.clientX - downX) < 5 && detailItem?.anim && (detailT0 === null || performance.now() >= detailEnd)) detailPlay(detailItem);
});
stage.addEventListener('pointermove', e => {
  if (dragX === null) return;
  dTarget = Math.max(0, Math.min(1, dTarget + (e.clientX - dragX) / stage.clientWidth)); dragX = e.clientX;
});
let detailRaf = 0;
function detailTick() {
  detailRaf = 0;
  if (!det.hidden && detailItem) {
    if (dragX === null && !coarse) dTarget = Math.max(0, Math.min(1, px / innerWidth)); // follows the cursor until you drag
    dAngle += (dTarget - dAngle) * 0.08;
    const v = stage.querySelector('.d-views'), sp = stage.querySelector('.d-sprite'), flat = stage.querySelector(':scope > img');
    if (v && v.classList.contains('d-anim')) { const n = performance.now(); if (!reduce) setViews(v.children, detailT0 === null || n >= detailEnd ? detailItem.anim.rest || 0 : frameAt(seqOf(detailItem.anim), n - detailT0)); }
    else if (v) setViews(v.children, dAngle * (v.children.length - 1));
    if (sp) sp.style.backgroundPosition = `${Math.round(dAngle * (FRAMES - 1)) / (FRAMES - 1) * 100}% 0`;
    if (flat) flat.style.transform = `perspective(900px) rotateY(${(dAngle - 0.5) * 16}deg)`;
    detailRaf = requestAnimationFrame(detailTick); // stops by itself once the view closes
  }
}

// The figurine of Scott sits in the grid like any icon. With a mouse, clicking him picks him
// up: he flies from his spot to the pointer and becomes the cursor, held by the top of his
// head (the click point). His spot stays empty; clicking it flies him back. Text fields
// keep the normal text cursor. Touch screens have no cursor, so they never show his tile.
const FIG_W = 46, FIG_R = 720 / 401, HX = FIG_W * 0.357, HY = 1; // cursor width, image h/w, click point
const fig = new Image();
if (FINE) fig.src = 'scott.webp'; fig.className = 'fig'; fig.alt = ''; fig.hidden = true;
fig.setAttribute('aria-hidden', 'true');
fig.style.width = FIG_W + 'px'; fig.style.setProperty('--hx', HX + 'px'); fig.style.setProperty('--hy', HY + 'px');
document.body.append(fig);
let carrying = false, flying = false, fx = -200, fy = -200, lastX = null, tilt = 0, lean = 1, leanTo = 1, figRaf = 0;
const figDraw = () => {
  figRaf = 0;
  if (flying) return;
  tilt *= 0.86; lean += (leanTo - lean) * 0.25;
  fig.style.transform = `translate(${fx - HX}px, ${fy - HY}px) rotate(${tilt.toFixed(2)}deg) scale(${lean.toFixed(3)})`;
  if (Math.abs(tilt) > 0.05 || Math.abs(leanTo - lean) > 0.002) figRaf = requestAnimationFrame(figDraw);
};
const figKick = () => { if (!figRaf) figRaf = requestAnimationFrame(figDraw); };
// where the figure is drawn inside a tile (background-size: auto 86%, centred)
function figBox(t) {
  const r = t.querySelector('.icon').getBoundingClientRect(), h = r.height * 0.86, w = h / FIG_R;
  return { x: r.left + (r.width - w) / 2, y: r.top + (r.height - h) / 2, s: w / FIG_W };
}
// fly between a tile and the pointer: top-left corner + scale, on a little arc
function figFly(from, to, ms, done) {
  flying = true; fig.style.transformOrigin = '0 0';
  const t0 = performance.now();
  const step = now => {
    const k = Math.min(1, (now - t0) / ms), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    const b = to(), lift = Math.sin(Math.PI * k) * -60;
    const x = from.x + (b.x - from.x) * e, y = from.y + (b.y - from.y) * e + lift, sc = from.s + (b.s - from.s) * e;
    fig.style.transform = `translate(${x}px, ${y}px) rotate(${Math.sin(Math.PI * k) * -14}deg) scale(${sc})`;
    if (k < 1) requestAnimationFrame(step);
    else { flying = false; fig.style.transformOrigin = ''; done(); }
  };
  requestAnimationFrame(step);
}
const atPointer = () => ({ x: fx - HX, y: fy - HY, s: 1 });
function figToggle(t) {
  track('figurine_toggled');
  if (flying) return;
  if (!carrying) {
    const from = figBox(t);
    t.classList.add('empty'); t.querySelector('.lbl').textContent = 'put him back';
    carrying = true; fig.hidden = false; fig.classList.remove('off');
    document.documentElement.classList.add('has-fig');
    if (reduce) { figKick(); return; }
    figFly(from, atPointer, 520, () => { lean = 1.35; figKick(); }); // lands with a little bounce
  } else {
    const done = () => {
      fig.hidden = true; t.classList.remove('empty'); t.querySelector('.lbl').textContent = 'pick him up';
      document.documentElement.classList.remove('has-fig');
    };
    carrying = false;
    if (reduce) return done();
    figFly(atPointer(), () => figBox(t), 520, done);
  }
}
if (FINE) {
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    fx = e.clientX; fy = e.clientY;
    if (!carrying) return;
    if (!reduce && lastX !== null) tilt = Math.max(-14, Math.min(14, tilt + (fx - lastX) * 0.35));
    lastX = fx;
    const t = e.target instanceof Element ? e.target : null;
    const typing = t && t.closest('input:not([type=range]):not([type=button]):not([type=submit]), textarea, select, [contenteditable]');
    fig.classList.toggle('off', !!typing);
    leanTo = t && t.closest('a, button, .tile, input[type=range]') ? 1.12 : 1;
    figKick();
  }, { passive: true });
  document.documentElement.addEventListener('mouseleave', () => fig.classList.add('off'));
  document.documentElement.addEventListener('mouseenter', () => { if (carrying) fig.classList.remove('off'); });
}

// ---------- the spotlight: a beam from the "open to work" pill down onto the resume (Scott 12/8) ----------
// One soft SVG cone, apex at the pill, opening onto the resume tile's floor. It breathes in step
// with the pill's glow, fades out as the page scrolls, and is drawn again whenever the layout moves.
const beam = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
beam.classList.add('spot-beam'); beam.setAttribute('aria-hidden', 'true');
beam.innerHTML = '<defs><linearGradient id="bm-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".62"/><stop offset=".5" stop-color="#ffd890" stop-opacity=".4"/><stop offset="1" stop-color="#ffd27f" stop-opacity=".5"/></linearGradient>'
  + '<filter id="bm-f" x="-20%" y="-5%" width="140%" height="110%"><feGaussianBlur stdDeviation="7"/></filter></defs><g class="bm-breathe"><polygon fill="url(#bm-g)" filter="url(#bm-f)"/></g>';
document.body.append(beam);
// The header is sticky, so the pill never moves while the page scrolls. The beam is fixed to the
// screen with its apex on the pill, and only its floor follows the resume as it scrolls up: a
// scaleY around the apex (cheap: the blurred cone is drawn once, scrolling only moves a layer).
// It fades before the resume slides under the header, and comes back the same way.
let beamH = 0, beamHB = 0, beamFY = 0, beamTick = 0, beamTile = null;
function placeBeam() {
  const pill = document.querySelector('.top-open'), tile = view.querySelector('.tile.spot');
  const icon = tile?.querySelector('.icon') || tile;
  if (!pill || !tile || !pill.offsetParent) { beam.style.display = 'none'; return; }
  beam.style.display = '';
  const sy = scrollY, p = pill.getBoundingClientRect(), t = icon.getBoundingClientRect();
  const phone = innerWidth <= 700;
  // the beam leaves the pill's whole flat underside (Scott 12/9: bubble and beam should read as one piece),
  // so the pill looks like the lamp itself rather than a point light hanging under it
  const pw = Math.max(p.width / 2 - p.height * 0.45, 12);
  const cx = t.left + t.width / 2, half = t.width * (phone ? 0.46 : 0.5);   // the floor, under the icon
  const ax = p.left + p.width / 2, ay = p.bottom - 3;
  const fy = t.top + sy + t.height * 0.9, pad = 24;                     // floor in page terms; the apex never moves
  const x0 = Math.min(ax - pw, cx - half) - pad, y0 = ay - pad, w = Math.max(ax + pw, cx + half) - x0 + pad, h = fy - y0 + pad;
  Object.assign(beam.style, { left: `${x0}px`, top: `${y0}px`, width: `${w}px`, height: `${h}px`, transformOrigin: `${ax - x0}px ${ay - y0}px` });
  beam.setAttribute('viewBox', `0 0 ${w} ${h}`);
  beam.querySelector('polygon').setAttribute('points', [[ax - pw - x0, ay - y0], [ax + pw - x0, ay - y0], [cx + half - x0, fy - y0], [cx - half - x0, fy - y0]].map(q => q.map(v => v.toFixed(1)).join(',')).join(' '));
  // cut the beam's shape out of the pill's pulsing glow (gallery.css .top-open::before), 60px down its edges
  const k = 60 / (fy - ay), rel = x => `${(x - p.left).toFixed(1)}px`;
  // (5px inside the beam's edges, so the glow tucks under the beam's soft edge instead of leaving a seam)
  pill.style.setProperty('--bm-l1', rel(ax - pw + 5)); pill.style.setProperty('--bm-r1', rel(ax + pw - 5));
  pill.style.setProperty('--bm-l2', rel(ax - pw + (cx - half - (ax - pw)) * k + 5)); pill.style.setProperty('--bm-r2', rel(ax + pw + (cx + half - (ax + pw)) * k - 5));
  // the pool of light on the floor sits exactly where the beam lands, as wide as the beam's foot
  // (it used to hang from the tile's bottom, under the label: on phones that left a dark gap)
  const tr = tile.getBoundingClientRect(), poolW = half * 2.2, poolH = poolW * 0.2;
  tile.style.setProperty('--pool-l', `${(cx - tr.left - poolW / 2).toFixed(1)}px`);
  tile.style.setProperty('--pool-w', `${poolW.toFixed(1)}px`);
  tile.style.setProperty('--pool-t', `${(fy - sy - tr.top - poolH / 2).toFixed(1)}px`);
  tile.style.setProperty('--pool-h', `${poolH.toFixed(1)}px`);
  beamTile = tile; beamH = fy - ay; beamFY = fy; beamHB = document.querySelector('.top').getBoundingClientRect().bottom;
  followBeam();
}
function followBeam() {
  beamTick = 0;
  if (!beamH) return;
  const sy = Math.max(scrollY, 0), floor = beamFY - sy;                  // where the resume's floor is on screen now
  beam.style.transform = `scaleY(${Math.max(floor - (beamFY - beamH), 1) / beamH})`;
  const room = beamFY - beamHB;                                          // fully faded with ~35% of the way left
  const o = Math.min(1, Math.max(0, 1 - sy / (room * 0.65))).toFixed(3);
  beam.style.opacity = o;
  beamTile?.style.setProperty('--beam-o', o);                           // the floor pool dims with its beam
}
addEventListener('scroll', () => { if (!beamTick) beamTick = requestAnimationFrame(followBeam); }, { passive: true });
addEventListener('resize', placeBeam);
new ResizeObserver(placeBeam).observe(view);
document.fonts?.ready.then(placeBeam);
// breathe with the pill: start the beam's cycle at the pill's current phase
requestAnimationFrame(() => {
  const a = document.querySelector('.top-open')?.getAnimations?.()[0];
  if (a && a.currentTime != null) beam.querySelector('.bm-breathe').style.animationDelay = `${-(a.currentTime % 4000)}ms`;
});

addEventListener('hashchange', render);
render();
}
