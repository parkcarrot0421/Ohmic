part(() => {
    const PAIR_GAP = 88, CARD_GAP = 20, NEXT_GAP = 56, BTN_CLEAR = 56;   // BTN_CLEAR: 돌아가기 버튼(화면에서 항상 같은 크기)이 차지하는 38px + 카드와의 여백 18px (작업 화면과 같은 간격)   // NEXT_GAP: 사진 오른쪽 끝~카드 (사이에 확대 버튼이 들어감)
    const box = o => ({ l: o.x.t, t: o.y.t, r: o.x.t + o.el.offsetWidth * o.s.t, b: o.y.t + o.el.offsetHeight * o.s.t });
    function applyPos() {                                 // 기억한 배치(ridPos)대로 놓기. 처음 보는 사진은 앞 사진 묶음 바로 아래에 같은 모양(카드 위치)으로
      const gs = groups();
      gs.forEach((g, i) => {
        const a = ridPos[g.rid];
        g.p.pushY = g.c.pushY = 0;
        if (ok6(a)) { [[g.p, 0], [g.c, 3]].forEach(([o, k]) => { o.x.t = a[k]; o.y.t = a[k + 1]; o.s.t = clamp(a[k + 2], .5, 2.5); }); return; }
        const pv = gs[i - 1], nx = gs.slice(i + 1).find(h => ok6(ridPos[h.rid]));
        if (pv) {
          const dx = pv.c.x.t - pv.p.x.t, dy = pv.c.y.t - pv.p.y.t;
          g.p.x.t = pv.p.x.t; g.p.s.t = pv.p.s.t; g.p.y.t = Math.max(box(pv.p).b, box(pv.c).b) + PAIR_GAP;
          g.c.x.t = g.p.x.t + dx; g.c.y.t = g.p.y.t + dy; g.c.s.t = pv.c.s.t;
        } else if (nx) {                                   // 맨 앞(원본)인데 기억이 없으면 다음 사진 위에
          const b = ridPos[nx.rid], h = Math.max(g.p.el.offsetHeight, g.c.el.offsetHeight + (b[4] - b[1]));
          g.p.x.t = b[0]; g.p.y.t = b[1] - h - PAIR_GAP; g.c.x.t = b[3]; g.c.y.t = g.p.y.t + (b[4] - b[1]);
        }
        ridPos[g.rid] = posOf(g);
      });
      pushApart(); wake();
    }
    function layoutHome(measured) {                        // 직접 옮긴 적 없을 때의 배치: 작업 화면에서 첫 사진 자리부터 위→아래로, 카드는 사진 바로 오른쪽(위 끝 맞춤)
      if (!measured) measureHomes();                       // 열 때는 방금 잰 값을 그대로 씀 (레이아웃을 두 번 재면 첫 프레임이 늦어져 덜컥거림)
      const gs = groups(), p0 = gs[0] && gs[0].p; if (!p0 || !p0.home) return;
      const x0 = p0.home.x + ((p0.homeW || p0.el.offsetWidth) - p0.el.offsetWidth) / 2; let y = p0.home.y;
      gs.forEach(g => {
        const pw = g.p.el.offsetWidth, sw = g.p.el.querySelector(':scope > .stage-wrap'), top = sw ? sw.offsetTop : 0;
        g.p.x.t = x0; g.p.y.t = y; g.p.s.t = 1; g.p.pushY = g.c.pushY = 0;
        if (stacked()) { g.c.x.t = x0 + (pw - g.c.el.offsetWidth) / 2; g.c.y.t = y + g.p.el.offsetHeight + CARD_GAP; }
        else { g.c.x.t = x0 + (sw ? sw.offsetLeft + sw.offsetWidth : pw - PHOTO_PAD) + cardGap(); g.c.y.t = y + top; }
        g.c.s.t = 1;   // 사진 오른쪽 끝에서 56px (축소돼 있으면 그만큼 더)
        y = Math.max(y + g.p.el.offsetHeight, g.c.y.t + g.c.el.offsetHeight) + PAIR_GAP;
      });
      wake();
    }
    const vbox = o => {                                    // 눈에 보이는 범위: 사진 오브젝트는 좌우 여백을 빼고 사진 폭만
      const B = box(o), sw = o.el.classList.contains('work-main') ? o.el.querySelector(':scope > .stage-wrap') : null;
      return sw ? { l: o.x.t + sw.offsetLeft * o.s.t, r: o.x.t + (sw.offsetLeft + sw.offsetWidth) * o.s.t, t: B.t, b: B.b } : B;
    };
    function pushApart() {                                 // 직접 옮긴 배치에서 크기가 커져 다른 묶음과 겹치면 그 묶음을 통째로 아래로 (줄어들면 다시 원래 자리로)
      const v = objList.filter(o => !o.el.hidden && o.key);
      let moved = false;
      v.forEach(o => { if (o.pushY) { o.y.t -= o.pushY; o.pushY = 0; moved = true; } });   // 먼저 이전에 밀었던 만큼 되돌림
      const us = unitsOf(v).map(u => ({ u, b: null })).sort((a, b) => Math.min(...a.u.map(o => o.y.t)) - Math.min(...b.u.map(o => o.y.t)));
      const ub = u => { let l = 1e9, t = 1e9, r = -1e9, b = -1e9; u.forEach(o => { const B = vbox(o); l = Math.min(l, B.l); t = Math.min(t, B.t); r = Math.max(r, B.r); b = Math.max(b, B.b); }); return { l, t, r, b }; };
      us.forEach((U, i) => {
        let B = ub(U.u);
        for (let pass = 0; pass < 3; pass++) for (let j = 0; j < i; j++) {
          const A = us[j].b;
          if (A.l < B.r - 1 && B.l < A.r - 1 && A.t < B.b - 1 && B.t < A.b - 1) {
            const dy = A.b + CARD_GAP - B.t; U.u.forEach(o => { o.y.t += dy; o.pushY = (o.pushY || 0) + dy; }); B = ub(U.u); moved = true;
          }
        }
        U.b = B;
      });
      if (moved) wake(); return moved;
    }
    let relayT = 0;
    const onResize = () => {                               // 분석 말풍선·자세히 보기 등으로 높이가 바뀌면
      if (!on || drag) return;
      cancelAnimationFrame(relayT); relayT = requestAnimationFrame(() => { if (!on) return; if (arranged) pushApart(); else layoutHome(); });
    };
});
