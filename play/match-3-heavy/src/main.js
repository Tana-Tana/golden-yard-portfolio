import { Game } from './core/game.js';
import { LEVELS } from './core/levels.js';
import { CRITTERS } from './core/critters.js';
import { BoardView } from './view/boardView.js';
import { TUTORIAL, TIPS } from './tutorial.js';
import { sound } from './audio.js';

const $ = id => document.getElementById(id);
const BOOSTERS = [
  ['undo', 'Undo', 'M9 6L4 11l5 5M4 11h10a5 5 0 0 1 0 10h-3'],
  ['stepOut', 'Step out', 'M4 20h16M12 4v11M7 10l5 5 5-5'],
  ['shuffle', 'Shuffle', 'M3 7h4l9 10h5M3 17h4l3-3.300M13 10l3-3h5M18 4l3 3-3 3M18 14l3 3-3 3'],
  ['magnet', 'Magnet', 'M5 4v8a7 7 0 0 0 14 0V4h-4.500v8a2.500 2.500 0 0 1-5 0V4zM5 8h4.500M14.500 8H19'],
];

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let view = null, allowed = null, game = null, level = null, step = -1, timer = 0;
const done = new Set();   // levels cleared since the page opened; nothing is kept between visits

// ---- screens ----
function showHome() {
  clearTimeout(timer); $('modal').hidden = $('hand').hidden = true; level = null; step = -1;
  $('home').hidden = false; $('play').hidden = true;
  $('levels').innerHTML = LEVELS.map(l => `<button data-level="${l.id}" class="${done.has(l.id) ? 'won' : ''}" aria-label="Level ${l.id}, ${l.tag}${done.has(l.id) ? ', cleared' : ''}"><b>${l.id}</b><span class="tag ${l.tag}">${l.tag}</span></button>`).join('');
  game = new Game({ id: 0, limit: 5, seed: 3, kinds: Object.keys(CRITTERS), pipes: [], map: ['oo?ooo', 'oooooo', 'oooooo', 'oooooo'] });
  view.sway = !calm; view.load(game, { showcase: true }); frame();
}
function start(id, saved) {
  clearTimeout(timer); $('modal').hidden = true;
  level = LEVELS.find(l => l.id === id);
  game = saved ? Game.fromJSON(level, saved) : new Game(level);
  step = level.tutorial ? 0 : -1;
  $('home').hidden = true; $('play').hidden = false;
  $('name').textContent = `Level ${id}`;
  $('tag').textContent = level.tag; $('tag').className = `tag ${level.tag}`;
  view.sway = false; view.load(game);
  refresh(); frame(); guide();
  if (game.status !== 'playing') finish(0);
}
function frame() {
  const r = $(level ? 'playStage' : 'homeStage').getBoundingClientRect();
  if (r.width && r.height > 40) view.fit(r);
}

// ---- play ----
function refresh() {
  while (step >= 0 && TUTORIAL[step + 1] && TUTORIAL[step].done(game)) step++;
  const t = TUTORIAL[step];
  allowed = t?.allow && (t.booster || game.pickable().some(id => t.allow(game, id))) ? id => t.allow(game, id) : null;
  view.focus(allowed);
  setHint();
  $('boosters').innerHTML = BOOSTERS.map(([k, label, d]) => {
    return `<button data-booster="${k}" class="${t?.booster === k ? 'nudge' : ''}" ${game.boosters[k] && game.status !== 'won' ? '' : 'disabled'} aria-label="${label}, ${game.boosters[k]} left"><svg viewBox="0 0 24 24"><path d="${d}"/></svg>${label}<i>${game.boosters[k]}</i></button>`;
  }).join('');
}
function setHint(id = null) {
  const h = $('hint'), t = TUTORIAL[step];
  if (t) { h.className = 'tutor'; h.innerHTML = `<span>${t.text}</span><span class="dots" aria-hidden="true">${TUTORIAL.map((_, i) => `<i class="${i < step ? 'done' : i === step ? 'now' : ''}"></i>`).join('')}</span>`; return; }
  const loses = id !== null && game.canPick(id) && game.preview(id).loses;
  // A level's tip stays until the first few picks are made
  const tip = game.items.length - game.scaleIds().length < 4 && TIPS[level.id];
  h.className = loses ? 'bad' : tip ? 'tutor' : '';
  h.textContent = loses ? 'That tips the scale over' : tip || '';
}
function act(events) {
  if (!events.length) return;
  clearTimeout(timer);
  const has = t => events.some(e => e.type === t);
  view.play(events);
  if (has('pick')) sound.pick(game.tray.length); else sound.boost();
  if (has('reveal')) sound.reveal();
  if (has('thaw')) sound.crack();
  if (Math.abs(game.tilt()) > 0.7 && game.status === 'playing') sound.warn();
  refresh();
  if (has('win')) { done.add(level.id); sound.win(); view.celebrate(); $('hand').hidden = true; finish(1900); }
  if (has('lose')) { game.loseReason === 'topple' ? sound.spill() : sound.full(); finish(game.loseReason === 'topple' ? 1700 : 900); }
}
/** Three of a kind burst: sound and a cheer where it happened. */
let cheers = 0;
function cheer(x, y) {
  sound.match();
  const w = document.createElement('b'); w.className = 'cheer'; w.textContent = ['Nice!', 'Great!', 'Wow!', 'Super!'][cheers++ % 4];
  w.style.left = `${Math.min(innerWidth - 80, Math.max(80, x))}px`; w.style.top = `${Math.max(90, y)}px`;
  w.onanimationend = () => w.remove(); document.body.append(w);
}
/** Keeps the tutorial's hand on what to tap next. */
function guide() {
  const t = level?.tutorial && $('modal').hidden && game.status === 'playing' ? TUTORIAL[step] : null, h = $('hand');
  let at = null;
  if (t?.booster) { const b = document.querySelector(`[data-booster="${t.booster}"]`)?.getBoundingClientRect(); at = b && [b.left + b.width / 2, b.top + b.height / 2]; }
  else if (t && allowed) { const id = game.pickable().find(allowed); at = id === undefined ? null : view.screen(id); }
  h.hidden = !at; if (at) h.style.translate = `${at[0]}px ${at[1]}px`;
  if (level?.tutorial) requestAnimationFrame(guide);
}
const canTap = id => game.canPick(id) && (!allowed || allowed(id));
/** Every booster with uses left can be tapped; one that has nothing to act on says why. */
function useBooster(k) {
  if (game.canUse(k)) return act(game.use(k));
  if (game.status !== 'playing') return;
  sound.refuse();
  $('hint').className = 'tutor';
  $('hint').textContent = k === 'undo' ? 'Nothing to undo yet.' : game.bench.length ? 'Tap the pets you set aside first.' : 'The tray is empty.';
}
function finish(delay) {
  clearTimeout(timer);
  timer = setTimeout(() => {
    const won = game.status === 'won', next = LEVELS.find(l => l.id === level.id + 1);
    const rescue = (b, label) => !won && game.canUse(b) && [`${label} (${game.boosters[b]} left)`, () => { $('modal').hidden = true; act(game.use(b)); }];
    $('mTitle').textContent = won ? 'Cleared' : game.loseReason === 'topple' ? 'The scale tipped over' : 'Tray is full';
    $('mText').textContent = won ? (next ? `Level ${next.id} is ${next.tag}.` : 'That was the last level.')
      : game.loseReason === 'topple' ? 'One side got too heavy and everyone slid off.' : 'All 7 slots are taken and nothing matched.';
    const id = level.id;
    const buttons = won ? [next && [`Play level ${next.id}`, () => start(next.id)], ['Play again', () => start(id)], ['All levels', showHome]]
      : [rescue('stepOut', 'Step out three'), rescue('undo', 'Undo last tap'), ['Try again', () => start(id)], ['All levels', showHome]];
    $('mButtons').replaceChildren(...buttons.filter(Boolean).map(([label, fn]) => {
      const b = document.createElement('button'); b.textContent = label; b.onclick = () => { sound.unlock(); fn(); }; return b;
    }));
    $('modal').hidden = false; $('mButtons').firstChild.focus({ preventScroll: true });
  }, delay);
}

