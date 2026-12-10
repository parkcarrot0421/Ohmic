part(() => {
    /* 수정 전 사진 카드의 말풍선: 지금 사진과 똑같이 '+N'을 누르면 문제 목록이 아래로 펼쳐지고, 다시 누르거나 다른 곳을 누르면 닫힘 */
    const snapLists = new Set();
    document.addEventListener('pointerdown', e => snapLists.forEach(a => { if (!a.box.contains(e.target)) a.close(); }));
    /* 저장된 말풍선 크기를 글자에 맞춰 다시 잼: 지금 사진의 말풍선이 열리는 도중(작은 알약 모양)에 저장되면 글자가 잘려 보였음 */
    function fitSnapBubble(box, n, tries = 0) {
      const rb = box.querySelector('.rb'), a = rb && rb.querySelector('.rans'), rc = rb && rb.querySelector('.rcount'); if (!a) return;
      if (!box.isConnected || !box.clientWidth) { if (tries < 20) setTimeout(() => fitSnapBubble(box, n, tries + 1), 150); return; }   // 아직 화면에 없으면 잠깐 뒤에
      rb.style.opacity = '1'; rb.style.transform = ''; rb.querySelectorAll('.rgoo i').forEach(d => { d.style.transform = 'scale(0)'; });
      const text = a.textContent.trim();
      if (!text || (rb.classList.contains('ok') && !rb.classList.contains('guide'))) {   // 이상 없음: 글자 없이 초록 체크 동그라미
        a.style.opacity = '0'; if (rc) rc.style.opacity = '0'; rb.style.width = rb.style.height = '44px'; rb.style.borderRadius = '22px'; return;
      }
      const chip = n > 0 ? 40 : 0, max = Math.max(160, Math.min(box.clientWidth, 560) - 32 - chip);
      a.style.whiteSpace = 'nowrap'; a.style.width = 'max-content';
      let w = a.offsetWidth + 1; if (w > max) { w = max; a.style.whiteSpace = 'normal'; }
      a.style.width = w + 'px'; a.style.opacity = '1'; a.style.transform = ''; if (rc) rc.style.opacity = n > 0 ? '1' : '0';
      rb.style.width = (w + 32 + chip) + 'px'; rb.style.height = (a.offsetHeight + 22) + 'px'; rb.style.borderRadius = '22px';
    }
    function wireSnapList(box, list) {
      const rb = box && box.querySelector('.rb'); if (!rb) return;
      { const rc0 = rb.querySelector('.rcount'); fitSnapBubble(box, list ? list.length - 1 : parseInt(((rc0 && rc0.textContent) || '').replace('+', ''), 10) || 0); }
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
