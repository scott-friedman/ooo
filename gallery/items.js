// Gallery content. kind: "me" (things that make up Scott) or "place" (collected).
// model: a builder name from models.js, or glb: a path to a real model.
// png: a flat 2D icon (e.g. a Codex render) with no 3D model yet.
// sample: true marks placeholder content to be replaced by real data.
export const ITEMS = [
  { id: 'gristlemaster', kind: 'me', name: 'gristlemaster', line: 'the guitar. a white tele-style build with a maple neck.', glb: 'models/gristlemaster.glb', pose: [-1.3, 0, 0.55], scale: 1.5 },
  { id: 'gristlemaster-2d', kind: 'me', name: 'gristlemaster, 2d', line: 'the same guitar as a flat render, to compare how a png icon sits beside the 3d ones.', png: 'icons/gristlemaster-render-v1.png' },
  { id: 'turntable', kind: 'me', name: 'records', line: 'spins records.', model: 'turntable', sample: true },
  { id: 'tot', kind: 'me', name: 'tot', line: 'the cat. has a litter robot with its own dashboard.', model: 'cat', sample: true },
  { id: 'tesla', kind: 'me', name: 'the car', line: 'logged by teslamate since day one.', model: 'car', sample: true },
  { id: 'lifting', kind: 'me', name: 'lifting', line: 'push, pull, legs. plus ~30 minute runs.', model: 'dumbbell', sample: true },
  { id: 'remarkable', kind: 'me', name: 'writing', line: 'writes occasionally, mostly on a remarkable.', model: 'tablet', sample: true },
  { id: 'inky', kind: 'me', name: 'e-ink frame', line: 'a pi-driven e-ink display that takes messages.', model: 'frame', sample: true },

  { id: 'denver', kind: 'place', name: 'denver', where: 'denver, co', date: '2026-12-05', line: 'moved here.', model: 'peaks', ll: [39.74, -104.99], sample: true },
  { id: 'redrocks', kind: 'place', name: 'red rocks', where: 'morrison, co', date: '2026-12-06', line: 'first show out west.', model: 'amphitheater', ll: [39.665, -105.205], sample: true },
  { id: 'union', kind: 'place', name: 'union station', where: 'denver, co', date: '2026-12-04', line: 'coffee before the keys came.', model: 'station', ll: [39.753, -105.0], sample: true },
  { id: 'taqueria', kind: 'place', name: 'taqueria', where: 'denver, co', date: '2026-12-03', line: 'first meal in the new place.', model: 'taco', ll: [39.76, -104.98], sample: true },
  { id: 'watertower', kind: 'place', name: 'water tower', where: 'ogallala, ne', date: '2026-12-01', line: 'road trip, day three.', model: 'watertower', ll: [41.13, -101.72], sample: true },
  { id: 'cafe', kind: 'place', name: 'roadside cafe', where: 'iowa city, ia', date: '2026-11-30', line: 'road trip, day two.', model: 'cup', ll: [41.66, -91.53], sample: true },
  { id: 'brownstone', kind: 'place', name: 'the old place', where: 'boston, ma', date: '2026-11-28', line: 'last morning in boston.', model: 'brownstone', ll: [42.35, -71.08], sample: true },
];
