    /* --- 보드: Arduino / STM32 (둘 다 C++ 스케치) / Raspberry Pi (Python) --- */
    const PY_KW = new Set('import from as def class return if elif else for while in not and or is try except finally with pass break continue lambda global raise yield print'.split(' '));
    const PY_CONST = new Set(['None', 'True', 'False', 'GPIO', 'BCM', 'BOARD', 'OUT', 'IN', 'HIGH', 'LOW', 'PUD_UP', 'PUD_DOWN', 'RISING', 'FALLING', 'BOTH']);
    const PY_FN = new Set('setmode setwarnings setup output input cleanup PWM start stop ChangeDutyCycle ChangeFrequency add_event_detect wait_for_edge sleep range len int float str'.split(' '));
    const PY_TOKEN = /(#[^\n]*)|("""[\s\S]*?(?:"""|$)|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?)|(\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_]\w*\b)/g;
    function paintPy(text) {
      let out = '', last = 0, m; PY_TOKEN.lastIndex = 0;
      while ((m = PY_TOKEN.exec(text))) {
        out += esc(text.slice(last, m.index)); last = PY_TOKEN.lastIndex;
        const t = m[0], cls = m[1] ? 'c' : m[2] ? 's' : m[3] ? 'n' : PY_KW.has(t) ? 'k' : PY_CONST.has(t) ? 'x' : PY_FN.has(t) ? 'f' : '';
        out += cls ? `<span class="tk-${cls}">${esc(t)}</span>` : esc(t);
      }
      return out + esc(text.slice(last)) + '\n';
    }
    function stripPy(src) {
      let out = '', i = 0; const n = src.length;
      while (i < n) {
        const c = src[i];
        if (c === '#') { while (i < n && src[i] !== '\n') { out += ' '; i++; } }
        else if (c === '"' || c === "'") { out += c; i++; while (i < n && src[i] !== c && src[i] !== '\n') { out += ' '; i++; } if (src[i] === c) { out += c; i++; } }
        else { out += c; i++; }
      }
      return out;
    }
    function analyzePy(code) {
      const clean = stripPy(code), lines = clean.split('\n'), lineAt = idx => clean.slice(0, idx).split('\n').length;
      const consts = {}; clean.replace(/^\s*([A-Za-z_]\w*)\s*=\s*(\d+)\s*$/gm, (_, n, v) => { consts[n] = 'GPIO' + v; return _; });
      const resolve = tok => /^\d+$/.test(tok) ? (BOARDS.pi.digital.includes('GPIO' + tok) ? 'GPIO' + tok : null) : (consts[tok] && BOARDS.pi.digital.includes(consts[tok]) ? consts[tok] : null);
      const uses = new Map(), modes = new Map(), issues = [];
      const re = /\bGPIO\.(setup|output|input|PWM)\s*\(\s*([A-Za-z_]\w*|\d+)\s*([^)]*)\)/g; let m;
      while ((m = re.exec(clean))) {
        const id = resolve(m[2]); if (!id) continue;
        const line = lineAt(m.index);
        if (!uses.has(id)) uses.set(id, []);
        uses.get(id).push({ line, fn: m[1] });
        if (m[1] === 'setup') modes.set(id, { mode: /GPIO\.OUT/.test(m[3]) ? 'OUTPUT' : /PUD_UP/.test(m[3]) ? 'INPUT_PULLUP' : 'INPUT', line });
      }
      const stack = [], pairs = { ')': '(', ']': '[', '}': '{' }; let bad = 0, badLine = 0;
      lines.forEach((ln, i) => { for (const ch of ln) { if ('([{'.includes(ch)) stack.push([ch, i + 1]); else if (pairs[ch]) { const t = stack.pop(); if (!t || t[0] !== pairs[ch]) { bad++; badLine = badLine || i + 1; } } } });
      if (bad || stack.length) issues.push({ lv: 'err', line: badLine || stack[stack.length - 1][1], text: '괄호 짝 안 맞음' });
      const usesGpio = /\bGPIO\./.test(clean);
      if (usesGpio && !/\bimport\s+RPi\.GPIO\b|\bfrom\s+RPi\s+import\s+GPIO\b/.test(clean)) issues.push({ lv: 'err', line: 1, text: 'RPi.GPIO import 없음' });
      if (usesGpio && !/\bGPIO\.setmode\s*\(/.test(clean)) issues.push({ lv: 'warn', line: 1, text: 'GPIO.setmode 없음' });
      uses.forEach((rec, id) => {
        const first = rec[0].line, md = modes.get(id), w = rec.find(r => r.fn === 'output'), r2 = rec.find(r => r.fn === 'input');
        if (!md && (w || r2)) issues.push({ lv: 'warn', line: first, text: id + ' setup 없음' });
        if (md && w && md.mode !== 'OUTPUT') issues.push({ lv: 'warn', line: w.line, text: id + ' 입력인데 쓰기' });
        if (md && r2 && md.mode === 'OUTPUT') issues.push({ lv: 'warn', line: r2.line, text: id + ' 출력인데 읽기' });
      });
      if (usesGpio && !/\bGPIO\.cleanup\s*\(/.test(clean)) issues.push({ lv: 'info', line: 0, text: 'cleanup 없음' });
      const photo = pinList().map(p => p.id);
      if (photo.length) {
        uses.forEach((rec, id) => { if (!photo.includes(id)) issues.push({ lv: 'info', line: rec[0].line, text: id + ' 사진에 없음' }); });
        photo.forEach(id => { if (!uses.has(id)) issues.push({ lv: 'info', line: 0, text: id + ' 안 씀' }); });
      }
      const rank = { err: 0, warn: 1, info: 2 };
      issues.sort((a, b) => rank[a.lv] - rank[b.lv] || a.line - b.line);
      return { uses, modes, issues, consts };
    }
    function fillSetupPy() {                                  // GPIO.setup 줄 넣기 / 모드 바꾸기
      const rows = pinRows().filter(r => r.photo);
      if (!rows.length) { flash('고른 핀 없음'); return; }
      snapshot('핀');
      let code = ed.value; const lines = [];
      rows.forEach(r => {
        const mode = modeOf(r.id), name = nameFor(r.id), arg = mode === 'IN' ? 'GPIO.IN' : mode === 'UP' ? 'GPIO.IN, pull_up_down=GPIO.PUD_UP' : 'GPIO.OUT';
        const re = new RegExp('GPIO\\.setup\\s*\\(\\s*' + escapeRe(name) + '\\s*,[^)]*\\)');
        if (re.test(code)) code = code.replace(re, `GPIO.setup(${name}, ${arg})`); else lines.push(`GPIO.setup(${name}, ${arg})`);
      });
      if (lines.length) { const mm = /GPIO\.setmode\s*\([^)]*\)[^\n]*\n/.exec(code), at = mm ? mm.index + mm[0].length : 0; code = code.slice(0, at) + lines.join('\n') + '\n' + code.slice(at); }
      replaceAll(code); flash('채움');
    }
    const STM_TPL = [
      { id: 'blink', label: 'LED 깜빡이기', info: ['PC13 내장 LED', '기초'], code: `// LED 깜빡이기: Blue Pill 내장 LED(PC13)가 깜빡여요. (LOW일 때 켜짐)\nvoid setup() {\n  pinMode(PC13, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(PC13, LOW);\n  delay(500);\n  digitalWrite(PC13, HIGH);\n  delay(500);\n}\n` },
      { id: 'button', label: '버튼으로 LED 켜기', info: ['PA0 입력 · PC13', '입력'], code: `// 버튼으로 LED 켜기: PA0의 버튼을 누르면 PC13 LED가 켜져요.\nconst int BUTTON_PIN = PA0;\nconst int LED_PIN = PC13;\n\nvoid setup() {\n  pinMode(BUTTON_PIN, INPUT_PULLUP);\n  pinMode(LED_PIN, OUTPUT);\n}\n\nvoid loop() {\n  bool pressed = digitalRead(BUTTON_PIN) == LOW;\n  digitalWrite(LED_PIN, pressed ? LOW : HIGH);\n}\n` },
      { id: 'fade', label: '밝기 서서히 바꾸기 (PWM)', info: ['PA8 · analogWrite', 'PWM'], code: `// 밝기 조절: PA8(PWM)의 LED가 서서히 밝아졌다 어두워져요.\nconst int LED_PIN = PA8;\n\nvoid setup() {\n  pinMode(LED_PIN, OUTPUT);\n}\n\nvoid loop() {\n  for (int level = 0; level <= 255; level += 5) {\n    analogWrite(LED_PIN, level);\n    delay(20);\n  }\n  for (int level = 255; level >= 0; level -= 5) {\n    analogWrite(LED_PIN, level);\n    delay(20);\n  }\n}\n` },
      { id: 'analog', label: '아날로그 값 읽기', info: ['PA0 · 시리얼', '아날로그'], code: `// 아날로그 값 읽기: PA0의 값(0 ~ 4095)을 시리얼 모니터에 출력해요.\nconst int SENSOR_PIN = PA0;\n\nvoid setup() {\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  int value = analogRead(SENSOR_PIN);\n  Serial.println(value);\n  delay(200);\n}\n` },
      { id: 'empty', label: '빈 스케치', info: ['setup / loop만', '기본'], code: `void setup() {\n  // 한 번만 실행돼요\n}\n\nvoid loop() {\n  // 계속 반복돼요\n}\n` },
    ];
    const PI_TPL = [
      { id: 'blink', label: 'LED 깜빡이기', info: ['GPIO17 출력', '기초'], code: `# LED 깜빡이기: GPIO17의 LED가 0.5초 간격으로 깜빡여요.\nimport RPi.GPIO as GPIO\nimport time\n\nLED = 17\n\nGPIO.setmode(GPIO.BCM)\nGPIO.setup(LED, GPIO.OUT)\n\ntry:\n    while True:\n        GPIO.output(LED, GPIO.HIGH)\n        time.sleep(0.5)\n        GPIO.output(LED, GPIO.LOW)\n        time.sleep(0.5)\nexcept KeyboardInterrupt:\n    pass\nfinally:\n    GPIO.cleanup()\n` },
      { id: 'button', label: '버튼으로 LED 켜기', info: ['GPIO27 입력 · 17', '입력'], code: `# 버튼으로 LED 켜기: GPIO27의 버튼을 누르면 GPIO17 LED가 켜져요.\nimport RPi.GPIO as GPIO\nimport time\n\nBUTTON = 27\nLED = 17\n\nGPIO.setmode(GPIO.BCM)\nGPIO.setup(BUTTON, GPIO.IN, pull_up_down=GPIO.PUD_UP)\nGPIO.setup(LED, GPIO.OUT)\n\ntry:\n    while True:\n        pressed = GPIO.input(BUTTON) == GPIO.LOW\n        GPIO.output(LED, GPIO.HIGH if pressed else GPIO.LOW)\n        time.sleep(0.01)\nexcept KeyboardInterrupt:\n    pass\nfinally:\n    GPIO.cleanup()\n` },
      { id: 'fade', label: '밝기 서서히 바꾸기 (PWM)', info: ['GPIO18 · PWM', 'PWM'], code: `# 밝기 조절: GPIO18(PWM)의 LED가 서서히 밝아졌다 어두워져요.\nimport RPi.GPIO as GPIO\nimport time\n\nLED = 18\n\nGPIO.setmode(GPIO.BCM)\nGPIO.setup(LED, GPIO.OUT)\npwm = GPIO.PWM(LED, 1000)\npwm.start(0)\n\ntry:\n    while True:\n        for duty in range(0, 101, 5):\n            pwm.ChangeDutyCycle(duty)\n            time.sleep(0.02)\n        for duty in range(100, -1, -5):\n            pwm.ChangeDutyCycle(duty)\n            time.sleep(0.02)\nexcept KeyboardInterrupt:\n    pass\nfinally:\n    pwm.stop()\n    GPIO.cleanup()\n` },
      { id: 'empty', label: '빈 스크립트', info: ['setmode · cleanup만', '기본'], code: `import RPi.GPIO as GPIO\nimport time\n\nGPIO.setmode(GPIO.BCM)\n\ntry:\n    while True:\n        time.sleep(1)\nexcept KeyboardInterrupt:\n    pass\nfinally:\n    GPIO.cleanup()\n` },
    ];
    const PY_SNIP = {
      setup: { t: 'GPIO.setup(%p, GPIO.OUT)', k: 'dig' }, output: { t: 'GPIO.output(%p, GPIO.HIGH)', k: 'dig' }, input: { t: 'value = GPIO.input(%p)', k: 'dig' },
      pwm: { t: 'pwm = GPIO.PWM(%p, 1000)\npwm.start(50)', k: 'pwm' }, sleep: { t: 'time.sleep(%p)', ph: '0.5' }, print: { t: 'print(%p)', ph: 'value' },
      if: { t: 'if %p:\n    pass', ph: 'cond' }, for: { t: 'for i in range(%p):\n    pass', ph: '10' }, while: { t: 'while %p:\n    pass', ph: 'True' },
    };
    const PY_DOC = {
      setmode: ['GPIO.setmode(GPIO.BCM)', '핀 번호 방식 (BCM)'], setup: ['GPIO.setup(핀, 모드)', 'GPIO.OUT / GPIO.IN'], output: ['GPIO.output(핀, 값)', 'HIGH/LOW 내보내기'], input: ['GPIO.input(핀)', '핀 값 읽기'],
      cleanup: ['GPIO.cleanup()', '핀 상태 되돌리기'], PWM: ['GPIO.PWM(핀, Hz)', 'PWM 만들기'], start: ['pwm.start(듀티)', 'PWM 시작 (0~100)'], stop: ['pwm.stop()', 'PWM 멈춤'],
      ChangeDutyCycle: ['pwm.ChangeDutyCycle(듀티)', '밝기/세기 바꾸기'], sleep: ['time.sleep(초)', '초 동안 쉬기'], range: ['range(시작, 끝, 간격)', '숫자 범위'],
      HIGH: ['GPIO.HIGH', '켜짐 (1)'], LOW: ['GPIO.LOW', '꺼짐 (0)'], OUT: ['GPIO.OUT', '출력'], IN: ['GPIO.IN', '입력'], PUD_UP: ['GPIO.PUD_UP', '내부 풀업'], BCM: ['GPIO.BCM', 'GPIO 번호 방식'],
    };
    const BOARD_CODE = {
      arduino: { tpl: CODE_TPL, parts: PART_TPL, snip: SNIP, doc: FN_DOC },
      stm32: { tpl: STM_TPL, parts: [], snip: SNIP, doc: Object.assign({}, FN_DOC, { PC13: ['PC13', 'Blue Pill 내장 LED (LOW=켜짐)'], INPUT_PULLUP: ['INPUT_PULLUP', '내부 풀업 입력'] }) },
      pi: { tpl: PI_TPL, parts: [], snip: PY_SNIP, doc: PY_DOC },
    };
    function setBoard(key) {
      boardKey = key; const B = BOARDS[key], BC = BOARD_CODE[key];
      LANG = B.lang; INDENT = LANG === 'py' ? '    ' : '  '; COMMENT = LANG === 'py' ? '#' : '//'; EXT = B.ext;
      CODE_TPL = BC.tpl; BLANK = CODE_TPL.find(t => t.id === 'empty'); PART_TPL = BC.parts; TPL_ALL = CODE_TPL.concat(PART_TPL); SNIP = BC.snip; FN_DOC = BC.doc;
      $('codeFile').textContent = B.file; $('codeDl').textContent = '.' + EXT;
      $('codeRun').disabled = LANG === 'py'; $('codeRun').title = LANG === 'py' ? 'Python은 실행 미지원' : '';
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

    /* --- 자동 기록: 2분 이상 지난 뒤 저장할 때 이전 버전을 남김 --- */
    const autoSnap = (pj, text) => { const h = pj.codeHistory || []; if (pj.code != null && pj.code !== text && pj.code.trim() && Date.now() - ((h[0] && h[0].t) || 0) > 120000) pushSnap(pj, pj.code, '자동'); };
    const codeCopyFx = copyFx($('codeCopy'));
    $('codeCopy').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(ed.value); codeCopyFx(1); } catch { codeCopyFx(2); }
    });
    $('codeDl').addEventListener('click', () => {
      const pj = getProject(currentId), name = ((pj && pj.name) || 'sketch').replace(/[\\/:*?"<>|]+/g, '_').trim() || 'sketch';
      const url = URL.createObjectURL(new Blob([ed.value], { type: 'text/plain;charset=utf-8' }));
      const a = document.createElement('a'); a.href = url; a.download = name + '.' + EXT;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      flash(name + '.' + EXT + ' 저장');
    });
    window.addEventListener('pagehide', flushCode);
    document.addEventListener('visibilitychange', () => { if (document.hidden) flushCode(); });

    /* 프로젝트 화면 그리기 (프로젝트가 바뀔 때만 작업 영역을 비움) */
    renderProjectView = p => {
      const team = p.kind === 'team';
      $('pjKind').textContent = KINDS[p.kind].label; $('pjDate').textContent = fmtDate(p.createdAt) + ' 생성';
      $('pjTeam').hidden = !team;
      if (currentId !== p.id) {
        currentId = p.id; currentRec = null; lastCount = 0; $('histCount').textContent = '0';
        const back = savedTab(p.id);
        resetWork(); setTab('work'); boardLoad(p); codeLoad(p);
        $('pjDesc').value = p.desc || ''; $('pjMemo').value = p.memo || '';
        renderHistory(); restoreLast(p);
        if (back) setTab(back);
      }
      updateStats();
    };
  })();

