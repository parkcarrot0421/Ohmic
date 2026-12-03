part(() => {
    async function removePhoto(rec) {
      const ok = await ask({ title: '이 사진을 삭제할까요?', desc: '이 사진의 분석 결과와 선택 내용도 함께 삭제되고 되돌릴 수 없어요.', ok: '길게 눌러 삭제', danger: true, hold: true });
      if (!ok) return;
      if (currentRec && currentRec.id === rec.id) { clearTimeout(stateTimer); stateTimer = 0; clearTimeout(snapT); }   // 아직 저장 대기 중인 내용이 지운 기록을 되살리지 않게
      try { await dropRecs([rec.id]); } catch { return; }
      if (currentRec && currentRec.id === rec.id) { currentRec = null; resetWork(); } else renderRevs();
      touch(); renderHistory();
    }
    async function dropRecs(ids) {                          // 기록 지우기. 지운 사진의 다음 사진은 남아 있는 가장 가까운 앞 사진에 이어 붙임 (원본 → 1 → 2 에서 1을 지우면 원본 → 2)
      const list = await photosOf(currentId), byId = new Map(list.map(r => [r.id, r])), gone = new Set(ids.filter(id => byId.has(id))), dirty = new Set();
      list.forEach(r => {
        if (gone.has(r.id) || !r.parentId || !gone.has(r.parentId)) return;
        let p = r.parentId; while (p && gone.has(p)) p = (byId.get(p) || {}).parentId;
        const t = currentRec && currentRec.id === r.id ? currentRec : r;   // 지금 열려 있는 사진은 화면이 들고 있는 기록을 고쳐서 저장
        if (p) t.parentId = p; else delete t.parentId;
        dirty.add(t);
      });
      await dbDo('readwrite', st => { dirty.forEach(t => st.put(t)); gone.forEach(id => st.delete(id)); });
      return gone;
    }

});
