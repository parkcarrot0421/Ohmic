part(() => {
  /* ---------- 로그인 화면 ---------- */
  if (!account && !BENCH) (() => {
    const el = $('login'), logo = $('lgLogo'), form = $('lgForm'), id = $('lgId'), pw = $('lgPw'), code = $('lgCode'), say = $('lgSay'), go = $('lgGo'), swap = $('lgSwap'), lost = $('lgLost'), see = $('lgSee');
    const TEXT = { in: ['로그인', '비밀번호', '계정 만들기'], up: ['계정 만들기', '비밀번호', '로그인'], reset: ['비밀번호 바꾸기', '새 비밀번호', '로그인'] };
    let mode = 'in', busy = false;
    document.body.classList.add('locked'); el.hidden = false; document.title = 'Ohmic';
    function tell(text, field) {
      say.textContent = text; say.classList.toggle('bad', !!field);
      [id, pw, code].forEach(i => { if (i === field) i.setAttribute('aria-invalid', 'true'); else i.removeAttribute('aria-invalid'); });
      if (field) { logo.classList.remove('bad'); void logo.getBoundingClientRect(); logo.classList.add('bad'); field.focus(); }
    }
    function setMode(m) {
      mode = m; const [a, b, c] = TEXT[m]; go.textContent = a; $('lgPwL').textContent = b; swap.textContent = c;
      $('lgCodeF').hidden = m !== 'reset'; lost.hidden = m !== 'in'; swap.hidden = m === 'up' && !getUsers().length;   // 계정이 하나도 없으면 로그인으로 갈 곳이 없음
      pw.autocomplete = m === 'in' ? 'current-password' : 'new-password'; pw.value = ''; code.value = ''; show(false);
      logo.classList.remove('bad'); tell(m === 'up' ? '이 브라우저에만 저장돼요.' : '');
    }
    const show = on => { pw.type = on ? 'text' : 'password'; see.textContent = on ? '숨기기' : '보기'; see.setAttribute('aria-pressed', String(on)); see.setAttribute('aria-label', on ? '비밀번호 숨기기' : '비밀번호 보기'); };
    see.addEventListener('click', () => { show(pw.type === 'password'); pw.focus(); });
    swap.addEventListener('click', () => { setMode(mode === 'in' ? 'up' : 'in'); (id.value ? pw : id).focus(); });
    lost.addEventListener('click', () => { setMode('reset'); (id.value ? code : id).focus(); });
    [id, pw, code].forEach(i => i.addEventListener('input', () => { if (i.hasAttribute('aria-invalid')) tell(mode === 'up' ? '이 브라우저에만 저장돼요.' : ''); logo.classList.remove('bad'); }));
    function enter() {                                      // i 의 점에 초록불이 켜지고 들어감
      logo.classList.remove('bad'); logo.classList.add('on');
      setTimeout(() => { el.classList.add('out'); setTimeout(() => location.reload(), reduceMotion ? 0 : 260); }, reduceMotion ? 0 : 520);
    }
    function showCode(c) { form.hidden = true; $('lgAlt').hidden = true; $('lgNew').textContent = c; $('lgDone').hidden = false; $('lgCopy').focus(); }
    $('lgCopy').addEventListener('click', async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText($('lgNew').textContent); b.textContent = '복사됨'; } catch { b.textContent = '복사 안 됨'; } setTimeout(() => { b.textContent = '복사'; }, 1600); });
    $('lgStart').addEventListener('click', e => { e.currentTarget.disabled = true; enter(); });
    const late = n => tell(`${n}초 뒤에 다시 해 주세요`, mode === 'reset' ? code : pw);
    form.addEventListener('submit', async e => {
      e.preventDefault(); if (busy) return;
      const name = cleanId(id.value), pass = pw.value, key = cleanCode(code.value);
      if (!canHash()) { tell('이 주소에서는 로그인할 수 없어요. Ohmic.html을 열어 주세요', id); return; }
      if (!name) { tell('아이디를 적어 주세요', id); return; }
      if (mode === 'up' && !/^[\p{L}\p{N}._-]{2,20}$/u.test(name)) { tell('아이디는 2~20자, 글자와 숫자로', id); return; }
      if (mode === 'reset' && !key) { tell('복구 코드를 적어 주세요', code); return; }
      if (!pass) { tell('비밀번호를 적어 주세요', pw); return; }
      if (mode !== 'in' && [...pass].length < 8) { tell('비밀번호는 8자 이상', pw); return; }
      if (mode === 'up' && getUsers().some(u => sameId(u.id, name))) { tell('이미 있는 아이디예요', id); return; }
      busy = go.disabled = true; let ok = false;
      try {
        if (mode === 'up') { const c = await addUser(name, pass); if (c) { ok = true; showCode(c); } else tell('이미 있는 아이디예요', id); }
        else {
          const u = await tryUser(name, mode === 'in' ? 'hash' : 'code', mode === 'in' ? pass : key);
          if (typeof u === 'number') late(u);
          else if (!u) tell(mode === 'in' ? '아이디나 비밀번호가 달라요' : '아이디나 복구 코드가 달라요', mode === 'in' ? pw : code);
          else if (mode === 'in') { ok = true; startSession(u.uid); enter(); }
          else { const c = await setPassword(u.uid, pass, true); ok = true; startSession(u.uid); showCode(c); }
        }
      } catch { tell('저장하지 못했어요. 저장 공간을 확인해 주세요', id); }
      busy = false; go.disabled = ok;
    });
    setMode(getUsers().length ? 'in' : 'up'); id.focus({ preventScroll: true });
    if (!reduceMotion) {                                    // 로고를 펜으로 쓰듯 그림: Ohm 한 획 → c → 점
      const [a, b] = logo.querySelectorAll('path'), dot = logo.querySelector('circle');
      const pen = (p, ms, delay) => { const L = p.getTotalLength(), n = `${L} ${L + 40}`; p.animate([{ strokeDasharray: n, strokeDashoffset: L, opacity: 0 }, { strokeDasharray: n, strokeDashoffset: L * .985, opacity: 1, offset: .015 }, { strokeDasharray: n, strokeDashoffset: 0, opacity: 1 }], { duration: ms, delay, easing: 'cubic-bezier(.45,.05,.35,1)', fill: 'backwards' }); };
      pen(a, 1150, 120); pen(b, 300, 1230);
      dot.style.transformBox = 'fill-box'; dot.style.transformOrigin = 'center';
      dot.animate([{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { duration: 340, delay: 1500, easing: 'cubic-bezier(.34,1.7,.6,1)', fill: 'backwards' });
    }
  })();

});
