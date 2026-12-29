export const ease = {
  out: k => 1 - (1 - k) ** 3,
  inOut: k => (k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2),
  back: k => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2,
};
/** At most one tween per key; starting another replaces it. */
export class Tweens {
  map = new Map();
  add(key, { dur, delay = 0, fn = ease.out, step, done }) { this.map.set(key, { t: -delay, dur, fn, step, done }); }
  stop(key) { this.map.delete(key); }
  clear() { this.map.clear(); }
  get busy() { return this.map.size > 0; }
  update(dt) {
    for (const [key, w] of [...this.map]) {
      w.t += dt;
      if (w.t < 0) continue;
      const k = Math.min(1, w.t / w.dur);
      w.step?.(w.fn(k), k);
      if (k === 1) { if (this.map.get(key) === w) this.map.delete(key); w.done?.(); }
    }
  }
}
