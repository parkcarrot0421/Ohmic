part(() => {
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

});
