// LEGO tools showcase: while the resume is open, picking one of these plays a one-pager on
// the left (the resume icon shrinks into the corner). Each has a small animated scene in the
// clay palette, then the workflow as numbered steps that light up in turn.
// Public-safe: no system names, report codes, internal labels, volumes, coworkers or paths.

const S = (cls, n = 1, fn = () => '') => [...Array(n).keys()].map(k => `<i class="${cls}" style="--k:${k}">${fn(k)}</i>`).join('');

export const SHOWCASES = [
  {
    id: 'match',
    title: 'quote vs. order matching',
    sub: 'which open quotes are already covered by an order, and can be closed?',
    steps: [
      'open quotes and open orders load from the ERP',
      'lines pair up on customer, item and week',
      'each pair is scored on line match and quantity agreement',
      'quotes sort into close, investigate and past due',
      'one collapsible report, ready to work top to bottom',
    ],
    scene: () => `
      <div class="sc-col sc-q">${S('sc-card q', 4)}</div>
      <div class="sc-col sc-o">${S('sc-card o', 4)}</div>
      <div class="sc-bins"><b class="g">close</b><b class="a">investigate</b><b class="r">past due</b></div>`,
  },
  {
    id: 'launch',
    title: 'launch order manager',
    sub: 'when should each launch order be processed, and is every customer group on plan?',
    steps: [
      'pull live launch orders and quotes',
      'filter to the launch items',
      'a rules table gives each order its processing day',
      'compare planned vs. ordered for each customer group',
      'a sharing tab rebalances quotes between groups',
    ],
    scene: () => `
      <div class="sc-rules">${S('sc-rule', 3)}</div>
      ${S('sc-drop', 5)}
      <div class="sc-cal">${S('sc-day', 10)}</div>
      <div class="sc-bars">${S('sc-bar', 3, k => `<u style="--w:${[92, 64, 78][k]}%"></u>`)}</div>`,
  },
  {
    id: 'upload',
    title: 'order forms → one upload file',
    sub: 'three weekly customer files used to be retyped by hand. now they become one clean upload.',
    steps: [
      'pick the week’s order forms',
      'read each location’s tab through a column map',
      'add any manual extras',
      'one column per PO, with ship dates worked out',
      'one upload file, plus a list of rows that need a look',
    ],
    scene: () => `
      <div class="sc-sheets">${S('sc-sheet', 3, () => S('l', 4))}</div>
      <div class="sc-funnel"></div>
      <div class="sc-grid">${S('sc-row', 5)}</div>
      ${S('sc-bad', 2)}`,
  },
  {
    id: 'emails',
    title: 'one-click customer emails',
    sub: 'weekly fill rate and delivery updates, one email per account, drafted not sent.',
    steps: [
      'highlight the rows to report',
      'group them by account',
      'look up each account’s contacts',
      'build tables, with backorders in yellow',
      'open them as drafts to check and send',
    ],
    scene: () => `
      <div class="sc-tab">${S('sc-tr', 6)}</div>
      <div class="sc-envs">${S('sc-env', 3)}</div>`,
  },
];

// The showcases themselves are Fable-designed one-pagers (gallery/showcases/<id>.html: the
// animation on top, all copy below, with step dots and pause). Here they play in a frame on
// the left, with prev / back to resume / next under it.
const FILES = { match: 'match', launch: 'launch', upload: 'upload', emails: 'emails', foobos: 'foobos', trip: 'trip' };
// two groups share the left side: the LEGO tools, and the things built on his own (resume: 'something i built')
const GROUPS = [['tools i built at lego', ['match', 'launch', 'upload', 'emails']], ['something i built', ['trip']]];

export const stopShowcase = root => { root._fit?.disconnect(); root._fit = null; root.querySelector('iframe')?.remove(); };

