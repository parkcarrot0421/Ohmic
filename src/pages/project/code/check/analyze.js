part(() => {
    /* --- 코드 분석 --- */
    let an = { uses: new Map(), modes: new Map(), issues: [], consts: {} };
    function analyze(code) { return LANG === 'py' ? analyzePy(code) : analyzeCpp(code); }
    function analyzeCpp(code) {
      const clean = stripCode(code), lines = clean.split('\n');
      const lineAt = idx => clean.slice(0, idx).split('\n').length;
      const consts = {};
      clean.replace(/#define\s+(\w+)\s+(\w+)/g, (_, n, v) => { consts[n] = v; return _; });
      clean.replace(/\b(?:const\s+)?(?:int|byte|uint8_t|long|unsigned\s+int)\s+(\w+)\s*=\s*(A?\d+)\s*[;,]/g, (_, n, v) => { consts[n] = v; return _; });
      const resolve = tok => { let v = tok, g = 0; while (consts[v] != null && g++ < 3) v = consts[v]; return pinId(v); };
      const uses = new Map(), modes = new Map(), issues = [];
      const re = /\b(pinMode|digitalWrite|digitalRead|analogWrite|analogRead|tone|noTone|pulseIn)\s*\(\s*([A-Za-z_]\w*|\d+)\s*(?:,\s*([A-Za-z_]\w*))?/g;
      let m;
      while ((m = re.exec(clean))) {
        const id = resolve(m[2]); if (!id) continue;
        const line = lineAt(m.index);
        if (!uses.has(id)) uses.set(id, []);
        uses.get(id).push({ line, fn: m[1] });
        if (m[1] === 'pinMode' && m[3]) modes.set(id, { mode: m[3], line });
      }
      // 문법
      const stack = [], pairs = { ')': '(', ']': '[', '}': '{' }; let bad = 0, badLine = 0;
      lines.forEach((ln, i) => {
        for (const ch of ln) {
          if ('([{'.includes(ch)) stack.push([ch, i + 1]);
          else if (pairs[ch]) { const t = stack.pop(); if (!t || t[0] !== pairs[ch]) { bad++; badLine = badLine || i + 1; } }
        }
      });
      if (bad || stack.length) issues.push({ lv: 'err', line: badLine || stack[stack.length - 1][1], text: '괄호 짝 안 맞음' });
      if (!/\bvoid\s+setup\s*\(/.test(clean)) issues.push({ lv: 'err', line: 1, text: 'setup() 없음' });
      if (!/\bvoid\s+loop\s*\(/.test(clean)) issues.push({ lv: 'err', line: 1, text: 'loop() 없음' });
      lines.forEach((ln, i) => {
        if (/^(pinMode|digitalWrite|analogWrite|delay|delayMicroseconds|tone|noTone|Serial\.\w+)\s*\(.*\)$/.test(ln.trim())) issues.push({ lv: 'err', line: i + 1, text: '; 빠짐' });
      });
      // 핀
      const serial = /\bSerial\s*\.\s*begin\b/.test(clean);
      uses.forEach((rec, id) => {
        const first = rec[0].line;
        const aw = rec.find(r => r.fn === 'analogWrite');
        if (aw && !isPwm(id) && (boardKey !== 'arduino' || id[0] === 'D')) issues.push({ lv: 'err', line: aw.line, text: id + ' PWM 아님' });
        if (serial && (id === 'D0' || id === 'D1')) issues.push({ lv: 'warn', line: first, text: id + ' 시리얼 충돌' });
        const dig = rec.find(r => r.fn === 'digitalWrite' || r.fn === 'digitalRead');
        if (dig && !modes.has(id) && (boardKey !== 'arduino' || id[0] === 'D')) issues.push({ lv: 'warn', line: dig.line, text: id + ' pinMode 없음' });
        const md = modes.get(id);
        if (md) {
          const w = rec.find(r => r.fn === 'digitalWrite'), r2 = rec.find(r => r.fn === 'digitalRead');
          if (w && md.mode !== 'OUTPUT') issues.push({ lv: 'warn', line: w.line, text: id + ' ' + md.mode + '인데 쓰기' });
          if (r2 && md.mode === 'OUTPUT') issues.push({ lv: 'warn', line: r2.line, text: id + ' OUTPUT인데 읽기' });
        }
      });
      // 사진 ↔ 코드
      const photo = pinList().map(p => p.id);
      if (photo.length) {
        uses.forEach((rec, id) => { if (!photo.includes(id)) issues.push({ lv: 'info', line: rec[0].line, text: id + ' 사진에 없음' }); });
        photo.forEach(id => { if (!uses.has(id)) issues.push({ lv: 'info', line: 0, text: id + ' 안 씀' }); });
        if (cells.length && !resistor && [...uses.values()].some(r => r.some(x => x.fn === 'digitalWrite' || x.fn === 'analogWrite'))) issues.push({ lv: 'info', line: 0, text: '저항 없음?' });
      }
      const rank = { err: 0, warn: 1, info: 2 };
      issues.sort((a, b) => rank[a.lv] - rank[b.lv] || a.line - b.line);
      return { uses, modes, issues, consts };
    }

});
