// Small synthesised sounds, so there are no audio files to load.
let ctx = null;
export const sound = {
  on: true,
  unlock() { try { ctx ??= new AudioContext(); if (ctx.state === 'suspended') ctx.resume().catch(() => {}); } catch { /* no audio here */ } },
  tone(f, at = 0, dur = 0.12, type = 'sine', vol = 0.16, to = f) {
    if (!this.on || !ctx) return;
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur);
  },
  pick(n) { this.tone(320 + n * 45, 0, 0.1, 'sine', 0.2, 520 + n * 60); },
  match() { [523, 659, 784].forEach((f, i) => this.tone(f, i * 0.07, 0.22, 'triangle', 0.18)); },
  reveal() { [660, 880].forEach((f, i) => this.tone(f, 0.08 + i * 0.08, 0.14, 'sine', 0.12)); },
  crack() { [2100, 1500, 2600, 1800].forEach((f, i) => this.tone(f, 0.04 + i * 0.035, 0.07, 'triangle', 0.1, f * 0.6)); },
  boost() { this.tone(300, 0, 0.25, 'triangle', 0.15, 900); },
  refuse() { this.tone(190, 0, 0.09, 'triangle', 0.12, 150); },
  warn() { this.tone(150, 0, 0.2, 'sawtooth', 0.05, 110); },
  spill() { for (let i = 0; i < 9; i++) this.tone(200 - i * 12, 0.3 + i * 0.07, 0.14, 'triangle', 0.2, 60); },
  full() { this.tone(300, 0.3, 0.5, 'triangle', 0.18, 90); },
  win() { [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.6 + i * 0.1, 0.35, 'triangle', 0.18)); },
};
