part(() => {
    /* --- 점검 탭 --- */
    const cxIssues = $('cxIssues'), cxBadge = $('cxBadge');
    let issuesKey = '';
    const IC = { err: '✕', warn: '!', info: 'i' };
    function renderIssues(force) {
      const key = JSON.stringify(an.issues);
      if (!force && key === issuesKey) return;
      issuesKey = key; cxIssues.textContent = '';
      if (!an.issues.length) {
        const li = document.createElement('li'); li.className = 'cx-ok'; li.style.setProperty('--i', 0);
        li.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'; li.append('이상 없음'); cxIssues.append(li); return;
      }
      an.issues.forEach((is, i) => {
        const li = document.createElement('li'); li.style.setProperty('--i', i);
        const b = document.createElement('button'); b.type = 'button'; b.className = 'cx-is ' + is.lv;
        const ic = document.createElement('i'); ic.textContent = IC[is.lv]; const tx = document.createElement('span'); tx.textContent = is.text;
        b.append(ic, tx);
        if (is.line) { const ln = document.createElement('small'); ln.textContent = is.line; b.append(ln); b.addEventListener('click', () => jumpToLine(is.line)); } else b.disabled = true;
        li.append(b); cxIssues.append(li);
      });
    }
    function renderBadge() {
      const n = an.issues.filter(i => i.lv !== 'info').length;
      cxBadge.hidden = !n; cxBadge.textContent = n; cxBadge.classList.toggle('warn', !an.issues.some(i => i.lv === 'err'));
    }
    function renderGutter() {
      const rank = { err: 0, warn: 1, info: 2 }, best = {};
      an.issues.forEach(is => { if (is.line && (!(is.line in best) || rank[is.lv] < rank[best[is.line]])) best[is.line] = is.lv; });
      gmarks.innerHTML = Object.entries(best).map(([ln, lv]) => `<i class="gm ${lv}" style="top:${14 + (ln - 1) * 21 + 6}px"></i>`).join('');
    }

});
