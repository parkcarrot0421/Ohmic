  /* ---------- 더보기 메뉴 ---------- */
  const more = $('more'), moreBtn = $('moreBtn');
  const setMore = open => { more.classList.toggle('open', open); moreBtn.setAttribute('aria-expanded', String(open)); };
  moreBtn.addEventListener('click', () => {
    const open = !more.classList.contains('open');
    if (open) { $('cpCode').lastChild.textContent = cells.length ? ` 구멍 ${cells.length}개 · JSON` : ' 좌표 없음'; $('copy').disabled = !cells.length; copyFeedback(0, true); }
    setMore(open);
  });

  copyFeedback = copyFx($('copy'), () => setTimeout(() => setMore(false), 260));   // 좌표 복사 메뉴: 복사 후 메뉴를 닫음
  copyFeedback(0, true);
  document.addEventListener('pointerdown', e => { if (!more.contains(e.target)) setMore(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') setMore(false); });

  /* ---------- 분석 설정 모달 (Dynamic Menu 스타일: 알약 → 패널) ---------- */
  (() => {
    const dlg = $('setDialog'), b1 = $('sdB1'), b2 = $('sdB2'), body = $('sdBody');
    const rows = [...body.querySelectorAll('.sd-row')].map(el => ({ el, s: S(0, 260, 22) }));
    const W = S(150, 320, 26), H = S(52, 240, 22), X = S(0, 380, 24);
    let raf = 0, last = 0, gen = 0, closing = false, opener = null;
    const later = (fn, ms) => { const g = gen; setTimeout(() => { if (g === gen) fn(); }, ms); };
    function render() {
      dlg.style.width = W.x.toFixed(2) + 'px';
      dlg.style.height = H.x.toFixed(2) + 'px';
      dlg.style.borderRadius = (26 - 4 * clamp(X.x, 0, 1)).toFixed(2) + 'px';
      const x = clamp(X.x, -.1, 1.1);
      b1.style.transform = `translateY(${(-4 * (1 - x)).toFixed(2)}px) rotate(${(45 * x).toFixed(2)}deg)`;
      b2.style.transform = `translateY(${(4 * (1 - x)).toFixed(2)}px) rotate(${(-45 * x).toFixed(2)}deg)`;
      rows.forEach(r => { r.el.style.opacity = clamp(r.s.x, 0, 1).toFixed(3); r.el.style.transform = `translateY(${((1 - r.s.x) * 18).toFixed(2)}px)`; });
    }
    function tick(now) {
      const dt = Math.min((now - last) / 1000, 1 / 30); last = now;
      const all = [W, H, X, ...rows.map(r => r.s)];
      for (let k = 0; k < 4; k++) all.forEach(sp => step(sp, dt / 4));
      render();
      raf = requestAnimationFrame(tick);
    }
    function open() {
      if (dlg.open) return;
      opener = ($('more').contains(document.activeElement) || document.activeElement === document.body) ? $('moreBtn') : document.activeElement; gen++; closing = false; dlg.classList.remove('closing');
      [W, H, X].forEach(sp => { sp.v = 0; }); W.x = W.t = 150; H.x = H.t = 52; X.x = X.t = 0;
      rows.forEach(r => { r.s.x = r.s.v = r.s.t = 0; });
      const tw = Math.min(340, innerWidth - 32);
      body.style.width = tw + 'px';
      dlg.showModal();
      const th = 52 + body.offsetHeight;
      render(); last = performance.now(); raf = requestAnimationFrame(tick);
      later(() => {
        W.t = tw; H.t = th; X.t = 1;
        rows.forEach((r, i) => later(() => { r.s.t = 1; }, 80 + i * 55));
      }, 80);
      later(() => $('gridLines').focus({ preventScroll: true }), 460);
    }
    function close() {
      if (!dlg.open || closing) return;
      closing = true; gen++; dlg.classList.add('closing');
      rows.forEach((r, i) => later(() => { r.s.t = 0; }, (rows.length - 1 - i) * 30));
      W.t = 150; H.t = 52; X.t = 0;
      later(() => dlg.close(), 420);
    }
    dlg.addEventListener('close', () => { cancelAnimationFrame(raf); closing = false; if (opener && opener.focus) opener.focus({ preventScroll: true }); });
    dlg.addEventListener('cancel', e => { e.preventDefault(); close(); });
    dlg.addEventListener('pointerdown', e => {
      const r = dlg.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
    });
    $('settingsBtn').addEventListener('click', () => { setMore(false); open(); });
    $('sdHead').addEventListener('click', close);
    $('sdDone').addEventListener('click', close);
    $('sdReset').addEventListener('click', () => {
      [['gridLines', true], ['showImg', true], ['showHoles', false]].forEach(([id, v]) => { const el = $(id); if (el.checked !== v) { el.checked = v; el.dispatchEvent(new Event('change')); } });   // 기본값: 격자선 켜짐 · 원본 사진 켜짐 · 인식된 구멍 표시 꺼짐
    });
  })();

