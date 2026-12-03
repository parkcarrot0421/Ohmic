part(() => {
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

});
