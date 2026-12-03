part(() => {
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
});
