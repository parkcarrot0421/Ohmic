part(() => {
    let edTouched = false;                                   // 편집기를 직접 누르거나 입력한 적이 있는가 (없으면 커서 자리를 모르므로 알맞은 함수 안에 넣음)
    ['pointerdown', 'keydown'].forEach(ev => ed.addEventListener(ev, () => { edTouched = true; }));
    function placeCaret(key) {
      if (edTouched) return;
      const v = ed.value, nl = at => { ed.focus(); ed.setSelectionRange(at, at); };
      const m = LANG === 'py' ? null : v.match(key === 'pinMode' ? /void\s+setup\s*\([^)]*\)\s*\{/ : /void\s+loop\s*\([^)]*\)\s*\{/);
      if (!m) {                                              // 파이썬이거나 함수를 못 찾음: 맨 끝에 새 줄로
        nl(v.length); if (v && !v.endsWith('\n')) insertText('\n'); return;
      }
      let i = m.index + m[0].length, d = 1;
      for (; i < v.length; i++) { if (v[i] === '{') d++; else if (v[i] === '}' && !--d) break; }
      const ls = v.lastIndexOf('\n', i - 1) + 1, own = !v.slice(ls, i).trim();   // 닫는 괄호가 자기 줄에 있는가
      if (own) { nl(ls); insertText(INDENT + '\n'); nl(ls + INDENT.length); }
      else { nl(i); insertText('\n' + INDENT + '\n'); nl(i + 1 + INDENT.length); }
    }
    function insertText(t) {                                 // 되돌리기(⌘Z)가 되도록 브라우저의 입력 기능을 사용
      ed.focus();
      if (document.execCommand && document.execCommand('insertText', false, t)) return;
      ed.setRangeText(t, ed.selectionStart, ed.selectionEnd, 'end'); ed.dispatchEvent(new Event('input'));
    }
    function shiftLines(outdent) {                           // 여러 줄 들여쓰기 / 내어쓰기
      const v = ed.value, s0 = ed.selectionStart, e0 = ed.selectionEnd;
      const a = v.lastIndexOf('\n', s0 - 1) + 1; let b = v.indexOf('\n', e0); if (b < 0) b = v.length;
      const next = v.slice(a, b).split('\n').map(l => outdent ? l.replace(new RegExp('^ {1,' + INDENT.length + '}'), '') : INDENT + l).join('\n');
      ed.setSelectionRange(a, b); insertText(next); ed.setSelectionRange(a, a + next.length);
    }
    ed.addEventListener('input', codeChanged);
    ed.addEventListener('scroll', syncScroll);
    ['keyup', 'click', 'focus'].forEach(ev => ed.addEventListener(ev, codePos));
    document.addEventListener('selectionchange', () => { if (document.activeElement === ed) codePos(); });
    ed.addEventListener('keydown', e => {
      if (e.isComposing) return;                             // 한글 조합 중에는 건드리지 않음
      if (e.key === 'Escape') { escaped = true; return; }
      const wasEscaped = escaped; escaped = false;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); flushCode(); setCodeState('저장됨'); flash('저장됨'); return; }
      if (e.key === 'Tab') {
        if (wasEscaped) return;                              // Esc 다음 Tab은 편집기 밖으로 이동
        e.preventDefault();
        const multi = ed.value.slice(ed.selectionStart, ed.selectionEnd).includes('\n');
        if (multi || e.shiftKey) shiftLines(e.shiftKey); else insertText(INDENT);
        return;
      }
      if (e.key === 'Enter' && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey) {   // 윗줄 들여쓰기를 이어가고, { 뒤에서는 한 칸 더
        e.preventDefault();
        const v = ed.value, s0 = ed.selectionStart, lineStart = v.lastIndexOf('\n', s0 - 1) + 1, head = v.slice(lineStart, s0);
        insertText('\n' + head.match(/^[ \t]*/)[0] + (LANG === 'py' ? (/:\s*$/.test(head) ? INDENT : '') : (/\{\s*$/.test(head) ? INDENT : '')));
      }
    });
});
