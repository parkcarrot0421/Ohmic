part(() => {
    /* --- 찾기 · 바꾸기 --- */
    const fd = $('codeFind'), fdQ = $('fdQ'), fdR = $('fdR'), fdCount = $('fdCount');
    function findAll() {
      const q = fdQ.value, out = []; if (!q) return out;
      const v = ed.value.toLowerCase(), ql = q.toLowerCase(); let i = 0;
      while ((i = v.indexOf(ql, i)) >= 0) { out.push([i, i + q.length]); i += Math.max(1, q.length); }
      return out;
    }
    function showMatch(scroll) {
      fdCount.textContent = marks.find.length ? `${marks.cur + 1}/${marks.find.length}` : (fdQ.value ? '0' : '');
      renderMarks();
      if (scroll && marks.cur >= 0) {
        const a = marks.find[marks.cur][0], line = ed.value.slice(0, a).split('\n').length;
        ed.scrollTo({ top: Math.max(0, (line - 5) * 21), behavior: 'smooth' });
      }
    }
    function runFind(keep) {
      marks.find = findAll();
      if (!marks.find.length) marks.cur = -1;
      else if (!keep || marks.cur < 0 || marks.cur >= marks.find.length) { const p = ed.selectionStart; const i = marks.find.findIndex(r => r[0] >= p); marks.cur = i < 0 ? 0 : i; }
      showMatch(true);
    }
    function stepFind(d) {
      if (!marks.find.length) return runFind();
      marks.cur = (marks.cur + d + marks.find.length) % marks.find.length; showMatch(true);
    }
    function openFind() {
      fd.hidden = false; fd.style.animation = 'none'; void fd.offsetWidth; fd.style.animation = '';
      const sel = ed.value.slice(ed.selectionStart, ed.selectionEnd); if (sel && !sel.includes('\n')) fdQ.value = sel;
      fdQ.focus(); fdQ.select(); runFind();
    }
    function closeFind() { fd.hidden = true; marks.find = []; marks.cur = -1; renderMarks(); ed.focus(); }
    function replaceOne() {
      if (marks.cur < 0) return runFind();
      const [a, b] = marks.find[marks.cur]; ed.focus(); ed.setSelectionRange(a, b); insertText(fdR.value);
      runFind(true); fdQ.focus();
    }
    function replaceEvery() {
      const list = findAll(); if (!list.length) return;
      snapshot('바꾸기');
      let out = '', pos = 0; const v = ed.value;
      list.forEach(([a, b]) => { out += v.slice(pos, a) + fdR.value; pos = b; });
      replaceAll(out + v.slice(pos)); runFind(); flash(list.length + '곳 바꿈');
    }
    fdQ.addEventListener('input', () => runFind());
    fd.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeFind(); }
      else if (e.key === 'Enter') { e.preventDefault(); if (e.target === fdR) replaceOne(); else stepFind(e.shiftKey ? -1 : 1); }
    });
    $('fdPrev').addEventListener('click', () => stepFind(-1)); $('fdNext').addEventListener('click', () => stepFind(1));
    $('fdRep').addEventListener('click', replaceOne); $('fdAll').addEventListener('click', replaceEvery); $('fdX').addEventListener('click', closeFind);
    ed.addEventListener('input', () => { if (!fd.hidden) runFind(true); });

});
