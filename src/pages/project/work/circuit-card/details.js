part(() => {
    /* 자세히 보기: 아래 카드가 튀지 않게 부드럽게 펼치고 접음 */
    const foldAnims = new WeakMap();
    workGrid.addEventListener('click', e => {
      const sm = e.target.closest('summary'), d = sm && sm.closest('.circuit details'); if (!d || reduceMotion) return;
      e.preventDefault();
      const prev = foldAnims.get(d), opening = prev ? !prev.opening : !d.open, h0 = d.offsetHeight;
      if (prev) prev.a.cancel();
      d.open = false; const shut = d.offsetHeight; d.open = true; const full = d.offsetHeight;
      d.style.overflow = 'hidden';
      const a = d.animate([{ height: h0 + 'px' }, { height: (opening ? full : shut) + 'px' }], { duration: 440, easing: 'cubic-bezier(.45,.05,.3,1)' });
      foldAnims.set(d, { a, opening });
      a.onfinish = () => { d.open = opening; d.style.overflow = ''; foldAnims.delete(d); };
    });
});
