part(() => {
    /* 탭 */
    const tabs = [...document.querySelectorAll('#pjTabs .tab')];
    let tabBoot = true; const TAB_KEY = 'ohmic.tab';       // 새로고침해도 보던 탭으로
    const savedTab = id => { if (!tabBoot) return ''; tabBoot = false; try { const [pid, t] = (sessionStorage.getItem(TAB_KEY) || '').split('|'); return pid === id && tabs.some(x => x.dataset.tab === t) ? t : ''; } catch { return ''; } };
    function setTab(name) {
      try { if (currentId) sessionStorage.setItem(TAB_KEY, currentId + '|' + name); } catch {}
      if (name !== 'work') canvasOff();
      tabs.forEach(t => { const on = t.dataset.tab === name; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
      ['work', 'code', 'history', 'info'].forEach(k => { $('panel-' + k).hidden = k !== name; });
      if (name === 'code') { codeRender(); codeCopyFx(0, true); assistShow(); }   // 탭이 보일 때 복사 버튼 너비를 다시 잼
      if (name === 'history') renderHistory();
    }
    let resumeCanvas = null;                               // 캔버스를 보다가 다른 탭에 다녀오면 다시 캔버스로 (같은 프로젝트일 때)
    const goTab = name => {
      if (name !== 'work' && workArea.classList.contains('canvas')) resumeCanvas = currentId;
      const sc = document.querySelector('.workspace'), s0 = sc.scrollTop, bar = $('pjTabs'), y0 = bar.getBoundingClientRect().top - sc.getBoundingClientRect().top;   // 바꾸기 전 탭 줄의 화면 위치
      ['code', 'history', 'info'].forEach(k => { $('panel-' + k).style.minHeight = ''; });
      setTab(name);
      if (name === 'work') { const back = resumeCanvas === currentId; resumeCanvas = null; if (back) canvasResume(); }
      else if (s0 > 0) {                                   // 탭 줄이 위에 붙은 채였으면 그 자리 그대로, 새 탭은 맨 위부터 (탭 줄이 누른 자리에서 움직이지 않음)
        const p = $('panel-' + name);
        bar.style.position = 'static'; const natural = sc.scrollTop + bar.getBoundingClientRect().top - sc.getBoundingClientRect().top; bar.style.position = '';
        const want = Math.max(0, Math.min(s0, Math.round(natural - y0)));   // 탭 줄이 같은 화면 위치에 오는 스크롤 = 붙기 시작하는 지점 (더 내려가 있었으면 여기까지만)
        if (sc.scrollTop !== want) {
          const h = p.offsetHeight;
          p.style.minHeight = h + want + sc.clientHeight + 'px';   // 넉넉히 늘린 뒤 남는 만큼 줄임 (내용이 창보다 짧을 때도 맞게)
          p.style.minHeight = Math.ceil(h + want + sc.clientHeight - Math.max(0, sc.scrollHeight - sc.clientHeight - want)) + 'px';
          sc.scrollTop = want;
        }
      }
    };
    tabs.forEach(t => t.addEventListener('click', () => goTab(t.dataset.tab)));
    $('pjTabs').addEventListener('keydown', e => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const i = tabs.indexOf(document.activeElement); if (i < 0) return;
      const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
      n.focus(); goTab(n.dataset.tab);
    });

});
