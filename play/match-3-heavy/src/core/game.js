import { CRITTERS } from './critters.js';
import { Rng } from './rng.js';
import { TILT_RULES, ACTIVE_TILT_RULE } from './tiltRules.js';

export const TRAY_SIZE = 7;
export const MATCH = 3;
export const STEP_OUT = 3;
const SAVE_VERSION = 4;
const DIRS = { '^': [-1, 0], v: [1, 0], '<': [0, -1], '>': [0, 1] };

/**
 * One play-through of one level. No rendering, timers or DOM: commands change the state and
 * return a list of events for a view to play back.
 *
 * grid[row][col]: null (open floor), '#' (rock), ' ' (outside the board), 'P<n>' (pipe n) or a critter id.
 *                 The last row is the front. Critters leave from any cell with nothing but outside ahead of it.
 * tray:  ordered ids, same kind always adjacent.   bench: ids set aside by Step out.
 */
export class Game {
  constructor(level, { rule = ACTIVE_TILT_RULE, seed = level.seed } = {}) {
    this.level = level;
    this.rule = TILT_RULES[rule];
    this.rng = new Rng(seed);
    this.rows = level.map.length;
    this.cols = level.map[0].length;
    this.tray = []; this.bench = []; this.hidden = []; this.frozen = []; this.ropes = []; this.pipes = []; this.history = [];
    this.status = 'playing'; this.loseReason = null;
    this.boosters = { undo: 0, stepOut: 0, shuffle: 0, magnet: 0, ...level.boosters };
    this.#deal();
  }

