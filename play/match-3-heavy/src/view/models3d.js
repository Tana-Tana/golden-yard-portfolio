import * as THREE from 'three';
import PETS from './pets.js';
// Low-poly models in one vertex-coloured mesh each, so an object costs one draw call. y is up, pets face +z.

export const plain = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0, ...o });
const tint = new THREE.Color(), cache = new Map();
const once = (key, make) => cache.get(key) ?? cache.set(key, make()).get(key);

// ---- geometry helpers ----
/** One coloured piece. `p` position, `r` rotation, `s` scale. */
export function part(geo, color, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1] } = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position.count, col = new Float32Array(n * 3);
  tint.set(color); for (let i = 0; i < n; i++) tint.toArray(col, i * 3);
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s)));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
export function merge(parts) {
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) {
    const a = new Float32Array(parts.reduce((n, g) => n + g.attributes[name].array.length, 0)); let o = 0;
    for (const g of parts) { a.set(g.attributes[name].array, o); o += g.attributes[name].array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(a, 3));
  }
  out.computeBoundingSphere();
  return out;
}
export const ball = (r = 1, w = 20, h = 14) => new THREE.SphereGeometry(r, w, h);
/** Slab w (x) by d (z) with rounded corners, its top at y = 0. */
export function slab(w, h, d, r = 0.2, b = 0.05) {
  const s = new THREE.Shape(), x = w / 2 - b, y = d / 2 - b; r = Math.max(0.01, Math.min(r, x, y)); b = Math.min(b, h / 2.01);
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  const g = new THREE.ExtrudeGeometry(s, { depth: h - b * 2, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 6 });
  return g.rotateX(-Math.PI / 2).translate(0, b - h, 0);
}

