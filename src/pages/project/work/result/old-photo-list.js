part(() => {
    /* 수정 전 사진 카드의 말풍선: 지금 사진과 똑같이 '+N'을 누르면 문제 목록이 아래로 펼쳐지고, 다시 누르거나 다른 곳을 누르면 닫힘 */
    const snapLists = new Set();
    document.addEventListener('pointerdown', e => snapLists.forEach(a => { if (!a.box.contains(e.target)) a.close(); }));
    function wireSnapList(box, list) {
      const rb = box && box.querySelector('.rb'); if (!rb) return;
      box.querySelectorAll('.rlist').forEach(n => n.remove());
      const rc = rb.querySelector('.rcount'), n = list ? list.length - 1 : 0;
      if (n < 1) { rb.classList.remove('expandable'); rb.removeAttribute('tabindex'); rb.removeAttribute('aria-expanded'); if (rb.getAttribute('role') === 'button') rb.setAttribute('role', 'status'); if (list && rc) rc.textContent = ''; return; }
      if (rc) rc.textContent = '+' + n;
      const wrap = document.createElement('div'); wrap.className = 'rlist'; wrap.innerHTML = '<div><ul aria-label="오류 목록"></ul></div>'; box.append(wrap);
      const ul = wrap.querySelector('ul'), api = { box }; let open = false, t = 0;
      api.close = () => { if (!open) return; open = false; wrap.classList.remove('open'); rb.setAttribute('aria-expanded', 'false'); clearTimeout(t); t = setTimeout(() => { if (!open) ul.textContent = ''; }, 540); snapLists.delete(api); };
      const show = () => {
        if (open) return; open = true; clearTimeout(t); ul.textContent = '';
        list.forEach((it, i) => { const li = document.createElement('li'); li.className = it.lv; li.style.setProperty('--i', i); li.textContent = it.text; ul.append(li); });
        rb.setAttribute('aria-expanded', 'true'); requestAnimationFrame(() => wrap.classList.add('open')); snapLists.add(api);
      };
      rb.classList.add('expandable'); rb.setAttribute('role', 'button'); rb.tabIndex = 0; rb.setAttribute('aria-expanded', 'false');
      rb.onclick = () => (open ? api.close() : show());
      rb.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open ? api.close() : show(); } };
    }
});
