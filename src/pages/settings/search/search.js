part(() => {
    /* 설정 검색: 모든 메뉴의 줄 가운데 이름이 맞는 것만 보여줌 */
    const setFind = $('setFind');
    function setSearch(raw) {
      const q = raw.trim().toLowerCase(); let any = false;
      setPage.classList.toggle('finding', !!q);
      if (!q) { setPage.querySelectorAll('.nf').forEach(e => e.classList.remove('nf')); $('setNone').hidden = true; return; }
      setPanels.forEach(p => {
        const linked = p.classList.contains('linked'), menu = setPage.querySelector(`.set-links a[data-set=${p.dataset.set}]`).textContent.toLowerCase();
        let head = null, some = false, headSome = false, headHit = false; p.hidden = false;
        const close = () => { if (head) head.classList.toggle('nf', !headSome); };
        [...p.children].forEach(el => {
          if (el.tagName === 'H2') { close(); head = el; headSome = false; headHit = el.textContent.toLowerCase().includes(q); return; }
          if (!el.classList.contains('set-row')) { el.classList.add('nf'); return; }
          const off = el.hasAttribute(linked ? 'data-off' : 'data-on'), hit = !off && (headHit || menu.includes(q) || el.textContent.toLowerCase().includes(q));
          el.classList.toggle('nf', !hit); if (hit) headSome = some = true;
        });
        close(); p.classList.toggle('nf', !some); any = any || some;
      });
      $('setNone').hidden = any;
    }
    setFind.addEventListener('input', () => { setSearch(setFind.value); if (setFind.value.trim()) camEnter(); else showSet(); });
    setFind.addEventListener('keydown', e => { if (e.key === 'Escape' && setFind.value) { e.preventDefault(); setFind.value = ''; setSearch(''); showSet(); } });
});