// ---- pets ----
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
/** Kenney's palette is muted; this makes it candy-bright. */
const hsl = {};
function brighten(kind, col) {
  col.getHSL(hsl, THREE.SRGBColorSpace); let { h, s, l } = hsl;
  if (l > 0.55 && Math.max(col.r, col.g, col.b) - Math.min(col.r, col.g, col.b) < 0.2) { s *= 0.4; l = 0.7 + l * 0.3; }   // whites stay white
  else if (kind === 'pig') { s = Math.min(1, s * 1.4 + 0.1); l = l * 0.92 + 0.04; }
  else if (s > 0.15) {
    if (kind === 'chick' && h > 0.06 && h < 0.16) h = Math.max(h, 0.13); else if (kind === 'beetle' && h > 0.6) { h = 0.755; l += 0.08; }
    s = Math.min(1, s * 1.5 + 0.1); l = l > 0.55 ? 0.55 + (l - 0.55) * 0.5 : l * 1.05 + 0.03;   // less white, more colour
  }
  return col.setHSL(h, s, l, THREE.SRGBColorSpace);
}
const raw = kind => once('raw-' + kind, () => {
  const d = PETS[kind], rgb = new Uint8Array(bytes(d.col)), col = new Float32Array(rgb.length);
  for (let i = 0; i < rgb.length; i += 3) brighten(kind, tint.setRGB(rgb[i] / 255, rgb[i + 1] / 255, rgb[i + 2] / 255, THREE.SRGBColorSpace)).toArray(col, i);
  return { pos: new Int16Array(bytes(d.pos)), nor: new Int8Array(bytes(d.nor)), idx: new THREE.BufferAttribute(new Uint16Array(bytes(d.idx)), 1), col: new THREE.BufferAttribute(col, 3), parts: d.parts };
});
const PET = 0.86 / 1.25;   // Kenney's cubes are 1.25 wide; ours fill 0.86 of a cell at size 1
export const WALK_FRAMES = 6;
/** pose: 'rest', 'sleep' or 'walk0'..'walk5'. Feet at y = 0. */
export const petModel = (kind, pose = 'rest') => once(`${kind}-${pose}`, () => {
  const { pos, nor, idx, col, parts } = raw(kind), P = new Float32Array(pos.length), N = new Float32Array(pos.length), v = new THREE.Vector3(), m = new THREE.Matrix4(), nm = new THREE.Matrix3();
  for (const { name, at, n, poses } of parts) {
    const k = /tail/.test(name) ? 0.55 : /wing/.test(name) ? 0.8 : 1;   // tall tails would cover the pet behind, wide wings the one beside
    const a = poses[pose]; m.set(a[0], a[3], a[6], a[9], a[1], a[4], a[7], a[10], a[2], a[5], a[8], a[11], 0, 0, 0, 1); nm.getNormalMatrix(m);
    for (let i = at * 3; i < (at + n) * 3; i += 3) {
      v.set(pos[i], pos[i + 1], pos[i + 2]).multiplyScalar(k / 8191).applyMatrix4(m).multiplyScalar(PET).toArray(P, i);
      v.set(nor[i], nor[i + 1], nor[i + 2]).applyMatrix3(nm).normalize().toArray(N, i);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setIndex(idx); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', col); g.computeBoundingSphere();
  return g;
});

/** Tag on top of a pet's head: the only sign of weight. One white dot per step it moves the scale, on dark so it reads on any coat. */
export const tagModel = n => once('tag' + n, () => merge([part(slab(0.27 * n + 0.13, 0.1, 0.4, 0.2, 0.04), '#2b3580', { p: [0, 0.1, 0] }),
  ...Array.from({ length: n }, (_, i) => part(ball(0.105, 16, 10), '#ffffff', { p: [(i - (n - 1) / 2) * 0.27, 0.1, 0], s: [1, 0.35, 1] }))]).rotateX(0.35));

/** Height of the head where the tag sits, measured on the model, so any pet can be swapped in. */
export const headTop = kind => once('top-' + kind, () => {
  const mesh = new THREE.Mesh(petModel(kind), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
  const hits = [-0.22, 0, 0.22].flatMap(x => [-0.08, 0.12].map(z => { ray.set(new THREE.Vector3(x, 4, z), down); return ray.intersectObject(mesh)[0]?.point.y ?? 0; }));
  return Math.max(...hits);
});

// ---- obstacles ----
const question = (y, z, s, c) => [
  part(new THREE.TorusGeometry(0.15 * s, 0.05 * s, 8, 16, Math.PI * 1.45), c, { r: [0, 0, -Math.PI * 0.45], p: [0, y + 0.12 * s, z] }),
  part(new THREE.CapsuleGeometry(0.05 * s, 0.06 * s, 4, 8), c, { p: [0, y - 0.08 * s, z] }), part(ball(0.065 * s, 10, 8), c, { p: [0, y - 0.27 * s, z] })];
/** Barrel over a pet you cannot see yet. Its tag sits on the lid, so weight can still be read. */
export const barrelModel = () => once('barrel', () => {
  const side = new THREE.LatheGeometry([[0, 0], [0.36, 0], [0.43, 0.2], [0.45, 0.42], [0.43, 0.64], [0.36, 0.84], [0.31, 0.84], [0.3, 0.78], [0, 0.78]].map(([x, y]) => new THREE.Vector2(x, y)), 14);
  return merge([part(side, '#e0954a'), part(new THREE.CylinderGeometry(0.305, 0.305, 0.02, 14), '#ffc27a', { p: [0, 0.79, 0] }),
    ...[0.2, 0.64].map(y => part(new THREE.TorusGeometry(0.43, 0.035, 8, 20), '#7b8cff', { r: [Math.PI / 2, 0, 0], p: [0, y, 0] })), ...question(0.44, 0.45, 1.05, '#ffffff')]);
});
/** Pipe with its mouth towards -z, the way out. */
export const pipeModel = () => once('pipe', () => merge([
  part(slab(0.86, 0.72, 0.62, 0.2, 0.08), '#22cfa0', { p: [0, 0.72, 0.14] }),
  part(new THREE.CylinderGeometry(0.4, 0.4, 0.26, 24), '#5ff0c4', { r: [Math.PI / 2, 0, 0], p: [0, 0.4, -0.28] }),
  part(new THREE.CylinderGeometry(0.29, 0.29, 0.27, 20), '#0e7f68', { r: [Math.PI / 2, 0, 0], p: [0, 0.4, -0.285] })]));
/** Ice block around a pet: a clear shell drawn see-through, so the pet inside can be told. */
export const iceModel = () => once('ice', () => part(slab(1, 1.04, 1, 0.16, 0.07), '#a5e6ff', { p: [0, 1.05, 0.03] }));
/** Snow, icicles and glints on the shell. */
export const frostModel = () => once('frost', () => merge([
  ...[[-0.36, 1.06, 0.3, 0.17], [0.38, 1.06, 0.34, 0.14], [0.4, 1.06, -0.26, 0.17], [-0.38, 1.06, -0.24, 0.14]].map(([x, y, z, r]) => part(ball(r, 12, 8), '#ffffff', { p: [x, y, z], s: [1.15, 0.5, 1] })),
  ...[[-0.44, 0.24], [-0.31, 0.34], [0.33, 0.2], [0.45, 0.32]].map(([x, h]) => part(new THREE.ConeGeometry(0.065, h, 8), '#ffffff', { r: [Math.PI, 0, 0], p: [x, 1.03 - h / 2, 0.53] })),
  ...[-0.4, 0.42].map((x, i) => part(ball(0.13, 12, 8), '#ffffff', { p: [x, 0.05, 0.48 - i * 0.05], s: [1.3, 0.6, 1] })),
  ...[[-0.3, 0.34, 0.24], [-0.19, 0.27, 0.13]].map(([x, y, h]) => part(new THREE.CapsuleGeometry(0.022, h, 4, 8), '#ffffff', { r: [0, 0, -0.5], p: [x, y, 0.53] }))]));
const twist = i => (i % 2 ? '#ffffff' : '#ff3d6e');
/** Rope wound around a pet, with a knot in front. */
export const loopModel = () => once('loop', () => {
  const n = 30, sq = t => Math.sign(t) * Math.abs(t) ** 0.55, at = i => { const a = i / n * Math.PI * 2; return new THREE.Vector3(sq(Math.cos(a)) * 0.47, 0.24, sq(Math.sin(a)) * 0.45 + 0.02); };
  return merge(Array.from({ length: n }, (_, i) => part(ball(0.088, 8, 6), twist(Math.floor(i / 2)), { p: at(i).toArray() })));
});
/** One bead of the rope between two pets; the view strings them along. */
export const ROPE_BEADS = 12;
export const beadModel = i => once('bead' + Math.floor(i / 2) % 2, () => part(ball(0.125, 10, 8), twist(Math.floor(i / 2))));
/** Lit floor under a pet that can leave now. */
export const padModel = () => once('pad', () => part(slab(1.08, 0.05, 1.22, 0.2, 0.02), '#ffffff', { p: [0, 0.035, 0] }));
export const blockModel = () => once('block', () => part(slab(1.08, 0.62, 1.16, 0.2, 0.08), '#8aa4ff', { p: [0, 0.62, 0] }));

// ---- board, tray, scale ----
/** Board in any shape: a frame and a tile per cell, a rim wherever the board ends except on the way out.
 *  `is(r, c)` tells whether a cell belongs to it. Floor at y = 0; each half has its own shade. */
export const boardModel = (rows, cols, pitch, across, is) => {
  const out = [], rim = '#7d95ff';
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (!is(r, c)) continue;
    const x = (c - (cols - 1) / 2) * across, z = ((rows - 1) / 2 - r) * pitch, side = Math.sign(c - (cols - 1) / 2), odd = (r + c) % 2;
    out.push(part(slab(across + 0.3, 0.36, pitch + 0.3, 0.2, 0.07), '#4f6bff', { p: [x, -0.02, z] }));
    out.push(part(slab(across - 0.05, 0.06, pitch - 0.05, 0.16, 0.02), side < 0 ? ['#bfe0ff', '#aed6ff'][odd] : side > 0 ? ['#ffcfe6', '#ffc0dd'][odd] : ['#ddd6ff', '#d0c8ff'][odd], { p: [x, 0.015, z] }));
    for (const k of [-1, 1]) if (!is(r, c + k)) out.push(part(slab(0.17, 0.34, pitch + 0.17, 0.08, 0.05), rim, { p: [x + k * (across / 2 + 0.07), 0.16, z] }));
    if (!is(r - 1, c)) out.push(part(slab(across + 0.3, 0.34, 0.17, 0.08, 0.05), rim, { p: [x, 0.16, z + pitch / 2 + 0.07] }));
  }
  return merge(out);
};
export const trayModel = (slots, back = '#ffffff', pad = '#c4dcff') => once('tray' + slots, () => merge([
  part(slab(slots + 0.4, 0.3, 1.36, 0.3, 0.07), back), ...Array.from({ length: slots }, (_, i) => part(slab(0.9, 0.04, 1.1, 0.18, 0.015), pad, { p: [i - (slots - 1) / 2, 0.015, 0] }))]));
/** The balance's foot: a cream base on the ground. */
export const baseModel = () => once('base', () => merge([
  part(slab(6.9, 0.3, 1.5, 0.5, 0.09), '#ff8f1f', { p: [0, 0.3, 0] }), part(slab(6.6, 0.12, 1.24, 0.42, 0.05), '#ffd02e', { p: [0, 0.4, 0] }),
  ...[-1, 1].map(k => part(new THREE.CylinderGeometry(0.36, 0.42, 0.14, 24), '#2f3c73', { p: [k * 2.85, 0.46, 0] }))]));
/** Spring one unit tall; the view stretches and squeezes it as the board rolls. */
export const springModel = () => once('spring', () => part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 49 }, (_, i) => new THREE.Vector3(Math.cos(i * Math.PI / 6) * 0.24, i / 48, Math.sin(i * Math.PI / 6) * 0.24))), 96, 0.06, 8), '#eef2ff'));
export const knobModel = () => once('knob', () => merge([part(new THREE.CylinderGeometry(0.36, 0.36, 0.14, 24), '#ffd02e'), part(ball(0.2), '#fff1c2', { p: [0, 0.07, 0], s: [1, 0.5, 1] })]));

