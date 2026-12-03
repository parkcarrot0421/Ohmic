part(() => {
    /* 프로젝트 삭제: 목록에서는 바로 빠지고, 되돌릴 시간이 지나면 사진까지 완전히 지움.
       그 전에 창을 닫아도 다음에 열 때 마저 지움 (되돌리기를 기다리는 동안은 t 를 계속 새로 적어, 다른 탭이 먼저 지우지 않게 함) */
    const TRASH_KEY = 'ohmic.trash', TRASH_WAIT = 180000;
    const trashList = () => { try { const a = JSON.parse(localStorage.getItem(TRASH_KEY) || '[]'); return Array.isArray(a) ? a.filter(x => x && x.p && x.p.id) : []; } catch { return []; } };
    const trashSave = a => { try { if (a.length) localStorage.setItem(TRASH_KEY, JSON.stringify(a)); else localStorage.removeItem(TRASH_KEY); } catch {} };
    const trashDrop = id => trashSave(trashList().filter(x => x.p.id !== id));
    const trashPurge = id => deleteProjectPhotos(id).then(() => trashDrop(id)).catch(() => {});   // 지우지 못하면 남겨 두었다가 다음에 열 때 다시
    function trashProject(p) {
      flushCode(); flushState(); clearTimeout(infoTimer);    // 저장을 기다리던 내용까지 함께 보관
      p.desc = $('pjDesc').value; p.memo = $('pjMemo').value;
      const at = projects.indexOf(p); projects.splice(at, 1); save();
      trashSave([...trashList().filter(x => x.p.id !== p.id), { p, t: Date.now() }]);
      const beat = setInterval(() => { const a = trashList(), x = a.find(q => q.p.id === p.id); if (x) { x.t = Date.now(); trashSave(a); } }, 1000);
      currentId = null; currentRec = null; resetWork();
      renderProjects(); location.hash = '#/projects';
      showUndo({
        text: '프로젝트를 삭제했어요',
        onCommit: () => { clearInterval(beat); trashPurge(p.id); },
        onUndo: () => {
          clearInterval(beat); trashDrop(p.id);
          if (!getProject(p.id)) { projects.splice(Math.min(at, projects.length), 0, p); save(); }
          justMade = p.id; setTimeout(() => { if (justMade === p.id) justMade = null; }, 1500);   // 되돌아온 카드가 톡 나타남
          renderProjects(p.id); if (pageFromHash() === 'recent') renderRecent(); if (pageFromHash() === 'settings') renderSettings();
        },
      });
    }
    trashList().forEach(x => {                               // 지난번에 마저 지우지 못한 것
      if (getProject(x.p.id)) { trashDrop(x.p.id); return; }
      const check = () => { const y = trashList().find(q => q.p.id === x.p.id); if (!y || getProject(x.p.id)) return; const rest = y.t + TRASH_WAIT - Date.now(); if (rest > 0) setTimeout(check, rest + 1000); else trashPurge(x.p.id); };
      check();
    });

});
