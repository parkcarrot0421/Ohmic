part(() => {
    /* 다시 분석: 고른 핀과 직접 이은 점퍼선은 그대로 두고 사진 인식만 다시 함 */
    const reRun = new Set();                               // 다시 분석하는 중인 사진 (여러 번 눌러도 한 번만)
    CARD_ACTIONS.reanalyze = async c => {
      if (busyOn || reRun.has(c.rid)) return;
      wireEditEnd(); reRun.add(c.rid);
      try {
        if (!c.live) { let ok = false; try { ok = await reanalyzeSnap(c.rid); } catch {} if (!ok) toast('다시 분석하지 못했어요'); return; }
        const my = ++handleToken, src = srcImg; if (!src) return;
        closePick(); resultThink();
        const m = await preAnalyze(src).catch(() => null);
        if (my !== handleToken || src !== srcImg) return;  // 그사이 다른 사진을 열었음 (그 사진의 결과가 말풍선을 이어받음)
        if (!m) { msg.textContent = msg.textContent; toast('다시 분석하지 못했어요'); return; }   // 예전 결과를 다시 보여줌
        resultFull(); msg.textContent = ''; run(m.pre); markReanalyzed();
      } finally { reRun.delete(c.rid); }
    };
    CARD_ACTIONS.wrong = c => openWrong(c);

});
