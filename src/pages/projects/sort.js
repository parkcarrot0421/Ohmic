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
  document.addEventListener('keydown', e => { if (e.key === 'Escape') setSortMenu(false); });

});
