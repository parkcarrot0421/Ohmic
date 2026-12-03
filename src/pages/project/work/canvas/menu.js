part(() => {
    /* --- 우클릭 메뉴 --- */
    const menu = document.createElement('div'); menu.className = 'cv-menu'; menu.setAttribute('role', 'menu'); grid.append(menu);
    const MENU = [
      ['그룹으로 묶기', '⌘G', canGroup, groupSel], ['그룹 해제', '⇧⌘G', canUngroup, ungroupSel], '-',
      ['왼쪽 맞춤', '', () => unitsOf(selList()).length > 1, () => align('left')], ['위 맞춤', '', () => unitsOf(selList()).length > 1, () => align('top')],
      ['세로 간격 똑같이', '', () => unitsOf(selList()).length > 2, () => align('space')], '-',
      ['맨 앞으로', '', () => selList().length > 0, () => order(true)], ['맨 뒤로', '', () => selList().length > 0, () => order(false)],
      ['선택한 것 크게 보기', '', () => selList().length > 0, () => fit(true, selList())], '-',
      ['전체 선택', '⌘A', () => true, selectAll], ['되돌리기', '⌘Z', () => undoStack.length > 0, undo], ['다시 하기', '⇧⌘Z', () => redoStack.length > 0, redo], '-',
      ['배치 초기화', '', () => true, resetLayout],
    ];
    const selRids = () => { groups(); return [...new Set(selList().map(o => o.rid).filter(Boolean))]; };
    canvasMenu = { items: MENU, pick: el => { const o = objOf(el); if (on && o && !selSet.has(o)) setSel(unitOf(o)); }, selRids, selCount: () => selRids().length };   // 카드 팝업의 '사용자화...' 가 같은 항목을 보여줌
    const closeMenu = () => { menu.classList.remove('on'); };
    function openMenu(cx, cy) {
      menu.textContent = '';
      usable(MENU).forEach(it => {
        if (it === '-') { menu.append(document.createElement('hr')); return; }
        const [label, key, ok, run] = it, b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'menuitem');
        b.innerHTML = `<span></span>${key ? '<kbd></kbd>' : ''}`; b.firstChild.textContent = label; if (key) b.lastChild.textContent = key;
        b.disabled = !ok(); b.addEventListener('click', () => { closeMenu(); run(); }); menu.append(b);
      });
      menu.classList.add('on');
      const r = grid.getBoundingClientRect(), mw = menu.offsetWidth, mh = menu.offsetHeight;
      menu.style.left = clamp(cx - r.left, 8, r.width - mw - 8) + 'px'; menu.style.top = clamp(cy - r.top, 8, Math.max(8, Math.min(r.height, innerHeight - r.top) - mh - 8)) + 'px';
      const f = menu.querySelector('button:not(:disabled)'); if (f) f.focus({ preventScroll: true });
    }
    document.addEventListener('pointerdown', e => { if (menu.classList.contains('on') && !menu.contains(e.target)) closeMenu(); }, true);
    menu.addEventListener('keydown', e => {                // 메뉴 안 위·아래 방향키
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; e.preventDefault(); e.stopPropagation();
      const bs = [...menu.querySelectorAll('button:not(:disabled)')], i = bs.indexOf(document.activeElement);
      const n = bs[(i + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length]; if (n) n.focus();
    });
    grid.addEventListener('contextmenu', e => {
      if (!on || e.target.closest('.cvtools, .cv-menu')) return;
      e.preventDefault();
      const oe = e.target.closest('.work-main, .circuit'), o = oe && objOf(oe);
      ctxObj = o || null;
      if (o && !selSet.has(o)) setSel(unitOf(o));          // 고르지 않은 것 위에서 우클릭하면 그 묶음을 고름
      if (o) { closeMenu(); openCardPopup(oe, e.clientX, e.clientY, true); }   // 카드 위: 카드 작업 팝업 (배치 메뉴는 '사용자화...' 안으로)
      else openMenu(e.clientX, e.clientY);                // 빈 곳: 예전 배치 메뉴 그대로
    });
});
