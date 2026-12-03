part(() => {
    /* 되돌리기: 사진별 이름(key)으로 위치·배율·묶음 상태를 기억 */
    const snapState = () => ({ pos: Object.fromEntries(visibleObjs().map(o => [o.key, [o.x.t, o.y.t, o.s.t]])), grp: { ...grpMap }, arranged });
    function pushUndo() { undoStack.push(snapState()); if (undoStack.length > 60) undoStack.shift(); redoStack = []; }
    function restoreState(st) {
      grpMap = { ...st.grp }; arranged = st.arranged;
      visibleObjs().forEach(o => { const a = st.pos[o.key]; if (a) { o.x.t = a[0]; o.y.t = a[1]; o.s.t = a[2]; o.pushY = 0; } });
      setSel(selList()); wake(); saveSoon();
    }
    const undo = () => { if (!undoStack.length) return; redoStack.push(snapState()); restoreState(undoStack.pop()); };
    const redo = () => { if (!redoStack.length) return; undoStack.push(snapState()); restoreState(redoStack.pop()); };
    const canGroup = () => unitsOf(selList()).length > 1;
    const canUngroup = () => selList().some(o => unitOf(o).length > 1);
    function groupSel() { if (!canGroup()) return; pushUndo(); const id = 'u' + Date.now().toString(36); selList().forEach(o => { grpMap[o.key] = id; }); setSel(selList()); saveSoon(); }
    function ungroupSel() { if (!canUngroup()) return; pushUndo(); selList().forEach(o => { if (grpMap[o.key] && grpMap[o.key][0] === 'u') delete grpMap[o.key]; else grpMap[o.key] = 'o:' + o.key; }); setSel(ctxObj && selSet.has(ctxObj) && objList.includes(ctxObj) ? [ctxObj] : []); ctxObj = null; saveSoon(); }   // 해제 후엔 우클릭한 것만 골라 둠 → 바로 따로 옮길 수 있음
    const selectAll = () => setSel(visibleObjs());
    function moveUnit(u, dx, dy) { u.forEach(o => { o.x.t += dx; o.y.t += dy; }); }
    function align(mode) {                                 // 고른 묶음들을 왼쪽·위 맞춤, 세로 간격 똑같이
      const us = unitsOf(selList()); if (us.length < 2) return;
      pushUndo(); bake(); arranged = true;
      const bs = us.map(u => bboxOf(u));
      if (mode === 'left') { const L = Math.min(...bs.map(b => b.l)); us.forEach((u, i) => moveUnit(u, L - bs[i].l, 0)); }
      else if (mode === 'top') { const T = Math.min(...bs.map(b => b.t)); us.forEach((u, i) => moveUnit(u, 0, T - bs[i].t)); }
      else {
        const ord = us.map((u, i) => [u, bs[i]]).sort((a, b) => a[1].t - b[1].t);
        const first = ord[0][1], lastB = Math.max(...ord.map(([, b]) => b.b)), hs = ord.reduce((sm, [, b]) => sm + (b.b - b.t), 0);
        const gap = Math.max(CARD_GAP, (lastB - first.t - hs) / (ord.length - 1)); let y = first.t;
        ord.forEach(([u, b]) => { moveUnit(u, 0, y - b.t); y += (b.b - b.t) + gap; });
      }
      wake(); saveSoon();
    }
    function order(front) { const l = selList(); if (!l.length) return; l.forEach(o => { o.el.style.zIndex = front ? ++zTop : --zBot; }); }
    function resetLayout() { pushUndo(); bake(); arranged = false; ridPos = {}; grpMap = {}; setSel([]); layoutHome(); clearTimeout(pairFitT); pairFitT = setTimeout(() => { if (on) fitAll(); }, 300); saveSoon(); }
    function nudge(dx, dy) {                               // 방향키: 1, Shift+방향키: 10 (연속으로 누르는 동안은 되돌리기 한 번으로)
      const l = selList(); if (!l.length) return; bake();
      if (!nudgeT) pushUndo(); clearTimeout(nudgeT); nudgeT = setTimeout(() => { nudgeT = 0; }, 700);
      arranged = true; l.forEach(o => { o.x.t += dx; o.y.t += dy; }); wake(); saveSoon();
    }
});
