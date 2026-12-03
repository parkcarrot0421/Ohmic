part(() => {
  /* 사진 넣기 팝업: [사진 찍기 · 업로드]. 사진 찍기는 piShoot(라즈베리파이 카메라)로 사진 한 장을 받아 onShoot 이 이어받음. '+ 수정본'과 첫 사진 올리기 상자가 함께 씀 */
  function makeShootPop(anchor, onUpload, label, onShoot) {
    const pop = document.createElement('div');
    pop.className = 'card-pop rev-pop'; pop.setAttribute('role', 'menu'); pop.setAttribute('aria-label', label); pop.tabIndex = -1; pop.hidden = true;
    const ic = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
    pop.innerHTML = `<button type="button" class="cp-item" role="menuitem" data-k="shoot">${ic('<path d="M4 8h3l1.6-2.5h6.8L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.6"/>')}<span class="cp-label">사진 찍기</span></button>`
      + `<button type="button" class="cp-item" role="menuitem" data-k="upload">${ic('<path d="M12 16V5M7.5 9.5L12 5l4.5 4.5"/><path d="M5 15v4h14v-4"/>')}<span class="cp-label">업로드</span></button>`;
    document.body.append(pop);
    const [shoot, upload] = pop.querySelectorAll('.cp-item'), sheet = () => matchMedia('(max-width:560px)').matches;
    const api = { el: pop, isOpen: () => !pop.hidden };
    api.close = refocus => {
      if (pop.hidden) return; pop.hidden = true; pop.classList.remove('in'); anchor.setAttribute('aria-expanded', 'false');
      if (refocus) anchor.focus({ preventScroll: true });
    };
    let below = true;
    const place = () => {                                  // 버튼 가운데 아래에(모자라면 위에). 스크롤되거나 버튼이 움직여도 따라감
      const r = anchor.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
      pop.style.left = Math.max(10, Math.min(innerWidth - w - 10, r.left + r.width / 2 - w / 2)) + 'px';
      pop.style.top = (below ? r.bottom + 8 : Math.max(10, r.top - 8 - h)) + 'px';
      return anchor.offsetParent !== null && r.bottom > 0 && r.top < innerHeight;
    };
    const follow = () => { if (pop.hidden) return; if (!sheet() && !place()) { api.close(); return; } requestAnimationFrame(follow); };
    api.open = byKey => {
      pop.hidden = false; pop.classList.toggle('sheet', sheet()); anchor.setAttribute('aria-expanded', 'true');
      if (!sheet()) { below = anchor.getBoundingClientRect().bottom + 8 + pop.offsetHeight <= innerHeight - 10; pop.style.transformOrigin = `50% ${below ? '0' : '100%'}`; place(); }
      pop.classList.remove('in'); void pop.offsetWidth; pop.classList.add('in');
      (byKey ? shoot : pop).focus({ preventScroll: true }); requestAnimationFrame(follow);
    };
    api.toggle = byKey => (pop.hidden ? api.open(byKey) : api.close());
    anchor.setAttribute('aria-haspopup', 'menu'); anchor.setAttribute('aria-expanded', 'false');
    shoot.addEventListener('click', () => { api.close(); if (onShoot) onShoot(); });
    upload.addEventListener('click', () => { api.close(); onUpload(); });
    document.addEventListener('pointerdown', e => { if (!pop.hidden && !pop.contains(e.target) && !anchor.contains(e.target)) api.close(); }, true);
    addEventListener('resize', () => api.close());
    document.addEventListener('keydown', e => {
      if (pop.hidden) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); api.close(true); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Tab') { e.preventDefault(); (document.activeElement === upload ? shoot : document.activeElement === shoot ? upload : e.key === 'ArrowUp' || e.shiftKey ? upload : shoot).focus({ preventScroll: true }); }
    }, true);
    return api;
  }
});
