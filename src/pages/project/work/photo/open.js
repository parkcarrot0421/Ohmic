part(() => {
    function openPhoto(id, keepTab) {
      if (!keepTab) { resumeCanvas = null; setTab('work'); }
      if (currentRec && currentRec.id === id) return;       // 이미 열려 있는 사진
      flushState();
      const pid = currentId;
      wireEditEnd().then(() => dbDo('readonly', st => st.get(id))).then(rec => {   // 편집하던 것을 저장한 뒤에 읽음
        if (!rec || currentId !== pid || (keepTab && !workEmpty.classList.contains('restoring'))) { workEmpty.classList.remove('restoring'); return; }
        handle(new File([rec.blob], rec.name, { type: rec.type }), { photoId: rec.id, rec, state: { roles: rec.roles, manual: rec.manual, moves: rec.moves, movedImg: rec.movedImg } });   // 분석이 끝나 화면이 바뀔 때 currentRec 도 함께 바뀜 (onPhotoStart)
      }).catch(() => { workEmpty.classList.remove('restoring'); });
    }
    function restoreLast(p) {                               // 새로고침하거나 프로젝트를 다시 열면 마지막에 보던 사진(없으면 가장 최근 사진)을 다시 엶
      workEmpty.classList.add('restoring');
      const stop = () => workEmpty.classList.remove('restoring');
      photosOf(p.id).then(list => {
        if (currentId !== p.id) return;
        if (!list.length || currentRec) { stop(); return; }
        const last = list.find(r => r.id === p.lastPhoto) || list.sort((a, b) => b.createdAt - a.createdAt)[0];
        openPhoto(last.id, true);
      }).catch(stop);
    }
    const noteLast = id => { const p = getProject(currentId); if (p && p.lastPhoto !== id) { p.lastPhoto = id; save(); } };
});
