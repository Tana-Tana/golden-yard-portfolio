/* Inside the three houses. Loaded the first time somebody opens a door, so the yard itself stays light.
   Content comes from the live store (store-38.js) or, without one, from houses/journey.json, houses/games.json and houses/ideas.json. */
import { esc, safe } from './data-38.js';
import { house, state } from './store-38.js';
const $ = i => document.getElementById(i), { min, max, abs } = Math, clamp = (v, a, b) => max(a, min(b, v));
const NAMES = [['journey', 'Journey'], ['games', 'Games'], ['ideas', 'Ideas']];
const cache = {}, get = async id => await house(id) || file(id), file = id => cache[id] ??= fetch(`./houses/${id}.json`, { cache: 'no-cache' }).then(r => r.ok ? r.json() : {}).catch(() => { cache[id] = null; return {}; });
const room = $('room'), main = $('roomMain'); let H, cur = '', undo = [], stopView = () => { };
const pic = (src, alt = '') => { const u = safe(src, 1); return u ? `<img src="${esc(u)}" alt="${esc(alt)}" loading="lazy" draggable="false">` : ''; };
/* no picture yet: a painted cover with the name on it */
const HUES = [[14, 38], [196, 226], [332, 12], [150, 186], [262, 300], [40, 62]], hue = s => HUES[[...String(s)].reduce((a, c) => a + c.charCodeAt(0), 0) % HUES.length];
const cover = (src, name) => pic(src, name) || `<span class="blank" style="--a:${hue(name)[0]};--b:${hue(name)[1]}"><b>${esc(name)}</b></span>`;
const list = a => (a || []).filter(Boolean), link = (u, t, hot) => safe(u) ? `<a class="btn${hot ? ' hot' : ''}" href="${esc(safe(u))}" target="_blank" rel="noopener">${t}</a>` : '';
/* YouTube and Drive links open inside the page where that is allowed */
const embed = u => { u = safe(u); let m; if (!u || /claude/.test(location.hostname)) return ''; if ((m = u.match(/^https:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/)|youtu\.be\/)([\w-]{6,})/))) return `https://www.youtube-nocookie.com/embed/${m[1]}?autoplay=1&rel=0`; if ((m = u.match(/^https:\/\/drive\.google\.com\/file\/d\/([\w-]+)/))) return `https://drive.google.com/file/d/${m[1]}/preview`; return ''; };
const videoBtn = (u, hot) => embed(u) ? `<button class="btn${hot ? ' hot' : ''}" data-video="${esc(u)}">Watch the demo</button>` : link(u, 'Watch the demo', hot);
const storeName = u => /itch\.io/.test(u) ? 'Play on itch.io' : /play\.google/.test(u) ? 'Google Play' : /apps\.apple/.test(u) ? 'App Store' : 'Get the game';
const row = (k, v) => v ? `<div><dt>${k}</dt><dd>${v}</dd></div>` : '';

