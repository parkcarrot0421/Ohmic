    /* --- 참고 데이터 --- */
    let FN_DOC = {
      pinMode: ['pinMode(핀, 모드)', '핀을 입력/출력으로'], digitalWrite: ['digitalWrite(핀, 값)', 'HIGH/LOW 내보내기'], digitalRead: ['digitalRead(핀)', '핀 값 읽기 (0/1)'],
      analogRead: ['analogRead(핀)', '0~1023 읽기'], analogWrite: ['analogWrite(핀, 값)', 'PWM 0~255 (~핀)'], delay: ['delay(ms)', 'ms 동안 쉬기'], delayMicroseconds: ['delayMicroseconds(µs)', 'µs 동안 쉬기'],
      millis: ['millis()', '시작 후 ms'], micros: ['micros()', '시작 후 µs'], tone: ['tone(핀, Hz)', '소리 내기'], noTone: ['noTone(핀)', '소리 끄기'], pulseIn: ['pulseIn(핀, 값)', '펄스 길이(µs)'],
      map: ['map(값, a, b, c, d)', '범위 바꾸기'], constrain: ['constrain(값, 최소, 최대)', '범위로 자르기'], min: ['min(a, b)', '작은 값'], max: ['max(a, b)', '큰 값'], abs: ['abs(x)', '절댓값'],
      pow: ['pow(x, y)', '거듭제곱'], sqrt: ['sqrt(x)', '제곱근'], random: ['random(최소, 최대)', '무작위 수'], attachInterrupt: ['attachInterrupt(핀, 함수, 모드)', '핀 변화 때 실행'],
      begin: ['Serial.begin(속도)', '시리얼 시작 (9600)'], print: ['Serial.print(값)', '시리얼 출력'], println: ['Serial.println(값)', '출력 + 줄바꿈'], Serial: ['Serial', '시리얼 통신'],
      setup: ['setup()', '한 번 실행'], loop: ['loop()', '계속 반복'],
      HIGH: ['HIGH', '켜짐 (1)'], LOW: ['LOW', '꺼짐 (0)'], INPUT: ['INPUT', '입력'], OUTPUT: ['OUTPUT', '출력'], INPUT_PULLUP: ['INPUT_PULLUP', '내부 풀업 입력'], LED_BUILTIN: ['LED_BUILTIN', '내장 LED (D13)'],
    };
    let SNIP = {
      pinMode: { t: 'pinMode(%p, OUTPUT);', k: 'dig' }, digitalWrite: { t: 'digitalWrite(%p, HIGH);', k: 'dig' }, digitalRead: { t: 'int v = digitalRead(%p);', k: 'dig' },
      analogRead: { t: 'int v = analogRead(%p);', k: 'ana' }, analogWrite: { t: 'analogWrite(%p, 128);', k: 'pwm' }, delay: { t: 'delay(%p);', ph: '500' },
      println: { t: 'Serial.println(%p);', ph: 'v' }, millis: { t: 'static unsigned long last = 0;\nif (millis() - last >= %p) {\n  last = millis();\n  \n}', ph: '1000' },
      if: { t: 'if (%p) {\n  \n}', ph: 'cond' }, for: { t: 'for (int i = 0; i < %p; i++) {\n  \n}', ph: '10' }, while: { t: 'while (%p) {\n  \n}', ph: 'cond' },
    };
    function suggestPin(kind) {
      const B = BOARDS[boardKey], pins = pinList().map(p => p.id);
      const p1 = kind === 'ana' ? pins.find(i => B.analog.includes(i)) : kind === 'pwm' ? pins.find(i => B.pwm.has(i)) : pins.find(i => B.digital.includes(i));
      return p1 ? nameFor(p1) : B.def[kind];
    }
    function snippetOf(key) {                                 // 줄마다 윗줄 들여쓰기를 맞추고, 바꿔 쓸 자리를 알려줌
      const sn = SNIP[key], ph = sn.k ? suggestPin(sn.k) : sn.ph;
      const v = ed.value, ls = v.lastIndexOf('\n', ed.selectionStart - 1) + 1, indent = v.slice(ls, ed.selectionStart).match(/^[ \t]*/)[0];
      const text = sn.t.replace('%p', ph).replace(/\n/g, '\n' + indent);
      return { text, sel: [sn.t.indexOf('%p'), sn.t.indexOf('%p') + ph.length] };
    }
    function insertSnippet(key, from) {
      if (from == null) placeCaret(key);
      const sn = snippetOf(key);
      ed.focus(); if (from != null) ed.setSelectionRange(from, ed.selectionStart);
      const start = ed.selectionStart; insertText(sn.text);
      ed.setSelectionRange(start + sn.sel[0], start + sn.sel[1]);
    }

    /* --- 오른쪽 패널: 탭 (Segmented Control) --- */
    const cxSeg = $('cxSeg'), cxHl = $('cxHl'), cxBtns = [...cxSeg.querySelectorAll('button')], cxPanes = ['pins', 'check', 'ref'].map(k => $('cx-' + k));
    const cxX = S(0, 300, 20);
    let cxIdx = 0, cxRaf = 0, cxLast = 0;
    function cxRender() {
      const b = cxBtns[cxIdx], sp = clamp(Math.abs(cxX.v) / 1400, 0, .22);
      cxHl.style.width = b.offsetWidth + 'px';
      cxHl.style.transform = `translateX(${cxX.x.toFixed(2)}px) scale(${(1 + sp).toFixed(4)},${(1 - sp * .5).toFixed(4)})`;
    }
    function cxTick(now) {
      const dt = Math.min((now - cxLast) / 1000, 1 / 30); cxLast = now;
      cxX.t = cxBtns[cxIdx].offsetLeft;
      for (let n = 0; n < 4; n++) step(cxX, dt / 4);
      cxRender();
      cxRaf = (Math.abs(cxX.x - cxX.t) > .01 || Math.abs(cxX.v) > .05) ? requestAnimationFrame(cxTick) : 0;
    }
    function cxTab(i, animate = true) {
      cxIdx = i;
      cxBtns.forEach((b, k) => { b.setAttribute('aria-selected', String(k === i)); b.tabIndex = k === i ? 0 : -1; });
      cxPanes.forEach((p, k) => { p.hidden = k !== i; });
      cxX.t = cxBtns[i].offsetLeft;
      if (!animate) { cxX.x = cxX.t; cxX.v = 0; }
      cxRender();
      if (!cxRaf) { cxLast = performance.now(); cxRaf = requestAnimationFrame(cxTick); }
      if (i === 0) { renderPins(); renderPrev(); } else if (i === 1) renderIssues(true); else renderRef(true);
    }
    cxBtns.forEach((b, i) => b.addEventListener('click', () => cxTab(i)));
    cxSeg.addEventListener('keydown', e => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const n = (cxIdx + (e.key === 'ArrowRight' ? 1 : -1) + 3) % 3; cxBtns[n].focus(); cxTab(n);
    });

    /* --- 핀 탭 --- */
    const cxRows = $('cxRows'), cxPow = $('cxPow'), cxLog = $('cxLog');
    let pinModes = {}, hot = null, simState = {}, simIn = {}, pinsKey = '';
    const modeOptions = id => (boardKey === 'arduino' && id[0] === 'A') ? ['AIN', 'OUT', 'IN'] : ['OUT', 'IN', 'UP'].concat(isPwm(id) ? ['PWM'] : []);
    function modeOf(id) {
      if (pinModes[id]) return pinModes[id];
      const md = an.modes.get(id);
      if (md) return md.mode === 'INPUT_PULLUP' ? 'UP' : md.mode === 'INPUT' ? 'IN' : 'OUT';
      if ((an.uses.get(id) || []).some(r => r.fn === 'analogWrite')) return 'PWM';
      return id[0] === 'A' ? 'AIN' : 'OUT';
    }
    function pinRows() {
      const rows = pinList().map(p => ({ id: p.id, cell: p.cell, photo: true }));
      an.uses.forEach((_, id) => { if (!rows.some(r => r.id === id)) rows.push({ id, photo: false }); });
      return rows.sort((a, b) => pinNum(a.id) - pinNum(b.id));
    }
    const getIn = id => simIn[id] != null ? simIn[id] : (modeOf(id) === 'UP' ? 1 : (id[0] === 'A' ? 512 : 0));
    function renderPins() {
      const rows = pinRows();
      pinsKey = rows.map(r => r.id + (r.photo ? '' : '*')).join();
      cxRows.textContent = '';
      rows.forEach((r, i) => {
        const li = document.createElement('li'); li.className = 'cx-row' + (r.photo ? '' : ' dim'); li.dataset.id = r.id;
        li.style.setProperty('--i', i); li.style.setProperty('--rc', roleColor(r.id));
        const dot = document.createElement('i'); dot.className = 'cx-dot';
        const nm = document.createElement('span'); nm.className = 'cx-name'; nm.textContent = r.id;
        if (r.cell) { const sm = document.createElement('small'); sm.textContent = r.cell.group + ' · ' + r.cell.x; nm.append(sm); }
        const ins = document.createElement('button'); ins.type = 'button'; ins.className = 'cx-ins'; ins.textContent = '＋'; ins.setAttribute('aria-label', r.id + ' 넣기');
        ins.addEventListener('click', () => { ed.focus(); insertText(nameFor(r.id)); });
        const md = document.createElement('div'); md.className = 'cx-modes';
        modeOptions(r.id).forEach(o => {
          const b = document.createElement('button'); b.type = 'button'; b.className = 'cx-m'; b.textContent = o; b.dataset.m = o;
          b.addEventListener('click', () => { pinModes[r.id] = o; savePinModes(); syncPins(); if (sim.on) rerunSim(); });
          md.append(b);
        });
        const inp = document.createElement('span'); inp.className = 'cx-inp'; md.append(inp);
        li.append(dot, nm, ins, md);
        li.addEventListener('mouseenter', () => { hot = r.id; li.classList.add('hot'); drawPrev(); });
        li.addEventListener('mouseleave', () => { hot = null; li.classList.remove('hot'); drawPrev(); });
        cxRows.append(li);
      });
      cxPow.textContent = '';
      powerList().forEach(p => { const c = document.createElement('span'); c.className = 'cx-pw'; c.style.setProperty('--rc', roleColor(p)); c.textContent = p; cxPow.append(c); });
      cxPow.hidden = !cxPow.children.length;
      syncPins();
    }
    function syncPins() {                                     // 줄을 다시 만들지 않고 모드·입력 표시만 갱신
      cxRows.querySelectorAll('.cx-row').forEach(li => {
        const id = li.dataset.id, mode = modeOf(id);
        li.querySelectorAll('.cx-m').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.m === mode)));
        const inp = li.querySelector('.cx-inp'), want = mode === 'AIN' ? 'range' : (mode === 'IN' || mode === 'UP') ? 'toggle' : '';
        if (inp.dataset.k !== want) {
          inp.textContent = ''; inp.dataset.k = want;
          if (want === 'range') {
            const r = document.createElement('input'); r.type = 'range'; r.min = 0; r.max = 1023; r.setAttribute('aria-label', id + ' 입력값');
            r.addEventListener('input', () => { simIn[id] = +r.value; if (sim.on) rerunSim(); }); inp.append(r);
          } else if (want === 'toggle') {
            const b = document.createElement('button'); b.type = 'button'; b.className = 'cx-t'; b.setAttribute('aria-label', id + ' 입력값');
            b.addEventListener('click', () => { simIn[id] = getIn(id) ? 0 : 1; syncPins(); if (sim.on) rerunSim(); }); inp.append(b);
          }
        }
        const c = inp.firstElementChild;
        if (want === 'range') c.value = getIn(id); else if (want === 'toggle') { c.textContent = getIn(id) ? 'H' : 'L'; c.setAttribute('aria-pressed', String(!!getIn(id))); }
      });
    }
    const savePinModes = () => { const pj = getProject(currentId); if (pj) { pj.pinModes = pinModes; save(); } };
    function updateDots() {
      cxRows.querySelectorAll('.cx-row').forEach(li => {
        const v = simState[li.dataset.id] || 0, d = li.firstElementChild;
        d.style.opacity = (.28 + .72 * v).toFixed(2); d.style.boxShadow = v > .05 ? `0 0 ${(5 + 9 * v).toFixed(1)}px var(--rc)` : '';
      });
    }
    $('cxFill').addEventListener('click', () => {
      if (LANG === 'py') { fillSetupPy(); return; }
      const rows = pinRows().filter(r => r.photo && modeOf(r.id) !== 'AIN');
      let code = ed.value;
      const m = /void\s+setup\s*\(\s*\)\s*\{/.exec(code);
      if (!m) { flash('setup() 없음'); return; }
      if (!rows.length) { flash('고른 핀 없음'); return; }
      snapshot('핀');
      const at = m.index + m[0].length, lines = [];
      rows.forEach(r => {
        const mode = modeOf(r.id), name = nameFor(r.id), pm = mode === 'IN' ? 'INPUT' : mode === 'UP' ? 'INPUT_PULLUP' : 'OUTPUT';
        const re = new RegExp('pinMode\\s*\\(\\s*' + escapeRe(name) + '\\s*,\\s*\\w+\\s*\\)');
        if (re.test(code)) code = code.replace(re, `pinMode(${name}, ${pm})`); else lines.push(`  pinMode(${name}, ${pm});`);
      });
      if (lines.length) code = code.slice(0, at) + '\n' + lines.join('\n') + code.slice(at);
      replaceAll(code); flash('채움');
    });

    /* --- 미니 회로 미리보기 --- */
    const prevImg = $('cxImg'), prevCv = $('cxCv'), prevEmpty = $('cxPrevEmpty');
    function renderPrev() {
      const th = currentRec && currentRec.thumb;
      prevEmpty.hidden = !!th;
      if (!th) { prevImg.removeAttribute('src'); prevCv.width = prevCv.height = 0; return; }
      if (prevImg.getAttribute('src') !== th) { prevImg.onload = drawPrev; prevImg.src = th; }
      else drawPrev();
    }
    function drawPrev() {
      const W = prevImg.naturalWidth, Hh = prevImg.naturalHeight; if (!W || !cv.width) return;
      prevCv.width = W; prevCv.height = Hh;
      const g = prevCv.getContext('2d'), k = W / cv.width;
      g.clearRect(0, 0, W, Hh);
      pinList().forEach(p => {
        if (!p.cell) return;
        const x = p.cell.px * k, y = p.cell.py * k, v = simState[p.id] || 0, rc = roleColor(p.id), r = Math.max(5, W * .022) * (hot === p.id ? 1.5 : 1);
        g.beginPath(); g.arc(x, y, r, 0, 6.283);
        if (v > 0.02) { g.shadowColor = rc; g.shadowBlur = 8 + 14 * v; g.globalAlpha = .35 + .65 * v; g.fillStyle = rc; g.fill(); g.globalAlpha = 1; g.shadowBlur = 0; }
        g.lineWidth = Math.max(2, W * .006); g.strokeStyle = rc; g.stroke();
        g.font = `bold ${Math.round(Math.max(9, W * .03))}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'bottom';
        g.lineWidth = 3; g.strokeStyle = '#000'; g.strokeText(p.id, x, y - r - 2); g.fillStyle = '#fff'; g.fillText(p.id, x, y - r - 2);
      });
    }
    function prevPinAt(e) {                                   // 미리보기에서 가장 가까운 핀 (object-fit: contain 계산)
      const r = prevCv.getBoundingClientRect(), W = prevCv.width, Hh = prevCv.height; if (!W) return null;
      const sc = Math.min(r.width / W, r.height / Hh), ox = (r.width - W * sc) / 2, oy = (r.height - Hh * sc) / 2, k = W / cv.width;
      let best = null, bd = 22;
      pinList().forEach(p => { if (!p.cell) return; const d = Math.hypot(ox + p.cell.px * k * sc - (e.clientX - r.left), oy + p.cell.py * k * sc - (e.clientY - r.top)); if (d < bd) { bd = d; best = p; } });
      return best;
    }
    prevCv.addEventListener('mousemove', e => { const p = prevPinAt(e); prevCv.style.cursor = p ? 'pointer' : ''; const id = p ? p.id : null; if (id !== hot) { hot = id; drawPrev(); } });
    prevCv.addEventListener('mouseleave', () => { hot = null; drawPrev(); });
    prevCv.addEventListener('click', e => {
      const p = prevPinAt(e); if (!p) return;
      const use = an.uses.get(p.id);
      if (use) jumpToLine(use[0].line); else flash(p.id + ' 안 씀');
    });

    /* --- 점검 탭 --- */
    const cxIssues = $('cxIssues'), cxBadge = $('cxBadge');
    let issuesKey = '';
    const IC = { err: '✕', warn: '!', info: 'i' };
    function renderIssues(force) {
      const key = JSON.stringify(an.issues);
      if (!force && key === issuesKey) return;
      issuesKey = key; cxIssues.textContent = '';
      if (!an.issues.length) {
        const li = document.createElement('li'); li.className = 'cx-ok'; li.style.setProperty('--i', 0);
        li.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'; li.append('이상 없음'); cxIssues.append(li); return;
      }
      an.issues.forEach((is, i) => {
        const li = document.createElement('li'); li.style.setProperty('--i', i);
        const b = document.createElement('button'); b.type = 'button'; b.className = 'cx-is ' + is.lv;
        const ic = document.createElement('i'); ic.textContent = IC[is.lv]; const tx = document.createElement('span'); tx.textContent = is.text;
        b.append(ic, tx);
        if (is.line) { const ln = document.createElement('small'); ln.textContent = is.line; b.append(ln); b.addEventListener('click', () => jumpToLine(is.line)); } else b.disabled = true;
        li.append(b); cxIssues.append(li);
      });
    }
    function renderBadge() {
      const n = an.issues.filter(i => i.lv !== 'info').length;
      cxBadge.hidden = !n; cxBadge.textContent = n; cxBadge.classList.toggle('warn', !an.issues.some(i => i.lv === 'err'));
    }
    function renderGutter() {
      const rank = { err: 0, warn: 1, info: 2 }, best = {};
      an.issues.forEach(is => { if (is.line && (!(is.line in best) || rank[is.lv] < rank[best[is.line]])) best[is.line] = is.lv; });
      gmarks.innerHTML = Object.entries(best).map(([ln, lv]) => `<i class="gm ${lv}" style="top:${14 + (ln - 1) * 21 + 6}px"></i>`).join('');
    }

    /* --- 참고 탭 --- */
    const cxPT = $('cxPinTable'), cxSn = $('cxSnips'), cxFns = $('cxFns'), cxQ = $('cxQ');
    const PIN_NOTE = {
      arduino: { D0: 'RX 시리얼', D1: 'TX 시리얼', D2: '인터럽트', D3: '인터럽트 · PWM', D13: '내장 LED', A4: 'SDA', A5: 'SCL' },
      stm32: { PA9: 'TX 시리얼', PA10: 'RX 시리얼', PB6: 'SCL', PB7: 'SDA', PC13: '내장 LED' },
      pi: { GPIO2: 'SDA', GPIO3: 'SCL', GPIO14: 'TX 시리얼', GPIO15: 'RX 시리얼', GPIO12: 'PWM', GPIO13: 'PWM', GPIO18: 'PWM', GPIO19: 'PWM' },
    };
    const pinText = id => boardKey === 'arduino' && id[0] === 'D' ? id.slice(1) : boardKey === 'pi' ? id.replace('GPIO', '') : id;   // 코드에 넣을 글자
    function renderRef(force) {
      if (force || !cxPT.children.length) {
        cxPT.textContent = '';
        const B = BOARDS[boardKey], notes = PIN_NOTE[boardKey], ids = [...new Set([...B.digital, ...B.analog])];
        cxPT.classList.toggle('wide', boardKey === 'pi');
        ids.forEach((id, i) => {
          const b = document.createElement('button'); b.type = 'button'; b.className = 'cx-pt'; b.dataset.id = id; b.style.setProperty('--i', i);
          b.textContent = id + (B.pwm.has(id) ? '~' : '');
          b.title = notes[id] || ''; b.setAttribute('aria-label', id + (notes[id] ? ' ' + notes[id] : ''));
          b.addEventListener('click', () => { if (!edTouched && ed.selectionStart === ed.selectionEnd) { flash('코드에서 넣을 곳을 먼저 눌러 주세요'); return; } ed.focus(); insertText(pinText(id)); });
          cxPT.append(b);
        });
        cxSn.textContent = '';
        Object.keys(SNIP).forEach((k, i) => {
          const b = document.createElement('button'); b.type = 'button'; b.className = 'cx-sn'; b.textContent = k; b.style.setProperty('--i', i + 20);
          b.addEventListener('click', () => insertSnippet(k)); cxSn.append(b);
        });
        renderFns();
      }
      syncRef();
    }
    function syncRef() {
      const photo = new Set(pinList().map(p => p.id));
      cxPT.querySelectorAll('.cx-pt').forEach(b => { b.classList.toggle('used', an.uses.has(b.dataset.id)); b.classList.toggle('photo', photo.has(b.dataset.id)); });
    }
    function renderFns() {
      const q = cxQ.value.trim().toLowerCase(); cxFns.textContent = '';
      Object.entries(FN_DOC).filter(([k, v]) => !q || k.toLowerCase().includes(q) || v[1].includes(q)).slice(0, 12).forEach(([k, v], i) => {
        const li = document.createElement('li'); li.style.setProperty('--i', i + 24);
        const b = document.createElement('button'); b.type = 'button'; b.className = 'cx-fn';
        const nm = document.createElement('b'); nm.textContent = v[0]; const ds = document.createElement('small'); ds.textContent = v[1]; b.append(nm, ds);
        b.addEventListener('click', () => { if (SNIP[k]) insertSnippet(k); else { placeCaret(k); ed.focus(); insertText(/^[a-z]/.test(k) ? k + '()' : k); if (/^[a-z]/.test(k) && !['millis', 'micros'].includes(k)) ed.setSelectionRange(ed.selectionStart - 1, ed.selectionStart - 1); } });
        li.append(b); cxFns.append(li);
      });
    }
    cxQ.addEventListener('input', renderFns);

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

