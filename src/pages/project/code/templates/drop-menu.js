part(() => {
    /* --- 드롭다운 (Dynamic Menu 형식: 알약이 패널로 열리고 항목이 하나씩 올라옴) --- */
    function makeDropMenu({ wrap, btn, menu, list, width = 300, maxH = 360, getItems, onOpen }) {
      let rows = [], isOpen = false, raf = 0, last = 0, gen = 0, hideT = 0;
      const W = S(150, 320, 26), H = S(40, 240, 22), V = S(0, 300, 28);
      const later = (fn, ms) => { const g = gen; setTimeout(() => { if (g === gen) fn(); }, ms); };
      const springs = () => [W, H, V, ...rows.map(r => r.s)];
      const full = () => Math.min(maxH, 6 + rows.length * 52 + 6 + 2);
      function render() {
        menu.style.width = Math.max(0, W.x).toFixed(2) + 'px';
        menu.style.height = Math.max(0, H.x).toFixed(2) + 'px';
        menu.style.borderRadius = Math.max(0, Math.min(22, H.x / 2, W.x / 2)).toFixed(2) + 'px';
        menu.style.opacity = clamp(V.x, 0, 1).toFixed(3);
        rows.forEach(r => { r.el.style.opacity = clamp(r.s.x, 0, 1).toFixed(3); r.el.style.transform = `translateY(${((1 - r.s.x) * 16).toFixed(2)}px)`; });
      }
      function tick(now) {
        const dt = Math.min((now - last) / 1000, 1 / 30); last = now;
        for (let n = 0; n < 4; n++) springs().forEach(sp => step(sp, dt / 4));
        render();
        raf = (isOpen || !menu.hidden) ? requestAnimationFrame(tick) : 0;
      }
      const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
      function setItems(items) {
        list.textContent = ''; list.style.maxHeight = (maxH - 14) + 'px';
        rows = items.map(it => {
          const li = document.createElement('li'), b = document.createElement('button');
          b.type = 'button'; b.className = 'cm-item'; b.setAttribute('role', 'menuitem');
          const txt = document.createElement('span'), name = document.createElement('b'), sub = document.createElement('small'), chip = document.createElement('span');
          txt.className = 'cm-txt'; name.textContent = it.title; sub.textContent = it.sub || ''; txt.append(name, sub);
          chip.className = 'cm-chip'; chip.textContent = it.chip || '';
          b.append(txt, chip); li.append(b); list.append(li);
          b.addEventListener('click', () => { if (it.keep) { it.onPick(); reload(); } else { close(true); it.onPick(); } });
          return { el: li, btn: b, s: S(0, 260, 22) };
        });
      }
      function reload() {                                   // 메뉴를 닫지 않고 목록만 바꿔 다시 올라오게 함
        setItems(getItems()); gen++;
        rows.forEach(r => { r.s.x = r.s.v = r.s.t = 0; });
        H.t = full();
        rows.forEach((r, i) => later(() => { r.s.t = 1; }, 60 + i * 35));
        later(() => rows[0] && rows[0].btn.focus({ preventScroll: true }), 320);
        wake();
      }
      function open() {
        if (isOpen) return;
        if (onOpen) onOpen();
        setItems(getItems());
        isOpen = true; gen++; clearTimeout(hideT);
        btn.setAttribute('aria-expanded', 'true'); menu.hidden = false;
        [W, H, V].forEach(sp => { sp.v = 0; });
        W.x = btn.offsetWidth; H.x = 40; V.x = 0;
        rows.forEach(r => { r.s.x = r.s.v = r.s.t = 0; });
        W.t = Math.min(width, innerWidth - 32); H.t = full(); V.t = 1;
        rows.forEach((r, i) => later(() => { r.s.t = 1; }, 90 + i * 40));
        later(() => rows[0] && rows[0].btn.focus({ preventScroll: true }), 420);
        render(); wake();
      }
      function close(skipFocus) {
        if (!isOpen) return;
        isOpen = false; gen++;
        btn.setAttribute('aria-expanded', 'false');
        rows.forEach((r, i) => later(() => { r.s.t = 0; }, (rows.length - 1 - i) * 24));
        W.t = btn.offsetWidth; H.t = 40;
        later(() => { V.t = 0; }, 180);
        hideT = setTimeout(() => { if (!isOpen) menu.hidden = true; }, 520);
        if (!skipFocus) btn.focus({ preventScroll: true });
      }
      btn.addEventListener('click', () => (isOpen ? close() : open()));
      document.addEventListener('pointerdown', e => { if (isOpen && !wrap.contains(e.target)) close(true); });
      document.addEventListener('keydown', e => {
        if (!isOpen) return;
        if (e.key === 'Escape') { e.preventDefault(); close(); return; }
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          const i = rows.findIndex(r => r.btn === document.activeElement), n = rows.length;
          rows[(i + (e.key === 'ArrowDown' ? 1 : -1) + n) % n].btn.focus();
        }
      });
      return { close };
    }
    let moreMode = 'root';
    makeDropMenu({
      wrap: $('cmWrap'), btn: $('codeTplBtn'), menu: $('codeTplMenu'), list: $('cmList'), width: 300, maxH: 360,
      onOpen: () => { moreMode = 'root'; },
      getItems: () => {
        const pj = getProject(currentId), h = (pj && pj.codeHistory) || [];
        const back = { title: '뒤로', sub: moreMode === 'tpl' ? '템플릿' : '기록', chip: '‹', keep: true, onPick: () => { moreMode = 'root'; } };
        if (moreMode === 'tpl') return [back].concat(TPL_ALL.map(t => ({ title: t.label, sub: (t.info || TPL_INFO[t.id])[0], chip: PART_TPL.includes(t) && pinList().length ? '핀 자동' : (t.info || TPL_INFO[t.id])[1], onPick: () => applyTemplate2(t) })));
        if (moreMode === 'hs') return [back].concat(h.length ? h.map(s => ({ title: fmtTime(s.t), sub: (s.code.split('\n').find(l => l.trim()) || '').trim().slice(0, 22), chip: (s.why || '자동') + ' · ' + s.code.split('\n').length + '줄', onPick: () => restoreSnap(s) })) : [{ title: '기록 없음', sub: '', chip: '', onPick() {} }]);
        return [
          { title: '템플릿', sub: TPL_ALL.length + '개', chip: '›', keep: true, onPick: () => { moreMode = 'tpl'; } },
          { title: '기록', sub: h.length + '개', chip: '›', keep: true, onPick: () => { moreMode = 'hs'; } },
        ];
      },
    });

});
