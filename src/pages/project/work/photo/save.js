part(() => {
    // 사진을 올리면 기록에 저장, 기록에서 다시 연 사진은 새로 저장하지 않음
    onPhotoLoaded = (file, opts, thumb) => {
      if (!currentId) return;
      if (opts && opts.photoId) { noteLast(opts.photoId); renderHistory(); renderRevs(); return; }
      if (opts && opts.parent) opts = { parent: opts.parent };
      const rec = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), projectId: currentId, name: file.name || 'photo', type: file.type, blob: file, thumb, holes: +num.textContent || 0, roles: [], manual: [], createdAt: Date.now(), sum: cells.length ? circuitSum() : null };
      if (opts && opts.parent) rec.parentId = opts.parent;
      currentRec = rec; noteLast(rec.id); renderRevs();
      if (rec.parentId) scheduleSnap();                    // 수정본은 분석 결과가 그대로여도 모습을 저장해 둬야 다른 사진에서 열었을 때 줄에 보임
      dbDo('readwrite', st => st.put(rec)).then(() => { touch(); renderHistory(); }).catch(() => { currentRec = null; });
    };
    onStateChanged = () => {
      const rec = currentRec; if (!rec) return;
      stateSeq++; clearTimeout(stateTimer);
      scheduleSnap();
      stateTimer = setTimeout(() => {
        stateTimer = 0;
        rec.roles = [...roles]; rec.manual = manual.map(m => m.slice()); rec.moves = moves; rec.movedImg = movedUrl(); rec.holes = +num.textContent || rec.holes;
        dbDo('readwrite', st => st.put(rec)).then(touch).catch(() => {});
      }, 500);
    };
    uploadHere = () => {
      const p = parseHash().page === 'project' && getProject(parseHash().id);
      if (!p) return false;
      setTab('work'); fileIn.value = ''; fileIn.click(); return true;
    };

});
