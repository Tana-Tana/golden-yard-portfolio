/* The lock on the data desk. The real guard is on the server: only the owner's account may write. This passcode is a second
   lock for when the owner's own browser is in somebody else's hands. Only a salted hash is kept, in a place that
   belongs to the owner's account alone; the passcode itself is never stored or sent. */
import { state } from './store-39.js';
const ROUNDS = 310000, hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''), bytes = h => Uint8Array.from(h.match(/../g), x => parseInt(x, 16));
const hash = async (code, salt, n) => hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(salt), iterations: n }, await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits']), 256));
const mine = () => state.db.doc(`data/users/${state.uid}/lock`), pause = ms => new Promise(r => setTimeout(r, ms));
let open = false, wrong = 0;
export const locked = () => !open, shutLock = () => { open = false; };
const read = async () => { if (!state.uid) throw 0; const s = await Promise.race([mine().get(), pause(12000).then(() => { throw 0; })]); if (s.metadata?.fromCache && !s.exists) throw 0; return s.exists ? s.data() : null; };
/* draws the card inside box; ok() runs once the right passcode is in, or a new one is set */
export async function gate(box, ok, change) { box.innerHTML = '<p class="none">Đang kiểm tra khoá…</p>'; let old;
  try { old = await read(); } catch { if (box.isConnected) box.innerHTML = '<p class="none">Chưa đọc được khoá nên bảng chưa mở. Hãy tải lại trang rồi thử lại.</p>'; return; } if (!box.isConnected) return;
  const set = !old || (change && open); box.innerHTML = `<form class="lock" autocomplete="off"><h2>${set ? old ? 'Đổi mã mở bảng' : 'Đặt mã mở bảng' : 'Nhập mã để mở bảng'}</h2><p>${set ? 'Ít nhất 6 ký tự. Đừng dùng lại mật khẩu của tài khoản khác.' : 'Mã bạn đã đặt cho bảng dữ liệu.'}</p><label>Mã<input type="password" id="lockA" autocomplete="${set ? 'new-password' : 'off'}" maxlength="200" required></label>${set ? '<label>Nhập lại mã<input type="password" id="lockB" autocomplete="new-password" maxlength="200" required></label>' : ''}<p class="err" role="alert"></p><button>${set ? 'Lưu mã' : 'Mở bảng'}</button></form>`;
  const f = box.querySelector('form'), A = f.querySelector('#lockA'), B = f.querySelector('#lockB'), b = f.querySelector('button'), err = t => { f.querySelector('.err').textContent = t; }; A.focus();
  f.onsubmit = async e => { e.preventDefault(); if (b.disabled) return; err(''); if (set && A.value.length < 6) return err('Mã cần ít nhất 6 ký tự.'); if (set && A.value !== B.value) return err('Hai lần nhập chưa giống nhau.'); b.disabled = true;
    try { if (set) { const salt = hex(crypto.getRandomValues(new Uint8Array(16))); await mine().set({ salt, rounds: ROUNDS, hash: await hash(A.value, salt, ROUNDS) }); open = true; }
      else if (await hash(A.value, old.salt, old.rounds) === old.hash) { open = true; wrong = 0; } else { wrong++; err('Mã chưa đúng.'); await pause(Math.min(30000, 600 * 2 ** Math.max(0, wrong - 2))); A.select(); }
    } catch { err('Chưa lưu được mã. Hãy thử lại.'); } b.disabled = false; if (open && box.isConnected && f.isConnected && (!set || !f.querySelector('.err').textContent)) ok(set); }; }