  #deal() {
    const { level } = this, pairs = {};
    let n = 0;
    this.grid = level.map.map((line, r) => [...line].map((ch, c) => {
      if (ch === '.') return null;
      if (ch === '#' || ch === ' ') return ch;
      if (DIRS[ch]) { this.pipes.push({ r, c, dr: DIRS[ch][0], dc: DIRS[ch][1], queue: [] }); return `P${this.pipes.length - 1}`; }
      const id = n++;
      if (ch === '?') this.hidden.push(id);
      if (ch === '*') this.frozen.push(id);
      if (/[A-Z]/.test(ch)) (pairs[ch] ??= []).push(id);
      return id;
    }));
    this.ropes = Object.values(pairs);
    this.pipes.forEach((p, i) => { for (let k = 0; k < level.pipes[i]; k++) p.queue.push(n++); });
    const kinds = level.layout ? level.layout.flat() : Array.from({ length: n }, (_, i) => level.kinds[Math.floor(i / MATCH) % level.kinds.length]);
    if (kinds.length !== n || n % MATCH) throw new Error(`Level ${level.id}: bad critter count ${n}`);
    this.items = kinds.map((kind, id) => ({ id, kind }));
    if (!level.layout) this.#mix(this.items.map(i => i.id));
    this.#settle([]);
  }
  /** Re-deals kinds among these ids, keeping the most level of a few random arrangements. */
  #mix(ids, tries = 24) {
    const kinds = ids.map(i => this.items[i].kind);
    let best = null, bestT = Infinity;
    for (let n = 0; n < tries; n++) {
      this.rng.shuffle(kinds);
      ids.forEach((id, i) => { this.items[id].kind = kinds[i]; });
      const t = Math.abs(this.torque());
      if (t < bestT) { bestT = t; best = kinds.slice(); }
    }
    best?.forEach((k, i) => { this.items[ids[i]].kind = k; });
  }

  // ---- queries ----
  weight(id) { return CRITTERS[this.items[id].kind].weight; }
  gridIds() { return this.grid.flat().filter(v => typeof v === 'number'); }
  /** Everything still weighing on the scale, including critters waiting in pipes. */
  scaleIds() { return [...this.gridIds(), ...this.pipes.flatMap(p => p.queue)]; }
  locate(id) {
    for (let r = 0; r < this.rows; r++) { const c = this.grid[r].indexOf(id); if (c >= 0) return { row: r, col: c }; }
    return null;
  }
  /** -1 left half, 1 right half, 0 the middle column of an odd grid, which rests on the pivot. */
  side(col) { return Math.sign(col - (this.cols - 1) / 2); }
  /** Right side weight minus left side weight, in whole steps. Positive leans right. */
  torque() {
    let t = 0;
    for (const row of this.grid) row.forEach((v, c) => { if (typeof v === 'number') t += this.weight(v) * this.side(c); });
    for (const p of this.pipes) for (const id of p.queue) t += this.weight(id) * this.side(p.c);
    return t;
  }
  /** -1..1 is the safe range; the ends are the tipping points. */
  tilt() { return this.torque() / this.level.limit; }

  isExit(r, c) { for (let y = r + 1; y < this.rows; y++) if (this.grid[y][c] !== ' ') return false; return true; }
  /** Shortest walk over open floor to the way out, as [row, col] cells from the critter's own, or null. */
  path(id) {
    const at = this.locate(id); if (!at) return null;
    const from = new Map([[at.row * 100 + at.col, null]]), queue = [[at.row, at.col]];
    while (queue.length) {
      const [r, c] = queue.shift();
      if (this.isExit(r, c)) { const out = []; for (let k = r * 100 + c; k !== null; k = from.get(k)) out.unshift([Math.floor(k / 100), k % 100]); return out; }
      for (const [y, x] of [[r + 1, c], [r, c - 1], [r, c + 1], [r - 1, c]]) {
        if (this.grid[y]?.[x] !== null || from.has(y * 100 + x)) continue;
        from.set(y * 100 + x, r * 100 + c); queue.push([y, x]);
      }
    }
    return null;
  }
  partner(id) { const g = this.ropes.find(p => p.includes(id)); return g ? g[g[0] === id ? 1 : 0] : null; }
  #free(id) { return id !== null && !this.hidden.includes(id) && !this.frozen.includes(id) && !!this.path(id); }
  /** Roped critters leave together, so one with a way out frees the other. */
  canPick(id) { return this.status === 'playing' && (this.bench.includes(id) || this.#free(id) || this.#free(this.partner(id))); }
  pickable() { return this.gridIds().filter(id => this.canPick(id)); }
  /** Who leaves when this one is tapped, in walking order. */
  unit(id) {
    const other = this.partner(id);
    if (other === null) return [id];
    return this.#free(id) ? [id, other] : [other, id];
  }
  preview(id) {
    const before = this.torque();
    const after = this.bench.includes(id) ? before : this.unit(id).reduce((t, i) => t - this.weight(i) * this.side(this.locate(i).col), before);
    return { torque: after, tilt: after / this.level.limit, loses: !!this.rule(before, after, this.level.limit) };
  }

  // ---- commands ----
  pick(id) {
    if (!this.canPick(id)) return [];
    this.#remember();
    const before = this.torque(), events = [], benched = this.bench.includes(id), unit = benched ? [id] : this.unit(id), left = [];
    let full = false;
    for (const i of unit) {
      if (full) break;
      let path = null;
      if (benched) this.bench = this.bench.filter(b => b !== i);
      else { path = this.path(i); const { row, col } = this.locate(i); this.grid[row][col] = null; left.push([row, col]); }
      const kind = this.items[i].kind;
      let slot = this.tray.length;
      for (let k = this.tray.length - 1; k >= 0; k--) if (this.items[this.tray[k]].kind === kind) { slot = k + 1; break; }
      this.tray.splice(slot, 0, i);
      events.push({ type: 'pick', id: i, path });
      const same = this.tray.filter(t => this.items[t].kind === kind);
      if (same.length === MATCH) { this.tray = this.tray.filter(t => !same.includes(t)); events.push({ type: 'match', ids: same, kind }); }
      full = this.tray.length >= TRAY_SIZE;
    }
    if (!benched) { this.ropes = this.ropes.filter(g => !g.includes(id)); this.#thaw(left, events); this.#settle(events); }
    const reason = this.rule(before, this.torque(), this.level.limit) ?? (full ? 'tray' : null);
    if (reason) { this.status = 'lost'; this.loseReason = reason; events.push({ type: 'lose', reason }); }
    else this.#checkWin(events);
    return events;
  }

  canUse(b) {
    if (!(this.boosters[b] > 0) || this.status === 'won') return false;
    if (b === 'undo') return this.history.length > 0;
    if (b === 'stepOut') return this.tray.length > 0 && !this.bench.length && (this.status === 'playing' || this.loseReason === 'tray');
    return this.status === 'playing' && this.gridIds().length > 0;
  }
  use(b) {
    if (!this.canUse(b)) return [];
    this.boosters[b]--;
    return this[`_${b}`]();
  }
  _undo() {
    Object.assign(this, structuredClone(this.history.pop()), { status: 'playing', loseReason: null });
    return [{ type: 'undo' }];
  }
  /** Sets the first three in the tray aside. Each can be called back with a tap. Also rescues a full tray. */
  _stepOut() {
    this.history.length = 0; this.status = 'playing'; this.loseReason = null;
    this.bench = this.tray.splice(0, STEP_OUT);
    return [{ type: 'stepOut', ids: this.bench.slice() }];
  }
  _shuffle() {
    this.history.length = 0;
    this.#mix(this.gridIds());
    return [{ type: 'shuffle' }];
  }
  /** Finishes the set you are furthest along with, from anywhere. Never tips the scale over by itself. */
  _magnet() {
    this.history.length = 0;
    const pool = [...this.scaleIds(), ...this.bench], have = k => this.tray.filter(t => this.items[t].kind === k).length;
    const kinds = [...new Set(pool.map(id => this.items[id].kind))], most = Math.max(...kinds.map(have)), t0 = this.torque();
    const arm = id => { if (this.bench.includes(id)) return 0; const at = this.locate(id); return this.side(at ? at.col : this.pipes.find(p => p.queue.includes(id)).c); };
    let best = null;
    for (const k of kinds.filter(k => have(k) === most)) for (const set of combos(pool.filter(id => this.items[id].kind === k), MATCH - most)) {
      const t = Math.abs(set.reduce((a, id) => a - this.weight(id) * arm(id), t0));
      if (!best || t < best.t) best = { t, k, set };
    }
    const gone = id => best.set.includes(id), left = best.set.map(id => this.locate(id)).filter(Boolean).map(at => [at.row, at.col]);
    this.grid = this.grid.map(row => row.map(v => (gone(v) ? null : v)));
    for (const p of this.pipes) p.queue = p.queue.filter(id => !gone(id));
    this.bench = this.bench.filter(id => !gone(id)); this.hidden = this.hidden.filter(id => !gone(id)); this.frozen = this.frozen.filter(id => !gone(id)); this.ropes = this.ropes.filter(g => !g.some(gone));
    const ids = [...this.tray.filter(t => this.items[t].kind === best.k), ...best.set];
    this.tray = this.tray.filter(t => !ids.includes(t));
    const events = [{ type: 'magnet', ids, kind: best.k }];
    this.#thaw(left, events); this.#settle(events); this.#checkWin(events);
    return events;
  }

  // ---- internals ----
  /** Ice breaks when a critter right beside it leaves; open floor alone does not melt it. */
  #thaw(cells, events) {
    const ids = this.frozen.filter(id => { const at = this.locate(id); return cells.some(([r, c]) => Math.abs(at.row - r) + Math.abs(at.col - c) === 1); });
    if (ids.length) { this.frozen = this.frozen.filter(id => !ids.includes(id)); events.push({ type: 'thaw', ids }); }
  }
  /** Pipes fill the open cell they point at and disappear once empty; barrels next to open floor open. */
  #settle(events) {
    for (let again = true; again;) {
      again = false;
      this.pipes.forEach((p, i) => {
        if (p.done) return;
        if (!p.queue.length) { p.done = true; this.grid[p.r][p.c] = null; events.push({ type: 'pipeDone', pipe: i }); again = true; }
        else if (this.grid[p.r + p.dr][p.c + p.dc] === null) { const id = p.queue.shift(); this.grid[p.r + p.dr][p.c + p.dc] = id; events.push({ type: 'spawn', id, pipe: i }); again = true; }
      });
    }
    const open = this.hidden.filter(id => { const { row: r, col: c } = this.locate(id); return this.isExit(r, c) || [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].some(([y, x]) => this.grid[y]?.[x] === null); });
    if (open.length) { this.hidden = this.hidden.filter(id => !open.includes(id)); events.push({ type: 'reveal', ids: open }); }
  }
  #state() { const { items, grid, pipes, tray, bench, hidden, frozen, ropes } = this; return { items, grid, pipes, tray, bench, hidden, frozen, ropes }; }
  #remember() { this.history.push(structuredClone(this.#state())); }
  #checkWin(events) { if (!this.scaleIds().length && !this.tray.length && !this.bench.length) { this.status = 'won'; events.push({ type: 'win' }); } }

  // ---- save / restore (plain JSON) ----
  toJSON() { const { status, loseReason, boosters, history } = this; return structuredClone({ v: SAVE_VERSION, rng: this.rng.s, ...this.#state(), status, loseReason, boosters, history }); }
  /** A save from an older rule set starts the level afresh. */
  static fromJSON(level, { v, rng, ...s }) {
    const g = new Game(level);
    // A page left open can hand over a game from an older build: start fresh if its level or pets have changed since.
    const shape = x => JSON.stringify(x?.map(i => i.kind).sort());
    if (v !== SAVE_VERSION || shape(s.items) !== shape(g.items)) return g;
    g.rng.s = rng;
    return Object.assign(g, structuredClone(s));
  }
}
function* combos(a, k, from = 0, acc = []) {
  if (acc.length === k) { yield acc; return; }
  for (let i = from; i < a.length; i++) yield* combos(a, k, i + 1, [...acc, a[i]]);
}
