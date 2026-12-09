// Usage analytics (Scott 12/8, after posting the site on LinkedIn): PostHog, free tier.
// Loads only on the real hosts. Everything the page sends goes through track(), which does
// nothing if PostHog is blocked or not loaded, so the gallery never depends on it.
// PostHog also records page views, every click (autocapture), device type, browser,
// country and referrer on its own. Session replay is a project setting in PostHog, off unless
// Scott turns it on there.
const KEY = 'phc_CaHhbnhh5AAjbHYdEkjDVmnYdxsm7GMt727xP4C8mwcY';                              // the project's public key (phc_...), safe to ship
const HOST = 'https://us.i.posthog.com';
const SITES = { 'scottfriedman.ooo': 'prod', 'www.scottfriedman.ooo': 'prod', 'gallery.scottfriedman.ooo': 'test' };
const site = SITES[location.hostname] || (new URLSearchParams(location.search).has('ph') ? 'local' : '');

// Scott's own devices (12/9): opening the site once with ?me=1 saves a flag on that browser and
// PostHog never loads there again, so his visits stay out of the numbers. ?me=0 turns it back on.
// The flag is per site and per browser (prod and the test copy each need it once).
const me = (() => {
  try {
    const q = new URLSearchParams(location.search);
    if (q.has('me')) {
      if (q.get('me') === '0') localStorage.removeItem('ooo-me'); else localStorage.setItem('ooo-me', '1');
      q.delete('me');
      history.replaceState(history.state, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
    }
    return localStorage.getItem('ooo-me') === '1';
  } catch { return false; }
})();

export function track(event, props) {
  try { window.posthog?.capture?.(event, props); } catch {}
}

if (KEY && site && !me) {
  // the official loader stub: queues calls until the library arrives
  !function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="init capture register register_once unregister opt_out_capturing has_opted_out_capturing opt_in_capturing reset isFeatureEnabled getFeatureFlag onFeatureFlags identify setPersonProperties".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
  window.posthog.init(KEY, {
    api_host: HOST,
    person_profiles: 'identified_only',      // anonymous visitors only: the cheapest kind of event
    capture_pageview: true,
    capture_pageleave: true,
  });
  window.posthog.register({ site });         // filter test-copy visits out with site = prod
}

// ---- time spent on each opened item ----
let viewing = null;
export function viewStart(item) { viewEnd(); viewing = { item, t: performance.now() }; }
export function viewEnd() {
  if (!viewing) return;
  track('item_viewed', { item: viewing.item, seconds: Math.round((performance.now() - viewing.t) / 1000) });
  viewing = null;
}
addEventListener('pagehide', viewEnd);

// ---- links out of the site (LinkedIn, GitHub, foobos, email...) ----
document.addEventListener('click', e => {
  const a = e.target.closest?.('a[href]');
  if (!a) return;
  const href = a.getAttribute('href');
  if (href.startsWith('mailto:')) return track('email_clicked', {});
  let u; try { u = new URL(a.href); } catch { return; }
  if (u.host && u.host !== location.host) track('outbound_click', { url: u.origin + u.pathname, host: u.host, text: (a.textContent || '').trim().slice(0, 60) });
}, true);
