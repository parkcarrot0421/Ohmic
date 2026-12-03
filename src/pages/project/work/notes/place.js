part(() => {
    /* 메모 달기: 마우스 포인터가 메모 아이콘으로 바뀌고, 사진에서 누른 자리에 메모 표시가 붙음. Esc · 우클릭 · 사진 밖을 누르면 그만둠 */
    CARD_ACTIONS.note = () => startNote(null);
    (() => {
      const SIZE = 28, png = k => {                        // 커서 그림 (SVG 커서를 못 쓰는 브라우저도 있어 PNG로 그림). 붙는 표시와 같은 모양·크기
        const c = document.createElement('canvas'); c.width = c.height = SIZE * k; const g = c.getContext('2d'); g.scale(SIZE * k / 24, SIZE * k / 24); g.lineCap = g.lineJoin = 'round';
        const box = () => { g.beginPath(); g.roundRect ? g.roundRect(4, 4, 16, 16, 3) : g.rect(4, 4, 16, 16); };
        box(); g.lineWidth = 4.2; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#fff'; g.fill();
        box(); g.lineWidth = 1.9; g.strokeStyle = '#202522'; g.stroke(); g.beginPath(); g.moveTo(8, 9); g.lineTo(16, 9); g.moveTo(8, 13); g.lineTo(13, 13); g.stroke();
        return c.toDataURL('image/png');
      };
      const css = document.createElement('style'), one = png(1), h = SIZE / 2;
      css.textContent = `body.noting, body.noting * { cursor: url(${one}) ${h} ${h}, crosshair !important; cursor: image-set(url(${one}) 1x, url(${png(2)}) 2x) ${h} ${h}, crosshair !important; }`;
      document.head.append(css);
      let mode = null, pressed = null, eatMenu = false;    // mode: { move: null | { rid, id } }
      const photoAt = e => { const s = e.target.closest && e.target.closest('.work-main .stage, .work-main .notes'); return s ? s.closest('.work-main') : null; };
      const eat = e => { e.preventDefault(); e.stopImmediatePropagation(); };
      function end() { if (!mode) return; mode = null; pressed = null; document.body.classList.remove('noting'); document.querySelectorAll('.note-pin.moving').forEach(b => b.classList.remove('moving')); }
      startNote = move => {
        if (linking) { setLinking(false); applyRoles(); }
        closePick(); $('tip').style.display = 'none'; cv.style.cursor = '';
        mode = { move }; document.body.classList.add('noting');
        if (matchMedia('(hover: none)').matches) toast('사진에서 메모를 붙일 자리를 눌러 주세요');   // 터치 화면에는 포인터가 없어 글로 안내
      };
      function place(main, e) {
        const r = main.querySelector('.stage canvas').getBoundingClientRect(), { move } = mode; end(); toastBar.hidden = true;
        const x = clamp((e.clientX - r.left) / r.width, 0, 1), y = clamp((e.clientY - r.top) / r.height, 0, 1);
        if (!(move ? noteUI.move(move, main, x, y) : noteUI.add(main, x, y))) toast('메모 자리를 저장하지 못했어요');
      }
      document.addEventListener('pointerdown', e => {
        if (!mode || e.button === 1) return;               // 가운데 버튼은 캔버스 화면 이동
        if (e.button === 2) { eat(e); eatMenu = true; end(); return; }
        const main = photoAt(e); if (main) { eat(e); pressed = main; return; }
        const ws = document.querySelector('.workspace'); if (e.target === ws && e.clientX > ws.getBoundingClientRect().left + ws.clientWidth) return;   // 스크롤 막대
        end();                                             // 사진 밖: 그만두고 누른 것은 원래대로 동작
      }, true);
      ['mousedown', 'mouseup', 'pointerup', 'mousemove', 'dblclick'].forEach(t => document.addEventListener(t, e => { if (mode && photoAt(e)) e.stopImmediatePropagation(); }, true));   // 점퍼선 강조·좌표 표시·카드 끌기가 같이 되지 않게
      document.addEventListener('click', e => {
        if (!mode) return; const main = photoAt(e); if (!main) { if (pressed) pressed = null; return; }
        eat(e); if (pressed === main) place(main, e); pressed = null;
      }, true);
      document.addEventListener('contextmenu', e => { if (mode || eatMenu) { eatMenu = false; eat(e); end(); } }, true);
      document.addEventListener('keydown', e => { if (mode && e.key === 'Escape') { eat(e); end(); } }, true);
      addEventListener('hashchange', end);

      /* 꼬리표의 ⋯ : 다시 풀기 · 위치 옮기기 · 첫 글 지우기 · 삭제 */
      const menu = document.createElement('div'); menu.className = 'card-pop note-menu'; menu.hidden = true; menu.tabIndex = -1; menu.setAttribute('role', 'menu'); menu.setAttribute('aria-label', '메모');
      const item = (icon, label, cls = '') => `<button type="button" class="cp-item${cls}" role="menuitem">${ic(icon)}<span class="cp-label">${label}</span></button>`;
      menu.innerHTML = item('<path d="M4 12a8 8 0 1 0 2.3-5.7"/><path d="M4 4v5h5"/>', '다시 풀기') + item('<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>', '위치 옮기기') + item('<path d="M5 7h14M5 12h8M15 15l5 5M20 15l-5 5"/>', '첫 글 지우기') + item('<path d="M4 7h16M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13M9 7V4h6v3"/>', '삭제', ' danger');
      document.body.append(menu);
      const [again, mv, df, del] = menu.children; let at = null;      // at: { pin(누른 버튼), rid, id, carry, ok }
      const shut = back => { if (menu.hidden) return; menu.hidden = true; menu.classList.remove('in'); if (back && at && at.pin.isConnected) at.pin.focus({ preventScroll: true }); at = null; };
      openNoteMenu = (pin, ref) => {
        if (at && at.pin === pin) { shut(); return; }
        at = { pin, ...ref }; again.hidden = !ref.ok; mv.hidden = !!ref.carry; df.hidden = !ref.dropFirst; menu.hidden = false; menu.classList.remove('sheet');
        const r = pin.getBoundingClientRect(), w = menu.offsetWidth, mh = menu.offsetHeight, below = r.bottom + 6 + mh <= innerHeight - 10;
        menu.style.left = clamp(r.right - w, 10, innerWidth - w - 10) + 'px'; menu.style.top = (below ? r.bottom + 6 : Math.max(10, r.top - 6 - mh)) + 'px'; menu.style.transformOrigin = `100% ${below ? 0 : 100}%`;
        void menu.offsetWidth; menu.classList.add('in'); menu.focus({ preventScroll: true });
      };
      again.addEventListener('click', () => { const a = at; shut(true); if (a) noteUI.reopen(a); });
      mv.addEventListener('click', () => { const a = at; shut(); if (!a) return; startNote({ rid: a.rid, id: a.id }); document.querySelectorAll(`.note-pin[data-id="${a.id}"]`).forEach(b => b.classList.add('moving')); });
      df.addEventListener('click', () => { const a = at; shut(true); if (a && a.dropFirst) a.dropFirst(); });
      del.addEventListener('click', () => { const a = at; shut(true); if (a) noteUI.remove(a); });
      document.addEventListener('pointerdown', e => { if (!menu.hidden && !menu.contains(e.target) && !at.pin.contains(e.target)) shut(); }, true);
      document.addEventListener('wheel', e => { if (!menu.hidden && !menu.contains(e.target)) shut(); }, { capture: true, passive: true });
      document.querySelector('.workspace').addEventListener('scroll', () => shut(), { passive: true });
      addEventListener('resize', () => shut()); addEventListener('hashchange', () => shut());
      document.addEventListener('keydown', e => {
        if (menu.hidden) return;
        if (e.key === 'Escape') { eat(e); shut(true); }
        else if (['ArrowDown', 'ArrowUp', 'Tab'].includes(e.key)) {
          eat(e); const l = [again, mv, df, del].filter(b => !b.hidden), i = l.indexOf(document.activeElement), up = e.key === 'ArrowUp' || e.shiftKey;
          l[i < 0 ? (up ? l.length - 1 : 0) : (i + (up ? -1 : 1) + l.length) % l.length].focus({ preventScroll: true });
        }
      }, true);
    })();

});
