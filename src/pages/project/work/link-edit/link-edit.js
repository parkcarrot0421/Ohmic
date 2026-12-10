part(() => {
  const showPhoto = main => {                            // 고칠 사진이 화면 밖에 있을 때만 그 사진으로 스크롤
    if (workArea.classList.contains('canvas')) return;
    const sw = main.querySelector('.stage-wrap'), q = sw.getBoundingClientRect();
    if (q.bottom < 160 || q.top > innerHeight - 80) sw.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
  };
  const setLinking = on => {
    linking = on; linkFrom = null; if (on) closePick();
    syncLinkUI();
    cv.style.cursor = on ? 'crosshair' : '';
    render();
  };
  $('linkBtn').addEventListener('click', () => {
    if (!cells.length) return;
    setLinking(!linking);
    if (linking) showPhoto($('linkSlot').parentElement);
    if (linking) msg.textContent = '점퍼선의 한쪽 끝이 꽂힌 구멍을 누르고, 이어서 반대쪽 끝 구멍을 누르세요.'; else applyRoles();
  });
  document.addEventListener('keydown', e => {              // Esc: 점퍼 연결 창을 먼저 닫음 (메뉴나 팝업이 떠 있으면 그쪽이 먼저)
    if (e.key !== 'Escape' || !linking || document.body.classList.contains('noting') || pjDialog.open || setDialog.open || pick.classList.contains('on') || workArea.hidden || !workArea.offsetParent) return;
    if (e.target.closest && e.target.closest('.nt-rail')) return;   // 메모를 쓰는 중이면 그쪽이 먼저
    if (document.querySelector('.card-pop:not([hidden]), .mp:not([hidden]), .cv-menu.on, .more.open, .command-palette.open')) return;
    e.preventDefault(); e.stopImmediatePropagation();
    setLinking(false); applyRoles();
  }, true);
  $('linkDone').addEventListener('click', () => { if (linking) setLinking(false), applyRoles(); });
  const askClear = (n, what) => askUser({ title: '모두 지울까요?', desc: `${what} ${n}개를 지워요. 되돌릴 수 없어요.`, ok: '모두 지우기', danger: true });
  $('linkClear').addEventListener('click', async () => { const id = liveRec(); if (!manual.length || !(await askClear(manual.length, '직접 이은 점퍼선')) || liveRec() !== id) return; manual = []; linkFrom = null; onStateChanged(); applyRoles(); render(); });
});
