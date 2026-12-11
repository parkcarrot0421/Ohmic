part(() => {
    /* 프로필: 보여 줄 이름과 색. 계정 기록(ohmic.users)에 name · color 로 저장. 사이드바 로고 · 내 메뉴 · 설정 미리보기에 함께 반영 */
    const PF_COLORS = ['', '#2f7df6', '#16a36a', '#e98a15', '#8b5cf6', '#e0457b', '#0f9aa8', '#5b6470'];   // '' = 기본(앱 빨강, O 로고)
    const box = $('pfColors'), nameIn = $('pfName');
    box.innerHTML = PF_COLORS.map((c, i) => `<label title="${i ? '' : '기본'}"><input type="radio" name="pfColor" value="${c}" aria-label="${i ? ['파랑', '초록', '주황', '보라', '분홍', '청록', '회색'][i - 1] : '기본 빨강'}"><i style="--c:${c || 'var(--accent)'}"></i></label>`).join('');
    const shownName = () => (account && account.name) || (account ? account.id : 'Ohmic');
    const drawMe = () => {
      if (!account) return;
      const name = shownName(), custom = !!(account.name || account.color), mark = custom ? [...name][0].toUpperCase() : 'O';
      document.querySelectorAll('#acctBtn .brand-mark, .acct-me .brand-mark, #pfAv').forEach(m => { m.textContent = mark; m.style.background = account.color || ''; });
      $('brandName').textContent = $('brandName').title = name; $('acctId').textContent = $('pfShow').textContent = name;
      $('pfSub').textContent = account.name ? '아이디 ' + account.id : '이 브라우저에 저장';
      document.querySelector('.acct-me small').textContent = account.name ? '@' + account.id : '이 브라우저에 저장';
      nameIn.value = account.name || ''; nameIn.placeholder = account.id; $('pfNameOk').disabled = true;
      box.querySelectorAll('input').forEach(r => { r.checked = r.value === (account.color || ''); });
    };
    const store = (k, v) => { if (v) account[k] = v; else delete account[k]; editUser(account.uid, u => { if (v) u[k] = v; else delete u[k]; }); drawMe(); };
    nameIn.addEventListener('input', () => { $('pfNameOk').disabled = nameIn.value.trim() === (account.name || ''); });
    $('pfNameForm').addEventListener('submit', e => { e.preventDefault(); if (!account) return; store('name', nameIn.value.normalize('NFC').trim().slice(0, 20)); toast('이름을 바꿨어요'); });
    box.addEventListener('change', e => { if (account) store('color', e.target.value); });
    $('setPage').addEventListener('click', e => { const j = e.target.closest('[data-set-jump]'); if (j) { showSet(j.dataset.setJump); setPage.querySelector('.set-main').scrollTop = 0; } });
    drawMe();
});
