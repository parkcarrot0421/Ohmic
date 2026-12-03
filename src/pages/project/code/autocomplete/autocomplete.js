part(() => {
    /* --- 자동완성 · 함수 설명 --- */
    const acEl = $('codeAc'), tipEl = $('codeTip'), area = ed.parentElement;
    const mirror = document.createElement('div'); mirror.className = 'code-mirror'; mirror.setAttribute('aria-hidden', 'true'); area.append(mirror);
    function caretXY() {
      mirror.textContent = ed.value.slice(0, ed.selectionStart);
      const sp = document.createElement('span'); sp.textContent = '​'; mirror.append(sp);
      return { x: sp.offsetLeft - ed.scrollLeft, y: sp.offsetTop - ed.scrollTop };
    }
    const AC_KINDS = { snip: '＋', fn: 'ƒ', const: '=', kw: 'k', pin: '#' };
    let ac = { items: [], sel: 0, from: 0 };
    function acSource() {
      if (LANG === 'py') { const l = Object.keys(SNIP).map(k => ({ k, kind: 'snip' })); PY_KW.forEach(k => l.push({ k, kind: 'kw' })); PY_FN.forEach(k => l.push({ k, kind: 'fn' })); return l; }
      const list = Object.keys(SNIP).map(k => ({ k, kind: 'snip' }));
      FUNCS.forEach(k => { if (!SNIP[k] && k !== 'setup' && k !== 'loop') list.push({ k, kind: 'fn' }); });
      ['HIGH', 'LOW', 'INPUT', 'OUTPUT', 'INPUT_PULLUP', 'LED_BUILTIN', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5'].forEach(k => list.push({ k, kind: 'const' }));
      KEYWORDS.forEach(k => { if (!SNIP[k]) list.push({ k, kind: 'kw' }); });
      TYPES.forEach(k => list.push({ k, kind: 'kw' }));
      Object.keys(an.consts).forEach(k => { if (pinId(an.consts[k]) && !list.some(x => x.k === k)) list.push({ k, kind: 'pin' }); });
      return list;
    }
    function acClose() { ac.items = []; acEl.classList.remove('on'); }
    function acUpdate() {
      const pos = ed.selectionStart, before = ed.value.slice(0, pos), m = /[A-Za-z_]\w*$/.exec(before);
      const lineText = before.slice(before.lastIndexOf('\n') + 1);
      if (!m || m[0].length < 2 || ed.selectionStart !== ed.selectionEnd || /\/\//.test(lineText) || (lineText.match(/"/g) || []).length % 2) return acClose();
      const w = m[0].toLowerCase();
      const items = acSource().filter(x => x.k.toLowerCase().startsWith(w) && x.k !== m[0]).sort((a, b) => a.k.length - b.k.length).slice(0, 6);
      if (!items.length) return acClose();
      ac = { items, sel: 0, from: pos - m[0].length };
      acEl.textContent = '';
      items.forEach((it, i) => {
        const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'option'); b.setAttribute('aria-selected', String(i === 0)); b.tabIndex = -1;
        const nm = document.createElement('span'); nm.textContent = it.k; const kd = document.createElement('small'); kd.textContent = AC_KINDS[it.kind]; b.append(nm, kd);
        b.addEventListener('mousedown', e => { e.preventDefault(); acAccept(i); });
        acEl.append(b);
      });
      const c = caretXY();
      acEl.style.left = Math.max(4, Math.min(c.x + 16, area.clientWidth - 190)) + 'px';
      acEl.style.top = Math.min(c.y + 14 + 21, area.clientHeight - 20) + 'px';
      acEl.classList.add('on');
    }
    function acMove(d) { ac.sel = (ac.sel + d + ac.items.length) % ac.items.length; [...acEl.children].forEach((b, i) => b.setAttribute('aria-selected', String(i === ac.sel))); }
    function acAccept(i) {
      const it = ac.items[i]; if (!it) return;
      const from = ac.from, to = ed.selectionStart; acClose();
      if (it.kind === 'snip') { insertSnippet(it.k, from); return; }
      ed.setSelectionRange(from, to);
      if (it.kind === 'fn') { insertText(it.k + '()'); if (!['millis', 'micros'].includes(it.k)) ed.setSelectionRange(from + it.k.length + 1, from + it.k.length + 1); }
      else insertText(it.k);
    }
    ed.addEventListener('input', acUpdate);
    ed.addEventListener('blur', () => setTimeout(acClose, 120));
    ed.addEventListener('click', acClose);
    // 마우스를 올리면 함수·상수 설명 (글자 색을 입힌 층에서 찾음)
    let tipT = 0, tipFor = null;
    ed.addEventListener('mousemove', e => {
      clearTimeout(tipT);
      tipT = setTimeout(() => {
        ed.style.pointerEvents = 'none'; hlCode.parentElement.style.pointerEvents = 'auto';
        const el = document.elementFromPoint(e.clientX, e.clientY);
        ed.style.pointerEvents = ''; hlCode.parentElement.style.pointerEvents = '';
        const w = el && el.classList && /^tk-[fkxt]$/.test(el.className) ? el.textContent : null, d = w && FN_DOC[w];
        if (!d) { tipEl.classList.remove('on'); tipFor = null; return; }
        if (tipFor !== w) { tipEl.innerHTML = ''; const b = document.createElement('b'), s = document.createElement('span'); b.textContent = d[0]; s.textContent = d[1]; tipEl.append(b, s); tipFor = w; }
        const r = area.getBoundingClientRect();
        tipEl.style.left = Math.max(4, Math.min(e.clientX - r.left + 12, area.clientWidth - 230)) + 'px';
        tipEl.style.top = (e.clientY - r.top + 18) + 'px';
        tipEl.classList.add('on');
      }, 350);
    });
    ed.addEventListener('mouseleave', () => { clearTimeout(tipT); tipEl.classList.remove('on'); tipFor = null; });
    ed.addEventListener('scroll', () => tipEl.classList.remove('on'));

});
