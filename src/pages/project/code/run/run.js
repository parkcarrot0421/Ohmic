part(() => {
    const sim = { worker: null, on: false, kind: null, ev: [], i: 0, t0: 0, end: 0, raf: 0, dog: 0 };
    const runBtn = $('codeRun');
    function setRunUI(on) { runBtn.setAttribute('aria-pressed', String(on)); runBtn.querySelector('span').textContent = on ? '정지' : '실행'; }
    let logLines = [], logCur = '';
    function pushLog(text, nl) {
      logCur = (logCur + text).slice(-512);
      if (nl) { logLines.push(logCur); logCur = ''; }
      logLines = logLines.slice(-6);
      cxLog.textContent = logLines.concat(logCur ? [logCur] : []).join('\n'); cxLog.hidden = false;
    }
    function stopSim(silent) {
      clearTimeout(rerunT); clearTimeout(sim.dog); cancelAnimationFrame(sim.raf);
      if (sim.worker) { sim.worker.terminate(); sim.worker = null; }
      if (sim.kind === 'uno') {
        unoOutputLevels = null; onUnoOutputs();
        showUnoState('stopped', '가상 Arduino Uno 정지');
      } else if (sim.kind === 'js') { unoOutputLevels = null; onUnoOutputs(); }
      sim.on = false; sim.kind = null; simState = {}; unoServo = {}; setRunUI(false);
      if (!silent) { updateDots(); drawPrev(); }
    }
    let rerunT = 0;
    function simulationInputs() {
      const inputs = {};
      pinRows().forEach(r => {
        const mode = modeOf(r.id);
        if (mode === 'IN' || mode === 'UP' || mode === 'AIN') inputs[pinNum(r.id)] = getIn(r.id);
      });
      return inputs;
    }
    const rerunSim = () => {
      if (sim.kind === 'uno') sim.worker.postMessage({ inputs: simulationInputs() });
      else { clearTimeout(rerunT); rerunT = setTimeout(runSim, 200); }
    };
    function startUnoSimulation(firmware) {
      stopSim(false); logLines = []; logCur = ''; cxLog.hidden = true;
      refreshAssist();
      if (cxIdx !== 0) cxTab(0);
      showUnoState('busy', '가상 Arduino Uno 시작 중…');
      let worker;
      try {
        worker = new Worker('src/pages/project/code/compiler/uno-worker.mjs', { type: 'module' });
      } catch {
        showUnoError({ phase: 'load', error: '이 브라우저에서 가상 보드를 시작하지 못했어요.' });
        return;
      }
      sim.worker = worker; sim.kind = 'uno'; sim.on = true; setRunUI(true);
      unoOutputLevels = simState; onUnoOutputs();
      const failure = details => {
        if (sim.worker !== worker) return;
        stopSim(false); showUnoError(details);
      };
      sim.dog = setTimeout(() => failure({ phase: 'load', error: '가상 보드에서 응답을 받지 못했어요.' }), 5000);
      worker.onerror = () => failure({ phase: 'load', error: '가상 보드 프로그램을 불러오지 못했어요.' });
      worker.onmessage = ({ data }) => {
        if (sim.worker !== worker) return;
        if (data.error) { failure(data); return; }
        if (data.ready) {
          clearTimeout(sim.dog);
          showUnoState('running', '가상 Arduino Uno 실행 중');
          showUnoLed(false);
        }
        if (data.servo) Object.entries(data.servo).forEach(([pin, us]) => { unoServo[idOfNum(Number(pin))] = Math.round(Math.max(0, Math.min(180, (us - 544) / 1856 * 180))); });
        if (data.pins) {
          Object.entries(data.pins).forEach(([pin, level]) => { simState[idOfNum(Number(pin))] = level; });
          showUnoLed(simState.D13 > 0);
          updateDots(); drawPrev(); onUnoOutputs();
        }
        if (data.serial) {
          const lines = data.serial.split('\n');
          lines.forEach((line, index) => pushLog(line.replace(/\r$/, ''), index < lines.length - 1));
        }
      };
      worker.postMessage({ hex: atob(firmware), inputs: simulationInputs() });
    }
    function applyEv(a) {
      if (a[1] === 's') { pushLog(a[2], a[3]); return; }
      if (a[1] === 'm') return;
      if (a[1] === 'v') { unoServo[idOfNum(a[2])] = a[3]; return; }
      simState[idOfNum(a[2])] = a[3];
    }
    function startPlayback(d) {
      sim.ev = d.events; sim.i = 0; sim.end = d.end; sim.t0 = performance.now(); simState = {};
      if (boardKey === 'arduino') { sim.kind = 'js'; unoOutputLevels = simState; onUnoOutputs(); }   // 컴파일 안 한 실행도 3D LED가 따라 켜짐
      const tick = now => {
        const vt = now - sim.t0;
        while (sim.i < sim.ev.length && sim.ev[sim.i][0] <= vt) applyEv(sim.ev[sim.i++]);
        updateDots(); drawPrev(); if (sim.kind === 'js') onUnoOutputs();
        if (vt >= sim.end && sim.i >= sim.ev.length) { stopSim(false); flash(d.reason === 'nodelay' && !d.events.length ? '동작 없음' : d.reason === 'nodelay' ? 'delay 없음' : d.reason === 'cap' ? '중단' : '끝'); return; }
        sim.raf = requestAnimationFrame(tick);
      };
      sim.raf = requestAnimationFrame(tick);
    }
    function runSim() {
      stopSim(true); logLines = []; logCur = ''; cxLog.hidden = true;
      if (cxIdx !== 0) cxTab(0);
      let js; try { js = toJS(ed.value); } catch (e) { flash('지원 안 함'); return; }
      const inputs = simulationInputs();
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
    runBtn.addEventListener('click', () => {
      if (sim.on) stopSim(false);
      else if (boardKey === 'arduino' && compiledFirmware) startUnoSimulation(compiledFirmware);
      else if (boardKey === 'arduino' && compilerHosted) compilerButton.click();
      else runSim();
    });


});