// each one-pager needs this much height before its timeline drops out of view; a shorter slot
// (laptop screens) scales the whole frame down so the scrubber and pause always stay visible
const MIN_H = { match: 560, launch: 540, upload: 440, emails: 500, foobos: 500, trip: 540 };
const phone = () => matchMedia('(max-width:700px)').matches;
function fitFrame(box, id) {
  const f = box.firstElementChild; if (!f) return;
  let W = box.clientWidth, H = box.clientHeight;
  // phone: the page scrolls, so the frame takes the rest of the screen below the picker, and the
  // whole one-pager (scrubber and pause included) scales to fit it
  if (phone()) { H = Math.max(MIN_H[id] * .62, Math.min(MIN_H[id], innerHeight - box.getBoundingClientRect().top - 12)); box.style.height = `${Math.round(H)}px`; }
  const sc = Math.min(1, H / MIN_H[id]);
  f.style.width = `${W / sc}px`; f.style.height = `${H / sc}px`; f.style.transform = sc < 1 ? `scale(${sc.toFixed(4)})` : '';
}

// the header over the playing tool: the four names as a 2x2 picker, then the picked one's line (before, now and why in one).
// same names as the resume's play buttons (panels.js); the animations themselves carry no words outside the scene
export const TOOLS = {
  match: ['quote-to-order reconciliation', 'stock is held for orders customers promise ahead of time. when the real orders came in different, or never came, that stock sat on hold and threw off demand plans. now one click checks every promise against the real orders, replacing manual audits.'],
  launch: ['new-item order scheduling and plan tracking', 'send dates for new items were picked by hand, from rules kept in people’s heads. now a rules table anyone can edit dates every order by customer type and priority, so everything arrives on release day, then tracks orders against the plan.'],
  upload: ['customer order forms to system upload', 'customers’ order forms were typed into the system by hand, which was slow and left room for error. now every form becomes one upload file at once, with built-in checks that set problem rows aside.'],
  emails: ['weekly delivery and backorder emails', 'each customer’s weekly update on what’s arriving and what’s short was written by hand, so some were slow or missed. now one click drafts an email for every customer, ready to send.'],
  foobos: ['foobos', 'one list of shows, from every venue.'],
  trip: ['boston to denver trip planner', 'a road trip tool so friends and family could follow along.'],
};
// a row of the four tools over the playing one; on phones a back link returns to the resume
export function renderShowcase(root, id, { onPick, onClose }) {
  const sid = FILES[id] ? id : 'match';
  const [kicker, ids] = GROUPS.find(([, g]) => g.includes(sid));
  const s = { id: sid };
  root.innerHTML = `
    <div class="sc sc-frame-wrap">
      <div class="sc-top"><p class="sc-kicker">${kicker}</p><button type="button" class="sc-x" data-a="close">${matchMedia('(max-width:700px)').matches ? 'back to resume' : 'close ×'}</button></div>
      <div class="sc-tabs" role="tablist"${ids.length < 2 ? ' hidden' : ''}>${ids.map(x => `<button type="button" role="tab" data-id="${x}" aria-selected="${x === sid}">${TOOLS[x][0]}</button>`).join('')}</div>
      <p class="sc-line">${TOOLS[sid][1]}</p>
      <div class="sc-fit"><iframe class="sc-frame" src="showcases/${FILES[sid]}.html" title="${TOOLS[sid][0]}: how it works" loading="eager"></iframe></div>
    </div>`;
  root._fit?.disconnect();
  const box = root.querySelector('.sc-fit');
  root._fit = new ResizeObserver(() => fitFrame(box, s.id)); root._fit.observe(box); fitFrame(box, s.id);
  requestAnimationFrame(() => { const t = root.querySelector('.sc-tabs'), on = t?.querySelector('[aria-selected=true]'); if (on && t.scrollWidth > t.clientWidth) t.scrollLeft = on.offsetLeft - t.offsetLeft - 20; fitFrame(box, sid); }); // phone: the picked name in view
  root.querySelector('.sc-tabs').onclick = e => { const b = e.target.closest('button'); if (b && b.dataset.id !== s.id) onPick(b.dataset.id); };
  root.querySelector('.sc-x').onclick = onClose;
}
