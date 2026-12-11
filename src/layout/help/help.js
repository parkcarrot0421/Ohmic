part(() => {
    /* 도움말 창: openHelp('news' | 'keys' | 'guide'). 글을 쓰는 중이 아니면 ? 키로 단축키 */
    const helpDlg = $('helpDlg'), helpTabs = [...helpDlg.querySelectorAll('[role=tab]')], helpPanels = helpTabs.map(t => $(t.getAttribute('aria-controls')));
    if (!/Mac|iP(hone|ad)/.test(navigator.platform)) helpDlg.querySelectorAll('kbd').forEach(k => { k.textContent = { '⌘': 'Ctrl', '⌥': 'Alt', '⇧': 'Shift' }[k.textContent] || k.textContent; });
    let helpOpener = null;
    function helpPick(id, focus) {
      helpTabs.forEach((t, i) => { const on = t.dataset.help === id; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; helpPanels[i].hidden = !on; if (on && focus) t.focus(); });
      helpDlg.querySelector('.help-body').scrollTop = 0;
    }
    openHelp = (id = 'news') => {
      if (!helpDlg.open) { helpOpener = document.activeElement; helpDlg.showModal(); helpDlg.append(toastBar); }
      helpPick(id, true);
    };
    helpTabs.forEach((t, i) => {
      t.addEventListener('click', () => helpPick(t.dataset.help, true));
      t.addEventListener('keydown', e => {
        const n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!n) return;
        e.preventDefault(); helpPick(helpTabs[(i + n + helpTabs.length) % helpTabs.length].dataset.help, true);
      });
    });
    $('helpX').addEventListener('click', () => helpDlg.close());
    helpDlg.addEventListener('click', e => {
      if (e.target === helpDlg) helpDlg.close();
      const j = e.target.closest('[data-set-jump]'); if (j) { helpDlg.close(); openSettings(j.dataset.setJump); }
    });
    helpDlg.addEventListener('close', () => { document.body.append(toastBar); if (helpOpener && helpOpener.isConnected && !$('setDlg').open) helpOpener.focus({ preventScroll: true }); });
    document.addEventListener('keydown', e => {
      if (e.key !== '?' || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]') || !account) return;
      const a = document.activeElement; if (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) return;
      e.preventDefault(); openHelp('keys');
    });
});
