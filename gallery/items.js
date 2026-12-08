// Gallery content. kind: "me" (things that make up Scott) or "place" (collected).
// Each item can have:
//   anim:  { frames: [...], fps, mode: 'pingpong' | 'build', hold } a stop-motion loop (frame 0 = the resting icon); plays
//          on hover in the grid and on repeat in the detail view
//   png:   a 2D clay icon render on white (what the grid shows; sharpest)
//   views: renders of the same object at evenly spaced angles, left to right; the grid
//          crossfades between them as the cursor moves
//   model: a procedural placeholder from models.js, pre-rendered to sprites/<id>.webp
// date sorts places; when shows the visit as text. sample: true marks placeholder content.
export const ITEMS = [
  { id: 'gristlemaster', anim: { frames: [0, 1, 2, 3, 4, 4, 4, 0].map(k => `icons/gristlemaster-anim-${k}.webp`), mode: 'build', hold: 0, fps: 7 }, kind: 'me', name: 'gristlemaster', line: 'the guitar. a reverend gristlemaster, white with a maple neck.', views: ['icons/gristlemaster-gemini-a0.webp', 'icons/gristlemaster-gemini-a1.webp', 'icons/gristlemaster-gemini-a2.webp', 'icons/gristlemaster-gemini-a3.webp', 'icons/gristlemaster-gemini-a4.webp'] },
  { id: 'mandolin', anim: { frames: [0, 1, 2, 3, 3, 3, 0].map(k => `icons/mandolin-anim-${k}.webp`), mode: 'build', hold: 0, fps: 7 }, png: 'icons/mandolin-anim-0.webp', kind: 'me', name: '1916 gibson a-4', line: 'a hundred-year-old teardrop mandolin that still gets played.', png: 'icons/mandolin.webp' },
  { id: 'kef', anim: { frames: [0, 1, 2, 3, 0].map(k => `icons/kef-anim-${k}.webp`), mode: 'build', hold: 0, fps: 8 }, kind: 'me', name: 'kef ls50 wireless ii', line: 'the speakers that play the phish and king gizzard archive.', png: 'icons/kef-ls50w2.webp' },
  { id: 'tesla', anim: { frames: [0, 1, 0, 1, 4, 4, 4, 4, 0].map(k => `icons/model3-anim-${k}.webp`), mode: 'build', hold: 0, fps: 6 }, kind: 'me', name: 'model 3', line: 'the car. every drive logged by teslamate.', views: ['icons/model3-gemini-a0.webp', 'icons/model3-gemini-a1.webp', 'icons/model3-gemini-a2.webp', 'icons/model3-gemini-a3.webp', 'icons/model3-gemini-a4.webp'] },
  { id: 'remarkable', kind: 'me', name: 'remarkable 2', line: 'the paper tablet where notes, sketches and the morning paper land.', png: 'icons/remarkable.webp' },
  { id: 'forerunner', kind: 'me', name: 'forerunner 165', line: 'the watch that feeds every workout into the wiki.', png: 'icons/forerunner165.webp' },
  { id: 'foobos', kind: 'me', name: 'foobos', line: 'the live music guide built on the side.', anim: { frames: [0, 1, 0, 2, 2, 3, 3, 0].map(k => `icons/foobos-anim-${k}.webp`), mode: 'build', hold: 0, fps: 6 }, png: 'icons/foobos-anim-0.webp' },
  { id: 'records', kind: 'me', name: 'records', line: 'about 250 of them, heavy on japanese city pop.', anim: { frames: [0, 1, 2, 2, 2, 0].map(k => `icons/records-anim-${k}.webp`), mode: 'build', hold: 0, fps: 6 }, png: 'icons/records-anim-0.webp' },
  { id: 'concerts', kind: 'me', name: 'concerts', line: 'every show, stub by stub. 108 of them phish.', anim: { frames: [0, 1, 2, 3, 3, 0].map(k => `icons/concerts-anim-${k}.webp`), mode: 'build', hold: 0, fps: 7 }, png: 'icons/concerts-anim-0.webp' },
  { id: 'tot', kind: 'me', name: 'tot', line: 'the cat. she will hiss at you.', anim: { frames: [0, 1, 2, 3, 3, 2, 3, 1, 0].map(k => `icons/tot-anim-${k}.webp`), mode: 'build', hold: 0, fps: 7 }, png: 'icons/tot-anim-0.webp' },
  { id: 'lifting', kind: 'me', name: 'lifting', line: 'push, pull, legs since 2015.', anim: { frames: [0, 1, 2, 3, 3, 0].map(k => `icons/lifting-anim-${k}.webp`), mode: 'build', hold: 0, fps: 7 }, png: 'icons/lifting-anim-0.webp' },
  { id: 'lego', kind: 'me', name: 'lego', line: 'the day job.', anim: { frames: [0, 1, 2, 3, 3, 3, 0].map(k => `icons/lego-anim-${k}.webp`), mode: 'build', hold: 0, fps: 7 }, png: 'icons/lego-anim-0.webp' },
  { id: 'boston', kind: 'me', name: 'boston', line: 'the old place. home for years.', anim: { frames: [0, 1, 2, 3, 3, 3, 0].map(k => `icons/boston-anim-${k}.webp`), mode: 'build', hold: 0, fps: 5 }, png: 'icons/boston-anim-0.webp' },
  { id: 'denver', kind: 'me', name: 'denver', line: 'the new home, as of december 2026.', anim: { frames: [0, 1, 2, 3, 3, 3, 0].map(k => `icons/denver-anim-${k}.webp`), mode: 'build', hold: 0, fps: 4 }, png: 'icons/denver-anim-0.webp' },
  { id: 'birds', kind: 'me', name: 'barry’s birds', line: 'a pi and a mic that name the birds outside. top bird: the tufted titmouse, 26,070 times.', anim: { frames: [0, 1, 2, 3, 3, 0].map(k => `icons/birds-anim-${k}.webp`), mode: 'build', hold: 0, fps: 7 }, png: 'icons/birds-anim-0.webp' },

  { id: 'union-station', kind: 'place', name: 'union station', where: 'denver, co', date: '2026-12-05', when: 'dec 2026', line: 'the front door of the new home city.', png: 'icons/union-station.webp', ll: [39.7527, -105.0003], group: 'denver' },
  { id: 'num-pang', kind: 'place', name: 'num pang', where: 'boston, ma', date: '2026-07-10', line: 'the cambodian sandwich worth a drive.', png: 'icons/num-pang.webp', ll: [42.3555, -71.0605], group: 'boston' },
  { id: 'shinola', kind: 'place', name: 'shinola', where: 'boston, ma', date: '2026-05-27', line: 'a watch-and-leather shop stop on boston drives.', png: 'icons/shinola.webp', ll: [42.3497, -71.0815], group: 'boston' },
  { id: 'sphere', kind: 'place', name: 'sphere', where: 'las vegas, nv', date: '2026-05-01', when: 'may 1–2', line: 'two nights of phish inside the giant screen.', png: 'icons/sphere.webp', anim: { frames: [0, 1, 2, 1, 0, 3, 3, 0, 4, 4, 0].map(k => `icons/sphere-anim-${k}.webp`), mode: 'build', hold: 0, fps: 7 }, ll: [36.1209, -115.1622], group: 'las vegas' },
  { id: 'prudential', kind: 'place', name: 'prudential center', where: 'boston, ma', date: '2025-11-25', line: 'the most-driven-to landmark in the tesla’s boston years.', png: 'icons/prudential.webp', ll: [42.3471, -71.0825], group: 'boston' },
];
