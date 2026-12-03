  /* ---------- 카드 작업 팝업 ----------
     사진 카드(수정본 포함)나 회로 정보 카드를 우클릭하거나 키보드 메뉴 키를 누르면 그 카드의 작업 팝업이 열림 (길게 눌러 열리지는 않음).
       일반 화면 : 수정 · AI · 다시 분석 · 인식이 틀렸어요 · 메모 달기 ── 삭제
       캔버스    : … 메모 달기 ── 그룹화 · 사용자화... ── 삭제   (사용자화... = 예전 우클릭 배치 메뉴 항목 전부, 옆으로 펼쳐짐)
     새 버튼의 기능은 한 단계에 하나씩 CARD_ACTIONS 에 채워 넣음 (삭제만 구현됨: CARD_ACTIONS.del). 나머지는 지금 눌러도 팝업만 닫힘.
     캔버스의 빈 곳을 우클릭하면 예전 배치 메뉴가 그대로 열림. */
  (() => {
    const SHEET_W = 560;
    const ic = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
    const MENU = [
      { key: 'edit', label: '수정', icon: ic('<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>') },
      { key: 'ask', label: 'AI에게 물어보기', soon: '업데이트 예정', icon: ic('<path d="M11 3l1.9 5.1L18 10l-5.1 1.9L11 17l-1.9-5.1L4 10l5.1-1.9z"/><path d="M19 15l.7 2.1 2.1.7-2.1.7-.7 2.1-.7-2.1-2.1-.7 2.1-.7z"/>') },
      { key: 'reanalyze', label: '다시 분석', icon: ic('<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>') },
      { key: 'wrong', label: '인식이 틀렸어요', icon: ic('<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>') },
      { key: 'note', label: '메모 달기', icon: ic('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 13h5"/>') },
      '-',
      { key: 'group', label: '그룹화', canvas: true, icon: ic('<rect x="4" y="4" width="10" height="10" rx="2"/><rect x="10" y="10" width="10" height="10" rx="2"/>') },
      { key: 'custom', label: '사용자화...', canvas: true, sub: true, icon: ic('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>') },
      { hr: true, canvas: true },
      { key: 'del', label: '삭제', danger: true, icon: ic('<path d="M4 7h16M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13M9 7V4h6v3"/>') },
    ];
    const CARD_ACTIONS = {};                               // 단계별로 채움. 인자 ctx = { rid, rec, live, canvas, title, name, main, panel }
    window.OhmicCardActions = CARD_ACTIONS;
    CARD_ACTIONS.del = c => removeRevs(c.rids || [c.rid]);   // 삭제: 앞뒤 사진을 이어 붙이며 지움 (여러 장을 골라 뒀으면 전부)

    /* 다시 분석: 고른 핀과 직접 이은 점퍼선은 그대로 두고 사진 인식만 다시 함 */
    const reRun = new Set();                               // 다시 분석하는 중인 사진 (여러 번 눌러도 한 번만)
    CARD_ACTIONS.reanalyze = async c => {
      if (busyOn || reRun.has(c.rid)) return;
      reRun.add(c.rid);
      try {
        if (!c.live) { let ok = false; try { ok = await reanalyzeSnap(c.rid); } catch {} if (!ok) toast('다시 분석하지 못했어요'); return; }
        const my = ++handleToken, src = srcImg; if (!src) return;
        closePick(); resultThink();
        const m = await preAnalyze(src).catch(() => null);
        if (my !== handleToken || src !== srcImg) return;  // 그사이 다른 사진을 열었음 (그 사진의 결과가 말풍선을 이어받음)
        if (!m) { msg.textContent = msg.textContent; toast('다시 분석하지 못했어요'); return; }   // 예전 결과를 다시 보여줌
        resultFull(); msg.textContent = ''; run(m.pre); markReanalyzed();
      } finally { reRun.delete(c.rid); }
    };
    CARD_ACTIONS.wrong = c => openWrong(c);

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

    /* 인식이 틀렸어요: 누른 메뉴 줄이 그대로 커지며 작성 창이 되고, 저장하면 작은 알약으로 줄어듦 (Morph Popover) */
    let openWrong = () => {};
    (() => {
      const el = document.createElement('div'); el.className = 'mp'; el.hidden = true; el.tabIndex = -1; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '인식이 틀렸어요');
      const key = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';
      el.innerHTML = `<div class="mp-title">${ic('<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>')}<span>인식이 틀렸어요</span></div>
        <form class="mp-form"><ul class="mp-list" aria-label="전에 적은 내용"></ul>
        <textarea maxlength="500" aria-label="틀린 점" placeholder="무엇이 틀렸나요?&#10;예: LED가 있는데 없다고 나와요"></textarea>
        <div class="mp-foot"><span class="mp-hint"><kbd>${key}</kbd><kbd>↵</kbd> 로 저장</span><button type="submit" disabled>저장</button></div></form>
        <div class="mp-sent" role="status"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="8"/><path d="M4.75 8.25 7 10.5l4.25-4.75"/></svg><span>적어 뒀어요</span></div>`;
      document.body.append(el);
      const form = el.querySelector('form'), ta = el.querySelector('textarea'), send = el.querySelector('[type=submit]'), list = el.querySelector('.mp-list'), sent = el.querySelector('.mp-sent');
      const sp = () => S(0, 224, 25.7), X = sp(), Y = sp(), W = sp(), H = sp(), R = sp(), A = S(1, 300, 34), all = [X, Y, W, H, R, A];   // 0.42초, 살짝 튕김
      const drafts = new Map(); let phase = 'idle', rid = null, raf = 0, last = 0, back = null, origin = null, timer = 0;
      const PILL = 36, wide = () => Math.min(340, innerWidth - 24);
      function render() {
        el.style.left = X.x.toFixed(2) + 'px'; el.style.top = Y.x.toFixed(2) + 'px'; el.style.width = Math.max(0, W.x).toFixed(2) + 'px'; el.style.height = Math.max(0, H.x).toFixed(2) + 'px';
        el.style.borderRadius = Math.max(0, R.x).toFixed(2) + 'px'; el.style.opacity = clamp(A.x, 0, 1).toFixed(3);
      }
      function tick(now) {
        const dt = Math.min((now - last) / 1000, 1 / 30); last = now;
        if (reduceMotion) all.forEach(s => { s.x = s.t; s.v = 0; }); else for (let n = 0; n < 4; n++) all.forEach(s => step(s, dt / 4));
        render();
        const done = all.every(s => Math.abs(s.x - s.t) < .05 && Math.abs(s.v) < .5);
        if (done && phase === 'idle') { el.hidden = true; raf = 0; return; }
        raf = done ? 0 : requestAnimationFrame(tick);
      }
      const go = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
      function setPhase(p) { phase = p; el.dataset.phase = p; ta.disabled = p === 'sending'; syncSend(); }
      function syncSend() { send.disabled = phase !== 'open' || !ta.value.trim(); send.textContent = phase === 'sending' ? '저장 중' : '저장'; send.classList.toggle('busy', phase === 'sending'); }
      function fit() {                                     // 펼친 크기와 자리 (화면 밖으로 나가지 않게)
        const w = wide(); form.style.width = (w - 2) + 'px';
        W.t = w; H.t = 38 + form.offsetHeight + 2; R.t = 16;
        X.t = clamp(origin.left, 12, Math.max(12, innerWidth - w - 12));
        Y.t = clamp(origin.top, 12, Math.max(12, (innerWidth <= 560 ? Math.min(innerHeight, 70 + H.t + 12) : innerHeight) - H.t - 12));   // 휴대폰: 키보드에 가리지 않게 위쪽
      }
      function drawList(items) {
        list.textContent = '';
        items.slice().reverse().forEach(it => {
          const li = document.createElement('li'), t = document.createElement('span'), x = document.createElement('button');
          t.textContent = it.text; x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', '이 내용 지우기');
          x.addEventListener('click', async () => { const id = rid; try { await dropReport(id, it.at); } catch { toast('지우지 못했어요'); return; } if (rid !== id || phase === 'idle') return; li.remove(); if (phase === 'open') { fit(); go(); ta.focus({ preventScroll: true }); } });
          li.append(t, x); list.append(li);
        });
      }
      openWrong = async c => {
        if (!c.rid) { toast('저장된 사진이 아니라서 적을 수 없어요'); return; }
        clearTimeout(timer); rid = c.rid; back = c.main.querySelector('.card-more'); origin = c.from;
        ta.value = drafts.get(rid) || ''; list.textContent = '';
        [[X, origin.left], [Y, origin.top], [W, origin.width], [H, origin.height], [R, 12], [A, 1]].forEach(([s, v]) => { s.x = s.t = v; s.v = 0; });
        el.hidden = false; setPhase('open'); el.style.opacity = '1'; render(); fit(); go();
        ta.focus({ preventScroll: true }); ta.setSelectionRange(ta.value.length, ta.value.length);
        const id = rid; let items = []; try { items = await getReports(id); } catch {}
        if (rid === id && phase === 'open' && items.length) { drawList(items); fit(); go(); }
      };
      function shut(focus = true) {                        // 원래 메뉴 줄 크기로 줄어들며 사라짐. 쓰던 글은 남겨 둠
        if (phase !== 'open' && phase !== 'sent') return;
        clearTimeout(timer);
        if (phase === 'open') { drafts.set(rid, ta.value); [X.t, Y.t, W.t, H.t, R.t] = [origin.left, origin.top, origin.width, origin.height, 12]; }
        setPhase('idle'); A.t = 0; go();
        if (focus && back && back.isConnected) back.focus({ preventScroll: true });
      }
      async function submit(e) {
        if (e) e.preventDefault();
        const text = ta.value.trim(), id = rid; if (!text || phase !== 'open') return;
        setPhase('sending');
        try { await addReport(id, text); } catch { setPhase('open'); toast('저장하지 못했어요. 다시 눌러 주세요'); ta.focus({ preventScroll: true }); return; }
        drafts.delete(id); ta.value = '';
        setPhase('sent'); W.t = sent.offsetWidth + 2; H.t = PILL; R.t = PILL / 2; go();
        if (back && back.isConnected) back.focus({ preventScroll: true });
        timer = setTimeout(() => shut(false), 1600);
      }
      form.addEventListener('submit', submit); ta.addEventListener('input', syncSend);
      el.addEventListener('keydown', e => {
        e.stopPropagation();                               // 캔버스 단축키 등이 같이 눌리지 않게
        if (e.isComposing) return;
        if (e.key === 'Escape') { e.preventDefault(); shut(); }
        else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); submit(); }
        else if (e.key === 'Tab' && phase === 'open') {    // 창 안에서만 이동
          const f = [...el.querySelectorAll('textarea, button')].filter(b => !b.disabled), i = f.indexOf(document.activeElement);
          e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus({ preventScroll: true });
        }
      });
      document.addEventListener('pointerdown', e => { if (phase === 'open' && !el.contains(e.target)) shut(false); }, true);
      addEventListener('resize', () => { if (phase === 'open') { fit(); go(); } });
      addEventListener('hashchange', () => shut(false));
    })();
    CARD_ACTIONS.edit = c => setEditing(c.main);             // 수정: 그 카드의 사진 위에 수정 창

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
  })();

