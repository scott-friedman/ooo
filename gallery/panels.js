// Detail-dialog live panels. Each panel starts with a loading state, fetches data
// via live.js, and falls back to a quiet "—" when data is unavailable.
import { API_BASE, getJSON, rtdb, dash, el } from './live.js';

const DAY_MS = 24 * 60 * 60 * 1000;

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

async function renderTot(root, myGen) {
  setLoading(root);
  const [cur, hist] = await Promise.all([
    rtdb('litterrobot/current'),
    rtdb('litterrobot/history', '?orderBy="$key"&limitToLast=14'),
  ]);
  if (myGen !== gen) return;
  if (!cur && !hist) {
    setEmpty(root);
    return;
  }

  const updatedAt = finiteNum(cur?.updatedAt);
  const stale = updatedAt != null && (Date.now() - updatedAt > DAY_MS);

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

  const nodes = [];
  if (stale) {
    nodes.push(el('p', { class: 'dp-note' }, `litter robot offline since ${formatMonDay(updatedAt)}`));
  }

  const suffix = stale ? ' (last known)' : '';
  nodes.push(el('ul', { class: 'dp-rows' },
    row(`visits today${suffix}`, todayVisits),
    row(`last 7 days${suffix}`, visits7d),
    row(`weight${suffix}`, weightText),
    row(`status${suffix}`, statusLabel),
  ));

  root.replaceChildren(...nodes);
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
    e.url.trim().startsWith('https://') &&
    (e.type === 'dropbox' || e.type === 'audio')
  );

  if (!clips.length) {
    setEmpty(root);
    return;
  }

  const list = el('ul', { class: 'dp-clips' },
    clips.map(clip => {
      const src = toAudioUrl(clip);
      const label = (clip.title && String(clip.title).trim()) ||
        (clip.artist && String(clip.artist).trim()) ||
        'untitled';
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
      }, label);
      const li = el('li', { class: 'dp-clip' }, btn, prog);
      return li;
    }),
  );

  root.replaceChildren(list);
}

function renderRecords(root, item) {
  const links = [
    el('li', null, el('a', {
      href: 'https://www.discogs.com/user/Friedmannn_/collection',
      target: '_blank',
      rel: 'noopener',
    }, 'collection on discogs')),
  ];
  if (item?.discogs && typeof item.discogs === 'string' && /^https?:\/\//.test(item.discogs)) {
    links.push(el('li', null, el('a', {
      href: item.discogs,
      target: '_blank',
      rel: 'noopener',
    }, 'this pressing on discogs')));
  }
  root.replaceChildren(el('ul', { class: 'dp-links' }, ...links));
}

const API_ENDPOINTS = {
  kef: '/spotify/stats',
  lifting: '/lifting',
  tesla: '/tesla/stats',
};

async function renderApiStub(kind, root, myGen) {
  setLoading(root);
  const data = await getJSON(API_BASE + API_ENDPOINTS[kind]);
  if (myGen !== gen) return;
  if (data == null) {
    setEmpty(root);
    return;
  }
  // TODO: full layout for kef/lifting/tesla comes in a later step;
  // the expected JSON shape from the API endpoints is unknown yet.
  setEmpty(root);
}

export function stopPanels() {
  gen++;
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
  if (kind === 'records') return renderRecords(root, item);
  if (kind in API_ENDPOINTS) return renderApiStub(kind, root, myGen);
  setEmpty(root);
}
