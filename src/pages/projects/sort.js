part(() => {
  const sortMenu = $('sortMenu'), sortTrigger = $('sortTrigger'), sortValue = $('sortValue');
  const setSortMenu = open => { sortMenu.classList.toggle('open', open); sortTrigger.setAttribute('aria-expanded', String(open)); };
  sortTrigger.addEventListener('click', () => setSortMenu(!sortMenu.classList.contains('open')));
  const SORT_KEY = 'ohmic.sort';
  let sortMode = 'recent'; try { if (localStorage.getItem(SORT_KEY) === 'name') sortMode = 'name'; } catch {}
  const markSort = () => document.querySelectorAll('.sort-option').forEach(item => {
    const selected = item.dataset.sort === sortMode; item.classList.toggle('active', selected); item.setAttribute('aria-selected', String(selected));
    if (selected) sortValue.textContent = item.textContent;
  });
  markSort();
  document.querySelectorAll('.sort-option').forEach(option => option.addEventListener('click', () => {
    sortMode = option.dataset.sort; try { localStorage.setItem(SORT_KEY, sortMode); } catch {}
    markSort(); refreshProjects(); setSortMenu(false);
  }));
  document.addEventListener('pointerdown', e => { if (!sortMenu.contains(e.target)) setSortMenu(false); });
  const options = () => [...document.querySelectorAll('.sort-option')];
  sortTrigger.addEventListener('keydown', e => {           // ↓·↑ 로 열고 고른 항목으로
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault(); setSortMenu(true); (options().find(o => o.classList.contains('active')) || options()[0]).focus();
  });
  sortTrigger.addEventListener('click', e => { if (e.detail === 0 && sortMenu.classList.contains('open')) (options().find(o => o.classList.contains('active')) || options()[0]).focus(); });   // 키보드(Enter·Space)로 열면 목록 안으로
  $('sortOptions').addEventListener('keydown', e => {
    const list = options(), i = list.indexOf(document.activeElement); if (i < 0) return;
    const go = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: list.length - 1 }[e.key];
    if (go !== undefined) { e.preventDefault(); list[(go + list.length) % list.length].focus(); }
    if (e.key === 'Tab') {                                 // 목록이 숨으면서 포커스를 잃지 않게 직접 옮김: Shift+Tab 은 트리거, Tab 은 정렬 메뉴 다음 버튼
      e.preventDefault(); setSortMenu(false);
      const next = e.shiftKey ? null : [...document.querySelectorAll('.topbar-actions button, .topbar-actions a[href], .topbar-actions input')].find(el => !sortMenu.contains(el) && (sortMenu.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) && el.offsetParent);
      (next || sortTrigger).focus();
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !sortMenu.classList.contains('open')) return;
    const inside = sortMenu.contains(document.activeElement); setSortMenu(false); if (inside) sortTrigger.focus();
  });

});