// ---- input ----
function bind() {
  const c = $('view');
  let pressed = false;
  const point = e => { if (!level) return null; const id = view.hit(e.clientX, e.clientY); view.hover(id !== null && canTap(id) ? id : null); setHint(id); c.style.cursor = id !== null && canTap(id) ? 'pointer' : ''; return id; };
  c.addEventListener('pointerdown', e => { if (!e.isPrimary || e.button) return; sound.unlock(); pressed = true; try { c.setPointerCapture(e.pointerId); } catch { /* gone */ } point(e); });
  c.addEventListener('pointermove', e => { if (e.isPrimary && (pressed || e.pointerType === 'mouse')) point(e); });
  c.addEventListener('pointerup', e => { if (!pressed || !e.isPrimary) return; pressed = false; const id = point(e); if (id === null) view.hover(null); else if (canTap(id)) act(game.pick(id)); else { view.refuse(id); sound.refuse(); } });
  const clear = () => { pressed = false; if (level) { view.hover(null); setHint(); } };
  c.addEventListener('pointercancel', clear); c.addEventListener('pointerleave', clear);
  $('levels').addEventListener('click', e => { const b = e.target.closest('[data-level]'); if (b) { sound.unlock(); start(+b.dataset.level); } });
  $('boosters').addEventListener('click', e => { const b = e.target.closest('[data-booster]'); if (b) { sound.unlock(); useBooster(b.dataset.booster); } });
  $('back').onclick = showHome;
  $('restart').onclick = () => start(level.id);
  $('mute').onclick = () => { sound.on = !sound.on; $('mute').setAttribute('aria-pressed', sound.on); };
  addEventListener('resize', frame);
}

function boot(saved) {
  try { for (const k of ['jam.done', 'jam.sound']) localStorage.removeItem(k); } catch { /* private mode */ }   // left by earlier versions
  try { view = new BoardView($('view'), { reducedMotion: calm }); } catch (e) { console.error(e); $('fail').hidden = false; $('home').hidden = true; return; }
  $('mute').setAttribute('aria-pressed', sound.on);
  view.onClear = cheer;
  bind();
  let resumed = false;
  try { if (saved?.level && LEVELS.some(l => l.id === saved.level)) { start(saved.level, saved.game); resumed = true; } } catch (e) { console.warn('Could not resume the open level', e); }
  if (!resumed) start(LEVELS[0].id);   // every visit opens on the tutorial
  document.fonts?.ready.then(frame);
}
// Keeps a level in progress when a new version of the page is published.
const hot = globalThis.claude?.hot;
hot?.snapshot(() => (level ? { level: level.id, game: game.toJSON() } : {}));
if (hot?.ready) hot.ready(boot); else boot(hot?.data);
if (new URLSearchParams(location.search).has('debug')) globalThis.m3h = { get game() { return game; }, get view() { return view; } };
