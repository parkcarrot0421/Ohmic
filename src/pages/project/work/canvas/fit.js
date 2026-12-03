part(() => {
    function fit(animate = true, list = null) {           // 사진과 패널이 한눈에 보이게 맞춤 (list: 고른 것만)
      const gw = grid.clientWidth, gH = gh.t, pad = 36, top = list ? pad : 64, bot = list ? pad : 88;   // 아래는 도구 막대, 위는 수정·연결 창 자리를 비워 둠
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      (list || objList).forEach(o => { if (o.el.hidden) return; const w = o.el.offsetWidth * o.s.t, h = o.el.offsetHeight * o.s.t; x0 = Math.min(x0, o.x.t); y0 = Math.min(y0, o.y.t); x1 = Math.max(x1, o.x.t + w); y1 = Math.max(y1, o.y.t + h); });
      const bw = x1 - x0, bh = y1 - y0, z = clamp(Math.min((gw - pad * 2) / bw, (gH - top - bot) / bh, list ? 2 : 1), MIN_Z, MAX_Z);
      const tx = (gw - bw * z) / 2 - x0 * z, ty = top + (gH - top - bot - bh * z) / 2 - y0 * z;
      if (animate) { cam.x.t = tx; cam.y.t = ty; cam.z.t = z; } else { snap(cam.x, tx); snap(cam.y, ty); snap(cam.z, z); }
      wake(); saveSoon();
    }
    // 돌아가기 버튼은 확대·축소해도 화면에서 늘 같은 크기인데 카드는 배율대로 줄어서, 축소하면 카드가 버튼을 가림.
    // 그래서 사진~카드 간격을 '지금 배율에서 버튼 자리 + 여백이 화면에 같은 픽셀로 남도록' 넓힘 (배율 1이면 기존 56px 그대로)
    const stacked = () => matchMedia('(max-width: 980px)').matches;   // 좁은 화면: 카드를 사진 아래에 두어 사진이 크게 보이게
    const cardGap = () => Math.max(NEXT_GAP, BTN_CLEAR / Math.max(MIN_Z, cam.z.t));
    function spaceCards() {                                // 기본 배치일 때만 (직접 옮긴 배치는 그대로)
      if (arranged || stacked()) return;
      const gap = cardGap();
      groups().forEach(g => {
        const sw = g.p.el.querySelector(':scope > .stage-wrap');
        const want = g.p.x.t + (sw ? sw.offsetLeft + sw.offsetWidth : g.p.el.offsetWidth - PHOTO_PAD) * g.p.s.t + gap;
        if (Math.abs(g.c.x.t - want) > .5) g.c.x.t = want;   // 스프링 목표만 바꾸므로 열릴 때는 카드가 부드럽게 더 오른쪽으로, 닫을 때는 원래 자리로 되돌아감
      });
    }
    const fitAll = () => { fit(); spaceCards(); fit(); };   // 맞춤 → 카드 간격 → 넓어진 만큼 다시 맞춤
});
