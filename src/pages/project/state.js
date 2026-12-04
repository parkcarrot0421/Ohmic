part(() => {
    /* --- 프로젝트 안: 작업 / 사진 기록 / 정보 --- */
    let currentId = null, currentRec = null, lastCount = 0, stateTimer = 0, stateSeq = 0;
    const flushState = () => {                             // 저장 대기 중인 핀·점퍼선을 지금 바로 저장 (다른 사진으로 바뀌기 전에. 나중에 저장되면 다음 사진의 내용이 섞임)
      if (!stateTimer) return;
      clearTimeout(stateTimer); stateTimer = 0;
      const rec = currentRec; if (!rec) return;
      rec.roles = [...roles]; rec.manual = manual.map(m => m.slice()); rec.moves = moves; rec.movedImg = movedUrl();
      dbDo('readwrite', st => st.put(rec)).catch(() => {});
    };
    onPhotoStart = opts => {                               // 새 사진: 앞 사진 기록에서 손을 떼고 분석 (분석 중에 앞 사진 기록을 고치지 않게). 새 기록은 onPhotoLoaded 가 만듦
      flushState();
      const cur = currentRec;
      if (cur && opts.parent === cur.id && opts.seq !== stateSeq) { const d = captureSnap(); if (d) { cur.snap = d; saveRec(cur); } }   // 수정본을 분석하는 사이에 앞 사진을 더 고쳤으면 그 모습으로 저장
      currentRec = opts.rec || null;
      if (noteUI) noteUI.wipe(liveMain);                               // 앞 사진의 메모 자리가 새 사진 위에 잠깐 남지 않게
    };
    canvasProject = () => currentId;
    const fmtDT = t => new Date(t).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    const touch = () => { const p = getProject(currentId); if (p) { p.updatedAt = Date.now(); save(); updateStats(); } };

});
