part(() => {
    /* 정보 탭 */
    let infoTimer = 0;
    const onInfoInput = () => {
      const id = currentId, d = $('pjDesc').value, m = $('pjMemo').value;
      clearTimeout(infoTimer);
      infoTimer = setTimeout(() => { const p = getProject(id); if (!p) return; p.desc = d; p.memo = m; p.updatedAt = Date.now(); save(); if (id === currentId) updateStats(); }, 300);
    };
    $('pjDesc').addEventListener('input', onInfoInput);
    $('pjMemo').addEventListener('input', onInfoInput);

});