// Dial: lies in x/z with its hub at the origin and the scale's middle towards -z.
export const DIAL_R = 2.02;
const dome = r => { const s = new THREE.Shape(), b = 0.52, c = 0.4; s.moveTo(r, 0); s.absarc(0, 0, r, 0, Math.PI); s.lineTo(-r, -b + c); s.quadraticCurveTo(-r, -b, -r + c, -b); s.lineTo(r - c, -b); s.quadraticCurveTo(r, -b, r, -b + c); s.lineTo(r, 0); return s; };
const plate = (shape, h, y, bevel = 0.05) => new THREE.ExtrudeGeometry(shape, { depth: h, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 40 }).rotateX(-Math.PI / 2).translate(0, y, 0);
export const dialModel = () => once('dial', () => merge([
  part(plate(dome(DIAL_R + 0.14), 0.4, -0.45, 0.09), '#ff8f1f'), part(plate(dome(DIAL_R + 0.02), 0.1, -0.02, 0.05), '#ffd02e'),
  part(plate(dome(DIAL_R - 0.16), 0.02, 0.1, 0.02), '#fffaf0'),
  part(new THREE.RingGeometry(0.98, 1.03, 48, 1, 0.35, Math.PI - 0.7).rotateX(-Math.PI / 2), '#d9dff5', { p: [0, 0.15, 0] }),
  ...[-1, 1].map(k => part(ball(0.09), '#ff8f1f', { p: [k * 1.45, 0.14, 0.24], s: [1, 0.5, 1] }))]));
