part(() => {
    const compilerButton = $('codeCompile'), compilerPanel = $('compilerResult'), compilerStatus = $('compilerStatus');
    const compilerNote = $('compilerNote'), compilerOpen = $('compilerOpen'), compilerIssues = $('compilerIssues');
    const compilerDetails = $('compilerDetails'), compilerLog = $('compilerLog'), firmwareButton = $('firmwareDownload');
    const unoPreview = $('unoPreview'), unoStatus = $('unoStatus'), unoLed = $('unoLed'), unoLedText = $('unoLedText');
    const unoWiring = $('unoWiring'), unoJump = $('unoJump');
    const compilerHosted = location.protocol === 'http:' && location.hostname === '127.0.0.1';
    let compilerRevision = 0, compiledFirmware = null, firmwareLines = {};

    function clearCompiler() {
      if (sim.kind === 'uno') stopSim(false);
      compilerRevision++;
      compilerPanel.hidden = true;
      compilerNote.hidden = compilerOpen.hidden = compilerDetails.hidden = compilerIssues.hidden = firmwareButton.hidden = true;
      compilerDetails.open = false;
      compilerLog.textContent = '';
      compilerIssues.replaceChildren();
      compiledFirmware = null;
      firmwareLines = {};
      unoPreview.hidden = true;
    }

    function compilerMessage(status, message, note = '') {
      compilerPanel.hidden = false;
      compilerPanel.dataset.status = status;
      compilerStatus.textContent = message;
      compilerNote.hidden = !note;
      compilerNote.textContent = note;
    }

    function showCompilerResult(result) {
      const labels = {
        ok: '컴파일 성공',
        failed: '컴파일 실패',
        unavailable: '컴파일 환경을 확인해 주세요',
        timeout: '컴파일 시간이 초과됐어요',
      };
      const headline = labels[result.status] || '컴파일 결과를 확인할 수 없어요';
      compilerMessage(result.status, result.target ? `${headline} · ${result.target}` : headline, result.message);
      for (const issue of result.diagnostics || []) {
        const row = document.createElement('li'), button = document.createElement('button');
        const marker = document.createElement('i'), message = document.createElement('span');
        const warning = issue.level === 'warning';
        button.className = 'cx-is ' + (warning ? 'warn' : 'err');
        button.type = 'button'; button.disabled = !issue.line;
        marker.textContent = warning ? '!' : '✕';
        marker.setAttribute('aria-hidden', 'true');
        message.textContent = issue.message;
        button.append(marker, message);
        if (issue.line) {
          const line = document.createElement('small');
          line.textContent = issue.column ? `${issue.line}:${issue.column}` : issue.line;
          button.append(line);
          button.addEventListener('click', () => jumpToLine(issue.line));
        }
        row.append(button);
        compilerIssues.append(row);
      }
      compilerIssues.hidden = !compilerIssues.children.length;
      compilerLog.textContent = result.log || '';
      compilerDetails.hidden = !result.log;
      compilerDetails.open = result.status !== 'ok' && compilerIssues.hidden;
      compiledFirmware = result.firmware || null;
      firmwareLines = result.sourceLines || {};
      firmwareButton.hidden = !compiledFirmware;
      if (compiledFirmware) startUnoSimulation(compiledFirmware);
      else if (result.status === 'ok') showUnoError({ phase: 'load', error: '빌드 결과에 HEX 파일이 없어요.' });
    }

    function showUnoState(state, message) {
      unoPreview.hidden = false;
      unoPreview.dataset.state = state;
      unoLed.hidden = state !== 'running';
      unoStatus.textContent = message;
      unoJump.hidden = true;
      unoWiring.hidden = true;
      if (state === 'running' && imgData) {
        const issues = collectIssues();
        const pins = pinList().map(pin => pin.id);
        const missing = pins.length ? [...an.uses.keys()].filter(id => id !== 'D13' && !pins.includes(id)) : [];
        const warnings = issues.slice(0, 2).map(issue => issue.text);
        if (missing.length) warnings.push(`사진에서 ${missing.join(', ')} 연결을 확인해 주세요.`);
        unoWiring.textContent = warnings.length ? '사진 배선 점검 · ' + warnings.join(' · ') : '';
        unoWiring.hidden = !warnings.length;
      }
    }

    function showUnoLed(on) {
      const state = String(on);
      if (unoLed.dataset.on === state) return;
      unoLed.dataset.on = state;
      unoLedText.textContent = `내장 LED (D13) · ${on ? '켜짐' : '꺼짐'}`;
    }

    function showUnoError({ phase, error, address }) {
      const addressLabel = Number.isInteger(address) ? ` · 플래시 0x${address.toString(16).toUpperCase()}` : '';
      const stage = phase === 'execute' ? '가상 실행 오류' : '가상 보드 시작 오류';
      showUnoState('error', `${stage}${addressLabel} · ${error}`);
      const line = firmwareLines[address];
      if (line) {
        unoJump.hidden = false;
        unoJump.textContent = `코드 ${line}줄 보기`;
        unoJump.onclick = () => jumpToLine(line);
      }
    }

    compilerButton.addEventListener('click', async () => {
      if (boardKey !== 'arduino') return;
      clearCompiler();
      if (!compilerHosted) {
        compilerMessage('unavailable', '로컬 컴파일러에서 코드를 열어 주세요.',
          '터미널에서 python3 compiler_server.py를 실행하세요. 파일에서 만든 프로젝트는 백업을 가져오거나 코드를 복사할 수 있어요.');
        compilerOpen.hidden = false;
        return;
      }
      if (!ed.value.trim()) {
        compilerMessage('failed', '컴파일할 코드를 입력해 주세요.');
        return;
      }
      stopSim(false);
      const revision = compilerRevision;
      compilerButton.disabled = true;
      compilerMessage('busy', '컴파일 중…');
      try {
        const response = await fetch('/api/compile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ board: boardKey, source: ed.value }),
        });
        const result = await response.json();
        if (revision !== compilerRevision) return;
        if (response.ok) showCompilerResult(result);
        else compilerMessage('failed', result.message || '컴파일 요청에 실패했어요.');
      } catch {
        if (revision === compilerRevision) {
          compilerMessage('unavailable', '컴파일러에 연결하지 못했어요.', '로컬 컴파일러가 실행 중인지 확인해 주세요.');
        }
      } finally {
        compilerButton.disabled = boardKey !== 'arduino';
      }
    });

    firmwareButton.addEventListener('click', () => {
      if (!compiledFirmware) return;
      const bytes = Uint8Array.from(atob(compiledFirmware), char => char.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }));
      const link = document.createElement('a');
      link.href = url; link.download = 'sketch.hex';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
});
