part(() => {
    /* --- 정리 (들여쓰기) --- */
    function formatCode(src) {
      let depth = 0, inBlock = false;
      return src.split('\n').map(raw => {
        const t = raw.trim(); if (!t) return '';
        const startBlock = inBlock;
        if (inBlock && t.includes('*/')) inBlock = false; else if (!inBlock && /\/\*(?!.*\*\/)/.test(t)) inBlock = true;
        if (startBlock) return '  '.repeat(Math.max(0, depth)) + (t.startsWith('*') ? ' ' : '') + t;
        const clean = stripCode(t), lead = (clean.match(/^\}+/) || [''])[0].length;
        const ind = '  '.repeat(Math.max(0, depth - lead));
        depth += (clean.match(/\{/g) || []).length - (clean.match(/\}/g) || []).length;
        return ind + t;
      }).join('\n');
    }
    $('codeFmt').addEventListener('click', () => {
      if (LANG === 'py') { flash('Python은 직접 정리'); return; }
      const out = formatCode(ed.value); if (out === ed.value) { flash('이미 정리됨'); return; }
      snapshot('정리'); replaceAll(out); flash('정리됨');
    });

});
