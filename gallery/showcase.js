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
const FILES = { match: 'match', launch: 'launch', upload: 'upload', emails: 'emails' };

export const stopShowcase = root => { root.querySelector('iframe')?.remove(); };

export function renderShowcase(root, id, { onPrev, onNext, onClose }) {
  const i = SHOWCASES.findIndex(s => s.id === id), s = SHOWCASES[i];
  root.innerHTML = `
    <div class="sc sc-frame-wrap">
      <p class="sc-kicker">built at lego · ${i + 1} of ${SHOWCASES.length}</p>
      <iframe class="sc-frame" src="showcases/${FILES[s.id]}.html" title="${s.title}: how it works" loading="eager"></iframe>
      <p class="sc-nav"><button type="button" data-a="prev">← prev</button><button type="button" data-a="close">back to resume</button><button type="button" data-a="next">next →</button></p>
    </div>`;
  root.querySelector('.sc-nav').onclick = e => {
    const a = e.target.closest('button')?.dataset.a;
    if (a === 'prev') onPrev(SHOWCASES[(i - 1 + SHOWCASES.length) % SHOWCASES.length].id);
    if (a === 'next') onNext(SHOWCASES[(i + 1) % SHOWCASES.length].id);
    if (a === 'close') onClose();
  };
}
