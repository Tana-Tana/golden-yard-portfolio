import * as THREE from 'three';
import { plain, ball, petModel, tagModel, headTop, padModel, WALK_FRAMES, barrelModel, pipeModel, iceModel, frostModel, loopModel, beadModel, ROPE_BEADS, blockModel, boardModel, trayModel, baseModel, springModel, knobModel, dialModel, stepModel, needleModel, hubModel, studio, floorTexture } from './models3d.js';
import { Tweens, ease } from './tweens.js';
import { Particles } from './particles.js';
import { TRAY_SIZE, STEP_OUT } from '../core/game.js';

const SKY = '#3fa9ff';
const COL = 1.18, ROW = 1.3, CAM_PITCH = 1.03;                // spacing in pet widths; steep look down, with the way out at the top
const HEIGHT = 1.2, LEAN = 0.24;                   // board floor above the ground; its roll at the tipping point
const BACK = -0.3;                                 // resting pets lean back to look up at the player
const DIAL_SPAN = 1.32, DIAL_TILT = 0.52;          // half the angle the needle can swing; the dial leans up to the player
const SPRING_X = 2.85, SMALL = 0.62, BIG = 1.12, FOOT = 0.32;        // the scale stays small so the board and tray can be big
const SIZE = 0.88;                                  // every pet is one size
const STEP = 0.1;                                  // seconds per cell walked
const PAPER = ['#ff5a5f', '#ffd21f', '#2fd05a', '#38b6ff', '#ff7ac6', '#ffffff'];
const COAT = { chick: '#ffd21f', dragon: '#35d06c', skunk: '#5b5a78', pig: '#ff86bd', fox: '#ff8a3c', beetle: '#8f55f5', crab: '#ff4d3d', unicorn: '#ffffff' };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const turned = (x = 0, y = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, 0, 'YXZ'));

