part(() => {
    const ro = new ResizeObserver(onResize); objList.forEach(o => ro.observe(o.el));
    canvasChain = type => {                                // 수정본 줄이 바뀜 (수정본 업로드, 다른 사진 불러오기 등)
      if (on) prevGroups.forEach(g => { if (g.rid) ridPos[g.rid] = posOf(g); });   // 바뀌기 전 사진별 자리 기억 (지금 사진 → 스냅샷이 되면 그 자리를 이어받음)
      const added = syncObjs(), gs = groups();
      if (selSet.size) selSet = new Set(selList());       // 사라진 스냅샷은 고르기에서 뺌
      if (!on || type === 'refresh') { prevGroups = gs; if (on) wake(); return; }
      added.forEach(o => {                                 // 새로 생긴 스냅샷은 그 사진이 있던 자리(대개 방금까지의 지금 사진 자리)에서 나타남
        const g = gs.find(h => h.p === o || h.c === o), card = o.el.classList.contains('circuit'), a = g && ridPos[g.rid], src = card ? O.panel : O.main;
        o.el.style.width = src.el.offsetWidth + 'px';
        if (ok6(a)) { snap(o.x, a[card ? 3 : 0]); snap(o.y, a[card ? 4 : 1]); snap(o.s, a[card ? 5 : 2]); } else { snap(o.x, src.x.t); snap(o.y, src.y.t); snap(o.s, src.s.t); }
      });
      prevGroups = gs;
      if (arranged) applyPos(); else layoutHome();         // 직접 옮긴 배치면 그대로 두고 새 사진만 아래에 / 아니면 기본 배치(카드는 사진 옆)
      clearTimeout(pairFitT); pairFitT = setTimeout(() => { if (on && (!arranged || offscreen())) fitAll(); }, 420); wake(); saveSoon();   // enter()의 저장된 보기 복원 타이머(fitT)와 따로 둠
    };
    canvasClose = ids => {                                 // 사진을 지우면 그 아래 사진·카드들이 지운 자리만큼 올라와 빈 곳을 메움 (스프링으로 부드럽게)
      if (!on) return; const gs = groups();
      gs.forEach((g, i) => {
        if (!ids.includes(g.rid) || !gs[i + 1]) return;
        const dy = g.p.y.t - gs[i + 1].p.y.t; if (!(dy < -1)) return;   // 아래로 쌓인 배치일 때만
        gs.slice(i + 1).forEach(h => { h.p.y.t += dy; h.c.y.t += dy; });
      });
      wake();
    };
    btn.addEventListener('click', () => (on ? exit(O.main.el) : enter()));
    canvasOpen = el => { if (on) { exit(el); return; } enter(); const o = objByEl.get(el); if (o && on) o.el.style.zIndex = ++zTop; };   // 이전 사진의 확대 버튼
});
