part(() => {
    function renderRevs() {
      const my = ++revToken, cur = currentRec;
      if (!currentId || !cur) { rvAdd.classList.remove('on'); return setChain([], null, my); }
      return photosOf(currentId).then(list => {
        if (my !== revToken || currentRec !== cur) return;
        const byId = new Map(list.map(r => [r.id, r])), seen = new Set([cur.id]), up = [], down = [];
        for (let p = byId.get(cur.parentId); p && p.snap && !seen.has(p.id); p = byId.get(p.parentId)) { seen.add(p.id); up.unshift(p); }   // 원본까지 거슬러 올라감
        for (let c = cur; ;) {                                // 아래로: 가장 최근 수정본을 차례로 따라감 (갈래가 있으면 최신 갈래)
          const n = list.filter(r => r.parentId === c.id && r.snap && !seen.has(r.id)).sort((a, b) => b.createdAt - a.createdAt)[0];
          if (!n) break; seen.add(n.id); down.push(n); c = n;
        }
        rvAdd.classList.toggle('on', !down.length);           // 맨 아래(가장 최근) 사진일 때만 '+ 수정본'
        return setChain([...up, cur, ...down], cur, my);
      }).catch(() => {});
    }
    onWorkReset = () => { flushState(); currentRec = null; renderRevs(); };
    liveRec = () => currentRec;                           // 길게 누르기 팝업이 '지금 사진'의 기록을 알 수 있게
    onCircuitSum = s => {
      const rec = currentRec; if (!rec || (rec.sum && JSON.stringify(rec.sum) === JSON.stringify(s))) return;
      rec.sum = s; onStateChanged(); renderRevs(); scheduleSnap();
    };

});
