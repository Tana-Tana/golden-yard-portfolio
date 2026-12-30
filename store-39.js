/* The houses' live content. Inside Claude the page has a small database that the owner edits in the data desk (edit-39.js);
   anywhere else (GitHub Pages, a local server) there is none, and the houses read their files in houses/. */
export const LISTS = { milestones: 'journey', projects: 'journey', games: 'games', ideas: 'ideas' };
let rows = null, sure = false, db = null, mayEdit = false, uid = null, waited = false; const heard = new Set();
let done; const first = new Promise(r => { done = r; });
export const state = { get rows() { return rows; }, get sure() { return sure; }, get db() { return db; }, get mayEdit() { return mayEdit; }, get uid() { return uid; }, error: '' };
export const onChange = f => { heard.add(f); return () => heard.delete(f); };
const tell = () => { for (const f of heard) f(); };
export async function start() {
  if (!window.claude?.use) return done();
  const [d, u] = await Promise.all([claude.use('db').catch(() => null), claude.use('user').catch(() => null)]);
  /* the owner alone; the server refuses everybody else too */ mayEdit = !!d && ((await u?.isOwner?.()) ?? false); uid = mayEdit ? await u.id() : null; db = d; if (!d) return done();
  d.collection('items').onSnapshot(s => { if (s.metadata.fromCache && s.empty) return; rows = s.docs.map(x => ({ ...x.data(), id: x.id })); sure = !s.metadata.fromCache; done(); tell(); }, e => { state.error = e.code || 'unavailable'; done(); tell(); });
  tell();
}
const strip = ({ id, list, order, ...r }) => r;
/* what one house shows, or null when the files should be used; never waits long for the database */
export async function house(id) { if (!waited) await Promise.race([first, new Promise(r => setTimeout(r, 2500))]); waited = true; if (!rows?.length) return null; const out = {}; for (const l in LISTS) if (LISTS[l] === id) out[l] = rows.filter(r => r.list === l).sort((a, b) => (a.order ?? 1e9) - (b.order ?? 1e9)).map(strip); return out; }
