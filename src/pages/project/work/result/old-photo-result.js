part(() => {
    function resultHtml(box, list, need) {                  // 말풍선을 새 판단으로 바꾼 모습 (문제 있음 / 핀 선택 안내 / 이상 없음)
      const c = box.cloneNode(true), rb = c.querySelector('.rb'); c.querySelectorAll('.rlist').forEach(n => n.remove()); if (!rb) return c.innerHTML;
      const f = list[0], text = f ? f.text : need ? '바깥에서 오는 점퍼선의 연결 핀을 선택해 주세요' : '', a = rb.querySelector('.rans'), n = list.length - 1;
      rb.classList.remove('danger', 'amber', 'ok', 'guide', 'expandable'); rb.classList.add(f ? (f.lv === 'err' ? 'danger' : 'amber') : need ? 'guide' : 'ok');
      rb.title = ''; rb.setAttribute('aria-label', text || '분석 완료'); rb.style.opacity = '1'; rb.style.transform = '';
      rb.querySelectorAll('.rgoo i').forEach(d => { d.style.transform = 'scale(0)'; });
      const rc = rb.querySelector('.rcount'); rc.textContent = n > 0 ? '+' + n : ''; rc.style.opacity = n > 0 ? '1' : '0';
      a.textContent = text; a.style.transform = ''; a.style.opacity = text ? '1' : '0'; a.style.whiteSpace = 'nowrap'; a.style.width = 'max-content';
      c.style.visibility = 'hidden'; c.style.position = 'absolute'; c.style.width = box.clientWidth + 'px'; box.after(c);   // 글자 크기를 재려고 잠깐 붙임
      const chip = n > 0 ? 40 : 0, max = Math.max(160, Math.min(box.clientWidth, 560) - 32 - chip); let w = a.offsetWidth + 1;
      if (w > max) { w = max; a.style.whiteSpace = 'normal'; }
      a.style.width = w + 'px'; const h = a.offsetHeight; c.remove();
      rb.style.width = (text ? w + 32 + chip : 44) + 'px'; rb.style.height = (text ? h + 22 : 44) + 'px'; rb.style.borderRadius = '22px';
      return c.innerHTML;
    }
});
