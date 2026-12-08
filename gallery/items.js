// Gallery content. kind: "me" (things that make up Scott) or "place" (collected).
// Each item can have:
//   anim:  a stop-motion loop, A(slug, frames, timeline) below; loops on hover in the grid
//          and for as long as the detail view is open
//   png:   a 2D clay icon render on white (what the grid shows; sharpest)
//   views: renders of the same object at evenly spaced angles, left to right; the grid
//          crossfades between them as the cursor moves
//   model: a procedural placeholder from models.js, pre-rendered to sprites/<id>.webp
// date sorts places; when shows the visit as text. sample: true marks placeholder content.
// anim: A(slug, n, 'k:ms k:ms ...'): n frames at icons/<slug>-anim-<k>.webp and the
// timeline to play them in (frame:milliseconds; a bare frame uses 140ms; k~:ms crossfades from the
// previous frame into k over ms, for a move the frames can't show). The first entry is the
// hold on the resting frame between cycles (Scott 12/8: let each loop rest a while before it repeats).
// Each timeline is one pass that ends on its rest frame with a clean cut: no ~ crossfades, which
// read as a flash at the end (Scott 12/8).
// rest: the frame an icon settles on after it plays (each plays once; Scott 12/8): the clean object,
// or the finished state where the loop builds something (lego stack, loaded bar). Boston idles with dark windows,
// Denver on the red sky (Scott).
// TEMPORARY (Scott 12/8): compare the new Nano Banana 3 loops (model 3 snow, speakers) with the current ones.
// The header's 'icons: old / new' button flips this and reloads. Remove the toggle once he picks.
let NB3 = false;
try { NB3 = localStorage.getItem('icon-set') === 'new'; } catch {}
export const ICON_SET = NB3 ? 'new' : 'old';
const A = (slug, n, seq, rest = 0) => ({
  rest,
  frames: [...Array(n).keys()].map(k => `icons/${slug}-anim-${k}.webp`),
  seq: seq.trim().split(/\s+/).map(t => { const [k, d] = t.split(':'); return [parseInt(k, 10), +(d || 140), k.endsWith('~')]; }),
});
export const ITEMS = [
  { id: 'scott', pickup: true, kind: 'me', name: 'scott', png: 'scott.webp' },
  { id: 'gristlemaster', panel: 'guitar', anim: A('gristlemaster', 5, '0:2000 1:200 2:220 3:300 4:1000 0:350'), kind: 'me', name: 'gristlemaster', line: 'me playing guitar at home.', views: ['icons/gristlemaster-gemini-a0.webp', 'icons/gristlemaster-gemini-a1.webp', 'icons/gristlemaster-gemini-a2.webp', 'icons/gristlemaster-gemini-a3.webp', 'icons/gristlemaster-gemini-a4.webp'] },
  { id: 'mandolin', anim: A('mandolin-note', 5, '0:2000 1:220 2:260 3:600 4:900 0:320'), kind: 'me', name: '1916 gibson a-4', line: 'made in kalamazoo in 1916.', png: 'icons/mandolin.webp' },
  { id: 'kef', panel: 'kef', anim: A(NB3 ? 'kef2' : 'kef', 4, '0:1800 1:140 2:160 3:220 0:260 1:140 2:160 3:220 0:300'), kind: 'me', name: 'music', line: 'what i’ve been listening to.', png: 'icons/kef-ls50w2.webp' },
  { id: 'tesla', panel: 'tesla', anim: A(NB3 ? 'model3snow3' : 'model3snow2', 7, '0:2000 1:450 2:1000 3:260 4:600 5:520 6:520 0:500'), kind: 'me', name: 'model 3', views: ['icons/model3-gemini-a0.webp', 'icons/model3-gemini-a1.webp', 'icons/model3-gemini-a2.webp', 'icons/model3-gemini-a3.webp', 'icons/model3-gemini-a4.webp'] },
  { id: 'foobos', panel: 'foobos', kind: 'me', name: 'foobos', line: 'a live music and comedy guide for boston, denver, san francisco, nashville and new york.', anim: A('foobos', 4, '0:2000 1:140 0:380 2:420 3:280 2:240 3:280 2:420 0:300'), png: 'icons/foobos-anim-0.webp' },
  { id: 'records', panel: 'records', kind: 'me', name: 'records', line: 'my records, find your favorite.', anim: A('records', 6, '0:1800 1:240 2:180 3:180 4:180 5:180 2:180 3:180 4:180 5:500', 5), png: 'icons/records-anim-0.webp' },
  { id: 'concerts', panel: 'concerts', kind: 'me', name: 'concerts', line: 'live music stats.', anim: A('concerts-stack', 7, '0:1800 1:200 2:500 3:200 4:500 5:200 6:1800', 6), png: 'icons/concerts-stack-anim-6.webp' },
  { id: 'tot', panel: 'tot', kind: 'me', name: 'tot', line: 'the perfect cat.', anim: A('tot', 4, '0:2000 1:220 2:160 3:900 2:160 1:320 0:260'), png: 'icons/tot-anim-0.webp' },
  { id: 'lifting', panel: 'lifting', kind: 'me', name: 'lifting', line: 'follow my fitness journey.', anim: A('lifting-slot', 9, '0:1400 1:170 2:450 3:170 4:450 5:170 6:520 7:150 8:1700', 8), png: 'icons/lifting-slot-anim-8.webp' },
  { id: 'resume', panel: 'resume', kind: 'me', name: 'resume', title: 'Scott Friedman', spotlight: true, anim: A('resume-write', 4, '0:2000 1:600 2:600 3:700 0:450') },
  { id: 'lego', kind: 'me', name: 'lego', line: 'supply execution manager, 2023 to 2026.', jobs: [['previously: tesla, delivery and sales operations, 2016 to 2023.', 'tesla']], see: ['click here to see my resume', 'resume'], anim: A('lego-build', 5, '0:1800 1:260 2:520 3:260 4:1800', 4), png: 'icons/lego-build-anim-4.webp' },
  { id: 'boston', panel: 'boston', kind: 'me', name: 'boston', line: 'lived here from 1994 to 2026.', anim: A('boston', 4, '0:1800 1:460 2:460 3:1700 2:320 1:320 0:500'), png: 'icons/boston-anim-0.webp' },
  { id: 'denver', panel: 'denver', kind: 'me', name: 'denver', line: 'lived here december 2026 to [unknown]', anim: A('denver', 4, '0:1800 1:500 2:500 3:1800 2:600', 2), png: 'icons/denver-anim-0.webp' },
  { id: 'birds', panel: 'birds', kind: 'me', name: 'barry’s birds', line: 'a raspberry pi and microphone that identify the birds in barry’s backyard.', anim: A('birds', 4, '0:1800 1:180 2:300 3:950 0:350'), png: 'icons/birds-anim-0.webp' },

  { id: 'sphere', kind: 'place', name: 'sphere', where: 'las vegas', date: '2026-05-01', when: 'may 1–2', line: '', png: 'icons/sphere.webp', anim: A('sphere', 5, '0:2000 1:100 2:130 1:100 0:650 3:680 0:240 4:680 0:260'), ll: [36.1209, -115.1622], group: 'las vegas' },
];

// Off the site for now (12/7); move back into ITEMS to show again.
export const PARKED = [
  { id: 'remarkable', kind: 'me', name: 'remarkable 2', png: 'icons/remarkable.webp' },
  { id: 'forerunner', kind: 'me', name: 'forerunner 165', png: 'icons/forerunner165.webp' },
  { id: 'union-station', kind: 'place', name: 'union station', where: 'denver, co', date: '2026-12-05', when: 'dec 2026', png: 'icons/union-station.webp', ll: [39.7527, -105.0003], group: 'denver' },
  { id: 'num-pang', kind: 'place', name: 'num pang', where: 'boston, ma', date: '2026-07-10', png: 'icons/num-pang.webp', ll: [42.3555, -71.0605], group: 'boston' },
  { id: 'shinola', kind: 'place', name: 'shinola', where: 'boston, ma', date: '2026-05-27', png: 'icons/shinola.webp', ll: [42.3497, -71.0815], group: 'boston' },
  { id: 'prudential', kind: 'place', name: 'prudential center', where: 'boston, ma', date: '2025-11-25', png: 'icons/prudential.webp', ll: [42.3471, -71.0825], group: 'boston' },
];
