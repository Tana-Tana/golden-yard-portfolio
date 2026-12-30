/* The owner's button that sends the data desk's content to GitHub. A page inside Claude may not talk to GitHub itself,
   so the button starts a task on the owner's Claude account; the task copies the content and writes how it went to sync/state. */
import { state, onChange } from './store-39.js';
const SERVER = 'Claude Code Remote', TASK = 'trig_01DUiDCGcNMHcsqjMZRE88RQ', LIMIT = 15 * 60e3;
const B = ['sync', 'roomSync'].map(i => document.getElementById(i)), say = document.getElementById('syncSay'), KEY = 'yard-sync-sent';
let last = null, sent = 0, on = false, busy = false, hide = 0, clock = 0; try { sent = +sessionStorage.getItem(KEY) || 0; } catch { }
const when = d => { const s = (Date.now() - Date.parse(d)) / 1000; return !(s >= 0) || s < 60 ? 'vừa xong' : s < 3600 ? Math.floor(s / 60) + ' phút trước' : new Date(d).toLocaleString('vi-VN', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }); };
/* waiting: asked for, or reported as running, and not older than the limit */
const waiting = () => { const at = Date.parse(last?.at) || 0, now = Date.now(); return sent > at - 5000 && now - sent < LIMIT && !(at > sent && last.status !== 'running') || last?.status === 'running' && now - at < LIMIT; };
const tell = (t, bad, ms = 9000) => { say.textContent = t; say.className = bad ? 'bad' : ''; say.hidden = false; clearTimeout(hide); if (ms) hide = setTimeout(() => { say.hidden = true; }, ms); };
const paint = () => { const w = busy || waiting(); for (const b of B) { b.hidden = !state.mayEdit; b.classList.toggle('turning', w); b.setAttribute('aria-busy', w); } };
const draft = () => { try { return !!localStorage.getItem('yard-desk-draft'); } catch { return false; } };
const mark = v => { sent = v; try { v ? sessionStorage.setItem(KEY, v) : sessionStorage.removeItem(KEY); } catch { } };
const WHY = { server_not_connected: 'Claude chưa cho trang này gọi tác vụ đồng bộ. Hãy nhắn "đồng bộ" trong chat.', approval_required: 'Bạn chưa cho phép nên chưa đồng bộ. Bấm lại nút và chọn Allow.', not_in_manifest: 'Bạn đã từ chối quyền cho trang này. Tải lại trang rồi bấm lại nút.', blocked_by_policy: 'Trang này chưa được gọi tác vụ đồng bộ. Hãy nhắn "đồng bộ" trong chat.', rate_limited: 'Bấm hơi nhanh, chờ một chút rồi thử lại.' };
async function go() { if (busy) return; if (waiting()) return tell(last?.status === 'running' ? 'Claude đang đồng bộ, xong sẽ báo ở đây.' : 'Đã gửi yêu cầu, đang chờ Claude bắt đầu.');
  busy = true; paint(); tell('Đang gửi yêu cầu…', 0, 0); const mcp = await window.claude.use('mcp').catch(() => null);
  if (!mcp) { busy = false; paint(); return tell(WHY.server_not_connected, 1); }
  try { await mcp.callTool(SERVER, 'fire_trigger', { trigger_id: TASK }); mark(Date.now()); tell(draft() ? 'Đã gửi. Bảng còn thay đổi chưa Save, phần đó chưa được đưa lên.' : 'Đã gửi. Claude cần vài phút, xong sẽ báo ở đây.'); }
  catch (e) { /* an unclear failure may still have started the task */ const unsure = /unavailable|upstream|cancelled/.test(e?.code || ''); if (unsure) mark(Date.now()); tell(WHY[e?.code] || (unsure ? 'Chưa rõ yêu cầu đã tới chưa. Chờ vài phút xem có báo kết quả không.' : `Chưa gửi được yêu cầu (${e?.code || 'lỗi kết nối'}). Hãy thử lại.`), 1); }
  busy = false; paint(); }
function hear(s) { if (!s.exists) return paint(); const was = last; last = s.data(); if (s.metadata.fromCache) return paint(); const fresh = was && was.at !== last.at || sent && Date.parse(last.at) > sent; if (last.status !== 'running' && fresh) { mark(0); tell((last.status === 'failed' ? 'Chưa đồng bộ được: ' : '') + String(last.text || 'Đã đồng bộ xong'), last.status === 'failed', 15000); } paint(); }
export function begin() { const up = () => { if (state.mayEdit && !on) { on = true; state.db.doc('sync/state').onSnapshot(hear, () => 0);
      for (const b of B) { b.addEventListener('click', go); b.addEventListener('pointerenter', e => { if (e.pointerType !== 'mouse' || busy || !say.hidden) return; tell(waiting() ? 'Claude đang đồng bộ, xong sẽ báo ở đây.' : last ? `Đồng bộ lên GitHub. Lần trước: ${last.text || ''} (${when(last.at)})` : 'Đồng bộ dữ liệu lên GitHub', 0, 4000); }); }
      clearInterval(clock); clock = setInterval(() => { if (sent && !waiting()) { mark(0); tell('Claude chưa báo kết quả. Hãy nhắn "đồng bộ" trong chat để mình làm.', 1, 15000); } paint(); }, 20000); } paint(); }; onChange(up); up(); }