/* ---------- journey: milestones on the wall, projects on the shelf ---------- */
function journey(d, part = 'milestones') {
  main.innerHTML = `<div class="signs" role="tablist">${[['milestones', 'Milestones'], ['projects', 'Projects']].map(([id, n]) => `<button role="tab" data-part="${id}" aria-selected="${id === part}">${n}</button>`).join('')}</div><div id="part"></div>`;
  const box = $('part');
  const show = p => { for (const b of main.querySelectorAll('[data-part]')) b.setAttribute('aria-selected', b.dataset.part === p); box.className = p; p === 'projects' ? shelf('all') : wall(); room.scrollTop = 0; };
  const wall = () => { box.innerHTML = `<ol class="path">${list(d.milestones).map((m, i) => `<li class="${esc(m.kind || '')}" style="--i:${i}"><div class="note">${list(m.photos).length ? `<div class="photos">${m.photos.map((p, k) => `<button data-photo="${i},${k}" aria-label="Enlarge photo ${k + 1}, ${esc(m.title)}">${pic(p)}</button>`).join('')}</div>` : ''}${m.when ? `<p class="when">${esc(m.when)}</p>` : ''}<h3>${esc(m.title)}</h3><p>${m.text ? esc(m.text) : 'The story of this one is coming soon.'}</p>${link(m.link, 'See the project')}</div></li>`).join('')}</ol>`; };
  const shelf = f => { const kinds = new Set(list(d.projects).map(p => p.kind)), P = list(d.projects).map((p, i) => [p, i]).filter(([p]) => f === 'all' || p.kind === f);
    box.innerHTML = `${kinds.size > 1 ? `<div class="filter">${[['all', 'All'], ['game', 'Games'], ['app', 'Apps']].map(([k, n]) => `<button data-kind="${k}" aria-pressed="${k === f}">${n}</button>`).join('')}</div>` : ''}<div class="shelf">${P.map(([p, i], n) => `<button class="toy" data-toy="${i}" style="--i:${n};--h:${hue(p.name)[0]}"><span class="front">${cover(list(p.images)[0], p.name)}</span><span class="tagline"><b>${esc(p.name)}</b><small>${esc(p.genre || '')}</small></span></button>`).join('')}</div>`; };
  const toy = p => sheet(`${list(p.images).length ? `<div class="strip">${p.images.map(s => pic(s, p.name)).join('')}</div>` : ''}<p class="when">${esc([p.genre, p.when].filter(Boolean).join(' · '))}</p><h2>${esc(p.name)}</h2><p>${esc(p.text || 'More about this one is coming soon.')}</p>${p.learned ? `<h3>What I worked out</h3><p>${esc(p.learned)}</p>` : ''}${p.role ? `<dl>${row('Made by', esc(p.role))}</dl>` : ''}${list(p.tech).length ? `<ul class="chips">${p.tech.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}<div class="row">${videoBtn(p.video, 1)}${link(p.github, 'Code on GitHub')}</div>`);
  main.onclick = e => { const q = s => e.target.closest(s); let b;
    if ((b = q('[data-part]'))) { H.play('tap', .9); show(b.dataset.part); } else if ((b = q('[data-kind]'))) { H.play('tap', .7); shelf(b.dataset.kind); } else if ((b = q('[data-toy]'))) { H.play('pick0', .9); toy(d.projects[b.dataset.toy]); }
    else if ((b = q('[data-photo]'))) { const [i, k] = b.dataset.photo.split(','); H.play('tap', .7); photo(d.milestones[i].photos, +k, d.milestones[i].title); } };
  show(part);
}

/* ---------- games: a stage, one spotlight, a poster for each game ---------- */
function games(d) {
  const G = list(d.games); let at = 0;
  if (!G.length) return void (main.innerHTML = '<p class="none">The stage is being set.</p>');
  main.innerHTML = `<div class="stage"><i class="beam"></i><div id="show"></div></div><div class="posters" role="tablist" aria-label="Games">${G.map((g, i) => `<button role="tab" data-at="${i}" style="--i:${i}"><span>${cover(list(g.images)[0], g.name)}</span><b>${esc(g.name)}</b></button>`).join('')}</div>`;
  const show = (i, quiet) => { at = (i + G.length) % G.length; const g = G[at], imgs = list(g.images); if (!quiet) H.play('tap', .8);
    [...main.querySelectorAll('[data-at]')].forEach((b, k) => { b.setAttribute('aria-selected', k === at); if (k === at) b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); });
    $('show').innerHTML = `<div class="screen"><div id="screen">${cover(imgs[0], g.name)}</div>${imgs.length > 1 ? `<div class="dots">${imgs.map((_, k) => `<button data-img="${k}" aria-label="Picture ${k + 1}" aria-pressed="${!k}"></button>`).join('')}</div>` : ''}</div><div class="info">${g.award ? `<p class="award">${esc(g.award)}</p>` : ''}<h2>${esc(g.name)}</h2><p>${esc(g.text || 'More about this one is coming soon.')}</p>${g.note ? `<p class="small">${esc(g.note)}</p>` : ''}<dl>${row('Genre', esc(g.genre))}${row('Made in', esc([g.time, g.when].filter(Boolean).join(', ')))}${row('My part', esc(g.role))}${row('Team', esc(list(g.team).join(', ')))}</dl><div class="row">${videoBtn(g.video, 1)}${link(g.store, storeName(g.store || ''), !g.video)}${link(g.github, 'GitHub')}</div></div>`; };
  main.onclick = e => { let b; if ((b = e.target.closest('[data-at]'))) show(+b.dataset.at); else if ((b = e.target.closest('[data-img]'))) { $('screen').innerHTML = cover(G[at].images[b.dataset.img], G[at].name); for (const x of main.querySelectorAll('[data-img]')) x.setAttribute('aria-pressed', x === b); } };
  const key = e => { if (undo.length || e.target.matches?.('input')) return; if (e.key === 'ArrowRight') show(at + 1); if (e.key === 'ArrowLeft') show(at - 1); };
  addEventListener('keydown', key); stopView = () => removeEventListener('keydown', key); show(0, true);
}

/* ---------- ideas: a cockpit with sliding glass cards ---------- */
function ideas(d) {
  const G = [...list(d.ideas), { next: true, name: 'Next idea', genre: 'Something new', status: 'Soon', text: 'A new prototype is being built. Come back and see what landed here.' }];
  main.innerHTML = `<canvas id="stars" aria-hidden="true"></canvas><div class="hull" aria-hidden="true"><i></i><i></i></div><div class="deck" id="deck" tabindex="0" role="group" aria-roledescription="carousel" aria-label="Ideas and prototypes">${G.map((g, i) => `<article class="holo" data-i="${i}"><div class="flip"><div class="side a"><div class="art">${g.next ? '<span class="blank next"><b>?</b></span>' : cover(g.cover, g.name)}<span class="status s-${esc((g.status || '').toLowerCase())}">${esc(g.status || 'Idea')}</span></div><div class="txt"><h2>${esc(g.name)}</h2><p class="when">${esc(g.genre || '')}</p><p>${esc(g.text || '')}</p></div></div>${list(g.how).length ? `<div class="side b"><h3>How to play</h3><ul>${g.how.map(h => `<li>${esc(h)}</li>`).join('')}</ul></div>` : ''}</div></article>`).join('')}</div>
  <div class="console"><button id="prev" aria-label="Previous">‹</button><div class="keys" id="keys"></div><button id="next" aria-label="Next">›</button></div>`;
  const deck = $('deck'), C = [...deck.children]; let pos = 0, to = 0, drag = null, raf = 0, last = 0, vel = 0, dead = false;
  const cv = $('stars'), q = cv.getContext('2d'), S = Array.from({ length: 260 }, () => [Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * .95 + .05, Math.random()]);
  const size = () => { const r = min(2, devicePixelRatio || 1); cv.width = innerWidth * r; cv.height = innerHeight * r; }; size(); addEventListener('resize', size);
  const step = () => max(210, min(400, innerWidth * .3)) * (innerWidth < 640 ? 1.15 : 1);
  const buttons = () => { const g = G[to], c = C[to], f = c.classList.contains('turned'); $('keys').innerHTML = `${safe(g.play, 1) && /\.html$/.test(g.play) ? '<button class="btn hot" id="playIt">▶ Play</button>' : link(g.play, 'Open the game', 1)}${list(g.how).length ? `<button class="btn" id="turn">${f ? 'About' : 'How to play'}</button>` : ''}${g.next ? '<span>Slide to explore</span>' : ''}`; };
  const go = (i, quiet) => { i = clamp(i, 0, G.length - 1); if (i !== to) { C[to].classList.remove('turned'); to = i; if (!quiet) H.play('soft', .5, 1.5); } C.forEach((c, k) => c.toggleAttribute('inert', k !== to)); buttons(); };
  const turn = () => { C[to].classList.toggle('turned'); H.play('tap', .8, 1.1); buttons(); };
  const start = () => { const g = G[to]; if (/^play\/[\w./-]+\.html$/.test(g.play || '') && !g.play.includes('..')) playGame(g, C[to]); };
  const paint = now => { if (dead) return; raf = requestAnimationFrame(paint); const dt = min(.05, (now - last) / 1000); last = now; const was = pos; if (!drag) pos += (to - pos) * (1 - Math.exp(-dt * 9)); vel += (abs(pos - was) / max(dt, .001) - vel) * .12;
    C.forEach((c, i) => { const o = i - pos, a = abs(o); c.style.transform = `translate(-50%,-50%) translateX(${o * step()}px) translateZ(${-a * 210}px) rotateY(${clamp(-o * 32, -52, 52)}deg)`; c.style.opacity = clamp(1.5 - a * .55, 0, 1); c.style.zIndex = 50 - Math.round(a * 10); c.classList.toggle('mid', a < .5); });
    const w = cv.width, h = cv.height, z0 = dt * (.05 + min(vel, 6) * .12); q.fillStyle = '#0b1230'; q.fillRect(0, 0, w, h); for (const s of S) { s[2] -= z0; if (s[2] < .05) { s[0] = Math.random() * 2 - 1; s[1] = Math.random() * 2 - 1; s[2] = 1; } const X = w / 2 + (s[0] - pos * .04) / s[2] * w * .5, Y = h * .45 + s[1] / s[2] * h * .5, r = (1 - s[2]) * 2.4 * w / 1400 + .9, t = 1 + min(vel, 6) * 2.5; q.fillStyle = s[3] < .15 ? '#ffd27a' : s[3] < .4 ? '#8fd8ff' : '#eef4ff'; q.globalAlpha = .45 + .55 * (1 - s[2]); q.fillRect(X, Y, r * t, r); } q.globalAlpha = 1; };
  deck.onpointerdown = e => { if (e.button) return; drag = { id: e.pointerId, x: e.clientX, p: pos, m: 0, t: performance.now() }; };
  deck.onpointermove = e => { if (drag?.id !== e.pointerId) return; const dx = e.clientX - drag.x; if (abs(dx) > 6 && !drag.m) { drag.m = 1; deck.setPointerCapture(e.pointerId); deck.classList.add('drag'); } if (drag.m) pos = clamp(drag.p - dx / step(), -.35, G.length - .65); };
  const drop = e => { if (drag?.id !== e.pointerId) return; const d = drag, dx = e.clientX - d.x; drag = null; deck.classList.remove('drag'); if (d.m) { const flick = abs(dx) > 40 && performance.now() - d.t < 350; go(flick ? Math.round(d.p) - Math.sign(dx) : Math.round(pos)); } else { const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('.holo'), c = el || C.find(c => { const r = c.getBoundingClientRect(); return e.clientX > r.left && e.clientX < r.right; }); if (c && +c.dataset.i !== to) go(+c.dataset.i); else if (c && list(G[to].how).length) turn(); } };
  deck.onpointerup = drop; deck.onpointercancel = drop;
  let wheelAt = 0; deck.onwheel = e => { const v = abs(e.deltaX) > abs(e.deltaY) ? e.deltaX : e.deltaY; if (abs(v) < 8 || performance.now() - wheelAt < 260) return; wheelAt = performance.now(); go(to + Math.sign(v)); };
  const key = e => { if (undo.length) return; if (e.key === 'ArrowRight') go(to + 1); if (e.key === 'ArrowLeft') go(to - 1); if (e.key === 'Enter' && e.target === deck) start(); };
  addEventListener('keydown', key); $('prev').onclick = () => go(to - 1); $('next').onclick = () => go(to + 1); $('keys').onclick = e => { if (e.target.closest('#playIt')) start(); if (e.target.closest('#turn')) turn(); };
  main.onclick = null; go(0, true); raf = requestAnimationFrame(t => { last = t; paint(t); }); deck.focus({ preventScroll: true });
  stopView = () => { dead = true; cancelAnimationFrame(raf); removeEventListener('keydown', key); removeEventListener('resize', size); };
}

/* ---------- things that open on top: each one knows how to close itself ---------- */
function layer(cls, html, label) { const from = document.activeElement, e = document.createElement('div'); e.className = 'layer ' + cls; e.setAttribute('role', 'dialog'); e.setAttribute('aria-modal', 'true'); e.setAttribute('aria-label', label); e.innerHTML = html; room.append(e); const shut = () => { const i = undo.indexOf(shut); if (i < 0) return; undo.splice(i, 1); H.play('tap', .8, .82); e.classList.add('bye'); setTimeout(() => e.remove(), 220); H.playing(false); from?.focus?.({ preventScroll: true }); }; undo.push(shut); e.addEventListener('click', v => { if (v.target === e || v.target.closest('[data-shut]')) shut(); }); (e.querySelector('[data-shut]'))?.focus({ preventScroll: true }); return e; }
const X = '<button class="shut" data-shut aria-label="Close">×</button>';
const sheet = html => layer('sheet', `<section>${X}${html}</section>`, 'Project');
function photo(all, k, title) { const e = layer('photo', `${X}<div class="big"></div>${all.length > 1 ? '<button class="pv" data-d="-1" aria-label="Previous photo">‹</button><button class="nx" data-d="1" aria-label="Next photo">›</button>' : ''}`, title), set = i => { k = (i + all.length) % all.length; e.querySelector('.big').innerHTML = pic(all[k], title); }; set(k); e.addEventListener('click', v => { const b = v.target.closest('[data-d]'); if (b) set(k + +b.dataset.d); }); }
function video(u) { layer('cinema', `${X}<iframe src="${esc(embed(u))}" title="Demo video" allow="autoplay; fullscreen; encrypted-media" allowfullscreen></iframe>`, 'Demo video'); H.playing('video'); }
/* the card itself grows into the game window */
function playGame(g, card) { const r = card.getBoundingClientRect(); H.play('good', .5);
  const e = layer('arcade', `<div class="win"><div class="bar"><b>${esc(g.name)}</b><button id="again" aria-label="Restart">↻</button><button id="fulls" aria-label="Full screen">⛶</button>${X}</div><iframe title="${esc(g.name)}" allow="autoplay; fullscreen; gamepad"></iframe></div>`, g.name), w = e.querySelector('.win'), f = e.querySelector('iframe'), b = w.getBoundingClientRect();
  H.playing('game'); w.animate([{ transform: `translate(${r.left + r.width / 2 - b.left - b.width / 2}px,${r.top + r.height / 2 - b.top - b.height / 2}px) scale(${r.width / b.width},${r.height / b.height})`, opacity: .3 }, { transform: 'none', opacity: 1 }], { duration: 480, easing: 'cubic-bezier(.2,.9,.25,1)' }).onfinish = () => { f.src = './' + g.play; f.onload = () => { try { f.contentWindow.focus(); } catch { } w.classList.add('on'); }; };
  e.querySelector('#again').onclick = () => { w.classList.remove('on'); try { f.contentWindow.location.reload(); } catch { f.src = f.src; } }; e.querySelector('#fulls').onclick = () => { document.fullscreenElement ? document.exitFullscreen() : w.requestFullscreen?.().catch(() => 0); }; }
room.addEventListener('click', e => { const v = e.target.closest('[data-video]'); if (v) video(v.dataset.video); const t = e.target.closest('[data-house]'); if (t && t.dataset.house !== cur) { H.play('tap', 1); view(t.dataset.house); } });

/* ---------- coming in, moving between houses, going out ---------- */
async function view(id, part) { stopView(); stopView = () => { }; while (undo.length) undo.at(-1)(); cur = id; room.className = id; main.onclick = null; main.innerHTML = ''; $('roomTabs').innerHTML = NAMES.map(([k, n]) => `<button data-house="${k}"${k === id ? ' aria-current="page"' : ''}>${n}</button>`).join(''); $('roomEdit').hidden = !state.mayEdit; try { history.replaceState(null, '', '#' + id); } catch { } const d = await get(id); if (cur !== id) return; ({ journey, games, ideas })[id](d || {}, part); }
export async function enter(id, x, y, hooks) { H = hooks; room.hidden = false; await view(id); const R = Math.hypot(max(x, innerWidth - x), max(y, innerHeight - y)); $('out').focus({ preventScroll: true });
  return room.animate([{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${R}px at ${x}px ${y}px)` }], { duration: 620, easing: 'cubic-bezier(.5,.05,.25,1)' }).finished.catch(() => 0); }
export async function leave(x, y) { stopView(); stopView = () => { }; cur = ''; try { history.replaceState(null, '', location.pathname + location.search); } catch { } const R = Math.hypot(max(x, innerWidth - x), max(y, innerHeight - y)); await room.animate([{ clipPath: `circle(${R}px at ${x}px ${y}px)` }, { clipPath: `circle(0px at ${x}px ${y}px)` }], { duration: 460, easing: 'cubic-bezier(.6,0,.6,1)', fill: 'forwards' }).finished.catch(() => 0); room.hidden = true; main.innerHTML = ''; for (const a of room.getAnimations()) a.cancel(); }
export const refresh = () => cur && view(cur);
/* Escape or the back button: closes what is on top first; false means it is time to leave the house */
export const back = () => { if (!undo.length) return false; undo.at(-1)(); return true; };
