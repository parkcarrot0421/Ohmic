part(() => {
    /* 설정: #/settings/메뉴 로 들어감. 마지막에 보던 메뉴를 기억 (휴대폰에서는 #/settings 가 메뉴 목록) */
    const setPage = $('setPage'), setPanels = [...setPage.querySelectorAll('.set-panel')], SET_KEY = 'ohmic.set';
    const setIds = setPanels.map(p => p.dataset.set);
    let setNow = 'display';
    function showSet() {
      const id = parseHash().id, has = setIds.includes(id);
      if (has) { setNow = id; try { sessionStorage.setItem(SET_KEY, id); } catch {} }
      else try { const s = sessionStorage.getItem(SET_KEY); if (setIds.includes(s)) setNow = s; } catch {}
      setPage.classList.toggle('open', has);
      setPanels.forEach(p => { p.hidden = p.dataset.set !== setNow; });
      setPage.querySelectorAll('.set-links a').forEach(a => { if (a.dataset.set === setNow) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
      queueMicrotask(camEnter);                            // 설정 화면이 나타난 뒤에
    }
    renderSettings = () => {
      $('setFind').value = ''; setSearch('');
      document.querySelectorAll('[data-view]').forEach(c => { c.checked = $(c.dataset.view).checked; });
      drawStore(); showSet();
    };
    document.querySelectorAll('[data-view]').forEach(c => c.addEventListener('change', () => { const t = $(c.dataset.view); t.checked = c.checked; t.dispatchEvent(new Event('change')); }));
});
