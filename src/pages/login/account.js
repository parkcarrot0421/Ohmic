part(() => {
  /* ---------- 계정 ----------
     서버가 없어 이 브라우저에만 저장됨. 비밀번호와 복구 코드는 PBKDF2 해시만 남김. 프로젝트에는 owner(계정 uid)가 붙어 계정마다 따로 보임.
     컴퓨터를 같이 쓰는 사람과 화면을 나누는 용도이며, 저장된 사진과 글을 암호화하지는 않음 */
  const USERS_KEY = 'ohmic.users', SESSION_KEY = 'ohmic.session', ITER = 600000, MISS_MAX = 5, MISS_WAIT = 30000;
  const getUsers = () => { try { const a = JSON.parse(localStorage.getItem(USERS_KEY) || '[]'); return Array.isArray(a) ? a.filter(u => u && u.uid && u.id && u.hash) : []; } catch { return []; } };
  const setUsers = a => localStorage.setItem(USERS_KEY, JSON.stringify(a));
  const account = (() => { try { const s = localStorage.getItem(SESSION_KEY); return s && getUsers().find(u => u.uid === s) || null; } catch { return null; } })();
  if (account) $('brandName').textContent = $('brandName').title = account.id;   // 사이드바 로고 옆 아이디
  const BENCH = location.search === '?bench';              // tests/bench.html: 계정 없이 사진 분석만 (프로젝트는 보이지 않음)
  const uidOf = () => (account ? account.uid : null);
  const cleanId = v => v.normalize('NFC').trim(), sameId = (a, b) => a.toLowerCase() === b.toLowerCase();
  const cleanCode = v => v.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const toB64 = b => btoa(String.fromCharCode(...new Uint8Array(b))), fromB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const canHash = () => !!(window.crypto && crypto.subtle);
  async function derive(text, salt, iter) {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(text.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
    return toB64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, key, 256));
  }
  async function seal(text) { const salt = crypto.getRandomValues(new Uint8Array(16)); return { salt: toB64(salt), iter: ITER, sum: await derive(text, salt, ITER) }; }
  const opens = async (text, h) => !!h && (await derive(text, fromB64(h.salt), h.iter)) === h.sum;
  const newCode = () => [...crypto.getRandomValues(new Uint8Array(12))].map(n => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[n % 31]).join('').replace(/(.{4})(?=.)/g, '$1-');   // 헷갈리는 글자(I·L·O·0·1)는 뺌
  const editUser = (uid, fn) => { const a = getUsers(), u = a.find(x => x.uid === uid); if (!u) return; fn(u); setUsers(a); };
  const startSession = uid => localStorage.setItem(SESSION_KEY, uid);
  async function tryUser(id, key, text) {                  // 맞으면 계정, 틀리면 null, 잠깐 막혔으면 기다릴 초. key: hash(비밀번호) | code(복구 코드)
    const u = getUsers().find(x => sameId(x.id, id)); if (!u) return null;
    if (u.until && Date.now() < u.until) return Math.ceil((u.until - Date.now()) / 1000);
    const ok = await opens(text, u[key]);
    editUser(u.uid, x => { if (ok) { delete x.miss; delete x.until; } else { x.miss = (x.miss || 0) + 1; if (x.miss >= MISS_MAX) { x.miss = 0; x.until = Date.now() + MISS_WAIT; } } });
    return ok ? u : null;
  }
  async function addUser(id, pw) {                         // 첫 계정이면 지금까지 만든 프로젝트를 이어받음. 복구 코드를 돌려줌
    const code = newCode(), u = { uid: 'u' + Date.now().toString(36) + toB64(crypto.getRandomValues(new Uint8Array(6))).replace(/\W/g, ''), id, hash: await seal(pw), code: await seal(cleanCode(code)), createdAt: Date.now() };
    const list = getUsers(); if (list.some(x => sameId(x.id, id))) return null;
    setUsers([...list, u]);
    if (!list.length) try { const p = JSON.parse(localStorage.getItem('ohmic.projects') || '[]'); if (Array.isArray(p)) { p.forEach(x => { if (x && !x.owner) x.owner = u.uid; }); localStorage.setItem('ohmic.projects', JSON.stringify(p)); } } catch {}
    startSession(u.uid); return code;
  }
  async function setPassword(uid, pw, fresh) {             // fresh: 복구 코드도 새로 만들어 돌려줌
    const hash = await seal(pw), code = fresh ? newCode() : '', seal2 = fresh ? await seal(cleanCode(code)) : null;
    editUser(uid, u => { u.hash = hash; if (seal2) u.code = seal2; delete u.miss; delete u.until; }); return code;
  }
  addEventListener('storage', e => { if (e.key === SESSION_KEY && e.newValue !== uidOf()) location.reload(); });   // 다른 탭에서 로그인·로그아웃하면 같이 바뀜

});
