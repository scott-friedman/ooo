// Clay icon kit: procedural placeholder models + shared clay look.
// Every icon (real or placeholder) goes through stage() so they share one
// camera, light and scale, which is what makes the gallery feel cohesive.
// Placeholders get replaced by real per-item .glb files as they're generated.

export function makeKit(THREE, RoundedBoxGeometry) {
  // subtle clay grain bump, same recipe as the Gristlemaster scene
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'); const d = g.createImageData(256, 256);
  for (let i = 0; i < d.data.length; i += 4) { const v = 118 + Math.random() * 20; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0); g.filter = 'blur(1.2px)'; g.drawImage(c, 0, 0);
  const grain = new THREE.CanvasTexture(c); grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.repeat.set(2, 2);

  const mats = {};
  const clay = (hex, o = {}) => {
    const k = hex + JSON.stringify(o);
    return mats[k] ||= new THREE.MeshPhysicalMaterial({
      color: hex, roughness: o.r ?? 0.82, metalness: o.m ?? 0, sheen: 0.35, sheenRoughness: 0.8,
      sheenColor: new THREE.Color(0xffffff), bumpMap: grain, bumpScale: o.b ?? 0.5,
    });
  };
  const C = {
    cream: 0xe9e2d4, bone: 0xf3ede0, sand: 0xd8c3a0, maple: 0xd2a466, walnut: 0x7a5232,
    ink: 0x2b2725, slate: 0x8d949b, red: 0xc8553d, brick: 0xa8553a, rust: 0xb8643f,
    sky: 0x8fb3c9, sage: 0x9fb08a, butter: 0xe8cf7a, blush: 0xe3b3a3, grey: 0xc9c6bf,
  };
  const metal = () => clay(0xcfd3d8, { r: 0.38, m: 0.55, b: 0.15 });

  const G = () => new THREE.Group();
  const mesh = (geo, color, opts) => { const m = new THREE.Mesh(geo, typeof color === 'object' ? color : clay(color, opts)); m.castShadow = m.receiveShadow = true; return m; };
  const at = (m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { m.position.set(x, y, z); m.rotation.set(rx, ry, rz); return m; };
  const box = (w, h, d, r, col) => mesh(new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2, h / 2, d / 2) - 0.001), col);
  const cyl = (rt, rb, h, col, seg = 48) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), col);
  const sph = (r, col) => mesh(new THREE.SphereGeometry(r, 40, 24), col);
  const cap = (r, l, col) => mesh(new THREE.CapsuleGeometry(r, l, 8, 24), col);
  const cone = (r, h, col, seg = 40) => mesh(new THREE.ConeGeometry(r, h, seg), col);
  const tor = (R, r, col, arc = Math.PI * 2) => mesh(new THREE.TorusGeometry(R, r, 20, 64, arc), col);

  const B = {
    // ---- about me ----
    turntable() {
      const g = G();
      g.add(at(box(2.4, 0.32, 1.9, 0.1, C.walnut), 0, 0.16, 0));
      g.add(at(cyl(0.82, 0.82, 0.06, C.ink), -0.25, 0.36, 0));
      g.add(at(cyl(0.26, 0.26, 0.065, C.red), -0.25, 0.37, 0));
      g.add(at(cyl(0.03, 0.03, 0.12, metal()), -0.25, 0.42, 0));
      g.add(at(cyl(0.1, 0.12, 0.12, metal()), 0.85, 0.38, -0.6));
      g.add(at(cap(0.025, 1.0, metal()), 0.6, 0.47, -0.05, 0.25, 0, 0.55));
      g.add(at(box(0.14, 0.06, 0.2, 0.02, C.ink), 0.33, 0.43, 0.4));
      g.add(at(cyl(0.07, 0.07, 0.05, C.bone), 0.95, 0.34, 0.65));
      return g;
    },
    cat() { // Tot
      const g = G(); const fur = C.sand;
      g.add(at(cap(0.48, 0.7, fur), 0, 0.55, 0, 0, 0, Math.PI / 2));
      g.add(at(sph(0.42, fur), 0.75, 0.95, 0));
      g.add(at(cone(0.14, 0.3, fur), 0.65, 1.38, 0.18, -0.2));
      g.add(at(cone(0.14, 0.3, fur), 0.65, 1.38, -0.18, 0.2));
      g.add(at(sph(0.05, C.ink), 1.12, 1.0, 0.15)); g.add(at(sph(0.05, C.ink), 1.12, 1.0, -0.15));
      g.add(at(sph(0.06, C.blush), 1.17, 0.9, 0));
      for (const [x, z] of [[0.45, 0.25], [0.45, -0.25], [-0.45, 0.25], [-0.45, -0.25]]) g.add(at(cap(0.12, 0.25, fur), x, 0.18, z));
      g.add(at(tor(0.4, 0.09, fur, Math.PI * 1.1), -0.85, 0.75, 0, 0, 0, Math.PI * 0.4));
      return g;
    },
    car() {
      const g = G();
      g.add(at(box(3.0, 0.55, 1.4, 0.25, C.bone), 0, 0.5, 0));
      g.add(at(box(1.7, 0.5, 1.2, 0.25, C.bone), -0.15, 0.95, 0));
      g.add(at(box(1.5, 0.36, 1.24, 0.15, C.ink), -0.15, 0.98, 0));
      for (const x of [-0.95, 0.95]) for (const z of [-0.7, 0.7]) {
        g.add(at(cyl(0.33, 0.33, 0.24, C.ink), x, 0.33, z, Math.PI / 2));
        g.add(at(cyl(0.18, 0.18, 0.26, metal()), x, 0.33, z, Math.PI / 2));
      }
      g.add(at(box(0.08, 0.12, 0.3, 0.04, C.red), -1.5, 0.6, 0.45)); g.add(at(box(0.08, 0.12, 0.3, 0.04, C.red), -1.5, 0.6, -0.45));
      return g;
    },
    dumbbell() {
      const g = G();
      g.add(at(cyl(0.08, 0.08, 2.4, metal()), 0, 0.5, 0, 0, 0, Math.PI / 2));
      for (const s of [-1, 1]) {
        g.add(at(cyl(0.5, 0.5, 0.2, C.ink), s * 0.75, 0.5, 0, 0, 0, Math.PI / 2));
        g.add(at(cyl(0.38, 0.38, 0.16, C.red), s * 0.93, 0.5, 0, 0, 0, Math.PI / 2));
        g.add(at(cyl(0.14, 0.14, 0.12, metal()), s * 1.08, 0.5, 0, 0, 0, Math.PI / 2));
      }
      return g;
    },
    tablet() { // writes occasionally
      const g = G();
      g.add(at(box(1.6, 2.1, 0.1, 0.08, C.grey), 0, 1.05, 0, -0.25));
      g.add(at(box(1.38, 1.8, 0.02, 0.01, C.bone), 0, 1.07, 0.055, -0.25));
      for (let i = 0; i < 5; i++) g.add(at(box(0.9 - (i % 2) * 0.3, 0.05, 0.02, 0.01, C.slate), -0.12 + (i % 2) * -0.15, 1.6 - i * 0.24, 0.12 - i * 0.06 + 0.05, -0.25));
      g.add(at(cap(0.045, 1.6, C.ink), 1.05, 1.0, 0.1, 0, 0, 0.15));
      return g;
    },
    frame() { // e-ink display
      const g = G();
      g.add(at(box(2.2, 1.6, 0.18, 0.06, C.walnut), 0, 0.95, 0, -0.12));
      g.add(at(box(1.9, 1.3, 0.04, 0.01, C.bone), 0, 0.95, 0.09, -0.12));
      const cols = [C.red, C.butter, C.sky, C.sage, C.ink, C.rust];
      cols.forEach((c, i) => g.add(at(box(0.5, 0.45, 0.06, 0.02, c), -0.6 + (i % 3) * 0.6, 1.24 - Math.floor(i / 3) * 0.58, 0.16 + Math.floor(i / 3) * 0.07, -0.12)));
      g.add(at(box(0.9, 0.12, 0.5, 0.04, C.walnut), 0, 0.06, -0.15));
      return g;
    },
    // ---- places (sample) ----
    peaks() {
      const g = G();
      g.add(at(cyl(1.5, 1.6, 0.2, C.sage), 0, 0.1, 0));
      for (const [x, z, h, r] of [[-0.3, -0.2, 2.0, 0.85], [0.6, 0.2, 1.4, 0.7], [-0.9, 0.4, 1.1, 0.55]]) {
        g.add(at(cone(r, h, C.slate, 7), x, 0.2 + h / 2, z));
        g.add(at(cone(r * 0.38, h * 0.38, C.bone, 7), x, 0.2 + h * 0.81 + 0.01, z));
      }
      return g;
    },
    brownstone() {
      const g = G();
      g.add(at(box(1.6, 2.4, 1.2, 0.06, C.brick), 0, 1.2, 0));
      g.add(at(box(1.72, 0.12, 1.3, 0.04, C.bone), 0, 2.42, 0));
      for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) g.add(at(box(0.34, 0.46, 0.08, 0.03, C.bone), -0.4 + c * 0.8, 0.85 + r * 0.6 + (r ? 0 : -0.1), 0.6));
      g.add(at(box(0.36, 0.6, 0.06, 0.03, C.ink), 0.4, 0.62, 0.62));
      for (let s = 0; s < 4; s++) g.add(at(box(0.6, 0.1, 0.18, 0.03, C.sand), 0.4, 0.07 + s * 0.1, 1.05 - s * 0.14));
      return g;
    },
    amphitheater() {
      const g = G();
      g.add(at(cyl(1.6, 1.6, 0.15, C.sand), 0, 0.08, 0));
      g.add(at(box(1.3, 1.9, 0.6, 0.18, C.rust), -1.0, 0.85, -0.1, 0.1, 0.55, 0.32));
      g.add(at(box(1.4, 2.3, 0.65, 0.18, C.rust), 1.0, 1.0, -0.2, -0.1, -0.5, -0.28));
      g.add(at(box(0.7, 0.9, 0.5, 0.15, C.brick), -1.25, 0.4, 0.5, 0, 0.3, 0.1));
      for (let i = 0; i < 4; i++) g.add(at(box(1.4 - i * 0.05, 0.1, 0.25, 0.03, C.grey), 0, 0.2 + i * 0.1, 0.9 - i * 0.25));
      g.add(at(box(0.9, 0.5, 0.4, 0.08, C.ink), 0, 0.4, -0.8));
      return g;
    },
    watertower() {
      const g = G();
      for (const [x, z] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) g.add(at(cyl(0.06, 0.06, 1.6, C.slate), x, 0.8, z));
      g.add(at(cyl(0.9, 0.9, 0.9, C.sky), 0, 2.0, 0));
      g.add(at(cone(1.0, 0.45, C.slate), 0, 2.68, 0));
      g.add(at(tor(0.92, 0.05, C.bone), 0, 1.6, 0, Math.PI / 2));
      return g;
    },
    taco() {
      const g = G();
      const half = new THREE.Shape(); half.absarc(0, 0, 1, 0, Math.PI, false); half.lineTo(1, 0);
      const shell = () => mesh(new THREE.ExtrudeGeometry(half, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 4, curveSegments: 40 }), C.butter);
      g.add(at(shell(), 0, 0.12, 0.2)); g.add(at(shell(), 0, 0.12, -0.28));
      const fill = [C.sage, C.red, C.bone, C.sage, C.butter, C.red, C.sage, C.bone, C.red];
      fill.forEach((c, i) => { const a = 0.25 + (i / (fill.length - 1)) * (Math.PI - 0.5); g.add(at(sph(0.17, c), Math.cos(a) * 0.9, 0.12 + Math.sin(a) * 0.9, -0.04)); });
      g.add(at(box(2.5, 0.1, 1.3, 0.05, C.bone), 0, 0.05, 0));
      return g;
    },
    cup() {
      const g = G();
      g.add(at(cyl(0.6, 0.45, 1.2, C.bone), 0, 0.6, 0));
      g.add(at(cyl(0.63, 0.63, 0.12, C.ink), 0, 1.25, 0));
      g.add(at(cyl(0.61, 0.5, 0.45, C.sand), 0, 0.65, 0));
      return g;
    },
    station() {
      const g = G();
      g.add(at(box(2.8, 1.1, 1.0, 0.06, C.sand), 0, 0.55, 0));
      for (let i = 0; i < 3; i++) g.add(at(box(0.5, 0.75, 0.06, 0.2, C.ink), -0.9 + i * 0.9, 0.55, 0.5));
      g.add(at(box(1.6, 0.4, 0.5, 0.05, C.brick), 0, 1.3, 0.2));
      g.add(at(box(0.9, 0.18, 0.06, 0.03, C.red), 0, 1.3, 0.48));
      g.add(at(box(3.0, 0.1, 1.2, 0.04, C.bone), 0, 1.12, 0));
      return g;
    },
  };
  return { C, clay, builders: B };
}

