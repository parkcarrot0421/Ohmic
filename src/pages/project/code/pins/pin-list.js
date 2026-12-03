part(() => {
    /* ========== 코드 도우미: 핀 · 점검 · 참고 / 자동완성 / 찾기 / 기록 / 실행 ========== */
    const PWM_PINS = new Set([3, 5, 6, 9, 10, 11]);
    const isPwm = id => BOARDS[boardKey].pwm.has(id);
    const pinId = v => {
      v = String(v).trim(); const B = BOARDS[boardKey];
      if (boardKey === 'arduino') {
        if (/^A[0-5]$/.test(v)) return v;
        if (/^\d+$/.test(v)) { const n = +v; return n <= 13 ? 'D' + n : n <= 19 ? 'A' + (n - 14) : null; }
        return v === 'LED_BUILTIN' ? 'D13' : null;
      }
      if (boardKey === 'pi') return /^\d+$/.test(v) && B.digital.includes('GPIO' + v) ? 'GPIO' + v : (B.digital.includes(v) ? v : null);
      return v === 'LED_BUILTIN' ? 'PC13' : (B.digital.includes(v) ? v : null);
    };
    const pinNum = id => { if (boardKey === 'arduino') return id[0] === 'D' ? +id.slice(1) : 14 + +id.slice(1); const i = BOARDS[boardKey].digital.indexOf(id); return i < 0 ? 999 : i; };
    const idOfNum = n => boardKey === 'arduino' ? (n <= 13 ? 'D' + n : 'A' + (n - 14)) : (BOARDS[boardKey].digital[n] || '?');
    let LANG = 'cpp', INDENT = '  ', COMMENT = '//', EXT = 'ino';
    const escapeRe = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    FUNCS.add('setup'); FUNCS.add('loop');

    // 글자 위치는 그대로 두고 주석·문자열 내용만 공백으로 지움 (줄 번호 유지)
    function stripCode(src) {
      let out = '', i = 0; const n = src.length;
      while (i < n) {
        const c = src[i], d = src[i + 1];
        if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') { out += ' '; i++; } }
        else if (c === '/' && d === '*') {
          out += '  '; i += 2;
          while (i < n && !(src[i] === '*' && src[i + 1] === '/')) { out += src[i] === '\n' ? '\n' : ' '; i++; }
          if (i < n) { out += '  '; i += 2; }
        } else if (c === '"' || c === "'") {
          out += c; i++;
          while (i < n && src[i] !== c && src[i] !== '\n') { if (src[i] === '\\') { out += ' '; i++; } out += ' '; i++; }
          if (src[i] === c) { out += c; i++; }
        } else { out += c; i++; }
      }
      return out;
    }
    function removeComments(src) {                           // 주석만 지우고 문자열은 그대로
      let out = '', i = 0; const n = src.length;
      while (i < n) {
        const c = src[i], d = src[i + 1];
        if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') i++; }
        else if (c === '/' && d === '*') { i += 2; while (i < n && !(src[i] === '*' && src[i + 1] === '/')) { if (src[i] === '\n') out += '\n'; i++; } i += 2; }
        else if (c === '"' || c === "'") {
          let j = i + 1; while (j < n && src[j] !== c && src[j] !== '\n') { if (src[j] === '\\') j++; j++; }
          out += src.slice(i, j + 1); i = j + 1;
        } else { out += c; i++; }
      }
      return out;
    }

    /* --- 사진에서 고른 핀 --- */
    function pinList() {
      const seen = new Set(), out = [];
      roles.forEach((role, key) => {
        if (isPower(role) || seen.has(role)) return;
        seen.add(role);
        out.push({ id: role, key, cell: cells.find(c => c.x + ',' + c.y === key) || null });
      });
      return out.sort((a, b) => pinNum(a.id) - pinNum(b.id));
    }
    const powerList = () => [...new Set([...roles.values()].filter(isPower))].sort();
    const nameFor = id => {                                   // PIN_D3 상수가 코드에 있으면 그 이름, 없으면 숫자
      const n = 'PIN_' + id;
      return new RegExp('\\b' + n + '\\b').test(ed.value) ? n : (boardKey === 'arduino' ? (id[0] === 'D' ? String(+id.slice(1)) : id) : boardKey === 'pi' ? id.slice(4) : id);
    };

});
