part(() => {
    /* 설정 창: 보던 화면 위에 열림. openSettings(메뉴). 마지막에 보던 메뉴를 기억 (휴대폰에서 메뉴 없이 열면 메뉴 목록) */
    const setDlg = $('setDlg'), setPage = $('setPage'), setPanels = [...setPage.querySelectorAll('.set-panel')], SET_KEY = 'ohmic.set';
    const setIds = setPanels.map(p => p.dataset.set), setLinks = [...setPage.querySelectorAll('.set-links button')];
    let setNow = 'account', setIn = false;                 // setIn: 휴대폰에서 메뉴 하나를 연 상태
    function showSet(id) {
      if (setIds.includes(id)) { setNow = id; setIn = true; try { sessionStorage.setItem(SET_KEY, id); } catch {} }
      else try { const s = sessionStorage.getItem(SET_KEY); if (setIds.includes(s)) setNow = s; } catch {}
      setPage.classList.toggle('open', setIn);
      setPanels.forEach(p => { p.hidden = p.dataset.set !== setNow; });
      setLinks.forEach(a => { if (a.dataset.set === setNow) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
      queueMicrotask(camEnter);                            // 설정 창이 나타난 뒤에
    }
    setLinks.forEach(a => a.addEventListener('click', () => { if ($('setFind').value) { $('setFind').value = ''; setSearch(''); } showSet(a.dataset.set); setPage.querySelector('.set-main').scrollTop = 0; $('setBody').scrollTop = 0; }));
    $('setBack').addEventListener('click', () => { setIn = false; showSet(); setLinks.find(a => a.dataset.set === setNow).focus({ preventScroll: true }); });
    document.querySelectorAll('[data-view]').forEach(c => c.addEventListener('change', () => { const t = $(c.dataset.view); t.checked = c.checked; t.dispatchEvent(new Event('change')); }));

    /* 움직임: 분석 설정 창과 같은 알약 → 창 */
    (() => {
      const W = S(150, 320, 30), H = S(52, 240, 26), X = S(0, 380, 24), B = S(0, 260, 24), all = [W, H, X, B], b1 = $('stB1'), b2 = $('stB2'), setBody = $('setBody');
      let raf = 0, last = 0, gen = 0, closing = false, opener = null, under = '';   // under: 창 아래에 있는 화면
      const later = (fn, ms) => { const g = gen; setTimeout(() => { if (g === gen) fn(); }, ms); };
      const size = () => { const m = innerWidth <= 560 ? 16 : 48; return [Math.min(1080, innerWidth - m), Math.min(760, innerHeight - m)]; };
      const fit = ([w, h]) => { setPage.style.setProperty('--sw', w - 2 + 'px'); setPage.style.setProperty('--sh', h + 'px'); };
      function render() {
        setPage.style.width = W.x.toFixed(2) + 'px'; setPage.style.height = H.x.toFixed(2) + 'px';
        setPage.style.borderRadius = (26 - 10 * clamp(X.x, 0, 1)).toFixed(2) + 'px';
        const x = clamp(X.x, -.1, 1.1);
        b1.style.transform = `translateY(${(-4 * (1 - x)).toFixed(2)}px) rotate(${(45 * x).toFixed(2)}deg)`;
        b2.style.transform = `translateY(${(4 * (1 - x)).toFixed(2)}px) rotate(${(-45 * x).toFixed(2)}deg)`;
        setBody.style.opacity = clamp(B.x, 0, 1).toFixed(3); setBody.style.transform = `translateY(${((1 - B.x) * 18).toFixed(2)}px)`;
      }
      function tick(now) {
        const dt = Math.min((now - last) / 1000, 1 / 30); last = now;
        for (let k = 0; k < 4; k++) all.forEach(s => step(s, dt / 4));
        const rest = all.every(s => Math.abs(s.x - s.t) < .004 && Math.abs(s.v) < .02);
        if (rest) all.forEach(s => { s.x = s.t; s.v = 0; });
        render(); raf = rest ? 0 : requestAnimationFrame(tick);
      }
      const wake = () => { if (reduceMotion) { all.forEach(s => { s.x = s.t; s.v = 0; }); render(); } else if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
      openSettings = id => {
        if (!account && !BENCH) return;
        gen++; closing = false; setDlg.classList.remove('closing');
        $('setFind').value = ''; setSearch(''); setIn = false;
        document.querySelectorAll('[data-view]').forEach(c => { c.checked = $(c.dataset.view).checked; });
        drawStore(); showSet(id);
        const to = size(); fit(to);
        if (!setDlg.open) {
          opener = document.activeElement; under = lastHash; W.x = W.t = 150; H.x = H.t = 52; X.x = X.t = B.x = B.t = 0; all.forEach(s => { s.v = 0; }); render();
          setDlg.showModal(); setDlg.append(toastBar);       // 안내가 창에 가리지 않게
          setPage.querySelector('.set-main').scrollTop = 0; setBody.scrollTop = 0; setLinks.find(a => a.dataset.set === setNow).focus({ preventScroll: true });
        }
        later(() => { [W.t, H.t] = to; X.t = 1; wake(); later(() => { B.t = 1; wake(); }, reduceMotion ? 0 : 110); }, reduceMotion ? 0 : 80);
      };
      function closeSet() {
        if (!setDlg.open || closing) return;
        closing = true; gen++; setDlg.classList.add('closing');
        B.t = 0; X.t = 0; W.t = 150; H.t = 52; wake();
        later(() => setDlg.close(), reduceMotion ? 0 : 420);
      }
      setDlg.addEventListener('close', () => { cancelAnimationFrame(raf); raf = 0; closing = false; document.body.append(toastBar); camEnter(); if (opener && opener.isConnected) opener.focus({ preventScroll: true }); });
      setDlg.addEventListener('cancel', e => { if (e.target === setDlg) { e.preventDefault(); closeSet(); } });
      setDlg.addEventListener('pointerdown', e => { if (e.target === setDlg) closeSet(); });
      addEventListener('hashchange', () => { if (pageFromHash() !== 'settings' && (location.hash || '#/projects') !== under) closeSet(); });   // 뒤로가기로 화면이 바뀌면 닫음
      $('setX').addEventListener('click', closeSet);
      addEventListener('resize', () => { if (!setDlg.open || closing) return; const to = size(); fit(to); [W.t, H.t] = to; W.x = to[0]; H.x = to[1]; render(); });
      document.addEventListener('keydown', e => {            // ⌘, 설정
        if (e.key !== ',' || !(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey || document.querySelector('dialog[open]') || !$('pmOverlay').hidden) return;
        e.preventDefault(); openSettings();
      });
    })();
});