// Center an object on the floor and scale it to a common size, so every
// icon reads at the same visual weight whatever its source.
export function normalize(THREE, obj, scale = 1) {
  const size = 2.2 * scale;
  const b = new THREE.Box3().setFromObject(obj);
  const s = b.getSize(new THREE.Vector3()); const c = b.getCenter(new THREE.Vector3());
  const k = size / Math.max(s.x, s.y, s.z);
  const wrap = new THREE.Group(); obj.position.sub(c); wrap.add(obj); wrap.scale.setScalar(k);
  // image-to-3D exports often come out shiny or metallic; force everything matte, like clay
  obj.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; for (const mt of [].concat(m.material)) if (mt && 'metalness' in mt && !mt.sheen) { mt.metalness = 0; mt.roughness = Math.max(mt.roughness ?? 1, 0.75); } } });
  const outer = new THREE.Group(); outer.add(wrap); wrap.position.y = (s.y * k) / 2; return outer;
}

// Shared studio: soft key light + room environment + a shadow-catcher floor.
export function makeStage(THREE, RoomEnvironment, renderer) {
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(3, 7, 5); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 10; key.shadow.blurSamples = 16;
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.5, far: 20 });
  scene.add(key); scene.add(new THREE.HemisphereLight(0xffffff, 0xe8e2d8, 0.5));
  const floor = new THREE.Mesh(new THREE.CircleGeometry(2.6, 64), new THREE.ShadowMaterial({ opacity: 0.12 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
  camera.position.set(0, 3.3, 6.0); camera.lookAt(0, 0.75, 0);
  return { scene, camera, floor };
}
