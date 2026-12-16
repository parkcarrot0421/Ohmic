part(() => {
    canvasHand = () => tool === 'hand' || tool === 'zoom' || space;
    const typing = () => { const a = document.activeElement; return a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable); };
    document.addEventListener('keydown', e => {
      if (!on || typing() || pjDialog.open || setDialog.open || $('setDlg').open) return;
      const mod = e.metaKey || e.ctrlKey, k = e.key.charCodeAt(0) > 127 && /^Key[A-Z]$/.test(e.code) ? e.code[3].toLowerCase() : e.key.toLowerCase();   // 한글 입력 상태면 자판 자리로 읽음
      if (e.key === 'Escape') { e.preventDefault(); if (menu.classList.contains('on')) closeMenu(); else if (selList().length) setSel([]); else exit(); }   // 메뉴 닫기 → 선택 해제 → 캔버스 닫기
      else if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
      else if (mod && k === 'y') { e.preventDefault(); redo(); }
      else if (mod && k === 'g') { e.preventDefault(); ctxObj = null; e.shiftKey ? ungroupSel() : groupSel(); }
      else if (mod && k === 'a') { e.preventDefault(); selectAll(); }
      else if (!mod && e.key.startsWith('Arrow') && selList().length && [document.body, document.documentElement, grid, null].includes(document.activeElement)) {   // 다른 조작부(핀 선택창·메뉴·탭)에 포커스가 있으면 그쪽 방향키로 둠
        e.preventDefault(); const st = e.shiftKey ? 10 : 1;
        nudge(e.key === 'ArrowLeft' ? -st : e.key === 'ArrowRight' ? st : 0, e.key === 'ArrowUp' ? -st : e.key === 'ArrowDown' ? st : 0);
      }
      else if (e.key === ' ' && !menu.contains(document.activeElement)) { e.preventDefault(); space = true; }
      else if (!mod && !e.altKey && 'vhzfg'.includes(k) && e.key.length === 1) { e.preventDefault(); setTool({ v: 'select', h: 'hand', z: 'zoom', f: 'fit', g: 'grid' }[k]); }
    });
    document.addEventListener('keyup', e => { if (e.key === ' ') space = false; });
    addEventListener('resize', () => { if (on) { gh.t = Math.max(440, viewH() - Math.max(topPad(), grid.getBoundingClientRect().top) - 20); if (offscreen()) fitAll(); wake(); } });
    document.querySelector('.workspace').addEventListener('scroll', () => { if (active) placeTools(); }, { passive: true });
    // 직접 스크롤하면 즉시 손을 뗌: 닫히는 중이거나 닫힌 뒤엔 어디서든, 열려 있을 땐 캔버스 밖에서 (캔버스 안 휠은 화면 이동·확대)
    sc.addEventListener('wheel', e => { if (scrollAnim && (!on || !e.target.closest('.work-grid'))) stopScroll(); }, { passive: true });
    sc.addEventListener('touchstart', () => { if (scrollAnim) stopScroll(); }, { passive: true });
    sc.addEventListener('pointerdown', e => { if (scrollAnim && e.target === sc) stopScroll(); });   // 스크롤 막대를 잡을 때
    addEventListener('keydown', e => { if (scrollAnim && (['PageDown', 'PageUp', 'Home', 'End'].includes(e.key) || (!on && ['ArrowDown', 'ArrowUp', ' '].includes(e.key)))) stopScroll(); });   // 페이지를 스크롤해도 툴바가 보이는 자리에 있게
});
