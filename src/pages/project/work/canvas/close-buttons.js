part(() => {
    const cvxLayer = document.createElement('div'); cvxLayer.className = 'cvx-layer'; world.append(cvxLayer);
    function syncGhosts() {                                // 사진마다 돌아가기 버튼을 위쪽 층에 하나씩 두고 사진 오른쪽 위 끝을 따라가게 함 (화면에서 늘 같은 크기)
      const keep = new Set();
      objList.forEach(o => {
        if (o.el.hidden) return;
        if (!o.realBtn || !o.el.contains(o.realBtn)) o.realBtn = o.el.querySelector(':scope > .stage-wrap > .cvx-btn');
        const rb = o.realBtn; if (!rb) return;
        let g = o.ghost;
        if (!g || o.ghostFor !== rb) {
          if (g) g.remove();
          g = o.ghost = rb.cloneNode(true); o.ghostFor = rb;
          g.removeAttribute('id'); g.setAttribute('aria-label', '캔버스 닫기');
          g.addEventListener('click', e => { e.stopPropagation(); rb.click(); });
          cvxLayer.append(g);
          if (!reduceMotion) {                           // 원래 버튼처럼 '확장' 아이콘이 '닫기' 아이콘으로 부드럽게 바뀜 (CSS 전환은 새로 생긴 요소에선 안 돌아서 직접 재생)
            const ease = 'cubic-bezier(.2,.85,.25,1)', io = g.querySelector('.i-out'), ii = g.querySelector('.i-in');
            io.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease' });
            io.animate([{ transform: 'none' }, { transform: 'scale(.6) rotate(45deg)' }], { duration: 400, easing: ease });
            ii.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease' });
            ii.animate([{ transform: 'scale(.6) rotate(-45deg)' }, { transform: 'none' }], { duration: 400, easing: ease });
          }
        }
        keep.add(g);
        const sw = rb.parentElement, x = o.x.x + (sw.offsetLeft + sw.offsetWidth) * o.s.x - ctl, y = o.y.x + sw.offsetTop * o.s.x + 14 * ctl;
        g.style.translate = `${x.toFixed(2)}px ${y.toFixed(2)}px`; g.style.scale = ctl.toFixed(4); g.style.setProperty('--grow', Math.max(0, 40 / (ctl * Math.max(.05, cam.z.x)) - 30).toFixed(1) + 'px');   // 작아져도 손가락으로 누를 수 있게 눌리는 범위를 화면 40px까지 넓힘
      });
      [...cvxLayer.children].forEach(g => { if (!keep.has(g)) g.remove(); });
    }
    function ghostsOff() { cvxLayer.textContent = ''; objList.forEach(o => { o.ghost = null; o.ghostFor = null; }); }
});
