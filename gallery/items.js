// Gallery content. kind: "me" (things that make up Scott) or "place" (collected).
// model: a builder name from models.js, or glb: a path to a real model.
// views: renders of the same object at evenly spaced angles, left to right; the grid
// crossfades between them as the cursor moves (sharpest option).
// png: a flat 2D icon render (white background). With glb too, the grid shows
// the png and the detail view shows the live model.
// sample: true marks placeholder content to be replaced by real data.
export const ITEMS = [
  { id: 'gristlemaster', kind: 'me', name: 'gristlemaster', line: 'the guitar. a white tele-style build with a maple neck.', glb: 'models/gristlemaster-gemini.glb', pose: [0.45, 0.7, 0], scale: 1.25 },
  { id: 'turntable', kind: 'me', name: 'records', line: 'spins records.', model: 'turntable', sample: true },
  { id: 'tot', kind: 'me', name: 'tot', line: 'the cat. has a litter robot with its own dashboard.', model: 'cat', sample: true },
  { id: 'tesla', kind: 'me', name: 'model 3', line: 'the car. every drive logged by teslamate.', png: 'icons/model3-gemini.webp' },
  { id: 'lifting', kind: 'me', name: 'lifting', line: 'push, pull, legs. plus ~30 minute runs.', model: 'dumbbell', sample: true },
  { id: 'remarkable', kind: 'me', name: 'writing', line: 'writes occasionally, mostly on a remarkable.', model: 'tablet', sample: true },
  { id: 'inky', kind: 'me', name: 'e-ink frame', line: 'a pi-driven e-ink display that takes messages.', model: 'frame', sample: true },

  { id: 'denver', kind: 'place', name: 'denver', where: 'denver, co', date: '2026-12-05', line: 'moved here.', model: 'peaks', ll: [39.74, -104.99], group: 'denver', sample: true },
  { id: 'redrocks', kind: 'place', name: 'red rocks', where: 'morrison, co', date: '2026-12-06', line: 'first show out west.', model: 'amphitheater', ll: [39.665, -105.205], group: 'denver', sample: true },
  { id: 'union', kind: 'place', name: 'union station', where: 'denver, co', date: '2026-12-04', line: 'coffee before the keys came.', model: 'station', ll: [39.753, -105.0], group: 'denver', sample: true },
  { id: 'taqueria', kind: 'place', name: 'taqueria', where: 'denver, co', date: '2026-12-03', line: 'first meal in the new place.', model: 'taco', ll: [39.76, -104.98], group: 'denver', sample: true },
  { id: 'watertower', kind: 'place', name: 'water tower', where: 'ogallala, ne', date: '2026-12-01', line: 'road trip, day three.', model: 'watertower', ll: [41.13, -101.72], group: 'the drive', sample: true },
  { id: 'cafe', kind: 'place', name: 'roadside cafe', where: 'iowa city, ia', date: '2026-11-30', line: 'road trip, day two.', model: 'cup', ll: [41.66, -91.53], group: 'the drive', sample: true },
  { id: 'brownstone', kind: 'place', name: 'the old place', where: 'boston, ma', date: '2026-11-28', line: 'last morning in boston.', model: 'brownstone', ll: [42.35, -71.08], group: 'boston', sample: true },
];
