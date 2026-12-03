part(() => {
    /* --- 편집 단축키: 괄호 짝 · 주석 · 줄 이동/복제 · 찾기 (자동완성이 먼저 처리) --- */
    const PAIRS = { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'" };
    const lineBlock = () => {
      const v = ed.value, s0 = ed.selectionStart; let e0 = ed.selectionEnd; if (e0 > s0 && v[e0 - 1] === '\n') e0--;
      const a = v.lastIndexOf('\n', s0 - 1) + 1; let b = v.indexOf('\n', e0); if (b < 0) b = v.length;
      return [a, b];
    };
    function toggleComment() {
      const v = ed.value, [a, b] = lineBlock(), lines = v.slice(a, b).split('\n');
      const cre = new RegExp('^(\\s*)' + escapeRe(COMMENT) + ' ?'), all = lines.filter(l => l.trim()).every(l => cre.test(l));
      const next = lines.map(l => !l.trim() ? l : all ? l.replace(cre, '$1') : l.replace(/^(\s*)/, '$1' + COMMENT + ' ')).join('\n');
      ed.setSelectionRange(a, b); insertText(next); ed.setSelectionRange(a, a + next.length);
    }
    function moveLines(dir, dup) {
      const v = ed.value, [a, b] = lineBlock(), block = v.slice(a, b);
      if (dup) { ed.setSelectionRange(dir > 0 ? b : a, dir > 0 ? b : a); insertText(dir > 0 ? '\n' + block : block + '\n'); const s0 = dir > 0 ? b + 1 : a; ed.setSelectionRange(s0, s0 + block.length); return; }
      if (dir < 0) {
        if (!a) return; const pa = v.lastIndexOf('\n', a - 2) + 1, prev = v.slice(pa, a - 1);
        ed.setSelectionRange(pa, b); insertText(block + '\n' + prev); ed.setSelectionRange(pa, pa + block.length);
      } else {
        if (b >= v.length) return; let nb = v.indexOf('\n', b + 1); if (nb < 0) nb = v.length; const next = v.slice(b + 1, nb);
        ed.setSelectionRange(a, nb); insertText(next + '\n' + block); ed.setSelectionRange(a + next.length + 1, a + next.length + 1 + block.length);
      }
    }
    ed.addEventListener('keydown', e => {
      if (e.isComposing) return;
      const stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
      if (ac.items.length && acEl.classList.contains('on')) {
        if (e.key === 'ArrowDown') { stop(); acMove(1); return; }
        if (e.key === 'ArrowUp') { stop(); acMove(-1); return; }
        if (e.key === 'Enter' || e.key === 'Tab') { stop(); acAccept(ac.sel); return; }
        if (e.key === 'Escape') { stop(); acClose(); return; }
      }
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key === '/') { stop(); toggleComment(); return; }
      if (mod && !e.shiftKey && e.key.toLowerCase() === 'f') { stop(); openFind(); return; }
      if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { stop(); moveLines(e.key === 'ArrowDown' ? 1 : -1, e.shiftKey); return; }
      if (mod || e.altKey) return;
      const v = ed.value, s0 = ed.selectionStart, e0 = ed.selectionEnd, lineText = v.slice(v.lastIndexOf('\n', s0 - 1) + 1, s0);
      if (PAIRS[e.key] && !/\/\//.test(lineText)) {
        if (s0 !== e0) { stop(); insertText(e.key + v.slice(s0, e0) + PAIRS[e.key]); ed.setSelectionRange(s0 + 1, e0 + 1); return; }
        if ((e.key === '"' || e.key === "'")) {
          if (v[s0] === e.key) { stop(); ed.setSelectionRange(s0 + 1, s0 + 1); return; }
          if (/\w/.test(v[s0 - 1] || '')) return;
        }
        stop(); insertText(e.key + PAIRS[e.key]); ed.setSelectionRange(s0 + 1, s0 + 1); return;
      }
      if (s0 === e0 && ')]}'.includes(e.key) && v[s0] === e.key) { stop(); ed.setSelectionRange(s0 + 1, s0 + 1); return; }
      if (e.key === 'Backspace' && s0 === e0 && PAIRS[v[s0 - 1]] && PAIRS[v[s0 - 1]] === v[s0]) { stop(); ed.setSelectionRange(s0 - 1, s0 + 1); document.execCommand('delete'); return; }
      if (e.key === 'Enter' && !e.shiftKey && s0 === e0 && v[s0 - 1] === '{' && v[s0] === '}') {
        stop(); const ind = lineText.match(/^[ \t]*/)[0];
        insertText('\n' + ind + '  \n' + ind); const c = s0 + 1 + ind.length + 2; ed.setSelectionRange(c, c);
      }
    }, true);

});
