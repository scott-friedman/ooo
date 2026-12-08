// Detail-dialog live panels. Each panel starts with a loading state, fetches data
// via live.js, and falls back to a quiet "—" when data is unavailable.
import { API_BASE, SNAPSHOT, getJSON, rtdb, dash, el } from './live.js';
import { track } from './track.js';

const FOOBOS_CONCERTS = 'https://foobos.net/api/public/users/scott/concerts';
const DAY_MS = 24 * 60 * 60 * 1000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const STATUS_LABELS = {
  rdy: 'ready',
  ready: 'ready',
  idle: 'ready',
  ccp: 'cycle complete',
  ccc: 'cleaning',
  cycling: 'cleaning',
  df1: 'drawer almost full',
  df2: 'drawer full',
  dfs: 'drawer full',
  sdf: 'drawer full',
  offline: 'offline',
  unavailable: 'offline',
};

let gen = 0;
let audio = null;
let activeRow = null;
let activeBar = null;

function setLoading(root) {
  root.replaceChildren(el('p', { class: 'dp-loading' }, 'loading…'));
}

function setEmpty(root) {
  root.replaceChildren(el('p', { class: 'dp-empty' }, '—'));
}

function formatStatus(code) {
  if (code == null || code === '') return null;
  const raw = String(code).trim();
  if (!raw) return null;
  return STATUS_LABELS[raw.toLowerCase()] || raw;
}

