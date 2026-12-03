  /* 마우스를 올리면 (x, y) 좌표 표시 */
  const tip = $('tip');
  const wireAt = (mx, my) => {
    if (!wireId) return -1;
    for (const [dx, dy] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]]) {
      const x = Math.round(mx) + dx, y = Math.round(my) + dy;
      if (x >= 0 && y >= 0 && x < cv.width && y < cv.height && wireId[y * cv.width + x] >= 0) return wireId[y * cv.width + x];
    }
    return -1;
  };
  const cancelHide = () => { clearTimeout(hideT); hideT = 0; };
  let pickFor = null;                                   // 선택창이 열려 있는 점퍼선

  /* 선택창: Segmented Control(Connector / Digital / Analog) + 아래에서 알약이 패널로 열리는 Dynamic Menu */
  const drawBoard = () => render();                     // 선택창 안에도 render 가 따로 있어, 사진을 다시 그릴 때는 이것을 씀
  const pickUI = (() => {
    const TYPES = () => { const B = BOARDS[boardKey]; return {
      connector: { cap: '<b>전원</b>5V · GND 핀', roles: B.power, cols: B.power.length, big: true },
      digital: { cap: '<b>디지털</b>' + B.dlabel, roles: B.digital, cols: B.digital.length > 20 ? 6 : 5 },
      analog: { cap: '<b>아날로그</b>' + (B.alabel || '없음'), roles: B.analog, cols: 3 },
    }; };
    const ORDER = ['connector', 'digital', 'analog'];
    const ON_FILL = { GND: '#04121f', A: '#2a2100' };         // 밝은 파랑·노랑 위에서는 어두운 글자
    const seg = $('pkSeg'), hl = $('pkHl'), btns = [...seg.querySelectorAll('button')], menu = $('pkMenu'), capEl = $('pkCap'), itemsEl = $('pkItems');
    const X = S(0, 300, 20), C = S(1, 300, 26), V = S(0, 300, 28), W = S(150, 320, 26), H = S(0, 240, 22);
    let items = [], type = 'connector', lastType = 'connector', gen = 0, raf = 0, last = 0, hideTimer = 0;
    const later = (fn, ms) => { const g = gen; setTimeout(() => { if (g === gen) fn(); }, ms); };
    const typeOf = r => isPower(r) ? 'connector' : BOARDS[boardKey].digital.includes(r) ? 'digital' : BOARDS[boardKey].analog.includes(r) ? 'analog' : lastType;
    const panelH = t => { const T = TYPES()[t], rows = Math.ceil(T.roles.length / T.cols); return 34 + rows * (T.big ? 44 : 36) + (rows - 1) * 6 + 12 + 2; };
    const idx = () => ORDER.indexOf(type);
    const curRole = () => (hover >= 0 && wires[hover]) ? wires[hover].role : null;

    function render() {
      X.t = btns[idx()].offsetLeft;
      hl.style.width = btns[idx()].offsetWidth + 'px';
      const sp = clamp(Math.abs(X.v) / 1400, 0, .22);        // 하이라이트는 빠를수록 납작하게 늘어남
      hl.style.transform = `translateX(${X.x.toFixed(2)}px) scale(${(1 + sp).toFixed(4)},${(1 - sp * .5).toFixed(4)})`;
      const v = clamp(V.x, 0, 1);
      pick.style.opacity = v.toFixed(3);
      pick.style.transform = `translateY(${((1 - v) * -8).toFixed(2)}px) scale(${(.96 + .04 * v).toFixed(4)})`;
      menu.style.width = Math.max(0, W.x).toFixed(2) + 'px';
      menu.style.height = Math.max(0, H.x).toFixed(2) + 'px';
      menu.style.borderRadius = Math.max(0, Math.min(22, H.x / 2, W.x / 2)).toFixed(2) + 'px';
      items.forEach(it => { it.el.style.opacity = clamp(it.s.x, 0, 1).toFixed(3); it.el.style.transform = `translateY(${((1 - it.s.x) * 14).toFixed(2)}px)`; });
      const c = C.x, cc = clamp(c, 0, 1);
      capEl.style.opacity = cc.toFixed(3);
      capEl.style.transform = `translateY(${(c < 0 ? -c * 10 : (1 - cc) * -6).toFixed(2)}px)`;
      capEl.style.filter = `blur(${((1 - cc) * 4).toFixed(2)}px)`;
    }
    function tick(now) {
      const dt = Math.min((now - last) / 1000, 1 / 30); last = now;
      for (let n = 0; n < 4; n++) [X, C, V, W, H, ...items.map(it => it.s)].forEach(sp => step(sp, dt / 4));
      render();
      raf = pick.classList.contains('on') ? requestAnimationFrame(tick) : 0;
    }
    const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };

    function sync() {                                       // 지금 고른 핀 표시
      const r = curRole();
      items.forEach(it => { const on = it.el.dataset.role === r; it.el.classList.toggle('sel', on); it.el.setAttribute('aria-pressed', String(on)); });
    }
    function build(t) {                                     // 항목이 하나씩 올라오며 나타남 (Dynamic Menu의 links)
      const T = TYPES()[t];
      itemsEl.textContent = ''; itemsEl.style.setProperty('--cols', T.cols);
      items = T.roles.map((r, i) => {
        const el = document.createElement('button');
        el.type = 'button'; el.className = 'pk-item' + (T.big ? ' big' : ''); el.dataset.role = r; el.textContent = r;
        el.style.setProperty('--rc', roleColor(r)); el.style.setProperty('--on', ON_FILL[r] || ON_FILL[r[0]] || '#fff');
        itemsEl.append(el);
        const it = { el, s: S(0, 260, 22) };
        later(() => { it.s.t = 1; }, 70 + i * (T.roles.length > 6 ? 22 : 45));
        return it;
      });
      sync();
    }
    function setType(t, animate) {
      if (animate && t === type) return;
      type = t; lastType = t;
      btns.forEach((b, i) => { const on = ORDER[i] === t; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
      H.t = panelH(t);
      if (!animate) { capEl.innerHTML = TYPES()[t].cap; C.x = C.t = 1; build(t); return; }
      gen++;
      C.t = 0;                                              // 캡션은 흐려지며 사라지고 새 캡션이 올라옴
      items.forEach(it => { it.s.t = 0; });
      later(() => { capEl.innerHTML = TYPES()[t].cap; C.x = -.4; C.t = 1; build(t); }, 120);
      wake();
    }

    function show(wire, cx, cy) {
      clearTimeout(hideTimer); gen++;
      const t = wire && wire.role ? typeOf(wire.role) : lastType;
      const sr = stage.getBoundingClientRect(), wl = document.querySelector('.workspace').getBoundingClientRect().left + 8, need = 54 + Math.max(...ORDER.map(panelH));
      let px = cx - 134, py = cy + 12;
      if (sr.bottom + 8 + need <= innerHeight) py = sr.bottom + 8;                                       // 사진을 가리지 않게: 사진 아래 → 사진 오른쪽 → 누른 자리 옆
      else if (sr.right + 40 + 268 <= innerWidth - 8) { px = sr.right + 40; py = cy - 23; }
      pick.style.left = Math.max(wl, Math.min(innerWidth - 276, px)) + 'px';   // 사이드바를 덮지 않게
      pick.style.top = Math.max(8, Math.min(py, innerHeight - need - 8)) + 'px';
      pick.classList.add('on'); btns[2].disabled = !BOARDS[boardKey].analog.length;
      type = t; lastType = t;
      btns.forEach((b, i) => { const on = ORDER[i] === t; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
      X.x = X.t = btns[idx()].offsetLeft; X.v = 0;
      V.x = 0; V.v = 0; V.t = 1;
      W.x = 150; W.v = 0; W.t = 268; H.x = 30; H.v = 0; H.t = panelH(t);
      capEl.innerHTML = TYPES()[t].cap; C.x = C.t = 1;
      items = []; itemsEl.textContent = '';
      later(() => build(t), 120);                           // 알약이 열리기 시작한 뒤 항목이 올라옴
      render(); wake();
    }
    function hide() {
      if (!pick.classList.contains('on')) return;
      V.t = 0; gen++;
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => { pick.classList.remove('on'); }, 200);
    }

    btns.forEach((b, i) => b.addEventListener('click', () => setType(ORDER[i], true)));
    seg.addEventListener('keydown', e => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const n = (idx() + (e.key === 'ArrowRight' ? 1 : -1) + ORDER.length) % ORDER.length;
      btns[n].focus(); setType(ORDER[n], true);
    });
    itemsEl.addEventListener('click', e => {
      const b = e.target.closest('.pk-item'); if (!b || hover < 0 || !wires[hover]) return;
      const wv = wires[hover], key = wv.plug.x + ',' + wv.plug.y, role = b.dataset.role;
      wv.role = wv.role === role ? null : role;                                   // 같은 핀을 다시 누르면 선택 해제
      if (wv.role) roles.set(key, wv.role); else roles.delete(key);
      onStateChanged();
      applyRoles(); drawBoard(); sync();
    });
    return { show, hide, sync };
  })();

  const updatePick = () => pickUI.sync();
  const closePick = () => {
    cancelHide(); pickFor = null; pickUI.hide();
    if (hover !== -1) { hover = -1; render(); }
  };
  const showPick = e => {
    cancelHide();
    if (pick.classList.contains('on') && pickFor === wires[hover]) { updatePick(); return; }   // 같은 선이면 창을 고정 (마우스를 따라다니지 않음)
    pickFor = wires[hover];
    pickUI.show(wires[hover], e.clientX, e.clientY);
  };
  document.addEventListener('pointerdown', e => { if (pick.classList.contains('on') && !pick.contains(e.target) && e.target !== cv) closePick(); });   // 바깥을 누르면 닫힘
  document.querySelector('.workspace').addEventListener('wheel', () => { if (pick.classList.contains('on')) closePick(); }, { passive: true });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && pick.classList.contains('on')) closePick(); });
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
  cv.addEventListener('click', e => {                                              // 터치 화면용: 선을 누르면 선택창 열기
    if (linking) {
      const r = cv.getBoundingClientRect(), k = cv.width / r.width, mx = (e.clientX - r.left) * k, my = (e.clientY - r.top) * k;
      let best = null, bd = (pitch || 12) * 0.6;
      for (const c of cells) { const d = Math.hypot(c.px - mx, c.py - my); if (d < bd) { bd = d; best = c; } }
      if (!best) return;
      const key = best.x + ',' + best.y;
      if (!linkFrom) { linkFrom = key; render(); msg.textContent = `(${best.x}, ${best.y}) 선택. 반대쪽 끝 구멍을 누르세요.`; return; }
      if (key !== linkFrom) { manual.push([linkFrom, key]); onStateChanged(); }
      linkFrom = null; applyRoles(); render(); return;               // 연속으로 여러 개 연결 가능
    }
    const r = cv.getBoundingClientRect(), k = cv.width / r.width, wi = wireAt((e.clientX - r.left) * k, (e.clientY - r.top) * k);
    if (wi >= 0) { tip.style.display = 'none'; hover = wi; render(); showPick(e); } else if (pick.classList.contains('on')) closePick();
  });
  cv.addEventListener('mousemove', e => {
    const r = cv.getBoundingClientRect(), k = cv.width / r.width;
    const mx = (e.clientX - r.left) * k, my = (e.clientY - r.top) * k;
    const wi = linking ? -1 : wireAt(mx, my);
    if (pick.classList.contains('on')) { tip.style.display = 'none'; return; }     // 핀을 고르는 동안에는 고른 선을 그대로 둠
    if (wi >= 0) {                                                                 // 밖에서 오는 점퍼선 위: 테두리만. 눌러야 핀 선택창이 열림
      if (wi !== hover) { hover = wi; render(); }
      cv.style.cursor = 'pointer'; tip.textContent = '눌러서 연결 핀 선택'; tip.style.left = e.clientX + 14 + 'px'; tip.style.top = e.clientY + 14 + 'px'; tip.style.display = 'block'; return;
    }
    cv.style.cursor = linking ? 'crosshair' : '';
    if (hover !== -1) { hover = -1; render(); }
    if (!cells.length) { tip.style.display = 'none'; return; }
    let best = null, bd = (pitch || 12) * 0.6;
    for (const c of cells) { const d = Math.hypot(c.px - mx, c.py - my); if (d < bd) { bd = d; best = c; } }
    if (!best) { tip.style.display = 'none'; return; }
    tip.textContent = `(${best.x}, ${best.y}) ${best.group}${best.covered ? ' · 가려짐(꽂힘)' : best.inferred ? ' · 보충' : ''}${best.net ? ' · 5V' : ''}${best.gnd ? ' · GND' : ''}${best.sig ? ' · ' + best.sig : ''}${best.out ? ' · 저항 뒤' : ''}`;
    tip.style.left = e.clientX + 14 + 'px'; tip.style.top = e.clientY + 14 + 'px'; tip.style.display = 'block';
  });
  const hideTip = () => { tip.style.display = 'none'; };   // 화면이 움직이면 좌표 말풍선을 숨김 (다시 마우스를 움직이면 나옴)
  ['wheel', 'keydown', 'pointerdown'].forEach(t => document.addEventListener(t, hideTip, { capture: true, passive: true }));
  document.querySelector('.workspace').addEventListener('scroll', hideTip, { passive: true });
  cv.addEventListener('mouseleave', () => { tip.style.display = 'none'; if (hover !== -1 && !pick.classList.contains('on')) { hover = -1; render(); } });
  $('gridLines').addEventListener('change', render);
  $('showHoles').addEventListener('change', render);
  $('copy').addEventListener('click', async () => {
    const json = JSON.stringify(cells.map(c => ({ x: c.x, y: c.y, px: Math.round(c.px), py: Math.round(c.py), group: c.group, v5: !!c.net, gnd: !!c.gnd, signal: c.sig || null, afterResistor: !!c.out })));
    try { await navigator.clipboard.writeText(json); copyFeedback(1); }
    catch { toast('복사하지 못했어요. 브라우저에서 복사를 허용해 주세요'); copyFeedback(2); }
  });

