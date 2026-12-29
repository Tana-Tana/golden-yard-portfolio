import * as THREE from 'three';
const MAX = 420, m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), c = new THREE.Color();

/** Confetti, splashes and dust. All pieces share one instanced mesh, so any amount is one draw call. */
export class Particles {
  constructor(scene) {
    const geo = new THREE.SphereGeometry(0.5, 8, 6);
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial(), MAX);
    this.mesh.frustumCulled = false; this.mesh.count = 0; this.live = [];
    for (let i = 0; i < MAX; i++) this.mesh.setColorAt(i, c.set('#ffffff'));
    scene.add(this.mesh);
  }
  get busy() { return this.live.length > 0; }
  clear() { this.live.length = 0; this.mesh.count = 0; }
  /** Throws n pieces from p. `out` and `up` are speeds, `flat` 1 = drops, 0.15 = paper. */
  emit(p, n, { colors = ['#ffffff'], out = 3, up = 4, size = 0.2, life = 0.9, flat = 1, gravity = 13 } = {}) {
    for (let i = 0; i < n && this.live.length < MAX; i++) {
      const a = Math.random() * Math.PI * 2, k = out * (0.35 + Math.random() * 0.65);
      this.live.push({ p: p.clone(), v: new THREE.Vector3(Math.cos(a) * k, up * (0.5 + Math.random() * 0.7), Math.sin(a) * k), r: Math.random() * 6, w: (Math.random() - 0.5) * 16,
        size: size * (0.6 + Math.random() * 0.8), life: life * (0.7 + Math.random() * 0.6), age: 0, flat, gravity, color: colors[i % colors.length] });
    }
  }
  update(dt) {
    if (!this.live.length) return;
    this.live = this.live.filter(o => (o.age += dt) < o.life);
    this.live.forEach((o, i) => {
      o.v.y -= o.gravity * dt; if (o.flat < 1) o.v.multiplyScalar(1 - 1.6 * dt);     // paper flutters down slowly
      o.p.addScaledVector(o.v, dt); o.r += o.w * dt;
      if (o.p.y < 0.06) { o.p.y = 0.06; o.v.set(o.v.x * 0.4, 0, o.v.z * 0.4); o.w *= 0.5; }
      const k = o.size * Math.min(1, (1 - o.age / o.life) * 3);
      m.compose(o.p, q.setFromEuler(e.set(o.r, o.r * 0.7, o.r * 0.4)), s.set(k, k * o.flat, k * (o.flat < 1 ? 1.5 : 1)));
      this.mesh.setMatrixAt(i, m); this.mesh.setColorAt(i, c.set(o.color));
    });
    this.mesh.count = this.live.length; this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor.needsUpdate = true;
  }
}