/** Draws a Game and plays back its events. Holds no rules: it only reads core state. */
export class BoardView {
  constructor(canvas, { reducedMotion = false } = {}) {
    this.calm = reducedMotion; this.canvas = canvas;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(SKY);
    this.camera = new THREE.PerspectiveCamera(24, 1, 1, 120);
    this.tweens = new Tweens();
    this.meshes = new Map(); this.trips = new Map(); this.popping = new Set(); this.trios = []; this.shown = []; this.loose = []; this.shake = 0; this.onClear = null; this.beads = []; this.pipes = []; this.ropes = []; this.props = [];
    this.lean = { a: 0, v: 0 }; this.point = { a: 0, v: 0 };
    this.spilled = 0; this.sway = false; this.hoverIds = []; this.allowed = null; this.time = 0; this.dirty = true; this.nextWiggle = 2;

    this.mat = { top: plain(), boxed: plain({ color: '#eef0f8' }), hover: plain({ emissive: '#ffffff', emissiveIntensity: 0.16 }), ice: plain({ transparent: true, opacity: 0.36, roughness: 0.08, emissive: '#5ccfff', emissiveIntensity: 0.25, depthWrite: false }) };
    this.scene.environment = studio(r); this.scene.environmentIntensity = 0.45;
    const sun = new THREE.DirectionalLight('#fff3dc', 1.6); sun.position.set(-5, 14, 3); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 9, bottom: -9, near: 1, far: 32 }); sun.shadow.normalBias = 0.04; sun.shadow.radius = 6; sun.shadow.intensity = 0.75;
    this.scene.add(sun, sun.target);
    const flat = (geo, mat, y) => { const m = new THREE.Mesh(geo.rotateX(-Math.PI / 2), mat); m.position.y = y; this.scene.add(m); return m; };
    flat(new THREE.PlaneGeometry(34, 34), new THREE.MeshBasicMaterial({ map: floorTexture() }), -0.02);
    flat(new THREE.PlaneGeometry(34, 34), new THREE.ShadowMaterial({ color: '#1c62c4', opacity: 0.34 }), 0).receiveShadow = true;

    this.dust = new Particles(this.scene);
    this.board = new THREE.Group(); this.board.position.y = HEIGHT; this.scene.add(this.board);   // rolls left and right
    this.cells = new THREE.Group(); this.board.add(this.cells);
    this.base = this.#model(baseModel()); this.scene.add(this.base);
    this.springs = [-1, 1].map(k => { const m = this.#model(springModel()), knob = this.#model(knobModel()); m.position.set(k * SPRING_X, 0.18, 0); this.base.add(m); this.board.add(knob); m.userData = { k, knob }; return m; });
    this.dial = this.#model(dialModel()); this.dial.rotation.x = DIAL_TILT; this.scene.add(this.dial);
    this.gauge = new THREE.Group(); this.dial.add(this.gauge);
    this.marker = this.#model(needleModel()); this.hub = this.#model(hubModel());
    this.ghost = new THREE.Mesh(needleModel(), plain({ transparent: true, opacity: 0.4 }));
    this.tray = new THREE.Group(); this.tray.add(this.#model(trayModel(TRAY_SIZE))); this.scene.add(this.tray);
    this.mat3 = new THREE.Group(); this.mat3.add(this.#model(trayModel(STEP_OUT, '#ffd66b', '#fff3cf'))); this.scene.add(this.mat3);

    let last = performance.now();
    const loop = now => { const dt = Math.min(0.04, (now - last) / 1000); last = now; this.#update(dt); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }

  #model(geo, mat = this.mat.top) { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; return m; }
  #shape(m, geo) { if (m.geometry !== geo) { m.geometry = geo; this.dirty = true; } }

  // ---- level set-up ----
  load(game, { showcase = false } = {}) {
    this.game = game; this.showcase = showcase;
    this.tweens.clear(); this.trips.clear(); this.popping.clear(); this.trios = [];
    for (const m of [...this.meshes.values(), ...this.props, ...this.ropes.map(r => r.mesh)]) m.removeFromParent();
    this.meshes.clear(); this.shown = game.tray.slice(); this.loose = []; this.dust.clear(); this.props = []; this.ropes = []; this.spilled = 0; this.hoverIds = []; this.allowed = null;
    this.lean = { a: 0, v: 0 }; this.point = { a: 0, v: 0 };
    this.tray.visible = !showcase;

    const { rows, cols, level } = game;
    const s = this.cell = Math.min(showcase ? 1.4 : 1.12, (showcase ? 7.6 : 6.7) / (cols * COL + 0.3), 8 / (rows * ROW + 0.3));
    this.boardW = (cols * COL + 0.3) * s; this.boardD = (rows * ROW + 0.3) * s;
    if (this.plank) { this.plank.removeFromParent(); this.plank.geometry.dispose(); }
    this.plank = this.#model(boardModel(rows, cols, ROW, COL, (r, c) => (level.map[r]?.[c] ?? ' ') !== ' ')); this.cells.add(this.plank); this.cells.scale.setScalar(s);
    this.base.position.set(0, 0, this.boardD / 2 + FOOT);
    for (const { userData: { k, knob } } of this.springs) { knob.position.set(k * SPRING_X * SMALL, -0.12, this.boardD / 2 + FOOT); knob.scale.setScalar(SMALL); }
    this.tray.scale.setScalar(BIG); this.tray.position.set(0, HEIGHT - 0.1, -this.boardD / 2 - 1.75);
    this.dial.position.set(0, 0.5, this.boardD / 2 + FOOT + 1.12); this.base.scale.set(SMALL, 1, SMALL); this.dial.scale.setScalar(SMALL);
    level.map.forEach((line, r) => [...line].forEach((ch, c) => { if (ch === '#') { const m = this.#model(blockModel()); m.position.copy(this.#cell(r, c)); this.cells.add(m); this.props.push(m); } }));
    this.pipes = game.pipes.map(p => {
      const m = this.#model(pipeModel()), dots = []; m.position.copy(this.#cell(p.r, p.c)); m.rotation.y = Math.atan2(-p.dc, p.dr);
      for (let i = 0; i < 6; i++) { const d = new THREE.Mesh(ball(0.07, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' })); d.scale.y = 0.4; d.position.set((i % 2 - 0.5) * 0.3, 0.73, 0.32 - Math.floor(i / 2) * 0.19); m.add(d); dots.push(d); }
      this.cells.add(m); this.props.push(m); m.userData.dots = dots; return m;
    });

    // Dial: one bead per step of lean, so what a tap will do can be counted.
    const L = level.limit;
    this.gauge.clear(); this.beads = []; this.step = DIAL_SPAN / (L + 1); const slice = stepModel(this.step);
    for (let i = -L - 1; i <= L + 1; i++) {
      const a = Math.abs(i), p = this.#model(slice, plain({ color: a > L ? '#f0453f' : a === L ? '#ff9340' : a >= L - 1 ? '#ffd23f' : '#5fd068' }));
      p.userData.i = i; p.castShadow = false; this.#onDial(p, i);
      this.gauge.add(p); this.beads.push(p);
    }
    this.gauge.add(this.marker, this.ghost, this.hub); this.ghost.visible = false;

    for (const it of game.items) { const m = this.#model(petModel(it.kind)); m.userData.id = it.id; m.add(m.userData.tag = this.#model(tagModel(1)));
      const ice = m.userData.ice = new THREE.Mesh(iceModel(), this.mat.ice), loop = m.userData.loop = this.#model(loopModel()); ice.add(this.#model(frostModel())); m.add(ice, loop); ice.visible = loop.visible = false; m.visible = false; this.meshes.set(it.id, m); }
    this.sync({ drop: !this.calm }); this.fit();
  }

  /** Turns a needle or a step of the dial to i steps from the middle. */
  #onDial(m, i) { m.rotation.y = -i * this.step; }
  /** The last row of the core's grid is the way out, so it lies farthest from the player. */
  #cell(r, c) { return V((c - (this.game.cols - 1) / 2) * COL, 0.015, ((this.game.rows - 1) / 2 - r) * ROW); }
  #floor(id, r, c) { return this.#cell(r, c).add(V(0, 0.02, 0.05)); }
  #home(id) { const at = this.game.locate(id); return at && { parent: this.cells, pos: this.#floor(id, at.row, at.col), scale: SIZE, turn: BACK }; }
  #slot(i, id) { return { parent: this.tray, pos: V(Math.min(i, TRAY_SIZE - 0.6) - (TRAY_SIZE - 1) / 2, 0.02, 0.2), scale: SIZE * 0.94, turn: BACK }; }
  #seat(i, id) { return { parent: this.mat3, pos: V(i - (STEP_OUT - 1) / 2, 0.02, 0.2), scale: SIZE * 0.94, turn: BACK }; }
  /** Looks: in a barrel, asleep while boxed in, awake when it can go. */
  #dress(id) {
    const g = this.game, m = this.meshes.get(id), boxed = !!g.locate(id) && !g.canPick(id) && g.status === 'playing';
    this.#shape(m, g.hidden.includes(id) ? barrelModel() : petModel(g.items[id].kind, boxed ? 'sleep' : 'rest'));
    const w = m.userData.tag; w.visible = !!g.locate(id); if (w.visible) { this.#shape(w, tagModel(g.weight(id))); w.scale.setScalar(1); w.position.set(0, g.hidden.includes(id) ? 0.84 : g.frozen.includes(id) ? 1.03 : headTop(g.items[id].kind) - 0.02, 0.05); }
    m.userData.ice.visible = g.frozen.includes(id); m.userData.loop.visible = !!g.locate(id) && g.partner(id) !== null;
    m.material = boxed && !g.hidden.includes(id) ? this.mat.boxed : this.mat.top;
  }

  #move(m, to, { dur = 0.32, delay = 0, arc = 0, fn = ease.out, done } = {}) {
    to.parent.attach(m); m.visible = true;
    const p0 = m.position.clone(), s0 = m.scale.x, q0 = m.quaternion.clone(), q1 = turned(to.turn ?? BACK);
    this.tweens.add(m, { dur, delay, fn, done, step: (e, k) => {
      m.position.lerpVectors(p0, to.pos, e); const up = Math.sin(k * Math.PI) * arc; m.position.y += up;
      m.scale.setScalar(s0 + (to.scale - s0) * e); m.quaternion.slerpQuaternions(q0, q1, Math.min(1, e));
    } });
  }
  #squash(m, scale, amount = 0.18, dur = 0.3) {
    this.tweens.add(m, { dur, fn: k => k, step: k => { const w = Math.sin(k * Math.PI * 2.5) * (1 - k) * amount; m.scale.set(scale * (1 + w), scale * (1 - w), scale * (1 + w)); }, done: () => m.scale.setScalar(scale) });
  }
  /** Walks along the open floor and out at the top, then leaps into its tray slot. The slot may change on the way. */
  #walk(id, path, delay, arrive) {
    const m = this.meshes.get(id), kind = this.game.items[id].kind, stops = path.map(([r, c]) => this.#floor(id, r, c)), s = SIZE;
    stops.push(stops.at(-1).clone().add(V(0, 0, -0.75)));
    this.trips.set(id, arrive);
    const leap = () => {
      this.#snap(id);
      this.#puff(m, 5); this.#shape(m, petModel(kind)); this.tray.attach(m);
      const p0 = m.position.clone(), q0 = m.quaternion.clone(), q1 = turned(BACK), s0 = m.scale.x;
      this.tweens.add(m, { dur: 0.32, fn: k => k, step: k => {
        const to = this.#slot(Math.max(0, this.shown.indexOf(id)), id);
        m.position.lerpVectors(p0, to.pos, ease.inOut(k)); m.position.y += Math.sin(k * Math.PI) * 1.1; m.scale.setScalar(s0 + (to.scale - s0) * k); m.quaternion.slerpQuaternions(q0, q1, k); m.userData.tag.scale.setScalar(Math.max(0.001, 1 - k * 2));
      }, done: () => { m.userData.tag.visible = false; this.trips.delete(id); arrive(); } });
    };
    let yaw = 0;
    this.tweens.add(m, { dur: (stops.length - 1) * STEP, delay, fn: k => k, step: k => {
      const f = k * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(f)), a = stops[i], b = stops[i + 1];
      m.position.lerpVectors(a, b, f - i); this.#shape(m, petModel(kind, `walk${Math.floor(f * WALK_FRAMES) % WALK_FRAMES}`));
      let d = Math.atan2(b.x - a.x, b.z - a.z) - yaw; d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2; yaw += d * 0.35;
      m.quaternion.copy(turned(0, yaw)); m.scale.setScalar(s);
    }, done: leap });
  }

  /** Sends everything to where the core says it is, from any state. */
  sync({ drop = false, dur = 0.3 } = {}) {
    const g = this.game, on = g.gridIds(), known = new Set([...on, ...this.shown, ...g.bench]);
    for (const [id, m] of this.meshes) if (!known.has(id) && !this.tweens.map.has(m)) m.visible = false;
    for (const id of on) {
      const m = this.meshes.get(id), to = this.#home(id);
      this.#dress(id);
      if (drop) {
        const at = g.locate(id);
        this.cells.add(m); m.scale.setScalar(to.scale); m.quaternion.copy(turned(BACK)); m.position.copy(to.pos);
        this.tweens.add(m, { dur: 0.34, delay: 0.05 + (g.rows - at.row) * 0.05 + at.col * 0.025, step: e => { m.visible = true; m.position.set(to.pos.x, to.pos.y + 7 * (1 - e), to.pos.z); }, done: () => this.#squash(m, to.scale) });
      } else if (m.parent !== this.cells || !m.visible || !this.tweens.map.has(m) && m.position.distanceTo(to.pos) > 0.004) this.#move(m, to, { dur });
    }
    this.#line();
    g.bench.forEach((id, i) => { this.#dress(id); this.#move(this.meshes.get(id), this.#seat(i, id), { dur }); });
    this.#stuff();
  }
  /** Closes up the tray row, leaving pets still on their way alone. */
  #line() {
    this.shown.forEach((id, i) => {
      if (this.trips.has(id) || this.popping.has(id)) return;
      const m = this.meshes.get(id), to = this.#slot(i, id);
      this.#dress(id); if (m.parent !== this.tray || !m.visible || m.position.distanceTo(to.pos) > 0.004) this.#move(m, to, { dur: 0.18 });
    });
  }
  /** White floor under everyone who can be tapped now. */
  #light() {
    const g = this.game;
    for (const m of this.pads ?? []) m.removeFromParent();
    this.pads = g.status !== 'playing' || this.showcase ? [] : g.pickable().filter(id => !this.allowed || this.allowed(id)).map(id => {
      const m = new THREE.Mesh(padModel(), this.mat.top), at = g.locate(id); m.receiveShadow = true; m.position.copy(this.#cell(at.row, at.col)); this.cells.add(m); return m;
    });
  }
  /** Pipes, ropes and the bench mat. */
  #stuff() {
    const g = this.game;
    this.#light();
    g.pipes.forEach((p, i) => { const m = this.pipes[i]; m.visible = !p.done; m.userData.dots.forEach((d, k) => { d.visible = k < p.queue.length; }); });
    for (const [a, b] of g.ropes) if (!this.ropes.some(r => r.a === a)) {
      const mesh = new THREE.Group(); for (let i = 0; i < ROPE_BEADS; i++) mesh.add(this.#model(beadModel(i)));
      this.cells.add(mesh); this.ropes.push({ a, b, mesh });
    }
    this.ropes = this.ropes.filter(r => g.partner(r.a) !== null || this.trips.has(r.a) && this.trips.has(r.b) || (r.mesh.removeFromParent(), false));
    this.mat3.visible = g.bench.length > 0;
    this.dirty = true;
  }

  /** Strings each rope between its two pets, also while they walk. */
  #tie() {
    const p = V(), q = V();
    for (const { a, b, mesh } of this.ropes) {
      const A = this.meshes.get(a), B = this.meshes.get(b); mesh.visible = A.visible && B.visible;
      this.cells.worldToLocal(A.getWorldPosition(p)); this.cells.worldToLocal(B.getWorldPosition(q));
      const gap = p.distanceTo(q) || 1, inset = Math.min(0.4, gap * 0.3), sag = Math.max(0.04, 0.22 - gap * 0.06);
      const dir = q.clone().sub(p).divideScalar(gap); p.addScaledVector(dir, inset); q.addScaledVector(dir, -inset);
      mesh.children.forEach((o, i) => { const k = i / (ROPE_BEADS - 1); o.position.lerpVectors(p, q, k); o.position.y += 0.56 - Math.sin(k * Math.PI) * sag; o.position.z += Math.abs(dir.x) * 0.34; });
    }
  }
  /** The first of a pair reached the tray's edge: the rope snaps. */
  #snap(id) {
    const r = this.ropes.find(r => r.a === id || r.b === id); if (!r) return;
    this.#burst(r.mesh.children[ROPE_BEADS >> 1], 16, ['#ff3d6e', '#ffffff']);
    r.mesh.removeFromParent(); this.ropes = this.ropes.filter(x => x !== r);
    for (const i of [r.a, r.b]) this.meshes.get(i).userData.loop.visible = false;
  }

  // ---- playback ----
  play(events) {
    const g = this.game; this.hover(null);
    let wait = 0, trio = null;
    for (const e of events) {
      if (e.type === 'pick') {
        const m = this.meshes.get(e.id), same = this.shown.findLastIndex(t => g.items[t].kind === g.items[e.id].kind);
        this.shown.splice(same < 0 ? this.shown.length : same + 1, 0, e.id);
        this.#shape(m, petModel(g.items[e.id].kind)); m.material = this.mat.top;
        const land = () => { this.#puff(m, 6); this.#squash(m, SIZE * 0.94, 0.3, 0.4); this.#clear(); };
        if (e.path) { this.#walk(e.id, e.path, wait, land); wait += 0.12; }
        else { this.trips.set(e.id, land); this.#move(m, this.#slot(this.shown.indexOf(e.id), e.id), { dur: 0.3, arc: 0.7, done: () => { this.trips.delete(e.id); land(); } }); }
      } else if (e.type === 'match') { trio = e.ids; this.trios.push(e.ids); }
      else if (e.type === 'spawn') {
        const m = this.meshes.get(e.id), p = this.#cell(g.pipes[e.pipe].r, g.pipes[e.pipe].c);
        this.cells.add(m); m.position.copy(p); m.scale.setScalar(0.2); m.quaternion.copy(turned(BACK)); m.visible = false; this.#dress(e.id);
        this.#move(m, this.#home(e.id), { dur: 0.28, delay: 0.14 });
      } else if (e.type === 'reveal') for (const id of e.ids) { const m = this.meshes.get(id); this.#burst(m, 22, ['#e0954a', '#ffc27a', '#b06a2c', '#ffffff']); this.#dress(id); this.#squash(m, SIZE, 0.3, 0.5); }
      else if (e.type === 'thaw') for (const id of e.ids) { const m = this.meshes.get(id); this.#burst(m, 30, ['#7fdcff', '#c9f3ff', '#ffffff']); this.#dress(id); this.#squash(m, SIZE, 0.32, 0.5); }
      else if (e.type === 'magnet') {
        this.shown = this.shown.filter(id => !e.ids.includes(id));
        e.ids.forEach((id, i) => { const m = this.meshes.get(id); this.trips.delete(id); this.#shape(m, petModel(e.kind)); m.material = this.mat.top; m.userData.tag.visible = m.userData.ice.visible = m.userData.loop.visible = false;
          if (!m.visible) { this.scene.add(m); m.position.set(0, HEIGHT + 2, 0); m.scale.setScalar(0.2); }
          this.#move(m, { parent: this.scene, pos: V((i - 1) * 1.4, HEIGHT + 2.2, 0), scale: SIZE * 1.4 }, { dur: 0.45, delay: i * 0.05, arc: 0.4, done: i === 2 ? () => this.#blast(e.ids) : undefined }); });
      } else if (e.type === 'undo') { for (const r of this.ropes) r.mesh.removeFromParent(); this.ropes = []; this.trips.clear(); this.trios = []; this.popping.clear(); this.spilled = 0; this.loose = []; this.shown = g.tray.slice(); for (const m of this.meshes.values()) this.tweens.stop(m); }
      else if (e.type === 'stepOut') { e.ids.forEach(id => this.trips.delete(id)); this.shown = this.shown.filter(id => !e.ids.includes(id)); }
      else if (e.type === 'shuffle') g.gridIds().forEach((id, i) => {
        const m = this.meshes.get(id), to = this.#home(id), s0 = m.scale.x; let swapped = false;
        this.tweens.add(m, { dur: 0.55, delay: (i % 9) * 0.02, fn: k => k, step: k => {
          if (k >= 0.5 && !swapped) { swapped = true; this.#dress(id); m.position.copy(to.pos); }
          m.quaternion.copy(turned(BACK, (swapped ? k - 1 : k) * Math.PI)); m.scale.setScalar(swapped ? to.scale : s0);
        }, done: () => { m.scale.setScalar(to.scale); m.quaternion.copy(turned(BACK)); } });
      });
    }
    if (events.some(e => e.type === 'shuffle')) this.#stuff(); else this.sync({ dur: 0.4 });
    if (events.some(e => e.reason === 'topple')) this.#spill();
  }
  /** Pops each finished trio once all three have landed. */
  #clear() {
    for (const ids of [...this.trios]) {
      if (ids.some(id => this.trips.has(id))) continue;
      this.trios = this.trios.filter(t => t !== ids); this.#blast(ids);
    }
  }
  /** Three of a kind jump together and splash apart. */
  #blast(ids) {
    const three = ids.map(id => this.meshes.get(id)), mid = V(); ids.forEach(id => this.popping.add(id));
    for (const m of three) { this.scene.attach(m); mid.add(m.position); }
    mid.divideScalar(3).add(V(0, 0.9, 0.2));
    three.forEach((m, i) => {
      const p0 = m.position.clone(), s0 = m.scale.x;
      this.tweens.add(m, { dur: 0.3, fn: k => k, step: k => {
        const e = k * k; m.position.lerpVectors(p0, mid, e); m.position.y += Math.sin(k * Math.PI) * 0.7; m.quaternion.copy(turned(BACK, k * k * 7)); m.scale.setScalar(s0 * (1 + 0.35 * Math.sin(k * Math.PI)));
      }, done: i < 2 ? undefined : () => {
        const kind = this.game.items[ids[0]].kind;
        for (const o of three) o.visible = false;
        if (!this.calm) {
          this.dust.emit(mid, 34, { colors: [COAT[kind], COAT[kind], '#ffffff'], out: 4.5, up: 6, size: 0.3, life: 0.8 });
          this.dust.emit(mid, 30, { colors: PAPER, out: 5.5, up: 8, size: 0.24, life: 1.3, flat: 0.15, gravity: 11 });
          this.#ring(mid); this.shake = 0.16;
        }
        this.onClear?.(...this.#onScreen(mid.clone()));
        ids.forEach(id => this.popping.delete(id)); this.shown = this.shown.filter(t => !ids.includes(t));
        if (!this.popping.size) { if (!this.trios.length) this.shown = this.game.tray.slice(); this.#line(); }
      } });
    });
  }
  /** Shock ring that opens and fades. */
  #ring(p) {
    this.ringGeo ??= new THREE.RingGeometry(0.72, 1, 40).rotateX(-Math.PI / 2 + 0.5);
    const m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.position.copy(p); this.scene.add(m);
    this.tweens.add(m, { dur: 0.4, step: e => { m.scale.setScalar(0.3 + e * 2.6); m.material.opacity = (1 - e) * 0.9; }, done: () => { m.removeFromParent(); m.material.dispose(); } });
  }
  #burst(at, n, colors) { if (!this.calm) this.dust.emit(at.getWorldPosition(V()).add(V(0, 0.5, 0)), n, { colors, out: 3.5, up: 5.5, size: 0.24, flat: 0.45 }); }
  #puff(at, n) { if (!this.calm) this.dust.emit(at.getWorldPosition(V()), n, { colors: ['#ffffff', '#dfe8ff'], out: 1.8, up: 1.4, size: 0.26, life: 0.4, gravity: 2 }); }
  /** Confetti from both sides and above when a level is cleared. */
  celebrate() {
    if (this.calm) return;
    for (let i = 0; i < 5; i++) this.tweens.add({}, { dur: 0.01, delay: 0.35 + i * 0.28, done: () => {
      const side = i % 2 ? 1 : -1;
      this.dust.emit(V(side * 3, HEIGHT + 0.5, this.boardD / 2), 60, { colors: PAPER, out: 5, up: 13, size: 0.3, life: 2.2, flat: 0.15, gravity: 10 });
      this.shake = 0.08;
    } });
  }

  /** First lose rule: everyone slides off the low side. */
  #spill() {
    const dir = this.spilled = Math.sign(this.game.torque()); if (!this.calm) this.shake = 0.45;
    for (const id of this.game.gridIds()) {
      const m = this.meshes.get(id); this.tweens.stop(m);
      this.loose.push({ m, r: SIZE * 0.3 * this.cell, wait: 0.3 + Math.random() * 0.25, v: V(dir * (2.5 + Math.random() * 3.5), 1 + Math.random() * 3, (Math.random() - 0.5) * 3), w: V(2 + Math.random() * 3, 0, -dir * (2 + Math.random() * 6)), free: false });
    }
  }
  /** A tap on someone who cannot leave yet: they bounce on the spot. */
  refuse(id) {
    const m = this.meshes.get(id), to = this.#home(id); if (!to || this.tweens.map.has(m)) return;
    if (this.game.frozen.includes(id)) this.#burst(m, 6, ['#c9f3ff', '#ffffff']);
    this.tweens.add(m, { dur: 0.62, fn: k => k, step: k => {
      const hop = Math.abs(Math.sin(k * Math.PI * 3)) * (1 - k), flat = Math.cos(k * Math.PI * 6) * (1 - k) * 0.16;   // three shrinking hops, squashed on each landing
      m.position.y = to.pos.y + hop * 0.42; m.scale.set(SIZE * (1 + flat), SIZE * (1 - flat), SIZE * (1 + flat));
    }, done: () => { m.position.copy(to.pos); m.scale.setScalar(SIZE); } });
  }

  // ---- input helpers ----
  #spot(id) { const b = this.game.bench.indexOf(id), to = b >= 0 ? this.#seat(b, id) : this.#home(id); return to.parent.localToWorld(to.pos.clone().add(V(0, 0.4, 0))).project(this.camera); }
  /** Screen position of a pet's resting place, for tests. */
  screen(id) { const p = this.#spot(id); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]; }
  #onScreen(p) { p.project(this.camera); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]; }
  hit(x, y) {
    let best = null, bestD = 0.62 * this.cell * this.pxPerUnit;
    const b = this.canvas.getBoundingClientRect();
    for (const id of [...this.game.gridIds(), ...this.game.bench]) {
      const p = this.#spot(id), d = Math.hypot((p.x + 1) / 2 * b.width + b.left - x, (1 - p.y) / 2 * b.height + b.top - y);
      if (d < bestD) { bestD = d; best = id; }
    }
    return best;
  }
  /** Shows what a tap would do: who leaves, and where the pointer would end up. */
  hover(id) {
    const g = this.game; if (id !== null && !g.canPick(id)) id = null;
    if (id === (this.hoverIds[0] ?? null)) return;
    for (const old of this.hoverIds) { const m = this.meshes.get(old), at = this.#home(old); this.#dress(old); if (at && !this.tweens.map.has(m)) { m.scale.setScalar(at.scale); m.quaternion.copy(turned(BACK)); } }
    const bench = id !== null && g.bench.includes(id), unit = id === null || bench ? [] : g.unit(id);
    this.hoverIds = id === null ? [] : [id, ...unit.filter(u => u !== id)];
    for (const u of this.hoverIds) this.meshes.get(u).material = this.mat.hover;
    const p = id !== null && !bench && g.preview(id), L = g.level.limit, now = g.torque(), to = p ? Math.max(-L - 1, Math.min(L + 1, p.torque)) : 0;
    this.ghost.visible = !!p; if (p) this.#onDial(this.ghost, to);
    for (const q of this.beads) { const i = q.userData.i, on = p && i !== now && (i - now) * (i - to) <= 0; q.scale.setScalar(on ? 1.12 : 1); }
    this.dirty = true;
  }
  /** Tutorial focus: only these can be tapped, and they bounce. */
  focus(filter) { this.allowed = filter; this.#light(); this.dirty = true; }

  // ---- framing ----
  /** Fits the play field inside a screen rectangle (the free space between HUD bars). */
  fit(rect = this.rect) {
    if (!rect || !this.game) return;
    this.rect = rect;
    const W = innerWidth, H = innerHeight, cam = this.camera, pts = [];
    // The bench mat shows over the hint strip on tall screens and beside the tray on wide ones, so it takes no room here.
    if (this.showcase || W <= H) this.mat3.position.set(0, HEIGHT - 0.1, this.tray.position.z - 1.6); else this.mat3.position.set(-Math.max(this.boardW, 8.3) / 2 - 1.9, HEIGHT - 0.1, this.tray.position.z + 1.7);
    this.renderer.setSize(W, H, false); cam.aspect = W / H; cam.clearViewOffset();
    const hw = this.boardW / 2, hd = this.boardD / 2;
    for (const x of [-1, 1]) {
      pts.push([x * (hw + 0.2), HEIGHT + 1, -hd], [x * hw, HEIGHT + 0.3, hd], [x * 3.5 * SMALL, 0, hd + 0.8], [x * 2.1 * SMALL, 0.3, hd + 1.9]);
      if (!this.showcase) pts.push([x * (TRAY_SIZE / 2 + 0.2) * BIG, HEIGHT, this.tray.position.z], [0, HEIGHT, this.tray.position.z - 0.8]);
    }
    const p = V(), look = V(0, HEIGHT, 0);
    const bounds = d => {
      cam.position.set(0, look.y + Math.sin(CAM_PITCH) * d, look.z + Math.cos(CAM_PITCH) * d); cam.lookAt(look); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      const b = { l: 1e9, r: -1e9, t: 1e9, b: -1e9 };
      for (const q of pts) { p.set(...q).project(cam); const x = (p.x + 1) / 2 * W, y = (1 - p.y) / 2 * H; b.l = Math.min(b.l, x); b.r = Math.max(b.r, x); b.t = Math.min(b.t, y); b.b = Math.max(b.b, y); }
      return b;
    };
    const wide = W > H && !this.showcase, room = wide ? 0.9 : 1;   // wide screens have height to spare around the board
    let lo = wide ? H * 11.2 / rect.height / (2 * Math.tan(cam.fov * Math.PI / 360)) : 12, hi = 80, b;   // and small boards are not blown up to fill it
    for (let i = 0; i < 24; i++) { const d = (lo + hi) / 2; b = bounds(d); if (b.r - b.l > rect.width * room || b.b - b.t > rect.height * room) lo = d; else hi = d; }
    b = bounds(hi); this.eye = cam.position.clone();
    this.pxPerUnit = H / (2 * Math.tan(cam.fov * Math.PI / 360) * hi);
    cam.setViewOffset(W, H, (b.l + b.r) / 2 - (rect.left + rect.width / 2), (b.t + b.b) / 2 - (rect.top + rect.height / 2), W, H);
    this.dirty = true;
  }

  // ---- frame ----
  #spring(s, to, k, c, dt) { s.v += ((to - s.a) * k - s.v * c) * dt; s.a += s.v * dt; return Math.abs(s.v) + Math.abs(to - s.a) > 0.001; }
  #update(dt) {
    this.time += dt;
    const g = this.game; if (!g) return;
    let live = this.dirty || this.tweens.busy || this.loose.length || this.dust.busy || this.allowed || this.sway || this.hoverIds.length;
    this.dirty = false;
    const ready = g.pickable();
    if (!this.calm && this.time > this.nextWiggle && ready.length) {
      this.nextWiggle = this.time + 0.7 + Math.random() * 1.2;
      const id = ready[Math.floor(Math.random() * ready.length)], m = this.meshes.get(id);
      if (!this.hoverIds.includes(id) && !this.tweens.map.has(m) && m.parent === this.cells) { this.#squash(m, SIZE, 0.09, 0.6); live = true; }
    }
    this.tweens.update(dt);
    const L = g.level.limit, torque = g.torque(), t = this.sway ? Math.sin(this.time * 1.1) * 0.5 : Math.max(-1.1, Math.min(1.1, torque / L)), damp = this.calm ? 22 : 7;
    if (this.#spring(this.lean, this.spilled ? -this.spilled * 0.6 : -t * LEAN, this.calm ? 120 : 75, damp, dt)) live = true;
    if (this.#spring(this.point, Math.max(-L - 1, Math.min(L + 1, torque)), 90, this.calm ? 22 : 12, dt)) live = true;
    this.board.rotation.z = this.lean.a;
    this.#onDial(this.marker, this.sway ? t * L : this.point.a);
    for (const m of this.springs) { const { k } = m.userData; m.scale.y = Math.max(0.12, (HEIGHT - 0.6 + Math.sin(this.lean.a) * k * SPRING_X * SMALL) / 1); };

    if (!this.spilled) for (const id of ready) {
      const m = this.meshes.get(id); if (this.tweens.map.has(m) || m.parent !== this.cells) continue;
      const to = this.#home(id);
      m.position.y = to.pos.y + (this.allowed?.(id) ? Math.abs(Math.sin(this.time * 4)) * 0.3 : 0);
      if (this.hoverIds.includes(id)) { m.scale.setScalar(to.scale * 1.12); m.quaternion.copy(turned(BACK, Math.sin(this.time * 7) * 0.25)); }
    }
    for (const o of this.loose) {
      if ((o.wait -= dt) > 0) continue;
      if (!o.free) { this.scene.attach(o.m); o.free = true; }
      o.v.y -= 17 * dt; o.m.position.addScaledVector(o.v, dt); o.m.rotation.x += o.w.x * dt; o.m.rotation.z += o.w.z * dt;
      const floor = o.r;
      if (o.m.position.y < floor && o.v.y < 0) { if (o.v.y < -3) this.#puff(o.m, 4); o.m.position.y = floor; o.v.y *= -0.4; o.v.x *= 0.7; o.v.z *= 0.7; o.w.multiplyScalar(0.6); if (Math.abs(o.v.y) < 0.6) o.done = true; }
    }
    this.loose = this.loose.filter(o => !o.done);
    this.dust.update(dt);
    if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt * 0.6); const k = this.shake * 0.5; this.camera.position.copy(this.eye).add(V((Math.random() - 0.5) * k, (Math.random() - 0.5) * k, 0)); live = true; }
    if (live) { this.#tie(); this.renderer.render(this.scene, this.camera); }
  }
}
