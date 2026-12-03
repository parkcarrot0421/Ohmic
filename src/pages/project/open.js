part(() => {
    /* 프로젝트 화면 그리기 (프로젝트가 바뀔 때만 작업 영역을 비움) */
    renderProjectView = p => {
      const team = p.kind === 'team';
      $('pjKind').textContent = KINDS[p.kind].label; $('pjDate').textContent = fmtDate(p.createdAt) + ' 생성';
      $('pjTeam').hidden = !team;
      if (currentId !== p.id) {
        currentId = p.id; currentRec = null; lastCount = 0; $('histCount').textContent = '0';
        const back = savedTab(p.id);
        resetWork(); setTab('work'); boardLoad(p); codeLoad(p);
        $('pjDesc').value = p.desc || ''; $('pjMemo').value = p.memo || '';
        renderHistory(); restoreLast(p);
        if (back) setTab(back);
      }
      updateStats();
    };
});
