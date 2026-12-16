part(() => {
    function setBoard(key) {
      boardKey = key; const B = BOARDS[key], BC = BOARD_CODE[key];
      LANG = B.lang; INDENT = LANG === 'py' ? '    ' : '  '; COMMENT = LANG === 'py' ? '#' : '//'; EXT = B.ext;
      CODE_TPL = BC.tpl; BLANK = CODE_TPL.find(t => t.id === 'empty'); PART_TPL = BC.parts; TPL_ALL = CODE_TPL.concat(PART_TPL); SNIP = BC.snip; FN_DOC = BC.doc;
      $('codeFile').textContent = B.file; $('codeDl').textContent = '.' + EXT;
      $('codeRun').disabled = LANG === 'py'; $('codeRun').title = LANG === 'py' ? 'Python은 실행 미지원' : '브라우저 시뮬레이션';
      compilerButton.disabled = key !== 'arduino'; compilerButton.title = key === 'arduino' ? '' : 'Arduino에서만 컴파일할 수 있어요';   // 숨기지 않고 꺼 둠: 보드를 바꿔도 버튼 자리가 그대로
      clearCompiler();
      $('cxFill').textContent = LANG === 'py' ? 'setup 줄 채우기' : 'setup 채우기';
    }
    // 보드 선택 (Segmented Control)
    const bdSeg = $('bdSeg'), bdHl = $('bdHl'), bdBtns = [...bdSeg.querySelectorAll('button')], BKEYS = ['arduino', 'stm32', 'pi'];
    const bdX = S(0, 300, 20); let bdRaf = 0, bdLast = 0;
    function bdRender() {
      const b = bdBtns[BKEYS.indexOf(boardKey)], sp = clamp(Math.abs(bdX.v) / 1400, 0, .22);
      bdHl.style.width = b.offsetWidth + 'px';
      bdHl.style.transform = `translateX(${bdX.x.toFixed(2)}px) scale(${(1 + sp).toFixed(4)},${(1 - sp * .5).toFixed(4)})`;
    }
    function bdTick(now) {
      const dt = Math.min((now - bdLast) / 1000, 1 / 30); bdLast = now;
      bdX.t = bdBtns[BKEYS.indexOf(boardKey)].offsetLeft;
      for (let n = 0; n < 4; n++) step(bdX, dt / 4);
      bdRender();
      bdRaf = (Math.abs(bdX.x - bdX.t) > .01 || Math.abs(bdX.v) > .05) ? requestAnimationFrame(bdTick) : 0;
    }
    function bdSync(animate) {
      bdBtns.forEach((b, i) => { const on = BKEYS[i] === boardKey; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
      bdX.t = bdBtns[BKEYS.indexOf(boardKey)].offsetLeft;
      if (!animate) { bdX.x = bdX.t; bdX.v = 0; }
      bdRender(); if (!bdRaf) { bdLast = performance.now(); bdRaf = requestAnimationFrame(bdTick); }
    }
    async function chooseBoard(key) {
      const pj = getProject(currentId); if (!pj || key === boardKey) return;
      const cur = ed.value;
      if (cur.trim() && cur !== lastTpl && !TPL_ALL.some(x => x.code === cur) &&
          !(await ask({ title: BOARDS[key].label + '로 바꿀까요?', desc: '지금 코드는 기록에 남고, 고른 핀은 초기화돼요.', ok: '바꾸기' }))) { bdSync(true); return; }
      snapshot('보드');
      pj.board = key; pj.pinModes = {}; pinModes = {}; save();
      roles.clear(); wires.forEach(w => { w.role = null; });
      if (cells.length) { onStateChanged(); applyRoles(); render(); }
      setBoard(key); bdSync(true);
      lastTpl = ''; replaceAll(BLANK.code, 0); ed.scrollTop = 0;
      refreshAssist(); cxTab(cxIdx, false);
    }
    bdBtns.forEach((b, i) => b.addEventListener('click', () => chooseBoard(BKEYS[i])));
    bdSeg.addEventListener('keydown', e => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const n = (BKEYS.indexOf(boardKey) + (e.key === 'ArrowRight' ? 1 : -1) + 3) % 3; bdBtns[n].focus(); chooseBoard(BKEYS[n]);
    });
    function boardLoad(pj) {
      setBoard(pj.board && BOARDS[pj.board] ? pj.board : 'arduino');
      requestAnimationFrame(() => bdSync(false));
    }

});
