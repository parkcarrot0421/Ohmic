part(() => {
    /* 탭 */
    const tabs = [...document.querySelectorAll('#pjTabs .tab')];
    let tabBoot = true; const TAB_KEY = 'ohmic.tab';       // 새로고침해도 보던 탭으로
    const savedTab = id => { if (!tabBoot) return ''; tabBoot = false; try { const [pid, t] = (sessionStorage.getItem(TAB_KEY) || '').split('|'); return pid === id && tabs.some(x => x.dataset.tab === t) ? t : ''; } catch { return ''; } };
    function setTab(name) {
      try { if (currentId) sessionStorage.setItem(TAB_KEY, currentId + '|' + name); } catch {}
      if (name !== 'work') canvasOff();
      tabs.forEach(t => { const on = t.dataset.tab === name; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
      ['work', 'code', '3d', 'history', 'info'].forEach(k => { $('panel-' + k).hidden = k !== name; });
      if (name === 'code') { codeRender(); codeCopyFx(0, true); assistShow(); }   // 탭이 보일 때 복사 버튼 너비를 다시 잼
      if (name === 'history') renderHistory();
      if (name === '3d') v3Show();
    }
    let resumeCanvas = null;                               // 캔버스를 보다가 다른 탭에 다녀오면 다시 캔버스로 (같은 프로젝트일 때)
    const goTab = name => {
      if (name !== 'work' && workArea.classList.contains('canvas')) resumeCanvas = currentId;
      setTab(name);
      if (name === 'work') { const back = resumeCanvas === currentId; resumeCanvas = null; if (back) canvasResume(); }
    };
    tabs.forEach(t => t.addEventListener('click', () => goTab(t.dataset.tab)));
    $('pjTabs').addEventListener('keydown', e => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const i = tabs.indexOf(document.activeElement); if (i < 0) return;
      const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
      n.focus(); goTab(n.dataset.tab);
    });

});
