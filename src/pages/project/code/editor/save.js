part(() => {
    function flushCode() {                                  // 대기 중인 저장을 바로 실행 (프로젝트를 옮기거나 창을 닫기 전에)
      clearTimeout(codeTimer);
      if (!pending) return;
      const { id, text } = pending; pending = null;
      const pj = getProject(id);
      if (pj) { autoSnap(pj, text); pj.code = text; pj.updatedAt = Date.now(); save(); }
    }
    function codeChanged() {
      if (!compilerPanel.hidden) clearCompiler();
      codeRender(); assistSoon();
      pending = { id: currentId, text: ed.value };
      setCodeState('저장 중…');
      clearTimeout(codeTimer);
      codeTimer = setTimeout(() => { const id = pending && pending.id; flushCode(); if (id === currentId) { if ($('codeState').textContent === '저장 중…') setCodeState('저장됨'); updateStats(); } }, 500);
    }
    function codeLoad(pj) {                                  // 프로젝트를 열 때: 저장된 코드, 없으면 기본 예제
      flushCode();
      ed.value = pj.code != null ? pj.code : BLANK.code;      // 새 프로젝트의 코드는 빈 스케치로 시작
      ed.scrollTop = 0; ed.scrollLeft = 0; ed.setSelectionRange(0, 0); edTouched = false;
      setCodeState('저장됨'); codeRender(); assistLoad(pj); assistSoon();
    }
});
