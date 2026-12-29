/* Content loading and a small, safe Markdown reader. Shared by the yard and the writing desk (write.html). */
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const safe = (u, img) => { u = String(u ?? '').trim(); if (/^https:\/\//i.test(u) || (!img && /^mailto:[^\s]+@[^\s]+$/i.test(u))) return u; return img && /^[\w][\w./-]*$/.test(u) && !u.includes('..') ? './' + u : ''; };
const inline = s => { const keep = [], hold = h => `\u0001${keep.push(h) - 1}\u0001`;
  s = s.replace(/\u0001/g, '').replace(/`([^`]+)`/g, (_, c) => hold(`<code>${esc(c)}</code>`)).replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (m, a, u) => safe(u, 1) ? hold(`<img src="${esc(safe(u, 1))}" alt="${esc(a)}" loading="lazy">`) : m).replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, a, u) => safe(u) ? hold(`<a href="${esc(safe(u))}" target="_blank" rel="noopener">${esc(a)}</a>`) : m);
  return esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\*([^*\s][^*]*)\*/g, '<i>$1</i>').replace(/\u0001(\d+)\u0001/g, (_, i) => keep[i]); };
export function md(src) {
  const L = String(src).replace(/\r/g, '').split('\n'), out = []; let i = 0;
  while (i < L.length) { const l = L[i]; let m;
    if (!l.trim()) { i++; continue; }
    if (/^```/.test(l)) { const c = []; i++; while (i < L.length && !/^```/.test(L[i])) c.push(L[i++]); i++; out.push(`<pre><code>${esc(c.join('\n'))}</code></pre>`); continue; }
    if ((m = l.match(/^(#{1,4})\s+(.+)/))) { const n = Math.min(5, m[1].length + 1); out.push(`<h${n}>${inline(m[2])}</h${n}>`); i++; continue; }
    if (/^\s*[-*]\s+/.test(l)) { const c = []; while (i < L.length && /^\s*[-*]\s+/.test(L[i])) c.push(`<li>${inline(L[i++].replace(/^\s*[-*]\s+/, ''))}</li>`); out.push(`<ul>${c.join('')}</ul>`); continue; }
    if (/^\s*\d+\.\s+/.test(l)) { const c = []; while (i < L.length && /^\s*\d+\.\s+/.test(L[i])) c.push(`<li>${inline(L[i++].replace(/^\s*\d+\.\s+/, ''))}</li>`); out.push(`<ol>${c.join('')}</ol>`); continue; }
    if (/^>\s?/.test(l)) { const c = []; while (i < L.length && /^>\s?/.test(L[i])) c.push(L[i++].replace(/^>\s?/, '')); out.push(`<blockquote>${inline(c.join(' '))}</blockquote>`); continue; }
    if (/^---+$/.test(l.trim())) { out.push('<hr>'); i++; continue; }
    const c = []; while (i < L.length && L[i].trim() && !/^(#{1,4}\s|```|>\s?|\s*[-*]\s|\s*\d+\.\s)/.test(L[i])) c.push(L[i++]); if (!c.length) c.push(L[i++]); out.push(`<p>${inline(c.join(' '))}</p>`); }
  return out.join('\n');
}
/* 2026-12-29-my-first-post.md: the date and address come from the file name, the title from the first "# " line */
export function post(file, text) { const m = file.match(/^(\d{4}-\d{2}-\d{2})-(.+)\.md$/), t = text.match(/^#\s+(.+)$/m); const body = t ? text.replace(t[0], '') : text; const plain = body.replace(/```[\s\S]*?```/g, '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[#>*`]/g, '').trim(); return { file, date: m?.[1] || '', slug: (m?.[2] || file.replace(/\.md$/, '')).toLowerCase(), title: t?.[1].trim() || 'Untitled', short: (plain.split(/\n\s*\n/)[0] || '').replace(/\s+/g, ' ').slice(0, 170), body }; }
const get = async (u, kind, ms = 6000) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { const r = await fetch(u, { cache: 'no-cache', signal: c.signal }); return r.ok ? await r[kind]() : null; } catch { return null; } finally { clearTimeout(t); } };
/* File names in a folder. On the live site GitHub is asked, so a new file shows up without editing any index. */
async function names(dir, ext, repo) {
  const own = (await get(`./${dir}/index.json`, 'json')) || []; let live = [];
  if (repo && location.protocol === 'https:' && !/claude/.test(location.hostname)) { const key = `yard-${dir}`; let old = null; try { old = JSON.parse(localStorage.getItem(key)); } catch { }
    const ask = async ms => { const r = await get(`https://api.github.com/repos/${repo}/contents/${dir}`, 'json', ms); if (!Array.isArray(r)) return null; const v = r.map(f => f.name); try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), v })); } catch { } return v; };
    /* a list from an earlier visit is used right away and refreshed behind the scenes; only the very first visit waits, and not for long */
    if (Array.isArray(old?.v) && Date.now() - old.t < 6048e5) { live = old.v; if (Date.now() - old.t > 6e4) { const fresh = await Promise.race([ask(8000), new Promise(r => setTimeout(r, 700))]); if (fresh) live = fresh; } } else live = (await ask(1800)) || []; }
  return [...new Set([...own, ...live])].filter(n => typeof n === 'string' && /^[\w.-]+$/.test(n) && n.endsWith(ext) && n !== 'index.json');
}
export async function load() {
  const site = (await get('./site.json', 'json')) || { name: '', role: '', about: '', links: [], email: '', repo: '' };
  const [p, g] = await Promise.all([names('blog', '.md', site.repo), names('games', '.json', site.repo)]);
  const posts = (await Promise.all(p.map(async f => { const t = await get('./blog/' + f, 'text'); return t === null ? null : post(f, t); }))).filter(Boolean).sort((a, b) => b.date.localeCompare(a.date));
  const games = (await Promise.all(g.sort().map(f => get('./games/' + f, 'json')))).filter(x => x?.name).slice(0, 7);
  return { site, posts, games };
}
