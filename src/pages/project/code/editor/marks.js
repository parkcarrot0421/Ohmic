part(() => {
    /* --- 줄 이동 · 되돌릴 수 있는 전체 교체 --- */
    function replaceAll(text, caret) {
      ed.focus(); ed.setSelectionRange(0, ed.value.length); insertText(text);
      const c = caret == null ? Math.min(text.length, ed.selectionStart) : caret; ed.setSelectionRange(c, c);
    }
    const mk = $('codeMk'), gmarks = $('codeMarks');
    const marks = { br: null, find: [], cur: -1, flash: null };
    let flashT = 0;
    function renderMarks() {                                  // 괄호 짝 · 찾은 글자 · 점프한 줄 강조 (글자 뒤에 깔리는 층)
      const list = [];
      if (marks.br) marks.br.forEach(i => list.push([i, i + 1, 'mk-br']));
      marks.find.forEach((r, i) => list.push([r[0], r[1], i === marks.cur ? 'mk-cur' : 'mk-find']));
      if (marks.flash) list.push([marks.flash[0], marks.flash[1], 'mk-flash']);
      list.sort((x, y) => x[0] - y[0]);
      const v = ed.value; let out = '', pos = 0;
      for (const [a, b, cls] of list) { if (a < pos) continue; out += esc(v.slice(pos, a)) + `<mark class="${cls}">` + esc(v.slice(a, b) || ' ') + '</mark>'; pos = b; }
      mk.innerHTML = out + esc(v.slice(pos)) + '\n';
      mk.parentElement.scrollTop = 0;
      mk.style.transform = `translate(${-ed.scrollLeft}px,${-ed.scrollTop}px)`;
    }
    function flashRange(a, b) {
      marks.flash = [a, Math.max(b, a + 1)]; renderMarks();
      clearTimeout(flashT); flashT = setTimeout(() => { marks.flash = null; renderMarks(); }, 1300);
    }
    function jumpToLine(n) {
      const lines = ed.value.split('\n'); n = clamp(n, 1, lines.length);
      let a = 0; for (let i = 0; i < n - 1; i++) a += lines[i].length + 1;
      ed.focus({ preventScroll: true }); ed.setSelectionRange(a, a);
      ed.scrollTo({ top: Math.max(0, (n - 4) * 21), behavior: 'smooth' });
      flashRange(a, a + lines[n - 1].length);
    }
    function bracketMatch() {
      if (ed.selectionStart !== ed.selectionEnd) return null;
      const clean = stripCode(ed.value), s = ed.selectionStart;
      const isB = ch => ch && '([{)]}'.includes(ch);
      const i = isB(clean[s - 1]) ? s - 1 : isB(clean[s]) ? s : -1;
      if (i < 0) return null;
      const ch = clean[i], open = '([{'.includes(ch), pair = { '(': ')', '[': ']', '{': '}', ')': '(', ']': '[', '}': '{' }[ch];
      let depth = 0;
      for (let j = i; open ? j < clean.length : j >= 0; open ? j++ : j--) {
        if (clean[j] === ch) depth++; else if (clean[j] === pair) { depth--; if (!depth) return [i, j]; }
      }
      return null;
    }
    document.addEventListener('selectionchange', () => { if (document.activeElement === ed) { marks.br = bracketMatch(); renderMarks(); } });
    ed.addEventListener('scroll', () => { mk.style.transform = `translate(${-ed.scrollLeft}px,${-ed.scrollTop}px)`; gmarks.style.transform = `translateY(${-ed.scrollTop}px)`; });

});
