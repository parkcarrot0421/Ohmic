part(() => {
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

});