/** One step of the scale: a slice of a ring, `a` radians wide. */
export const stepModel = a => { const s = new THREE.Shape(), h = Math.max(0.03, a / 2 - 0.022), m = Math.PI / 2; s.absarc(0, 0, 1.68, m - h, m + h); s.absarc(0, 0, 1.16, m + h, m - h, true); return part(plate(s, 0.05, 0.15, 0.025), '#ffffff'); };
export const needleModel = () => once('needle', () => { const s = new THREE.Shape(); s.moveTo(-0.11, -0.3); s.lineTo(0.11, -0.3); s.lineTo(0.035, 1.5); s.lineTo(-0.035, 1.5); return part(plate(s, 0.06, 0.3, 0.025), '#2f3c73'); });
export const hubModel = () => once('hub', () => merge([part(new THREE.CylinderGeometry(0.28, 0.31, 0.2, 32), '#2f3c73', { p: [0, 0.38, 0] }), part(ball(0.17), '#ffd02e', { p: [0, 0.46, 0], s: [1, 0.55, 1] })]));

// ---- surroundings ----
/** Soft studio light for the plastic look: a bright ceiling panel over a pale blue room. */
export function studio(renderer) {
  const room = new THREE.Scene(), glow = (geo, color, k, y = 0) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide })); m.position.y = y; room.add(m); };
  glow(new THREE.SphereGeometry(10, 24, 16), '#cfdcff', 0.75); glow(new THREE.PlaneGeometry(9, 6).rotateX(Math.PI / 2), '#ffffff', 4, 6); glow(new THREE.PlaneGeometry(20, 20).rotateX(Math.PI / 2), '#93a9ff', 0.7, -5);
  const gen = new THREE.PMREMGenerator(renderer), map = gen.fromScene(room, 0.04).texture; gen.dispose();
  return map;
}
/** Floor colour: light around the board, deeper towards the edges of the screen. */
export function floorTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), l = g.createRadialGradient(256, 256, 10, 256, 256, 256);
  l.addColorStop(0, '#c8f1ff'); l.addColorStop(0.45, '#86d6ff'); l.addColorStop(1, '#3fa9ff'); g.fillStyle = l; g.fillRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
