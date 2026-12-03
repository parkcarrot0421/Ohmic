part(() => {
    /* --- 핀 넣기 (이미 있는 상수는 건너뜀) --- */
    $('codePins').addEventListener('click', () => {
      const ids = pinList().map(p => p.id);
      if (!ids.length) { flash('고른 핀 없음'); return; }
      const lines = ids.filter(id => !new RegExp('\\bPIN_' + id + '\\b').test(ed.value)).map(id => LANG === 'py' ? `PIN_${id} = ${id.slice(4)}` : boardKey === 'stm32' ? `const int PIN_${id} = ${id};` : `const int PIN_${id} = ${id[0] === 'D' ? id.slice(1) : id};`);
      if (!lines.length) { flash('이미 있음'); return; }
      const v = ed.value, ls = v.lastIndexOf('\n', ed.selectionStart - 1) + 1;
      ed.focus(); ed.setSelectionRange(ls, ls);
      insertText(COMMENT + ' 사진에서 가져온 핀\n' + lines.join('\n') + '\n\n'); flash(lines.length + '개 넣음');
    });

});
