part(() => {
    /* 내 메뉴: 사이드바 맨 아래 로고를 누르면 열림.
       data-set-go 는 설정 창의 그 메뉴를, data-acct 는 ACCT_ACTIONS 를 엶 */
    const ACCT_ACTIONS = { out: () => $('acOut').click(), news: () => openHelp('news'), keys: () => openHelp('keys'), guide: () => openHelp('guide') };
    (() => {
      const btn = $('acctBtn'), pop = $('acctPop'), main = $('acctMain'), sub = $('acctSub'), help = $('acctHelp');
      const sheet = () => matchMedia('(max-width:560px)').matches;
      $('acctKey').textContent = /Mac|iP(hone|ad)/.test(navigator.platform) ? '⌘,' : 'Ctrl ,';
      let subOpen = false;
      const items = box => [...box.querySelectorAll('.cp-item')];
      function place() {                                    // 펼친 사이드바: 로고 위 / 접은 사이드바: 로고 오른쪽
        const r = btn.getBoundingClientRect(), side = $('appSidebar').classList.contains('collapsed'), left = side ? r.right + 16 : r.left;
        pop.style.left = left + 'px'; pop.style.top = Math.max(10, (side ? r.bottom : r.top - 8) - pop.offsetHeight) + 'px';
        pop.style.transformOrigin = side ? '0 100%' : '24px 100%';
      }
      function open(focusFirst) {
        pop.hidden = false; pop.classList.toggle('sheet', sheet()); pop.style.left = pop.style.top = '0px'; drawStore();
        if (!sheet()) place();
        btn.setAttribute('aria-expanded', 'true');
        pop.classList.remove('in'); void pop.offsetWidth; pop.classList.add('in');
        if (focusFirst) items(main)[0].focus({ preventScroll: true }); else pop.focus({ preventScroll: true });
      }
      function close(refocus) {
        if (pop.hidden) return;
        closeSub(); pop.hidden = true; pop.classList.remove('in'); btn.setAttribute('aria-expanded', 'false');
        if (refocus) btn.focus({ preventScroll: true });
      }
      function openSub(focusFirst) {
        if (!subOpen) {
          subOpen = true; sub.hidden = false; help.setAttribute('aria-expanded', 'true'); help.classList.add('open');
          if (sheet()) pop.classList.add('drill');
          else {
            sub.style.top = '0px'; sub.style.top = main.offsetHeight + 12 - sub.offsetHeight + 'px';   // 아래쪽을 맞춤
            sub.classList.remove('left'); if (pop.getBoundingClientRect().right + 6 + sub.offsetWidth > innerWidth - 10) sub.classList.add('left');
          }
        }
        if (focusFirst) items(sub)[0].focus({ preventScroll: true });
      }
      function closeSub(refocus) {
        if (!subOpen) return;
        subOpen = false; sub.hidden = true; pop.classList.remove('drill'); help.setAttribute('aria-expanded', 'false'); help.classList.remove('open');
        if (refocus) help.focus({ preventScroll: true });
      }
      btn.addEventListener('click', e => { if (pop.hidden) open(e.detail === 0); else close(); });
      help.addEventListener('click', e => { if (subOpen && e.detail === 0) closeSub(); else openSub(e.detail === 0 || sheet()); });
      $('acctBack').addEventListener('click', () => closeSub(true));
      items(main).forEach(b => b.addEventListener('pointerenter', e => { if (sheet() || e.pointerType === 'touch') return; if (b === help) openSub(false); else closeSub(); }));
      pop.addEventListener('click', e => {
        const b = e.target.closest('[data-set-go], [data-acct]'); if (!b) return;
        close(true);
        if ('setGo' in b.dataset) openSettings(b.dataset.setGo); else (ACCT_ACTIONS[b.dataset.acct] || (() => toast('준비 중이에요')))();
      });
      document.addEventListener('pointerdown', e => { if (!pop.hidden && !pop.contains(e.target) && !btn.contains(e.target)) close(); }, true);
      document.addEventListener('wheel', e => { if (!pop.hidden && !pop.contains(e.target)) close(); }, { capture: true, passive: true });
      ['resize', 'hashchange'].forEach(t => addEventListener(t, () => close()));
      document.addEventListener('keydown', e => {
        if (pop.hidden || document.querySelector('dialog[open]')) return;
        if (e.metaKey || e.ctrlKey) { close(); return; }
        e.stopPropagation();                                // 뒤 화면의 단축키가 같이 눌리지 않게
        if (e.key === 'Escape') { e.preventDefault(); if (subOpen && sub.contains(document.activeElement)) closeSub(true); else close(true); return; }
        const inSub = subOpen && (sub.contains(document.activeElement) || pop.classList.contains('drill')), list = items(inSub ? sub : main), i = list.indexOf(document.activeElement);
        const go = n => { e.preventDefault(); list[(n + list.length) % list.length].focus({ preventScroll: true }); };
        if (e.key === 'ArrowDown') go(i + 1); else if (e.key === 'ArrowUp') go(i < 0 ? -1 : i - 1);
        else if (e.key === 'Home') go(0); else if (e.key === 'End') go(-1);
        else if (e.key === 'Tab') go(i + (e.shiftKey ? -1 : 1));
        else if (e.key === 'ArrowRight' && document.activeElement === help) { e.preventDefault(); openSub(true); }
        else if (e.key === 'ArrowLeft' && inSub) { e.preventDefault(); closeSub(true); }
      }, true);
    })();
});
