// Small live-data and DOM helpers shared by gallery detail panels.

export const API_BASE =
  (typeof document !== 'undefined' && document.documentElement?.dataset?.api) ||
  'https://room-api.s-friedman.workers.dev';

export const FIREBASE = 'https://scottfriedman-f400d-default-rtdb.firebaseio.com';

// A claude.ai artifact preview may not fetch other hosts. tools/build-preview.sh
// saves every panel's data under data/ and sets data-snapshot="data/" on <html>;
// then getJSON reads the saved copy instead of the network.
export const SNAPSHOT =
  (typeof document !== 'undefined' && document.documentElement?.dataset?.snapshot) || '';

export function snapKey(url) {
  return url.replace(/^https?:\/\//, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 150) + '.json';
}

export async function getJSON(url, { timeout = 6000 } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(SNAPSHOT ? SNAPSHOT + snapKey(url) : url, { signal: ctrl.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function rtdb(path, query = '') {
  return getJSON(`${FIREBASE}/${path}.json${query}`);
}

export function dash(v) {
  return v == null || Number.isNaN(v) ? '—' : v;
}

export function el(tag, attrs, ...children) {
  const node = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = String(v);
      else if (k.startsWith('on') && typeof v === 'function') {
        node.addEventListener(k.slice(2).toLowerCase(), v);
      } else if (k === 'dataset' && typeof v === 'object') {
        for (const [dk, dv] of Object.entries(v)) {
          if (dv != null) node.dataset[dk] = String(dv);
        }
      } else if (v === true) node.setAttribute(k, '');
      else node.setAttribute(k, String(v));
    }
  }
  const flat = children.flat(Infinity).filter(c => c != null && c !== false);
  if (flat.length === 1 && !(flat[0] instanceof Node)) {
    node.textContent = String(flat[0]);
  } else {
    for (const child of flat) {
      if (child instanceof Node) {
        node.appendChild(child);
      } else {
        const text = document.createTextNode('');
        text.textContent = String(child);
        node.appendChild(text);
      }
    }
  }
  return node;
}
