part(() => {
    /* --- 분석 갱신 --- */
    let assistTimer = 0;
    function refreshAssist() {
      an = analyze(ed.value);
      renderGutter(); renderBadge();
      if (!cxPanes[1].hidden) renderIssues();
      if (!cxPanes[0].hidden) { const key = pinRows().map(r => r.id + (r.photo ? '' : '*')).join(); if (key !== pinsKey) renderPins(); else syncPins(); }
      if (!cxPanes[2].hidden) syncRef();
      drawPrev();
    }
    function assistSoon() { clearTimeout(assistTimer); assistTimer = setTimeout(refreshAssist, 250); }
    function assistShow() { refreshAssist(); cxTab(cxIdx, false); bdSync(false); }
    function assistLoad(pj) { stopSim(true); pinModes = pj.pinModes || {}; simIn = {}; an = analyze(ed.value); pinsKey = ''; }

});
