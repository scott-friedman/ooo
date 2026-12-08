// LEGO tools showcase: while the resume is open, picking one of these plays a one-pager on
// the left (the resume icon shrinks into the corner).
// Public-safe: no system names, report codes, internal labels, volumes, coworkers or paths.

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
  launch: ['new-item order scheduling and plan tracking', 'send dates for new items were picked by hand, from rules kept in people’s heads. now a rules table anyone can edit dates every order by customer type and priority, so everything is set to arrive on release day, then tracks orders against the plan.'],
  upload: ['customer order forms to system upload', 'customers’ order forms were typed into the system by hand, which was slow and left room for error. now every form becomes one upload file at once, and blank or text amounts are skipped automatically.'],
  emails: ['weekly delivery and backorder emails', 'each customer’s weekly update on what’s arriving and what’s short was written by hand, so some were slow or missed. now one click drafts every customer’s emails, ready to send.'],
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
