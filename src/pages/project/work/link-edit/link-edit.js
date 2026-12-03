part(() => {
  const showPhoto = main => {                            // 고칠 사진이 화면 밖에 있을 때만 그 사진으로 스크롤
    if (workArea.classList.contains('canvas')) return;
    const sw = main.querySelector('.stage-wrap'), q = sw.getBoundingClientRect();
    if (q.bottom < 160 || q.top > innerHeight - 80) sw.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
  };
  const setLinking = on => {
    linking = on; linkFrom = null; if (on) { closePick(); editEl = null; }   // 점퍼 연결과 수정 창은 하나만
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
  document.addEventListener('keydown', e => {              // Esc: 점퍼 연결 창·수정 창을 먼저 닫음 (메뉴나 팝업이 떠 있으면 그쪽이 먼저)
    if (e.key !== 'Escape' || !(linking || editEl) || document.body.classList.contains('noting') || pjDialog.open || setDialog.open || pick.classList.contains('on') || workArea.hidden || !workArea.offsetParent) return;
    if (e.target.closest && e.target.closest('.nt-rail')) return;   // 메모를 쓰는 중이면 그쪽이 먼저
    if (document.querySelector('.card-pop:not([hidden]), .mp:not([hidden]), .cv-menu.on, .more.open, .command-palette.open')) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (linking) { setLinking(false); applyRoles(); } else setEditing(null);
  }, true);
  $('linkDone').addEventListener('click', () => { if (linking) setLinking(false), applyRoles(); });
  /* 수정 창: 카드 팝업 '수정'에서 열림. 모두 지우기 = 이 사진에 직접 지정한 핀(5V·GND·D13…)과 직접 이은 점퍼선을 전부 지움 */
  const setEditing = main => {                           // 누른 카드 위에 바로 띄움. 예전 사진도 다시 불러오지 않으므로 카드들이 움직이지 않음
    if (main && linking) { setLinking(false); applyRoles(); }
    editEl = main; syncLinkUI();
    if (main) showPhoto(main);
  };
  document.querySelector('.work-grid').addEventListener('click', async e => {
    const b = e.target.closest('[data-edit]'), main = b && b.closest('.work-main'); if (!main) return;
    if (b.dataset.edit === 'done') { setEditing(null); return; }
    if (main.classList.contains('snap')) { b.disabled = true; clearSnap(main).finally(() => { b.disabled = false; }); return; }
    const n = roles.size + manual.length, id = liveRec(); closePick(); if (!n || !(await askClear(n, '고른 핀과 직접 이은 점퍼선')) || liveRec() !== id) return;
    roles.clear(); wires.forEach(w => { w.role = null; }); manual = []; linkFrom = null;
    onStateChanged(); applyRoles(); render();
  });
  const askClear = (n, what) => askUser({ title: '모두 지울까요?', desc: `${what} ${n}개를 지워요. 되돌릴 수 없어요.`, ok: '모두 지우기', danger: true });
  $('linkClear').addEventListener('click', async () => { const id = liveRec(); if (!manual.length || !(await askClear(manual.length, '직접 이은 점퍼선')) || liveRec() !== id) return; manual = []; linkFrom = null; onStateChanged(); applyRoles(); render(); });
});
