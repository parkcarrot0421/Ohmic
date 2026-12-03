part(() => {
    /* --- 자동 기록: 2분 이상 지난 뒤 저장할 때 이전 버전을 남김 --- */
    const autoSnap = (pj, text) => { const h = pj.codeHistory || []; if (pj.code != null && pj.code !== text && pj.code.trim() && Date.now() - ((h[0] && h[0].t) || 0) > 120000) pushSnap(pj, pj.code, '자동'); };
    const codeCopyFx = copyFx($('codeCopy'));
    $('codeCopy').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(ed.value); codeCopyFx(1); } catch { codeCopyFx(2); }
    });
    $('codeDl').addEventListener('click', () => {
      const pj = getProject(currentId), name = ((pj && pj.name) || 'sketch').replace(/[\\/:*?"<>|]+/g, '_').trim() || 'sketch';
      const url = URL.createObjectURL(new Blob([ed.value], { type: 'text/plain;charset=utf-8' }));
      const a = document.createElement('a'); a.href = url; a.download = name + '.' + EXT;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      flash(name + '.' + EXT + ' 저장');
    });
    window.addEventListener('pagehide', flushCode);
    document.addEventListener('visibilitychange', () => { if (document.hidden) flushCode(); });

});
