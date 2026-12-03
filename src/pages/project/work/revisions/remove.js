part(() => {
    /* 카드 팝업 '삭제': 고른 사진(들)을 지우고 앞뒤 사진을 이어 붙임. 지운 카드는 흐려지며 사라지고 아래 카드들이 부드럽게 올라옴 */
    removeRevs = async ids => {
      const cur = currentRec; if (!currentId || !cur) return;
      ids = [...new Set((ids || []).filter(Boolean))]; if (!ids.length) return;
      const order = chainNow ? chainNow.groups.map(g => g.rid) : [cur.id], liveGone = ids.includes(cur.id);
      const rest = order.filter(id => !ids.includes(id));
      const ok = await ask({
        title: ids.length > 1 ? `선택한 ${ids.length}개 사진을 삭제할까요?` : '이 사진을 삭제할까요?',
        desc: (rest.length && order.length > 1 ? '앞뒤 사진은 순서대로 이어져요. ' : '') + '분석 결과와 선택 내용도 함께 삭제되고 되돌릴 수 없어요.', ok: '길게 눌러 삭제', danger: true, hold: true });
      if (!ok || currentRec !== cur) return;
      const inCv = workArea.classList.contains('canvas'), still = id => !ids.includes(id);
      const fade = ids.filter(id => id !== cur.id).map(id => items.get(id)).filter(Boolean).flatMap(it => [it.main, it.panel]);
      const before = new Map();                              // 남는 카드들의 지금 세로 위치 (사라진 만큼 올라오는 움직임용. 캔버스는 스프링이 알아서 움직임)
      if (!inCv && !reduceMotion && !liveGone && chainNow) chainNow.groups.forEach(g => { if (still(g.rid)) [g.main, g.panel].forEach(e => before.set(e, e.getBoundingClientRect().top)); });
      if (liveGone) { clearTimeout(stateTimer); stateTimer = 0; clearTimeout(snapT); }
      const anims = reduceMotion ? [] : fade.map(e => e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease', fill: 'forwards' }));
      const [res] = await Promise.all([dropRecs(ids).catch(() => null), new Promise(r => setTimeout(r, anims.length ? 210 : 0))]);
      if (!res) { anims.forEach(a => a.cancel()); notify('삭제하지 못했어요.'); return; }
      if (inCv) canvasClose(ids);                            // 캔버스: 아래 카드들이 빈 자리를 메우며 올라옴
      if (liveGone) {                                        // 지금 사진을 지우면 가장 가까운 남은 사진(앞쪽 먼저)을 지금 사진으로 엶. 없으면 빈 작업 화면
        const i = order.indexOf(cur.id), near = [...order.slice(0, i).reverse(), ...order.slice(i + 1)].find(still);
        if (near) { currentRec = null; openPhoto(near); } else { currentRec = null; resetWork(); }
      } else {
        await renderRevs();
        if (before.size && chainNow) chainNow.groups.forEach(g => [g.main, g.panel].forEach(e => {
          const t0 = before.get(e); if (t0 == null) return; const dy = t0 - e.getBoundingClientRect().top;
          if (Math.abs(dy) > 1) e.animate([{ translate: `0 ${dy}px` }, { translate: '0 0' }], { duration: 650, easing: 'cubic-bezier(.2,.85,.25,1)' });
        }));
      }
      touch(); renderHistory();
    };

});
