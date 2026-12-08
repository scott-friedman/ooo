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
// timeline to play them in (frame:milliseconds; a bare frame uses 140ms).
const A = (slug, n, seq) => ({
  frames: [...Array(n).keys()].map(k => `icons/${slug}-anim-${k}.webp`),
  seq: seq.trim().split(/\s+/).map(t => { const [k, d] = t.split(':'); return [+k, +(d || 140)]; }),
});
export const ITEMS = [
  { id: 'scott', pickup: true, kind: 'me', name: 'scott', png: 'scott.webp' },
  { id: 'gristlemaster', panel: 'guitar', anim: A('gristlemaster', 5, '0:700 1:150 2:160 3:260 4:650'), kind: 'me', name: 'gristlemaster', line: 'the guitar. a reverend gristlemaster, white with a maple neck.', views: ['icons/gristlemaster-gemini-a0.webp', 'icons/gristlemaster-gemini-a1.webp', 'icons/gristlemaster-gemini-a2.webp', 'icons/gristlemaster-gemini-a3.webp', 'icons/gristlemaster-gemini-a4.webp'] },
  { id: 'mandolin', anim: A('mandolin', 4, '0:700 1:170 2:220 3:650'), png: 'icons/mandolin-anim-0.webp', kind: 'me', name: '1916 gibson a-4', line: 'a hundred-year-old teardrop mandolin that still gets played.', png: 'icons/mandolin.webp' },
  { id: 'kef', panel: 'kef', anim: A('kef', 4, '0:350 1:110 2:130 3:170'), kind: 'me', name: 'kef ls50 wireless ii', line: 'the speakers that play the phish and king gizzard archive.', png: 'icons/kef-ls50w2.webp' },
  { id: 'tesla', panel: 'tesla', anim: A('model3', 5, '0:700 1:200 0:140 1:600 4:1100'), kind: 'me', name: 'model 3', line: 'the car. every drive logged by teslamate.', views: ['icons/model3-gemini-a0.webp', 'icons/model3-gemini-a1.webp', 'icons/model3-gemini-a2.webp', 'icons/model3-gemini-a3.webp', 'icons/model3-gemini-a4.webp'] },
  { id: 'foobos', panel: 'foobos', kind: 'me', name: 'foobos', line: 'scott’s guide to live music and comedy in boston, denver, san francisco, nashville and new york, updated every day.', anim: A('foobos', 4, '0:900 1:110 0:400 2:550 3:320 2:220 3:320 2:450'), png: 'icons/foobos-anim-0.webp' },
  { id: 'records', panel: 'records', kind: 'me', name: 'records', line: 'the collection, heavy on japanese city pop.', anim: A('records', 6, '0:600 1:220 2:280 3:150 4:150 5:150 3:150 4:150 5:150 3:150 4:150 5:500'), png: 'icons/records-anim-0.webp' },
  { id: 'concerts', panel: 'concerts', kind: 'me', name: 'concerts', line: 'every show, stub by stub.', anim: A('concerts', 7, '0:700 1:90 2:380 3:90 4:380 5:90 6:1100'), png: 'icons/concerts-anim-0.webp' },
  { id: 'tot', panel: 'tot', kind: 'me', name: 'tot', line: 'the cat. she will hiss at you.', anim: A('tot', 4, '0:900 1:220 2:160 3:800 2:140 1:320'), png: 'icons/tot-anim-0.webp' },
  { id: 'lifting', panel: 'lifting', kind: 'me', name: 'lifting', line: 'push, pull, legs since 2015.', anim: A('lifting', 4, '0:700 1:320 2:320 3:800'), png: 'icons/lifting-anim-0.webp' },
  { id: 'lego', kind: 'me', name: 'lego', line: 'supply execution manager at the lego group, 2023 to 2026.', anim: A('lego', 4, '0:700 1:320 2:380 3:1100'), png: 'icons/lego-anim-0.webp' },
  { id: 'boston', kind: 'me', name: 'boston', line: 'the old place. home for years.', anim: A('boston', 4, '0:800 1:420 2:420 3:1300'), png: 'icons/boston-anim-0.webp' },
  { id: 'denver', kind: 'me', name: 'denver', line: 'the new home, as of december 2026.', anim: A('denver', 4, '0:900 1:520 2:520 3:1500'), png: 'icons/denver-anim-0.webp' },
  { id: 'birds', panel: 'birds', kind: 'me', name: 'barry’s birds', line: 'a raspberry pi and a microphone in barry’s backyard that name every bird they hear. the regular is the tufted titmouse.', anim: A('birds', 4, '0:600 1:150 2:280 3:550'), png: 'icons/birds-anim-0.webp' },

  { id: 'sphere', kind: 'place', name: 'sphere', where: 'las vegas', date: '2026-05-01', when: 'may 1–2', line: '', png: 'icons/sphere.webp', anim: A('sphere', 5, '0:1100 1:80 2:110 1:80 0:700 3:650 0:220 4:650 0:220'), ll: [36.1209, -115.1622], group: 'las vegas' },
];

// Off the site for now (12/7); move back into ITEMS to show again.
export const PARKED = [
  { id: 'remarkable', kind: 'me', name: 'remarkable 2', line: 'the paper tablet where notes, sketches and the morning paper land.', png: 'icons/remarkable.webp' },
  { id: 'forerunner', kind: 'me', name: 'forerunner 165', line: 'the watch that feeds every workout into the wiki.', png: 'icons/forerunner165.webp' },
  { id: 'union-station', kind: 'place', name: 'union station', where: 'denver, co', date: '2026-12-05', when: 'dec 2026', line: 'the front door of the new home city.', png: 'icons/union-station.webp', ll: [39.7527, -105.0003], group: 'denver' },
  { id: 'num-pang', kind: 'place', name: 'num pang', where: 'boston, ma', date: '2026-07-10', line: 'the cambodian sandwich worth a drive.', png: 'icons/num-pang.webp', ll: [42.3555, -71.0605], group: 'boston' },
  { id: 'shinola', kind: 'place', name: 'shinola', where: 'boston, ma', date: '2026-05-27', line: 'a watch-and-leather shop stop on boston drives.', png: 'icons/shinola.webp', ll: [42.3497, -71.0815], group: 'boston' },
  { id: 'prudential', kind: 'place', name: 'prudential center', where: 'boston, ma', date: '2025-11-25', line: 'the most-driven-to landmark in the tesla’s boston years.', png: 'icons/prudential.webp', ll: [42.3471, -71.0825], group: 'boston' },
];