function parseDayMs(key) {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function finiteNum(v) {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function dayAvgWeight(day) {
  if (!day || typeof day !== 'object') return null;
  if (day.weights && typeof day.weights === 'object') {
    const vals = Object.values(day.weights).filter(w => typeof w === 'number' && Number.isFinite(w) && w > 0);
    if (vals.length) {
      return vals.reduce((a, b) => a + b, 0) / vals.length;
    }
  }
  const avg = finiteNum(day.avgWeight);
  return avg != null && avg > 0 ? avg : null;
}

function formatMonDay(ms) {
  return new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function row(label, value) {
  return el('li', { class: 'dp-row' },
    el('span', { class: 'dp-lbl' }, label),
    el('span', { class: 'dp-val' }, String(dash(value))),
  );
}

// Tot's photos, added on the upload page (upload.html) and served by room-api /tot/photos.
// url / thumb are https links or, in a preview snapshot, data/ paths.
// Shown as a strip of small squares; clicking one opens it big, with prev / next.
function photoUrl(u) {
  if (typeof u !== 'string') return null;
  const url = u.trim();
  if (SNAPSHOT && url.startsWith(SNAPSHOT)) return url;
  if (!url.startsWith('https://')) return null;
  if (!url.includes('dropbox.com')) return url;
  // Dropbox share link -> the image itself
  const raw = url.replace('www.dropbox.com', 'dl.dropboxusercontent.com').replace(/([?&])dl=[01]/, '$1raw=1');
  return /[?&]raw=1(?:&|$)/.test(raw) ? raw : raw + (raw.includes('?') ? '&' : '?') + 'raw=1';
}
async function totPhotos() {
  // room-api /tot/photos: { photos: [{ id, url, thumb, title, addedAt }] }, newest first,
  // metadata already stripped by the upload page
  const data = await getJSON(API_BASE + '/tot/photos');
  const list = Array.isArray(data?.photos) ? data.photos : [];
  return list
    .filter(p => p && typeof p === 'object' && photoUrl(p.url))
    .map(p => ({ full: photoUrl(p.url), thumb: photoUrl(p.thumb) || photoUrl(p.url), title: nonEmpty(p.title) || 'tot' }));
}
let lightbox = null;
function openLightbox(photos, start) {
  closeLightbox();
  let i = start;
  const img = el('img', { class: 'lb-img', alt: '' });
  const count = el('span', { class: 'lb-count' });
  const show = k => {
    i = (k + photos.length) % photos.length;
    img.src = photos[i].full; img.alt = photos[i].title;
    count.textContent = photos.length > 1 ? `${i + 1} / ${photos.length}` : '';
  };
  const box = el('div', { class: 'lb', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Tot photos',
    onClick: e => { if (e.target === box) closeLightbox(); } },
    img,
    el('div', { class: 'lb-bar' },
      photos.length > 1 ? el('button', { type: 'button', onClick: () => show(i - 1) }, '← prev') : null,
      count,
      photos.length > 1 ? el('button', { type: 'button', onClick: () => show(i + 1) }, 'next →') : null,
      el('button', { type: 'button', class: 'lb-close', onClick: closeLightbox }, 'close'),
    ),
  );
  const onKey = e => {
    if (e.key === 'Escape') { e.stopImmediatePropagation(); closeLightbox(); }
    else if (e.key === 'ArrowLeft') { e.stopImmediatePropagation(); show(i - 1); }
    else if (e.key === 'ArrowRight') { e.stopImmediatePropagation(); show(i + 1); }
  };
  addEventListener('keydown', onKey, true);
  document.body.append(box);
  lightbox = { box, onKey };
  show(start);
  box.querySelector('.lb-close').focus();
}
function closeLightbox() {
  if (!lightbox) return;
  removeEventListener('keydown', lightbox.onKey, true);
  lightbox.box.remove();
  lightbox = null;
}
function photoStrip(photos) {
  if (!photos.length) return null;
  return el('ul', { class: 'dp-photos', 'aria-label': 'Photos of Tot' },
    photos.map((p, k) => el('li', null,
      el('button', { type: 'button', class: 'dp-photo', 'aria-label': `Open photo ${k + 1}`, onClick: () => openLightbox(photos, k) },
        el('img', { src: p.thumb, alt: '', loading: 'lazy', decoding: 'async' })),
    )),
  );
}

const totOffline = (root, strip) => root.replaceChildren(...[strip, el('p', { class: 'dp-note' }, 'tot’s toilet is offline. check back later.')].filter(Boolean));

async function renderTot(root, myGen) {
  setLoading(root);
  const [cur, hist, photos] = await Promise.all([
    rtdb('litterrobot/current'),
    rtdb('litterrobot/history', '?orderBy="$key"&limitToLast=14'),
    totPhotos(),
  ]);
  if (myGen !== gen) return;
  const strip = photoStrip(photos);
  const updatedAt = finiteNum(cur?.updatedAt);
  const stale = updatedAt != null && (Date.now() - updatedAt > DAY_MS);
  // offline (no fresh reading in a day, or nothing at all): no stale stats, just say so
  if ((!cur && !hist) || stale || formatStatus(cur?.status) === 'offline') return totOffline(root, strip);

  const todayVisits = finiteNum(cur?.todayVisits);
  const statusLabel = formatStatus(cur?.status);

  const sortedDays = hist && typeof hist === 'object'
    ? Object.keys(hist).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort()
    : [];

  // Visits in the last 7 days from history (anchored on the latest recorded day).
  let visits7d = null;
  if (sortedDays.length) {
    const lastMs = parseDayMs(sortedDays[sortedDays.length - 1]);
    const recent = sortedDays.filter(d => (lastMs - parseDayMs(d)) < 7 * DAY_MS);
    let sum = 0;
    let hasAny = false;
    for (const d of recent) {
      const v = finiteNum(hist[d]?.visits);
      if (v != null) {
        sum += v;
        hasAny = true;
      }
    }
    if (hasAny) visits7d = sum;
  }

  // Daily average weights (skipping days with no recorded weights).
  const weightDays = [];
  for (const d of sortedDays) {
    const avg = dayAvgWeight(hist[d]);
    if (avg != null) weightDays.push({ date: d, ms: parseDayMs(d), avg });
  }

  const rawLastWeight = finiteNum(cur?.lastWeight);
  const lastWeight = (rawLastWeight != null && rawLastWeight > 0)
    ? rawLastWeight
    : (weightDays.length ? weightDays[weightDays.length - 1].avg : null);

  let weightText = null;
  if (lastWeight != null) {
    weightText = `${lastWeight.toFixed(1)} lbs`;
    if (weightDays.length >= 2) {
      const latest = weightDays[weightDays.length - 1];
      let baseline = null;
      let bestDist = Infinity;
      for (let i = 0; i < weightDays.length - 1; i++) {
        const span = (latest.ms - weightDays[i].ms) / DAY_MS;
        const dist = Math.abs(span - 7);
        if (dist < bestDist) {
          bestDist = dist;
          baseline = weightDays[i];
        }
      }
      if (baseline) {
        const spanDays = Math.round((latest.ms - baseline.ms) / DAY_MS);
        const delta = Math.round((latest.avg - baseline.avg) * 10) / 10;
        const deltaStr = delta === 0
          ? '0.0'
          : `${delta > 0 ? '+' : '−'}${Math.abs(delta).toFixed(1)}`;
        const spanLbl = spanDays >= 5 && spanDays <= 9 ? '7d' : `${spanDays}d`;
        weightText += ` (${deltaStr} vs ${spanLbl})`;
      }
    }
  }

  root.replaceChildren(...(strip ? [strip] : []), el('ul', { class: 'dp-rows' },
    row('visits today', todayVisits),
    row('last 7 days', visits7d),
    row('weight', weightText),
    row('status', statusLabel),
  ));
}

function toAudioUrl(entry) {
  let url = entry.url.trim();
  if (entry.type === 'dropbox' || url.includes('dropbox.com') || url.includes('dropboxusercontent.com')) {
    url = url
      .replace('www.dropbox.com', 'dl.dropboxusercontent.com')
      .replace('&dl=0', '&dl=1')
      .replace('?dl=0', '?dl=1');
    if (!/[?&]dl=1(?:&|$)/.test(url)) {
      url += (url.includes('?') ? '&' : '?') + 'dl=1';
    }
  }
  return url;
}

function clearActiveAudioRow() {
  if (activeRow) {
    activeRow.classList.remove('is-playing', 'is-active');
    const btn = activeRow.querySelector('button');
    if (btn) btn.setAttribute('aria-pressed', 'false');
  }
  if (activeBar) activeBar.style.width = '0%';
  activeRow = null;
  activeBar = null;
}

function getAudio() {
  if (!audio) {
    audio = new Audio();
    audio.preload = 'none';
    audio.addEventListener('timeupdate', () => {
      if (activeBar && audio.duration > 0) {
        const pct = Math.min(100, Math.max(0, (audio.currentTime / audio.duration) * 100));
        activeBar.style.width = `${pct}%`;
      }
    });
    audio.addEventListener('play', () => {
      if (activeRow) {
        activeRow.classList.add('is-playing', 'is-active');
        const btn = activeRow.querySelector('button');
        if (btn) btn.setAttribute('aria-pressed', 'true');
      }
    });
    audio.addEventListener('pause', () => {
      if (activeRow) {
        activeRow.classList.remove('is-playing');
        const btn = activeRow.querySelector('button');
        if (btn) btn.setAttribute('aria-pressed', 'false');
      }
    });
    audio.addEventListener('ended', () => {
      clearActiveAudioRow();
    });
  }
  return audio;
}

// play / pause glyph beside each clip; CSS shows the pause bars while the row is playing
const SVGNS = 'http://www.w3.org/2000/svg';
function ppIcon() {
  const svg = document.createElementNS(SVGNS, 'svg');
  svg.setAttribute('viewBox', '0 0 12 12'); svg.setAttribute('class', 'dp-pp'); svg.setAttribute('aria-hidden', 'true');
  const play = document.createElementNS(SVGNS, 'path');
  play.setAttribute('d', 'M3 1.5v9l7.5-4.5z'); play.setAttribute('class', 'dp-pp-play');
  const pause = document.createElementNS(SVGNS, 'path');
  pause.setAttribute('d', 'M2.5 1.5h2.6v9H2.5zM6.9 1.5h2.6v9H6.9z'); pause.setAttribute('class', 'dp-pp-pause');
  svg.append(play, pause);
  return svg;
}

async function renderGuitar(root, myGen) {
  setLoading(root);
  const raw = await rtdb('content/sounds');
  if (myGen !== gen) return;

  const entries = Array.isArray(raw)
    ? raw
    : (raw && typeof raw === 'object' ? Object.values(raw) : []);

  const clips = entries.filter(e =>
    e &&
    typeof e === 'object' &&
    typeof e.url === 'string' &&
    (e.url.trim().startsWith('https://') || (SNAPSHOT && e.url.startsWith(SNAPSHOT))) &&
    (e.type === 'dropbox' || e.type === 'audio')
  );

  if (!clips.length) {
    setEmpty(root);
    return;
  }

  const list = el('ul', { class: 'dp-clips' },
    clips.map(clip => clipRow(toAudioUrl(clip), (clip.title && String(clip.title).trim()) ||
      (clip.artist && String(clip.artist).trim()) || 'untitled')),
  );

  root.replaceChildren(list);
}

// one playable row: play/pause glyph + name + progress bar, sharing the panel's single Audio
function clipRow(src, label) {
      const fill = el('span', { class: 'dp-prog-fill' });
      const prog = el('span', { class: 'dp-prog', 'aria-hidden': 'true' }, fill);
      const btn = el('button', {
        type: 'button',
        class: 'dp-clip-btn',
        'aria-pressed': 'false',
        onClick: () => {
          const a = getAudio();
          if (activeRow === li) {
            if (a.paused) {
              a.play().catch(() => {});
            } else {
              a.pause();
            }
            return;
          }
          a.pause();
          clearActiveAudioRow();
          activeRow = li;
          activeBar = fill;
          li.classList.add('is-active');
          a.src = src;
          try { a.currentTime = 0; } catch {}
          a.play().catch(() => {});
        },
      }, ppIcon(), el('span', { class: 'dp-clip-name' }, label));
      const li = el('li', { class: 'dp-clip' }, btn, prog);
      return li;
}

function nonEmpty(v) {
  return typeof v === 'string' && v.trim() ? v.trim() : null;
}

function safeHttpUrl(v) {
  const s = nonEmpty(v);
  if (s && SNAPSHOT && s.startsWith(SNAPSHOT)) return s; // a file saved with the preview
  return s && /^https?:\/\//i.test(s) ? s : null;
}

function fmtInt(n) {
  return Math.round(n).toLocaleString('en-US');
}

function fmtHours(h) {
  const rounded = h >= 100 ? Math.round(h) : Math.round(h * 10) / 10;
  return `${rounded.toLocaleString('en-US')} h`;
}

function formatLb(lb) {
  const n = finiteNum(lb);
  if (n != null) return String(Math.round(n * 100) / 100);
  if (typeof lb === 'string') return lb.trim().replace(/\.0+$/, '');
  return '';
}

function extractYear(v) {
  if (typeof v === 'number' && Number.isFinite(v)) return String(Math.trunc(v));
  if (typeof v === 'string') {
    const m = v.match(/\b(\d{4})\b/);
    if (m) return m[1];
  }
  return null;
}

function parseIsoDate(iso) {
  if (typeof iso !== 'string') return null;
  const m = iso.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return { y, mo, d };
}

function formatIsoMonDay(iso) {
  const p = parseIsoDate(iso);
  return p ? `${MONTHS[p.mo - 1]} ${p.d}` : (nonEmpty(iso) || '');
}

function formatIsoMonDayYear(iso) {
  const p = parseIsoDate(iso);
  return p ? `${MONTHS[p.mo - 1]} ${p.d} ${p.y}` : (nonEmpty(iso) || '');
}

function formatUpdatedMonDay(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.trim())) {
    return formatIsoMonDay(v.trim());
  }
  const d = typeof v === 'number' ? new Date(v < 1e12 ? v * 1000 : v) : new Date(v);
  if (Number.isNaN(d.getTime())) return null;
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

function section(title, ...children) {
  return el('div', { class: 'dp-sec' },
    el('p', { class: 'dp-hd' }, title),
    ...children,
  );
}

function rankedList(entries, countKey, limit) {
  if (!Array.isArray(entries)) return null;
  const items = [];
  for (const entry of entries) {
    if (items.length >= limit) break;
    const name = nonEmpty(entry?.name);
    if (!name) continue;
    const c = finiteNum(entry?.[countKey]);
    items.push(el('li', { class: 'dp-row' },
      el('span', { class: 'dp-item-name' }, name),
      el('span', { class: 'dp-item-val' }, c != null ? fmtInt(c) : '—'),
    ));
  }
  return items.length ? el('ul', { class: 'dp-rows' }, ...items) : null;
}

function barList(entries, countKey, opts = {}) {
  if (!Array.isArray(entries)) return null;
  const rows = [];
  for (const entry of entries) {
    const yr = entry?.year != null ? String(entry.year).trim() : '';
    const count = finiteNum(entry?.[countKey]);
    if (!yr || count == null) continue;
    if (opts.from && Number(yr) < opts.from) continue;
    rows.push({ yr, count });
  }
  if (!rows.length) return null;
  const max = Math.max(0, ...rows.map(r => r.count));
  if (max <= 0) return null;
  return el('ul', { class: 'dp-bars' },
    rows.map(r => {
      const pct = Math.max(0, Math.min(100, (r.count / max) * 100));
      return el('li', { class: r.yr === opts.partial ? 'dp-bar-row is-partial' : 'dp-bar-row' },
        el('span', { class: 'dp-bar-yr' }, r.yr === opts.partial ? `${r.yr}*` : r.yr),
        el('span', { class: 'dp-bar-track', 'aria-hidden': 'true' },
          el('span', { class: 'dp-bar-fill', style: `width:${pct.toFixed(1)}%` }),
        ),
        el('span', { class: 'dp-bar-n' }, fmtInt(r.count)),
      );
    }),
  );
}

function buildDiscogsLinks(item) {
  const links = [
    el('li', null, el('a', {
      href: 'https://www.discogs.com/user/Friedmannn_/collection',
      target: '_blank',
      rel: 'noopener',
    }, 'collection on discogs')),
  ];
  const itemUrl = safeHttpUrl(item?.discogs);
  if (itemUrl) {
    links.push(el('li', null, el('a', {
      href: itemUrl,
      target: '_blank',
      rel: 'noopener',
    }, 'this pressing on discogs')));
  }
  return el('ul', { class: 'dp-links' }, ...links);
}

async function renderRecords(root, item, myGen) {
  setLoading(root);
  const data = await getJSON(API_BASE + '/records');
  if (myGen !== gen) return;

  const linksEl = buildDiscogsLinks(item);
  const records = Array.isArray(data?.records)
    ? data.records.filter(r => r && typeof r === 'object')
    : [];

  if (!records.length) {
    root.replaceChildren(linksEl);
    return;
  }

  const count = finiteNum(data?.count) ?? records.length;
  const emptyNote = el('p', { class: 'dp-empty', hidden: true }, '—');

  const cards = records.map(r => {
    const artist = nonEmpty(r.artist) || '';
    const title = nonEmpty(r.title) || '';
    const label = nonEmpty(r.label) || '';
    const yearNum = finiteNum(r.year);
    const yearRaw = nonEmpty(r.year);
    const yearStr = yearNum != null && yearNum > 0
      ? String(Math.trunc(yearNum))
      : (yearRaw && yearRaw !== '0' ? yearRaw : '');
    const alt = [artist, title].filter(Boolean).join(' – ');
    const thumbUrl = safeHttpUrl(r.thumb);
    const thumbBox = el('span', { class: 'dp-rec-thumb' },
      thumbUrl ? el('img', { src: thumbUrl, loading: 'lazy', alt }) : null,
    );
    const meta = [
      el('span', { class: 'dp-rec-artist' }, artist || '—'),
      title ? el('span', { class: 'dp-rec-title' }, title) : null,
      yearStr ? el('span', { class: 'dp-rec-year' }, yearStr) : null,
    ];
    const idStr = r.id != null && /^\d+$/.test(String(r.id).trim()) ? String(r.id).trim() : null;
    const node = idStr
      ? el('a', {
          class: 'dp-rec',
          href: `https://www.discogs.com/release/${idStr}`,
          target: '_blank',
          rel: 'noopener',
        }, thumbBox, ...meta)
      : el('div', { class: 'dp-rec' }, thumbBox, ...meta);
    return { node, hay: `${artist} ${title} ${label}`.toLowerCase() };
  });

  const search = el('input', {
    type: 'search',
    class: 'dp-search',
    placeholder: `search ${fmtInt(count)} records`,
    'aria-label': 'search records',
    onInput: e => {
      const q = e.target.value.trim().toLowerCase();
      let shown = 0;
      for (const c of cards) {
        const match = !q || c.hay.includes(q);
        c.node.hidden = !match;
        if (match) shown++;
      }
      emptyNote.hidden = shown > 0;
    },
  });

  const grid = el('div', { class: 'dp-rec-grid' }, cards.map(c => c.node));

  root.replaceChildren(
    search,
    grid,
    emptyNote,
    linksEl,
  );
}

async function renderKef(root, myGen) {
  setLoading(root);
  const data = await getJSON(API_BASE + '/spotify/stats');
  if (myGen !== gen) return;
  if (!data || typeof data !== 'object') {
    setEmpty(root);
    return;
  }

  const nodes = [];
  const np = data.nowPlaying && typeof data.nowPlaying === 'object' ? data.nowPlaying : null;
  const npTitle = nonEmpty(np?.track) || nonEmpty(np?.name);
  const npArtist = nonEmpty(np?.artist);
  if (npTitle) {
    nodes.push(el('p', { class: 'dp-note' }, `now playing: ${npTitle}${npArtist ? ` — ${npArtist}` : ''}`));
  }

  const monthHours = finiteNum(data.month?.hours);
  const allTimePlays = finiteNum(data.allTime?.plays);
  const allTimeHours = finiteNum(data.allTime?.hours);
  const allTimeSince = extractYear(data.allTime?.since);
  const skipAllTime = allTimePlays === 0;

  const summary = [];
  if (monthHours != null) {
    summary.push(row('this month', fmtHours(monthHours)));
  } else if (data.month && typeof data.month === 'object') {
    summary.push(row('this month', null));
  }
  if (!skipAllTime && (allTimePlays != null || allTimeHours != null)) {
    const parts = [];
    if (allTimePlays != null) parts.push(`${fmtInt(allTimePlays)} ${Math.round(allTimePlays) === 1 ? 'play' : 'plays'}`);
    if (allTimeHours != null) parts.push(fmtHours(allTimeHours));
    let val = parts.join(' · ');
    if (allTimeSince) val = val ? `${val} since ${allTimeSince}` : `since ${allTimeSince}`;
    summary.push(row('all time', val));
  }
  if (summary.length) {
    nodes.push(el('ul', { class: 'dp-rows' }, ...summary));
  }

  const topMonth = rankedList(data.month?.topArtists, 'plays', 5);
  if (topMonth) nodes.push(section('top artists this month', topMonth));

  if (!skipAllTime) {
    const topAll = rankedList(data.allTime?.topArtists, 'plays', 10);
    if (topAll) nodes.push(section('top artists all time', topAll));
  }

  if (Array.isArray(data.recent)) {
    const recentItems = [];
    for (const r of data.recent) {
      if (recentItems.length >= 5) break;
      const track = nonEmpty(r?.track) || nonEmpty(r?.name);
      const artist = nonEmpty(r?.artist);
      if (!track && !artist) continue;
      const text = track && artist ? `${track} — ${artist}` : (track || artist);
      recentItems.push(el('li', { class: 'dp-recent-item' }, text));
    }
    if (recentItems.length) {
      nodes.push(section('recently played', el('ul', { class: 'dp-recent' }, ...recentItems)));
    }
  }

  if (!skipAllTime) {
    // Scott 12/8: say what the bars count, start at 2019 (little Spotify before that), and mark 2026
    // as partial: the full history export runs to Apr 4 2026, and live plays are only kept since Dec 7.
    const bars = barList(data.perYear, 'plays', { from: 2019, partial: '2026' });
    if (bars) nodes.push(section('songs played per year on spotify', bars,
      el('p', { class: 'dp-note' }, '* 2026 is missing april to early december for now.')));
  }

  if (!nodes.length) {
    setEmpty(root);
    return;
  }
  root.replaceChildren(...nodes);
}

// Hevy titles carry plan scaffolding ("Mon Dec 7 — A2 BENCH DAY (40-55 min)").
// Keep the day name only, lowercase to match the site.
function cleanWorkoutTitle(t) {
  const s = nonEmpty(t);
  if (!s) return null;
  return s
    .replace(/^[A-Za-z]{3} [A-Za-z]{3} \d{1,2}\s*[—–-]\s*/, '')
    .replace(/\s*\([^)]*min\)\s*$/i, '')
    .trim()
    .toLowerCase() || null;
}

// the major lifts, in order, by their Hevy names (room-api /lifting maxes[].lift), with how the panel names them
// and Scott's goal in lb for each bar (Scott 12/8: best set rounded up to the next plate step, 135/225/315/405).
const MAJOR_LIFTS = [
  ['bench press (barbell)', 'bench press'],
  ['squat (barbell)', 'squat'],
  ['deadlift (barbell)', 'deadlift'],
  ['overhead press (barbell)', 'overhead press'],
];
const LIFT_GOALS = {
  'bench press (barbell)': 225,
  'squat (barbell)': 315,
  'deadlift (barbell)': 315,
  'overhead press (barbell)': 135,
};
async function renderLifting(root, myGen) {
  setLoading(root);
  const data = await getJSON(API_BASE + '/lifting');
  if (myGen !== gen) return;
  if (!data || typeof data !== 'object') {
    setEmpty(root);
    return;
  }

  const yearCount = finiteNum(data.year);
  const totalCount = finiteNum(data.total);
  const workouts = Array.isArray(data.workouts)
    ? data.workouts.filter(w => w && typeof w === 'object').slice(0, 12)
    : [];

  if (yearCount == null && totalCount == null && !workouts.length) {
    setEmpty(root);
    return;
  }

  const nodes = [
    el('ul', { class: 'dp-rows' },
      row('this year', yearCount != null ? `${fmtInt(yearCount)} ${Math.round(yearCount) === 1 ? 'workout' : 'workouts'}` : null),
      row('logged', totalCount != null ? fmtInt(totalCount) : null),
    ),
  ];

  // best set ever on the major lifts (room-api /lifting -> maxes: [{ lift, lb, reps, date }]),
  // each with a bar toward Scott's goal for it (LIFT_GOALS; a lift with no goal shows no bar)
  // only the four major lifts, in a fixed order
  const byLift = new Map((Array.isArray(data.maxes) ? data.maxes : [])
    .filter(m => m && nonEmpty(m.lift) && finiteNum(m.lb) != null).map(m => [m.lift.trim().toLowerCase(), m]));
  const maxes = MAJOR_LIFTS.filter(([k]) => byLift.has(k)).map(([k, name]) => ({ ...byLift.get(k), key: k, name }));
  if (maxes.length) {
    nodes.push(section('max lifts', el('ul', { class: 'dp-max' }, ...maxes.map(m => {
      const lb = finiteNum(m.lb), goal = LIFT_GOALS[m.key];
      return el('li', { class: 'dp-max-row' },
        el('span', { class: 'dp-max-lift' }, m.name),
        el('span', { class: 'dp-max-val' }, `${formatLb(lb)} lb`),   // weight only, no reps (Scott 12/8)
        goal ? el('span', { class: 'dp-max-bar', role: 'img', 'aria-label': `${Math.round(Math.min(1, lb / goal) * 100)}% of a ${goal} lb goal` },
          el('i', { style: `width:${Math.min(100, lb / goal * 100).toFixed(1)}%` })) : null,
        goal ? el('span', { class: 'dp-max-goal' }, lb >= goal ? 'goal hit' : `goal ${formatLb(goal)}`) : null,
      );
    }))));
  }

  if (workouts.length) {
    const items = workouts.map(w => {
      const dateStr = formatIsoMonDay(w.date) || '—';
      const titleStr = cleanWorkoutTitle(w.title) || '—';
      const isPr = w.pr === true;
      const hd = el('div', { class: 'dp-wo-hd' },
        el('span', { class: 'dp-wo-date' }, dateStr),
        el('span', { class: 'dp-wo-title' }, titleStr),
        isPr ? el('span', { class: 'dp-tag' }, 'PR') : null,
      );
      let prList = null;
      if (isPr && Array.isArray(w.prSets)) {
        const lines = [];
        for (const s of w.prSets) {
          if (!s || typeof s !== 'object') continue;
          const lift = nonEmpty(s.lift) || '';
          const lb = formatLb(s.lb);
          const setPart = lb ? `${lb} lb` : '';   // weight only, no reps (Scott 12/8)
          const text = [lift, setPart].filter(Boolean).join(' ');
          if (text) lines.push(el('li', { class: 'dp-pr' }, text));
        }
        if (lines.length) prList = el('ul', { class: 'dp-prs' }, ...lines);
      }
      return el('li', { class: 'dp-wo' }, hd, prList);
    });
    nodes.push(section('latest workouts', el('ul', { class: 'dp-workouts' }, ...items)));
  }

  root.replaceChildren(...nodes);
}

// Model 3. /tesla/stats (TeslaMate via room-api, refreshed every few minutes) gives:
//   odometer_mi, mi_month, drives_month, wh_per_mi_month, wh_per_mi_lifetime, updatedAt
//   battery_level (%, -1 unknown), charging (1/0), charger_power_kw
//   cost: { since, through, kwh, miles, elecUsd, gasUsd, savedUsd, gallons, mpg,
//           avgElecPerKwh, avgGasPerGallon, pricesThrough, source, areas? } or null
//     regions: [{ region, since, through, kwh, miles, elecUsd, gasUsd, avgElecPerKwh, avgGasPerGallon }]
//     pricesThrough: { electricity, gas } ('YYYY-MM'); superchargeShare / superchargePerKwh optional
// The server does the cost math; this only lays it out. A missing part drops its row.
const fmtUsd = n => '$' + Math.round(n).toLocaleString('en-US');
const fmtMonthYr = m => {
  const [y, mo] = String(m || '').split('-').map(Number);
  return y && mo ? new Date(y, mo - 1, 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : '';
};
function chargeLine(d) {
  const pct = finiteNum(d.battery_level), kw = finiteNum(d.charger_power_kw);
  if (pct == null || pct < 0) return null;
  if (Number(d.charging) === 1) return `${Math.round(pct)}% · charging${kw != null && kw > 0 ? ` at ${kw >= 10 ? Math.round(kw) : +kw.toFixed(1)} kW` : ''}`;
  return `${Math.round(pct)}%`;
}
// cost.superchargeShare (0–1) and cost.superchargePerKwh ($) when the server blends in
// Supercharger rates; without them the note says every charge was priced at home rates.
function superchargeNote(c) {
  const share = finiteNum(c.superchargeShare), rate = finiteNum(c.superchargePerKwh);
  if (share == null || share <= 0) return 'It assumes every charge was at home rates, so Supercharger stops cost more than shown.';
  return `It assumes ${Math.round(share * 100)}% of the energy came from Superchargers${rate != null ? ` at about $${rate.toFixed(2)}/kWh` : ', which cost more than home'} and the rest from home at the residential price.`;
}
const REGION_NAME = { massachusetts: 'Massachusetts', colorado: 'Colorado' };
const regionName = r => REGION_NAME[String(r || '').toLowerCase()] || nonEmpty(r) || '';
function costInfo(c) {
  const regions = Array.isArray(c.regions) ? c.regions.filter(r => r && r.region) : [];
  const pt = c.pricesThrough;
  const through = pt && typeof pt === 'object'
    ? [pt.electricity && `electricity through ${fmtMonthYr(pt.electricity)}`, pt.gas && `gas through ${fmtMonthYr(pt.gas)}`].filter(Boolean).join(', ')
    : (pt ? `through ${fmtMonthYr(pt)}` : '');
  const mpg = finiteNum(c.mpg);
  const where = regions.length > 1
    ? `Charging is priced at the average residential electricity price for that month where the car was: ${regions.map(r => `${regionName(r.region)}${r.since || r.through ? ` (${fmtMonthYr(r.since)} – ${(r.through !== c.through && fmtMonthYr(r.through)) || 'now'})` : ''}`).join(', then ')} (EIA). `
    : `Each month’s kWh is priced at that month’s average residential electricity price${regions.length ? ` in ${regionName(regions[0].region)}` : ''}. `;
  return [
    'Energy is what the car drew from the wall while charging (TeslaMate), charging losses included. ',
    where,
    `The gas figure prices the same miles in a ${mpg != null ? `${fmtInt(mpg)} mpg` : 'comparable'} gas car at that month’s local average price for regular (BLS). `,
    `The newest months use the latest published price${through ? ` (${through})` : ''}. `,
    superchargeNote(c),
  ].join('');
}
// one small line per area under the totals
function regionLines(c) {
  const regions = Array.isArray(c.regions) ? c.regions.filter(r => r && r.region) : [];
  if (regions.length < 2) return null;
  return el('ul', { class: 'dp-regions' }, regions.map(r => {
    const kwh = finiteNum(r.kwh), e = finiteNum(r.avgElecPerKwh), g = finiteNum(r.avgGasPerGallon);
    return el('li', null, [
      regionName(r.region).toLowerCase(),
      kwh != null ? `${fmtInt(kwh)} kWh${e != null ? ` at $${e.toFixed(2)}` : ''}` : null,
      g != null ? `gas $${g.toFixed(2)}/gal` : null,
    ].filter(Boolean).join(' · '));
  }));
}

async function renderTesla(root, myGen) {
  setLoading(root);
  const data = await getJSON(API_BASE + '/tesla/stats');
  if (myGen !== gen) return;
  if (!data || typeof data !== 'object') { setEmpty(root); return; }

  const odo = finiteNum(data.odometer_mi);
  const miMonth = finiteNum(data.mi_month);
  const whMonth = finiteNum(data.wh_per_mi_month);
  const whLife = finiteNum(data.wh_per_mi_lifetime);
  const drivesMonth = finiteNum(data.drives_month);
  const battery = chargeLine(data);
  const c = data.cost && typeof data.cost === 'object' ? data.cost : null;
  const kwh = c ? finiteNum(c.kwh) : null;

  if ([odo, miMonth, whMonth, whLife, drivesMonth, battery, kwh].every(v => v == null)) { setEmpty(root); return; }

  const monthParts = [];
  if (miMonth != null) monthParts.push(`${fmtInt(miMonth)} mi`);
  if (drivesMonth != null) monthParts.push(`${fmtInt(drivesMonth)} ${Math.round(drivesMonth) === 1 ? 'drive' : 'drives'}`);
  const effParts = [];
  if (whMonth != null) effParts.push(`${fmtInt(whMonth)} Wh/mi this month`);
  if (whLife != null) effParts.push(`${fmtInt(whLife)} Wh/mi lifetime`);

  const nodes = [
    el('ul', { class: 'dp-rows' },
      battery ? row('battery', battery) : null,
      row('odometer', odo != null ? `${fmtInt(odo)} mi` : null),
      row('this month', monthParts.length ? monthParts.join(' · ') : null),
      row('efficiency', effParts.length ? effParts.join(' · ') : null),
      kwh != null ? row('energy used', `${fmtInt(kwh)} kWh${c.since ? ` since ${fmtMonthYr(c.since)}` : ''}`) : null,
    ),
  ];

  const elecUsd = c ? finiteNum(c.elecUsd) : null, gasUsd = c ? finiteNum(c.gasUsd) : null;
  if (elecUsd != null && gasUsd != null) {
    const saved = finiteNum(c.savedUsd) ?? gasUsd - elecUsd;
    const miles = finiteNum(c.miles), gallons = finiteNum(c.gallons), mpg = finiteNum(c.mpg);
    const info = el('p', { class: 'dp-info', id: 'dp-ev-info', hidden: true }, costInfo(c));
    const btn = el('button', {
      type: 'button', class: 'dp-info-btn', 'aria-expanded': 'false', 'aria-controls': 'dp-ev-info', 'aria-label': 'How this is calculated',
      onClick: () => { info.hidden = !info.hidden; btn.setAttribute('aria-expanded', String(!info.hidden)); },
    }, 'i');
    nodes.push(el('section', { class: 'dp-sec' },
      el('p', { class: 'dp-hd dp-hd-row' }, `electric vs gas${miles != null ? `, same ${fmtInt(miles)} mi` : ''}`, btn),
      el('ul', { class: 'dp-rows' },
        row('electricity', `${fmtUsd(elecUsd)}${kwh != null ? ` · ${fmtInt(kwh)} kWh` : ''}`),
        row(`gas${mpg != null ? `, ${fmtInt(mpg)} mpg` : ''}`, `${fmtUsd(gasUsd)}${gallons != null ? ` · ${fmtInt(gallons)} gal` : ''}`),
        row(saved >= 0 ? 'saved' : 'extra', fmtUsd(Math.abs(saved))),
      ),
      regionLines(c),
      info,
    ));
  }

  const updated = formatUpdatedMonDay(data.updatedAt);
  if (updated) nodes.push(el('p', { class: 'dp-updated' }, `updated ${updated}`));
  root.replaceChildren(...nodes);
}

function formatShow(s) {
  if (!s || typeof s !== 'object') return null;
  const artist = nonEmpty(s.artist);
  const place = [nonEmpty(s.venue), nonEmpty(s.city)].filter(Boolean).join(', ');
  const dateStr = formatIsoMonDayYear(s.date);
  const parts = [artist, place, dateStr].filter(Boolean);
  return parts.length ? parts.join(' · ') : null;
}

// Concerts, from foobos (/api/public/users/scott/concerts). Recent and upcoming first, all-time
// stats folded underneath. Fields: total, firstYear, phish, perYear, topArtists, topVenues,
// last, next, upcoming (count), and the lists recent: [{ date, artist, venue, city }]
// (newest first) and upcomingShows: [{ date, artist, venue, city }] (soonest first).
// Without the lists it falls back to last / next.
// a show's foobos event page: the endpoint's url when it's a foobos one, else built from its event id
function showUrl(x) {
  if (typeof x?.url === 'string' && /^https:\/\/(www\.)?foobos\.net\//.test(x.url)) return x.url;
  const id = nonEmpty(x?.id) || nonEmpty(x?.eventId);
  return id && /^[\w-]{4,64}$/.test(id) ? `https://foobos.net/e/?id=${encodeURIComponent(id)}` : null;
}
function showList(shows, { weekday } = {}) {
  const items = shows.filter(x => x && typeof x === 'object' && (nonEmpty(x.artist) || nonEmpty(x.venue))).map(x => {
    const d = typeof x.date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(x.date) ? new Date(x.date.slice(0, 10) + 'T12:00:00') : null;
    const when = d ? d.toLocaleDateString('en-US', { ...(weekday && { weekday: 'short' }), month: 'short', day: 'numeric' }).toLowerCase().replace(',', '')
      + (d.getFullYear() !== new Date().getFullYear() && !weekday ? ` ’${String(d.getFullYear()).slice(2)}` : '') : '';
    const city = nonEmpty(x.city)?.replace(/,\s*[A-Z]{2}$/, '') || null; // "Denver, CO" -> "Denver"
    const place = [nonEmpty(x.venue), city].filter(Boolean).join(', ');
    const what = [el('span', { class: 'dp-show-artist' }, nonEmpty(x.artist) || place), place && nonEmpty(x.artist) ? el('span', { class: 'dp-show-venue' }, place) : null];
    const href = showUrl(x);
    return el('li', { class: 'dp-show' },
      el('span', { class: 'dp-show-date' }, when),
      href ? el('a', { class: 'dp-show-what dp-show-link', href, target: '_blank', rel: 'noopener' }, ...what) : el('span', { class: 'dp-show-what' }, ...what),
    );
  });
  return items.length ? el('ul', { class: 'dp-shows' }, ...items) : null;
}

// Denver and the Front Range, as foobos's denver guide covers it
const FRONT_RANGE = new Set(['denver', 'boulder', 'morrison', 'englewood', 'aurora', 'lakewood', 'golden', 'fort collins',
  'greenwood village', 'broomfield', 'littleton', 'loveland', 'colorado springs', 'commerce city', 'westminster', 'arvada',
  'wheat ridge', 'longmont', 'louisville', 'lafayette', 'nederland', 'lyons', 'evergreen', 'castle rock', 'parker',
  'centennial', 'thornton', 'englewood', 'glendale', 'edgewater', 'superior', 'erie', 'brighton', 'northglenn']);
function isDenverShow(x) {
  const m = String(x?.market || x?.region || '').toLowerCase();
  if (m) return m === 'denver';
  const c = String(x?.city || '').toLowerCase().replace(/,?\s*(co|colorado)\.?$/, '').trim();
  return FRONT_RANGE.has(c) || /,\s*(co|colorado)\b/i.test(String(x?.city || ''));
}

async function renderConcerts(root, myGen) {
  root.classList.add('dp-cc');
  setLoading(root);
  const data = await getJSON(FOOBOS_CONCERTS);
  if (myGen !== gen) return;

  const foobosLink = el('ul', { class: 'dp-links dp-foot-links' },
    el('li', null, el('a', { href: 'https://foobos.net', target: '_blank', rel: 'noopener' }, 'concerts on foobos')),
  );
  if (!data || typeof data !== 'object') {
    root.replaceChildren(el('p', { class: 'dp-empty' }, '—'), foobosLink);
    return;
  }

  const nodes = [];
  // coming up: Denver-area shows only (old Boston saves stay off the list)
  const upcoming = (Array.isArray(data.upcomingShows) && data.upcomingShows.length ? data.upcomingShows : (data.next ? [data.next] : [])).filter(isDenverShow);
  const recent = Array.isArray(data.recent) && data.recent.length ? data.recent : (data.last ? [data.last] : []);
  const up = showList(upcoming.slice(0, 6), { weekday: true });
  if (up) nodes.push(el('div', { class: 'dp-sec dp-sec-first' }, el('p', { class: 'dp-hd' }, 'coming up'), up));
  const rec = showList(recent.slice(0, 6));
  if (rec) nodes.push(el('div', { class: up ? 'dp-sec' : 'dp-sec dp-sec-first' }, el('p', { class: 'dp-hd' }, 'recently'), rec));

  // one line of totals: this year, all time
  const total = finiteNum(data.total), firstYear = extractYear(data.firstYear);
  const yr = new Date().getFullYear();
  const thisYear = finiteNum(data.thisYear) ?? (Array.isArray(data.perYear) ? finiteNum(data.perYear.find(e => String(e?.year).trim() === String(yr))?.shows) : null);
  const tally = [
    thisYear != null ? [`${fmtInt(thisYear)}`, `in ${yr}`] : null,
    total != null ? [fmtInt(total), firstYear ? `since ${firstYear}` : 'all time'] : null,
  ].filter(Boolean);
  if (tally.length) nodes.push(el('ul', { class: 'dp-tally' }, ...tally.map(([n, l]) => el('li', null, el('span', { class: 'dp-tally-n' }, n), el('span', { class: 'dp-tally-l' }, l)))));

  // all-time detail, folded away
  const all = [];
  const topArtists = rankedList(data.topArtists, 'shows', 5);
  if (topArtists) all.push(section('most seen', topArtists));
  const topVenues = rankedList(data.topVenues, 'shows', 5);
  if (topVenues) all.push(section('most visited rooms', topVenues));
  const bars = barList(data.perYear, 'shows');
  if (bars) all.push(section('shows per year', bars));
  if (all.length) nodes.push(el('details', { class: 'dp-more' }, el('summary', null, 'all time'), ...all));

  if (!nodes.length) nodes.push(el('p', { class: 'dp-empty' }, '—'));
  nodes.push(foobosLink);
  root.replaceChildren(...nodes);
}

function renderAbout(root) {
  root.classList.add('pg');
  const bio = el('p', { class: 'pg-lede' },
    'Scott Friedman lives in Denver. Born and raised around Boston, he spends his nights at concerts and his mornings on long runs. He plays guitar and bass, once finished a half Ironman, and shares the place with a black cat named Tot.',
  );
  const job = (role, org, when) => el('li', { class: 'pg-job' },
    el('span', { class: 'pg-role' }, role, el('span', { class: 'pg-org' }, org)),
    el('span', { class: 'pg-when' }, when),
  );
  const resume = el('ul', { class: 'pg-list' },
    job('Founder', 'foobos', '2026 – now'),
    job('Supply Execution Manager', 'The LEGO Group', '2023 – 2026'),
    job('Delivery and Sales Operations', 'Tesla', '2016 – 2023'),
    job('BA, Philosophy and Economics', 'UMass Amherst', '2016'),
  );
  root.replaceChildren(
    bio,
    el('p', { class: 'pg-open' }, 'He’s open to work. ', el('a', { href: 'mailto:scott@foobos.net' }, 'Get in touch.')),
    el('section', { class: 'pg-sec' }, el('h3', { class: 'pg-hd' }, 'work'), resume),
  );
}

// foobos and Barry's Birds live elsewhere. The item's line says what they are; the panel is the way there.
// notes: [[label, [line, ...]], ...] — plain context under the links, set like a colophon:
// a small caps label, then short lines. A line is a string, or [text, href] for a credit link.
const noteLine = l => Array.isArray(l)
  ? el('li', null, ...l.map(p => Array.isArray(p) && typeof p[0] === 'string' && typeof p[1] === 'string' ? el('a', { href: p[1], target: '_blank', rel: 'noopener' }, p[0]) : p))
  : el('li', null, l);
// the resume's play cards: a still of each animation, a play badge, its name; clicking plays it on the left (showcase.js)
const toolCards = (hd, tools) => el('div', { class: 'rs-tools-row' }, el('span', { class: 'rs-tools-hd' }, hd),
  el('ul', { class: 'rs-tools' }, ...tools.map(([id, label]) => el('li', null,
    el('button', { type: 'button', 'data-sc': id, 'aria-pressed': 'false', onClick: () => document.dispatchEvent(new CustomEvent('showcase', { detail: id })) },
      el('span', { class: 'rs-thumb' }, el('img', { src: `showcases/thumbs/${THUMBS[id] || id + '-thumb2'}.webp`, alt: '', loading: 'lazy', decoding: 'async' }), el('i', { class: 'rs-play', 'aria-hidden': 'true' })),
      el('span', { class: 'rs-name' }, label))))));
const THUMBS = { foobos: 'foobos-thumb', trip: 'trip-thumb' };
function renderOut(root, { links, notes = [] }) {
  root.replaceChildren(
    el('ul', { class: 'pg-out' }, links.map(([label, href, note]) => el('li', null,
      el('a', { class: 'pg-out-link', href, target: '_blank', rel: 'noopener' }, label, el('span', { class: 'pg-host' }, '↗')),
      note ? el('p', null, note) : null,
    ))),
    ...notes.map(([label, lines]) => el('section', { class: 'pg-notes' },
      el('span', { class: 'pg-hd' }, label), el('ul', null, ...lines.map(noteLine)))),
  );
}
// foobos and the trip planner keep their animations behind a "see how it works" button (Scott 12/8);
// the frame only loads once it's opened, and the same button closes it
const howItWorks = (li, src, title, h) => {
  if (!li) return;
  const btn = el('button', { type: 'button', class: 'pg-how', 'aria-expanded': 'false' }, el('i', { class: 'rs-play', 'aria-hidden': 'true' }), el('span', null, 'see how it works'));
  let box = null;
  btn.addEventListener('click', () => {
    const open = !box;
    if (open) { track('demo_opened', { demo: title }); box = el('div', { class: 'pg-embed-fit' }, el('iframe', { class: 'pg-embed', src, title, style: `height:${h}px` })); btn.after(box); fitEmbed(box, h); }
    else { embedFit?.disconnect(); box.remove(); box = null; }
    btn.setAttribute('aria-expanded', String(open)); btn.lastChild.textContent = open ? 'hide' : 'see how it works';
  });
  li.append(btn);
};
const renderFoobos = root => {
  renderOut(root, {
    links: [
      ['foobos.net', 'https://foobos.net'],
      ['foobos on the App Store', 'https://apps.apple.com/us/search?term=foobos'],
    ],
  });
  howItWorks(root.querySelector('.pg-out li'), 'showcases/foobos.html', 'how foobos works', 500);
};
const renderDenver = root => {
  renderOut(root, { links: [['denver trip recap', 'https://scottfriedman.ooo/f9133b6c473308ba8bc06d9a801b8785', 'i made a road trip tool so friends and family could follow along. click to check it out.']] });
  howItWorks(root.querySelector('.pg-out li'), 'showcases/trip.html', 'how the denver trip planner worked', 540);
};
// computer: the animation scales down so all of it, scrubber and pause included, fits on screen
// under the recap link without scrolling (same idea as the resume's tools, showcase.js)
const EMBED_W = 420;
let embedFit = null;
function fitEmbed(box, EMBED_H = 540) {
  embedFit?.disconnect();
  const f = box.firstElementChild;
  const fit = () => {
    if (!box.isConnected) { embedFit?.disconnect(); return; }
    const scroller = box.closest('.d-info');
    if (matchMedia('(max-width:700px)').matches || !scroller) { box.style.height = ''; f.style.cssText = ''; return; }
    const top = box.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
    const room = scroller.clientHeight - top - 20, w = Math.min(EMBED_W, box.parentElement.clientWidth);
    const sc = Math.max(.55, Math.min(1, room / EMBED_H));
    box.style.height = `${Math.round(EMBED_H * sc)}px`; box.style.width = `${w}px`;
    f.style.cssText = `width:${w / sc}px;max-width:none;height:${EMBED_H}px;margin:0;transform:scale(${sc.toFixed(4)});transform-origin:0 0`;
  };
  embedFit = new ResizeObserver(fit);
  requestAnimationFrame(() => { const sc = box.closest('.d-info'); if (sc) embedFit.observe(sc); fit(); });
}
// the 3D room that was scottfriedman.ooo until the gallery took over, kept at a legacy address.
// 93.scottfriedman.ooo serves it (confirmed live 12/8); set false to hide the link.
const OLD_SITE_LIVE = true;
const renderBoston = root => renderOut(root, {
  links: OLD_SITE_LIVE ? [['the old 3d site', 'https://93.scottfriedman.ooo']] : [],
});
// Built on Twarner491's AvianVisitors (CC BY-NC-SA 4.0): credited in one plain line.
const AV = 'https://github.com/Twarner491/AvianVisitors';
// The birds worker records the newest full day's song each night, overwriting one file:
// GET /api/day-song.json -> { date: 'YYYY-MM-DD', seconds, url: '/api/day-song?d=…' } (WAV, CORS *).
// When it answers, a play row like the guitar songs goes in above the '#play' link; a 404 hides it.
const AVIAN_API = 'https://avian-worker.s-friedman.workers.dev';
async function birdSongRow(root, myGen) {
  const link = root.querySelector('a[href$="#play"]'); if (!link) return;
  let j; try { const r = await fetch(`${AVIAN_API}/api/day-song.json`, { cache: 'no-cache' }); if (!r.ok) return; j = await r.json(); } catch { return; }
  if (myGen !== gen || typeof j?.url !== 'string' || !link.isConnected) return;
  const src = /^https:\/\//.test(j.url) ? j.url : AVIAN_API + j.url;
  const wd = j.date ? new Date(j.date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase() : 'the latest day';
  const sec = finiteNum(j.seconds), len = sec ? ` · ${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}` : '';
  link.before(el('ul', { class: 'dp-clips pg-song' }, clipRow(src, `${wd}’s song${len}`)));
}
const renderBirdsOut = root => renderOut(root, {
  links: [['today’s birds', 'https://indianridgeroad.com/birds/']],
  notes: [
    // #play opens the birds site's play tab (songs are composed live, so they can't play in here); birdSongRow adds the latest one above it
    ['listen', [[['▸ play the latest day’s song', 'https://indianridgeroad.com/birds/#play']]]],
    // Scott 12/8: simplify. the credit stays, as one line (CC BY-NC-SA asks for attribution and a note that it was changed)
    ['credit', [['adapted from ', ['avianvisitors', AV], ' by ', ['twarner491', 'https://github.com/Twarner491'], ' (', ['cc by-nc-sa 4.0', 'https://creativecommons.org/licenses/by-nc-sa/4.0/'], ').']]],
  ],
});

// Resume, as on Scott's 2026 resume (no address or phone on the site).
function renderResume(root) {
  root.classList.add('rs');
  // each company gets its spinning 3D mark (icons/<mark>-mark.webp, tools/marks/); href links the company
  // a mark given as a file name is a picture of its own: '-spin.webp' is an 8-frame turn (the foobos mascot),
  // any other file a still. Each sets its size inline, so a cached older stylesheet can't stretch it
  const markEl = m => {
    const file = m.includes('.'), spin8 = file && m.endsWith('-spin.webp');
    const style = !file ? `background-image:url(icons/${m}-mark.webp)`
      : spin8 ? `background-image:url(icons/${m});background-size:224px 28px`
      : `background-image:url(icons/${m});background-size:contain;background-position:center;animation:none`;
    return el('span', { class: spin8 ? 'mark3d spin8' : file ? 'mark3d still' : 'mark3d', 'aria-hidden': 'true', style });
  };
  const job = (role, org, when, bullets = [], mark = null, href = null) => el('li', { class: 'pg-job' },
    el('span', { class: 'pg-role' }, role, el('span', { class: 'pg-org' },
      href ? el('a', { href, target: '_blank', rel: 'noopener', class: 'rs-co' }, org, mark ? markEl(mark) : null) : org,
      !href && mark ? markEl(mark) : null)),
    el('span', { class: 'pg-when' }, when),
    bullets.length ? el('ul', null, ...bullets.map(b => el('li', null, b))) : null,
  );
  root.replaceChildren(
    el('p', { class: 'rs-mail' }, el('span', { class: 'rs-loc' }, 'Denver, Colorado'), el('a', { href: 'mailto:scott@foobos.net' }, 'scott@foobos.net'), el('span', { class: 'rs-open' }, 'open to work')),
    el('p', { class: 'rs-bio' }, 'I am an operations guy who likes building my own tools, reducing manual friction and making people happy. I spent seven years running delivery and sales operations at Tesla through its biggest growth years in Massachusetts, then three years running retail order flow at the LEGO Group. There, I built Excel tools and processes to turn manual work into one-click steps. Lately, I\'ve been building foobos, a live music guide to help plan your nights out. Based in Denver, Colorado and open to work locally, or remote.'),
    el('span', { class: 'pg-hd' }, 'experience'),
    el('ul', { class: 'pg-list' },
      (() => {
        // the tools built at LEGO open as animated one-pagers on the left (showcase.js)
        const li = job('Supply Execution Manager', 'The LEGO Group', '2023 – 2026', [
          'ran order flow for north american retail accounts: launch orders, quotes, fill rates and deliveries.',
          'reached 100% fulfillment on locked-volume campaigns.',
          'built a library of excel tools on live order data that turned manual reconciliation, upload building and customer reporting into one-click steps.',
          'cut manual checks down to flagged exceptions and planned new-item orders to land by release day, with shortages and overages shown up front.',
        ], 'lego');
        const tools = [['match', 'reservations vs. real orders'], ['launch', 'new-item order scheduler'], ['upload', 'order forms to one upload file'], ['emails', 'weekly customer update emails']];
        // preview cards (Scott picked option B): a still of each tool, a play badge, its name
        li.append(toolCards('try the tools', tools));
        return li;
      })(),
      job('Delivery and Sales Operations', 'Tesla', '2016 – 2023', [
        'opened the norwell, ma delivery center: built its delivery processes from scratch, onboarded and trained the new team, and kept delivery yield above 99% and customer satisfaction above 91%.',
        'grew with tesla in massachusetts, from about 900 teslas registered in the state at the start of 2016 to more than 15,000 new ones delivered there in 2023 alone.',
        'launched solo test drives, with no employee in the car: test drive volume doubled and satisfaction stayed above 90%.',
        'ran vehicle delivery across territories, coordinating sales, service, body shops and detailing.',
      ], 'tesla'),
    ),
    // foobos sits on its own, under the jobs (Scott: "a separate section ... for something i built")
    el('span', { class: 'pg-hd' }, 'something i built'),
    el('ul', { class: 'pg-list' },
      // no demos here (Scott 12/8): foobos and the trip planner play only behind their panels' "see how it works" buttons
      job('Founder', 'foobos', '2026 – now', ['a live music and comedy guide for boston, denver, san francisco, nashville and new york, built and run solo.'], 'fooboss-clay-spin.webp', 'https://foobos.net')),
    el('span', { class: 'pg-hd' }, 'education'),
    el('ul', { class: 'pg-list' }, job('BA, Philosophy and Economics', 'UMass Amherst', '2016')),
  );
}

function renderContact(root, myGen) {
  root.classList.add('pg');
  const intro = el('p', { class: 'pg-lede' }, 'Say hello, talk about a role, ask about a project, or tell Scott about a show he should see.');
  const mail = el('p', { class: 'pg-mail' },
    el('span', { class: 'pg-hd' }, 'email'),
    el('a', { href: 'mailto:scott@foobos.net' }, 'scott@foobos.net'),
  );

  const nameInput = el('input', {
    type: 'text',
    name: 'name',
    class: 'dp-field',
    maxlength: 60,
    placeholder: 'name (optional)',
    'aria-label': 'name (optional)',
    autocomplete: 'name',
  });

  const msgInput = el('textarea', {
    name: 'message',
    class: 'dp-field',
    maxlength: 1000,
    required: true,
    rows: 4,
    placeholder: 'message',
    'aria-label': 'message',
  });

  const submitBtn = el('button', { type: 'submit', class: 'dp-submit' }, 'send');
  const statusEl = el('p', { class: 'dp-status', role: 'status', 'aria-live': 'polite' });

  const form = el('form', {
    class: 'dp-form',
    onSubmit: async e => {
      e.preventDefault();
      const name = nameInput.value.trim();
      const message = msgInput.value.trim();
      if (!message) return;
      if (SNAPSHOT) {
        // A claude.ai preview can't send anything; the live site can.
        statusEl.textContent = 'notes send from scottfriedman.ooo, not from this preview. email works.';
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'sending…';
      statusEl.textContent = '';

      try {
        const res = await fetch(`${API_BASE}/reply`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, message }),
        });
        if (myGen !== gen) return;
        if (res.ok) {
          statusEl.textContent = 'sent. thanks.';
          nameInput.value = '';
          msgInput.value = '';
        } else {
          let errMsg = '';
          try {
            const body = await res.json();
            if (body && typeof body.error === 'string' && body.error.trim()) {
              errMsg = body.error.trim();
            }
          } catch {}
          statusEl.textContent = errMsg || "that didn't go through. try email instead.";
        }
      } catch {
        if (myGen !== gen) return;
        statusEl.textContent = "that didn't go through. try email instead.";
      } finally {
        if (myGen === gen) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'send';
        }
      }
    },
  },
    el('h3', { class: 'pg-hd' }, 'or leave a note'),
    nameInput,
    msgInput,
    submitBtn,
    statusEl,
  );

  root.replaceChildren(intro, mail, form);
}

export function stopPanels() {
  gen++;
  closeLightbox();
  if (audio) {
    audio.pause();
    try { audio.currentTime = 0; } catch {}
  }
  clearActiveAudioRow();
}

export function renderPanel(kind, root, item) {
  if (!root) return;
  const myGen = ++gen;
  if (kind === 'tot') return renderTot(root, myGen);
  if (kind === 'guitar') return renderGuitar(root, myGen);
  if (kind === 'records') return renderRecords(root, item, myGen);
  if (kind === 'kef') return renderKef(root, myGen);
  if (kind === 'lifting') return renderLifting(root, myGen);
  if (kind === 'tesla') return renderTesla(root, myGen);
  if (kind === 'concerts') return renderConcerts(root, myGen);
  if (kind === 'about') return renderAbout(root);
  if (kind === 'foobos') return renderFoobos(root);
  if (kind === 'birds') { renderBirdsOut(root); return birdSongRow(root, myGen); }
  if (kind === 'denver') return renderDenver(root);
  if (kind === 'boston') return renderBoston(root);
  if (kind === 'resume') return renderResume(root);
  if (kind === 'contact') return renderContact(root, myGen);
  setEmpty(root);
}
