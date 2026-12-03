part(() => {
    const sim = { worker: null, on: false, ev: [], i: 0, t0: 0, end: 0, raf: 0, dog: 0 };
    const runBtn = $('codeRun');
    function setRunUI(on) { runBtn.setAttribute('aria-pressed', String(on)); runBtn.querySelector('span').textContent = on ? '정지' : '실행'; }
    let logLines = [], logCur = '';
    function pushLog(text, nl) { logCur += text; if (nl) { logLines.push(logCur); logCur = ''; } logLines = logLines.slice(-6); cxLog.textContent = logLines.concat(logCur ? [logCur] : []).join('\n'); cxLog.hidden = false; }
    function stopSim(silent) {
      clearTimeout(sim.dog); cancelAnimationFrame(sim.raf);
      if (sim.worker) { sim.worker.terminate(); sim.worker = null; }
      sim.on = false; simState = {}; setRunUI(false);
      if (!silent) { updateDots(); drawPrev(); }
    }
    let rerunT = 0;
    const rerunSim = () => { clearTimeout(rerunT); rerunT = setTimeout(runSim, 200); };
    function applyEv(a) {
      if (a[1] === 's') { pushLog(a[2], a[3]); return; }
      if (a[1] === 'm') return;
      simState[idOfNum(a[2])] = a[3];
    }
    function startPlayback(d) {
      sim.ev = d.events; sim.i = 0; sim.end = d.end; sim.t0 = performance.now(); simState = {};
      const tick = now => {
        const vt = now - sim.t0;
        while (sim.i < sim.ev.length && sim.ev[sim.i][0] <= vt) applyEv(sim.ev[sim.i++]);
        updateDots(); drawPrev();
        if (vt >= sim.end && sim.i >= sim.ev.length) { stopSim(false); flash(d.reason === 'nodelay' && !d.events.length ? '동작 없음' : d.reason === 'nodelay' ? 'delay 없음' : d.reason === 'cap' ? '중단' : '끝'); return; }
        sim.raf = requestAnimationFrame(tick);
      };
      sim.raf = requestAnimationFrame(tick);
    }
    function runSim() {
      stopSim(true); logLines = []; logCur = ''; cxLog.hidden = true;
      if (cxIdx !== 0) cxTab(0);
      let js; try { js = toJS(ed.value); } catch (e) { flash('지원 안 함'); return; }
      const inputs = {};
      pinRows().forEach(r => { const m = modeOf(r.id); if (m === 'IN' || m === 'UP' || m === 'AIN') inputs[pinNum(r.id)] = getIn(r.id); });
      let w;
      try { const url = URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' })); w = new Worker(url); URL.revokeObjectURL(url); } catch (e) { flash('실행 불가'); return; }
      sim.worker = w; sim.on = true; setRunUI(true);
      sim.dog = setTimeout(() => { if (sim.worker === w) { stopSim(false); flash('멈춤'); } }, 1500);
      w.onmessage = e => {
        clearTimeout(sim.dog); w.terminate(); if (sim.worker === w) sim.worker = null;
        if (e.data.error) { stopSim(false); flash('지원 안 함'); return; }
        startPlayback(e.data);
      };
      w.onerror = () => { stopSim(false); flash('지원 안 함'); };
      w.postMessage({ js, inputs, limit: 30000, pins: boardKey === 'arduino' ? null : Object.fromEntries(BOARDS[boardKey].digital.map((id, i) => [id, i]).concat([['LED_BUILTIN', BOARDS[boardKey].digital.indexOf('PC13')]])) });
    }
    runBtn.addEventListener('click', () => (sim.on ? stopSim(false) : runSim()));


});
