part(() => {

    const pop = document.createElement('div');
    pop.className = 'card-pop'; pop.setAttribute('role', 'menu'); pop.setAttribute('aria-label', '카드 작업'); pop.tabIndex = -1; pop.hidden = true;
    const main = document.createElement('div'); main.className = 'cp-main';
    const head = document.createElement('div'); head.className = 'cp-head'; main.append(head);
    const items = [], canvasOnly = []; let customBtn = null, delLabel = null;
    const chev = '<svg class="cp-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
    MENU.forEach(m => {
      if (m === '-' || m.hr) { const h = document.createElement('hr'); if (m.hr) canvasOnly.push(h); main.append(h); return; }
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'cp-item' + (m.danger ? ' danger' : '') + (m.soon ? ' soon' : ''); b.setAttribute('role', 'menuitem'); b.dataset.key = m.key;
      b.innerHTML = m.icon + '<span class="cp-label"></span>' + (m.soon ? '<span class="cp-tag"></span>' : '') + (m.sub ? chev : '');
      b.querySelector('.cp-label').textContent = m.label;
      if (m.soon) { b.querySelector('.cp-tag').textContent = m.soon; b.setAttribute('aria-disabled', 'true'); }
      if (m.canvas) canvasOnly.push(b);
      if (m.key === 'del') delLabel = b.querySelector('.cp-label');
      if (m.sub) {                                         // 사용자화...: 누르거나 올리면 옆으로 예전 배치 메뉴가 펼쳐짐
        customBtn = b; b.setAttribute('aria-haspopup', 'menu'); b.setAttribute('aria-expanded', 'false');
        b.addEventListener('click', e => { e.preventDefault(); subOpen ? closeSub() : openSub(e.detail === 0); });
        b.addEventListener('pointerenter', e => { if (!sheet() && e.pointerType !== 'touch') openSub(false); });
      } else {
        b.addEventListener('pointerenter', () => closeSub());
        b.addEventListener('click', e => {
          if (m.soon) { e.preventDefault(); return; }     // 업데이트 예정: 눌러도 아무 반응 없음 (팝업도 그대로)
          const c = ctx; if (c) c.from = b.getBoundingClientRect(); close(); const fn = CARD_ACTIONS[m.key]; if (fn && c) fn(c);
        });
      }
      items.push(b); main.append(b);
    });
    // 사용자화... 하위 메뉴: 캔버스의 예전 우클릭 메뉴 항목을 그대로 보여주고, 누르면 예전과 똑같이 동작
    const sub = document.createElement('div'); sub.className = 'cp-sub'; sub.setAttribute('role', 'menu'); sub.setAttribute('aria-label', '사용자화'); sub.hidden = true;
    const back = document.createElement('button'); back.type = 'button'; back.className = 'cp-back';
    back.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg><span>사용자화</span>'; back.addEventListener('click', () => closeSub(true));
    const subList = document.createElement('div'); sub.append(back, subList);
    const subItems = []; let subOpen = false;
    pop.append(main, sub);
    document.body.append(pop);

    let ctx = null, prevFocus = null, lastType = 'mouse', openedInCanvas = false;
    const sheet = () => matchMedia(`(max-width:${SHEET_W}px)`).matches;
    const canOpen = card => !!card && !card.closest('[hidden]') && card.offsetParent !== null && !workArea.hidden && !workArea.classList.contains('canvas') && !linking && !pick.classList.contains('on') && !document.querySelector('dialog[open]');
    function infoOf(card) {                                // 이 카드가 원본/수정본 몇 번째인지, 지금 사진인지
      const g = chainNow && chainNow.groups.find(h => h.main === card || h.panel === card), rec = liveRec();
      if (g) { const i = chainNow.groups.indexOf(g), live = g.id === 'live'; return { rid: g.rid, rec: live ? rec : null, live, title: i === 0 ? '원본' : '수정본 ' + i, name: g.name || '', main: g.main, panel: g.panel }; }
      return { rid: rec ? rec.id : null, rec, live: true, title: '지금 사진', name: rec ? rec.name : '', main: document.querySelector('.work-main:not(.snap)'), panel: $('circuit') };
    }
    function place(x, y) {                                 // 누른 자리 오른쪽 아래에, 화면 밖으로 나가면 반대쪽으로
      pop.style.left = '0px'; pop.style.top = '0px';
      const w = pop.offsetWidth, h = pop.offsetHeight, m = 10;
      let left = x + 12, top = y + 12;
      if (left + w > innerWidth - m) left = Math.max(m, x - w - 12);
      if (top + h > innerHeight - m) top = Math.max(m, y - h - 12);
      pop.style.left = left + 'px'; pop.style.top = top + 'px';
      pop.style.transformOrigin = `${clamp(x - left, 0, w)}px ${clamp(y - top, 0, h)}px`;
    }
    function buildSub() {
      subList.textContent = ''; subItems.length = 0;
      usable(canvasMenu ? canvasMenu.items : []).forEach(it => {
        if (it === '-') { subList.append(document.createElement('hr')); return; }
        const [label, key, ok, run] = it, b = document.createElement('button');
        b.type = 'button'; b.className = 'cp-item'; b.setAttribute('role', 'menuitem');
        b.innerHTML = '<span class="cp-label"></span>' + (key ? '<kbd></kbd>' : '');
        b.querySelector('.cp-label').textContent = label; if (key) b.querySelector('kbd').textContent = key;
        b.disabled = !ok();
        b.addEventListener('click', () => { close(); run(); });
        subItems.push(b); subList.append(b);
      });
    }
    function openSub(focusFirst) {
      if (!ctx || !ctx.canvas || !customBtn || subOpen) { if (subOpen && focusFirst) { const f = subItems.find(b => !b.disabled); if (f) f.focus({ preventScroll: true }); } return; }
      buildSub(); subOpen = true; sub.hidden = false;
      customBtn.setAttribute('aria-expanded', 'true'); customBtn.classList.add('open');
      if (sheet()) pop.classList.add('drill');             // 좁은 화면: 팝업 안에서 화면이 바뀜 (‹ 사용자화 로 돌아옴)
      else {                                               // 넓은 화면: 사용자화... 줄 옆으로 펼침 (오른쪽이 모자라면 왼쪽)
        sub.classList.remove('left'); sub.style.top = (customBtn.offsetTop - 6) + 'px';
        if (sub.getBoundingClientRect().right > innerWidth - 10) sub.classList.add('left');
        const over = sub.getBoundingClientRect().bottom - (innerHeight - 10);
        if (over > 0) sub.style.top = (parseFloat(sub.style.top) - over) + 'px';
      }
      if (focusFirst) { const f = subItems.find(b => !b.disabled); if (f) f.focus({ preventScroll: true }); }
    }
    function closeSub(refocus) {
      if (!subOpen) return;
      subOpen = false; sub.hidden = true; pop.classList.remove('drill');
      customBtn.setAttribute('aria-expanded', 'false'); customBtn.classList.remove('open');
      if (refocus) customBtn.focus({ preventScroll: true });
    }
    function open(card, x, y, inCanvas = false) {
      ctx = infoOf(card); ctx.canvas = inCanvas; openedInCanvas = inCanvas;
      closeSub();
      canvasOnly.forEach(el => { el.hidden = !inCanvas; });
      const rs = inCanvas && canvasMenu ? canvasMenu.selRids() : [], n = rs.length;
      ctx.rids = n > 1 && rs.includes(ctx.rid) ? rs : [ctx.rid];
      delLabel.textContent = n > 1 ? `선택한 ${n}개 삭제` : '삭제';   // 여러 장을 골라 둔 상태면 개수를 보여줌
      head.textContent = '';
      const b = document.createElement('b'); b.textContent = ctx.title; head.append(b);
      if (ctx.name) { const s = document.createElement('span'); s.textContent = ctx.name; head.append(s); }
      prevFocus = document.activeElement;
      pop.hidden = false; pop.classList.toggle('sheet', sheet());
      if (!sheet()) place(x, y);
      pop.classList.remove('in'); void pop.offsetWidth; pop.classList.add('in');
      pop.focus({ preventScroll: true });
    }
    openCardPopup = open;                                  // 캔버스 우클릭 코드가 부름
    function close() {
      if (pop.hidden) return;
      closeSub(); pop.hidden = true; pop.classList.remove('in'); ctx = null;
      const pf = prevFocus; prevFocus = null;
      if (pf && pf !== document.body && pf.isConnected && pf.focus) pf.focus({ preventScroll: true });
    }
    let moreShut = null;                                    // ⋯ 버튼: 우클릭과 같은 메뉴 (터치로도 열 수 있음). 열려 있을 때 다시 누르면 닫힘
    document.addEventListener('pointerdown', e => { const b = e.target.closest && e.target.closest('.card-more'); moreShut = b && ctx && ctx.main === b.closest('.work-main') ? b : null; }, { capture: true });
    // 바깥을 누르거나 휠·스크롤하면 닫음. 마지막 입력 종류를 기억 (터치의 길게 누르기로 contextmenu 가 생겨도 열지 않기 위해)
    document.addEventListener('pointerdown', e => { lastType = e.pointerType || 'mouse'; if (!pop.hidden && !pop.contains(e.target)) close(); }, true);
    document.addEventListener('wheel', e => { if (!pop.hidden && !pop.contains(e.target)) close(); }, { capture: true, passive: true });
    document.querySelector('.workspace').addEventListener('scroll', close, { passive: true });
    document.querySelector('.work-grid').addEventListener('click', e => {
      const b = e.target.closest('.card-more'); if (!b) return;
      if (moreShut === b) { moreShut = null; return; }
      const r = b.getBoundingClientRect(), card = b.closest('.work-main'), inCv = workArea.classList.contains('canvas');
      if (inCv && canvasMenu) canvasMenu.pick(card);       // 우클릭과 같이 그 카드를 고름
      open(card, r.left, r.bottom - 6, inCv);
    });
    document.addEventListener('contextmenu', e => {        // 일반 화면: 우클릭 · 키보드 메뉴 키 (캔버스는 캔버스 코드가 openCardPopup 을 부름, 터치의 길게 누르기는 제외)
      if (pop.contains(e.target)) { e.preventDefault(); return; }
      if (lastType === 'touch' || e.pointerType === 'touch') return;
      const card = e.target.closest && e.target.closest('.work-main, .circuit');
      if (!canOpen(card) || e.target.closest('input, textarea, [contenteditable="true"]')) return;
      e.preventDefault();
      if (!pop.hidden && ctx && (ctx.main === card || ctx.panel === card)) return;
      open(card, e.clientX, e.clientY, false);
    }, true);
    document.addEventListener('keydown', e => {
      lastType = 'key';
      if (pop.hidden) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (subOpen) closeSub(true); else close(); return; }
      const inSub = subOpen && sub.contains(document.activeElement);
      const list = (inSub ? subItems : items).filter(b => !b.disabled && !b.hidden && !b.classList.contains('soon')), i = list.indexOf(document.activeElement);
      const go = n => { e.preventDefault(); if (list.length) list[(n + list.length) % list.length].focus({ preventScroll: true }); };
      if (e.key === 'ArrowDown') go(i + 1); else if (e.key === 'ArrowUp') go(i < 0 ? -1 : i - 1);
      else if (e.key === 'Home') go(0); else if (e.key === 'End') go(-1);
      else if (e.key === 'Tab') go(i + (e.shiftKey ? -1 : 1));
      else if (e.key === 'ArrowRight' && !inSub && document.activeElement === customBtn) { e.preventDefault(); openSub(true); }
      else if (e.key === 'ArrowLeft' && inSub) { e.preventDefault(); closeSub(true); }
    }, true);
    addEventListener('resize', close);
    new MutationObserver(() => { if (!pop.hidden && (workArea.hidden || workArea.classList.contains('canvas') !== openedInCanvas)) close(); }).observe(workArea, { attributes: true, attributeFilter: ['class', 'hidden'] });   // 일반↔캔버스가 실제로 바뀌거나 작업 화면이 닫힐 때만 닫음
});
