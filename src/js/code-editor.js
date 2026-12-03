    /* --- 코드 탭: 아두이노 스케치를 쓰고 저장하는 기본 편집기 --- */
    let CODE_TPL = [
      { id: 'blink', label: 'LED 깜빡이기', code: `// LED 깜빡이기: 13번 핀의 LED가 0.5초 간격으로 켜졌다 꺼져요.
const int LED_PIN = 13;

void setup() {
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  digitalWrite(LED_PIN, HIGH);
  delay(500);
  digitalWrite(LED_PIN, LOW);
  delay(500);
}
` },
      { id: 'button', label: '버튼으로 LED 켜기', code: `// 버튼으로 LED 켜기: 2번 핀의 버튼을 누르면 13번 핀의 LED가 켜져요.
const int BUTTON_PIN = 2;
const int LED_PIN = 13;

void setup() {
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  bool pressed = digitalRead(BUTTON_PIN) == LOW;
  digitalWrite(LED_PIN, pressed ? HIGH : LOW);
}
` },
      { id: 'fade', label: '밝기 서서히 바꾸기 (PWM)', code: `// 밝기 조절: 9번 핀(PWM)의 LED가 서서히 밝아졌다 어두워져요.
const int LED_PIN = 9;

void setup() {
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  for (int level = 0; level <= 255; level += 5) {
    analogWrite(LED_PIN, level);
    delay(20);
  }
  for (int level = 255; level >= 0; level -= 5) {
    analogWrite(LED_PIN, level);
    delay(20);
  }
}
` },
      { id: 'analog', label: '아날로그 값 읽기', code: `// 아날로그 값 읽기: A0 핀의 값(0 ~ 1023)을 시리얼 모니터에 출력해요.
const int SENSOR_PIN = A0;

void setup() {
  Serial.begin(9600);
}

void loop() {
  int value = analogRead(SENSOR_PIN);
  Serial.println(value);
  delay(200);
}
` },
      { id: 'empty', label: '빈 스케치', code: `void setup() {
  // 한 번만 실행돼요
}

void loop() {
  // 계속 반복돼요
}
` },
    ];
    let BLANK = CODE_TPL.find(t => t.id === 'empty');
    const TPL_INFO = { blink: ['D13 출력 · delay', '기초'], button: ['D2 입력 · D13 출력', '입력'], fade: ['D9 · analogWrite', 'PWM'], analog: ['A0 · 시리얼 출력', '아날로그'], empty: ['setup / loop만', '기본'] };

    const ed = $('codeEd'), hlCode = $('codeHl'), nums = $('codeNums');
    const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const TYPES = new Set('void int long float double char bool boolean byte word short unsigned signed String size_t uint8_t uint16_t uint32_t int8_t int16_t int32_t'.split(' '));
    const KEYWORDS = new Set('const static volatile if else for while do switch case break continue return struct class enum new delete this default true false'.split(' '));
    const FUNCS = new Set('pinMode digitalWrite digitalRead analogRead analogWrite analogReference delay delayMicroseconds millis micros tone noTone pulseIn shiftOut shiftIn attachInterrupt detachInterrupt map constrain min max abs pow sqrt sin cos tan random randomSeed begin end print println write read available'.split(' '));
    const CONSTS = /^(?:HIGH|LOW|INPUT|OUTPUT|INPUT_PULLUP|LED_BUILTIN|PI|NULL|A[0-7])$/;
    const TOKEN = /(\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|("(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?)|(#[A-Za-z_]+)|(\b(?:0x[0-9A-Fa-f]+|\d+(?:\.\d+)?)[uUlLfF]*\b)|(\b[A-Za-z_]\w*\b)/g;
    function paint(text) {                                 // 글자 종류별로 색을 입힌 HTML
      let out = '', last = 0, m; TOKEN.lastIndex = 0;
      while ((m = TOKEN.exec(text))) {
        out += esc(text.slice(last, m.index)); last = TOKEN.lastIndex;
        const t = m[0];
        const cls = m[1] ? 'c' : m[2] ? 's' : m[3] ? 'p' : m[4] ? 'n' : TYPES.has(t) ? 't' : KEYWORDS.has(t) ? 'k' : CONSTS.test(t) ? 'x' : FUNCS.has(t) ? 'f' : '';
        out += cls ? `<span class="tk-${cls}">${esc(t)}</span>` : esc(t);
      }
      return out + esc(text.slice(last)) + '\n';
    }
    let lineCount = 0, pending = null, codeTimer = 0, stateTimer2 = 0, escaped = false;
    const syncScroll = () => {
      hlCode.style.transform = `translate(${-ed.scrollLeft}px,${-ed.scrollTop}px)`;
      nums.style.transform = `translateY(${-ed.scrollTop}px)`;
      gmarks.style.transform = `translateY(${-ed.scrollTop}px)`;
      mk.style.transform = `translate(${-ed.scrollLeft}px,${-ed.scrollTop}px)`;
    };
    function codePos() {
      const pos = ed.selectionStart, before = ed.value.slice(0, pos);
      $('codePos').textContent = `줄 ${before.split('\n').length}, 열 ${pos - before.lastIndexOf('\n')}`;
      $('codeCount').textContent = ed.value.length.toLocaleString('ko-KR') + '자';
    }
    function codeRender() {
      hlCode.innerHTML = (LANG === 'py' ? paintPy : paint)(ed.value);
      const n = ed.value.split('\n').length;
      if (n !== lineCount) { lineCount = n; nums.textContent = Array.from({ length: n }, (_, i) => i + 1).join('\n'); }
      renderMarks(); syncScroll(); codePos();
    }
    const setCodeState = t => { $('codeState').textContent = t; };
    const SAY = { 'setup() 없음': '코드에 setup() 함수가 없어서 채울 수 없어요', '고른 핀 없음': '고른 핀이 없어요 · 작업 탭에서 점퍼선을 눌러 핀을 골라 주세요', '채움': '고른 핀을 setup()에 채웠어요', '복원됨': '이전 코드로 되돌렸어요',
      'Python은 직접 정리': 'Python 코드는 자동 정리를 할 수 없어요', '이미 정리됨': '이미 정리된 코드예요', '정리됨': '코드를 보기 좋게 정리했어요', '이미 있음': '고른 핀이 이미 코드에 들어 있어요',
      '지원 안 함': '이 코드는 여기서 실행할 수 없어요 · 점검 탭을 확인해 주세요', '실행 불가': '이 브라우저에서는 실행할 수 없어요', '멈춤': '코드가 끝나지 않고 계속 돌아서 멈췄어요', '동작 없음': '아직 실행할 동작이 없어요 · ⋯에서 템플릿을 골라 보세요', 'delay 없음': 'loop()에 delay()가 없어서 실행을 멈췄어요', '중단': '너무 오래 걸려서 실행을 멈췄어요', '끝': '실행이 끝났어요' };
    const flash = t => {
      if (t !== '저장됨') { toast(SAY[t] || t); return; }
      setCodeState(t); clearTimeout(stateTimer2); stateTimer2 = setTimeout(() => setCodeState(pending ? '저장 중…' : '저장됨'), 1800); };
    function flushCode() {                                  // 대기 중인 저장을 바로 실행 (프로젝트를 옮기거나 창을 닫기 전에)
      clearTimeout(codeTimer);
      if (!pending) return;
      const { id, text } = pending; pending = null;
      const pj = getProject(id);
      if (pj) { autoSnap(pj, text); pj.code = text; pj.updatedAt = Date.now(); save(); }
    }
    function codeChanged() {
      codeRender(); assistSoon();
      pending = { id: currentId, text: ed.value };
      setCodeState('저장 중…');
      clearTimeout(codeTimer);
      codeTimer = setTimeout(() => { const id = pending && pending.id; flushCode(); if (id === currentId) { if ($('codeState').textContent === '저장 중…') setCodeState('저장됨'); updateStats(); } }, 500);
    }
    function codeLoad(pj) {                                  // 프로젝트를 열 때: 저장된 코드, 없으면 기본 예제
      flushCode();
      ed.value = pj.code != null ? pj.code : BLANK.code;      // 새 프로젝트의 코드는 빈 스케치로 시작
      ed.scrollTop = 0; ed.scrollLeft = 0; ed.setSelectionRange(0, 0); edTouched = false;
      setCodeState('저장됨'); codeRender(); assistLoad(pj); assistSoon();
    }
    let edTouched = false;                                   // 편집기를 직접 누르거나 입력한 적이 있는가 (없으면 커서 자리를 모르므로 알맞은 함수 안에 넣음)
    ['pointerdown', 'keydown'].forEach(ev => ed.addEventListener(ev, () => { edTouched = true; }));
    function placeCaret(key) {
      if (edTouched) return;
      const v = ed.value, nl = at => { ed.focus(); ed.setSelectionRange(at, at); };
      const m = LANG === 'py' ? null : v.match(key === 'pinMode' ? /void\s+setup\s*\([^)]*\)\s*\{/ : /void\s+loop\s*\([^)]*\)\s*\{/);
      if (!m) {                                              // 파이썬이거나 함수를 못 찾음: 맨 끝에 새 줄로
        nl(v.length); if (v && !v.endsWith('\n')) insertText('\n'); return;
      }
      let i = m.index + m[0].length, d = 1;
      for (; i < v.length; i++) { if (v[i] === '{') d++; else if (v[i] === '}' && !--d) break; }
      const ls = v.lastIndexOf('\n', i - 1) + 1, own = !v.slice(ls, i).trim();   // 닫는 괄호가 자기 줄에 있는가
      if (own) { nl(ls); insertText(INDENT + '\n'); nl(ls + INDENT.length); }
      else { nl(i); insertText('\n' + INDENT + '\n'); nl(i + 1 + INDENT.length); }
    }
    function insertText(t) {                                 // 되돌리기(⌘Z)가 되도록 브라우저의 입력 기능을 사용
      ed.focus();
      if (document.execCommand && document.execCommand('insertText', false, t)) return;
      ed.setRangeText(t, ed.selectionStart, ed.selectionEnd, 'end'); ed.dispatchEvent(new Event('input'));
    }
    function shiftLines(outdent) {                           // 여러 줄 들여쓰기 / 내어쓰기
      const v = ed.value, s0 = ed.selectionStart, e0 = ed.selectionEnd;
      const a = v.lastIndexOf('\n', s0 - 1) + 1; let b = v.indexOf('\n', e0); if (b < 0) b = v.length;
      const next = v.slice(a, b).split('\n').map(l => outdent ? l.replace(new RegExp('^ {1,' + INDENT.length + '}'), '') : INDENT + l).join('\n');
      ed.setSelectionRange(a, b); insertText(next); ed.setSelectionRange(a, a + next.length);
    }
    ed.addEventListener('input', codeChanged);
    ed.addEventListener('scroll', syncScroll);
    ['keyup', 'click', 'focus'].forEach(ev => ed.addEventListener(ev, codePos));
    document.addEventListener('selectionchange', () => { if (document.activeElement === ed) codePos(); });
    ed.addEventListener('keydown', e => {
      if (e.isComposing) return;                             // 한글 조합 중에는 건드리지 않음
      if (e.key === 'Escape') { escaped = true; return; }
      const wasEscaped = escaped; escaped = false;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); flushCode(); setCodeState('저장됨'); flash('저장됨'); return; }
      if (e.key === 'Tab') {
        if (wasEscaped) return;                              // Esc 다음 Tab은 편집기 밖으로 이동
        e.preventDefault();
        const multi = ed.value.slice(ed.selectionStart, ed.selectionEnd).includes('\n');
        if (multi || e.shiftKey) shiftLines(e.shiftKey); else insertText(INDENT);
        return;
      }
      if (e.key === 'Enter' && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey) {   // 윗줄 들여쓰기를 이어가고, { 뒤에서는 한 칸 더
        e.preventDefault();
        const v = ed.value, s0 = ed.selectionStart, lineStart = v.lastIndexOf('\n', s0 - 1) + 1, head = v.slice(lineStart, s0);
        insertText('\n' + head.match(/^[ \t]*/)[0] + (LANG === 'py' ? (/:\s*$/.test(head) ? INDENT : '') : (/\{\s*$/.test(head) ? INDENT : '')));
      }
    });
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

    /* --- 줄 이동 · 되돌릴 수 있는 전체 교체 --- */
    function replaceAll(text, caret) {
      ed.focus(); ed.setSelectionRange(0, ed.value.length); insertText(text);
      const c = caret == null ? Math.min(text.length, ed.selectionStart) : caret; ed.setSelectionRange(c, c);
    }
    const mk = $('codeMk'), gmarks = $('codeMarks');
    const marks = { br: null, find: [], cur: -1, flash: null };
    let flashT = 0;
    function renderMarks() {                                  // 괄호 짝 · 찾은 글자 · 점프한 줄 강조 (글자 뒤에 깔리는 층)
      const list = [];
      if (marks.br) marks.br.forEach(i => list.push([i, i + 1, 'mk-br']));
      marks.find.forEach((r, i) => list.push([r[0], r[1], i === marks.cur ? 'mk-cur' : 'mk-find']));
      if (marks.flash) list.push([marks.flash[0], marks.flash[1], 'mk-flash']);
      list.sort((x, y) => x[0] - y[0]);
      const v = ed.value; let out = '', pos = 0;
      for (const [a, b, cls] of list) { if (a < pos) continue; out += esc(v.slice(pos, a)) + `<mark class="${cls}">` + esc(v.slice(a, b) || ' ') + '</mark>'; pos = b; }
      mk.innerHTML = out + esc(v.slice(pos)) + '\n';
      mk.parentElement.scrollTop = 0;
      mk.style.transform = `translate(${-ed.scrollLeft}px,${-ed.scrollTop}px)`;
    }
    function flashRange(a, b) {
      marks.flash = [a, Math.max(b, a + 1)]; renderMarks();
      clearTimeout(flashT); flashT = setTimeout(() => { marks.flash = null; renderMarks(); }, 1300);
    }
    function jumpToLine(n) {
      const lines = ed.value.split('\n'); n = clamp(n, 1, lines.length);
      let a = 0; for (let i = 0; i < n - 1; i++) a += lines[i].length + 1;
      ed.focus({ preventScroll: true }); ed.setSelectionRange(a, a);
      ed.scrollTo({ top: Math.max(0, (n - 4) * 21), behavior: 'smooth' });
      flashRange(a, a + lines[n - 1].length);
    }
    function bracketMatch() {
      if (ed.selectionStart !== ed.selectionEnd) return null;
      const clean = stripCode(ed.value), s = ed.selectionStart;
      const isB = ch => ch && '([{)]}'.includes(ch);
      const i = isB(clean[s - 1]) ? s - 1 : isB(clean[s]) ? s : -1;
      if (i < 0) return null;
      const ch = clean[i], open = '([{'.includes(ch), pair = { '(': ')', '[': ']', '{': '}', ')': '(', ']': '[', '}': '{' }[ch];
      let depth = 0;
      for (let j = i; open ? j < clean.length : j >= 0; open ? j++ : j--) {
        if (clean[j] === ch) depth++; else if (clean[j] === pair) { depth--; if (!depth) return [i, j]; }
      }
      return null;
    }
    document.addEventListener('selectionchange', () => { if (document.activeElement === ed) { marks.br = bracketMatch(); renderMarks(); } });
    ed.addEventListener('scroll', () => { mk.style.transform = `translate(${-ed.scrollLeft}px,${-ed.scrollTop}px)`; gmarks.style.transform = `translateY(${-ed.scrollTop}px)`; });

    /* --- 기록(스냅샷) --- */
    const fmtTime = t => { const d = new Date(t), n = new Date(); const hm = d.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false }); return d.toDateString() === n.toDateString() ? hm : `${d.getMonth() + 1}/${d.getDate()} ${hm}`; };
    function pushSnap(pj, code, why) {
      const h = pj.codeHistory || (pj.codeHistory = []);
      if (h[0] && h[0].code === code) return;
      h.unshift({ t: Date.now(), code, why }); h.length = Math.min(h.length, 15);
    }
    function snapshot(why) { const pj = getProject(currentId); if (pj && ed.value.trim()) { pushSnap(pj, ed.value, why); save(); } }
    function restoreSnap(s) { snapshot('복원'); replaceAll(s.code, 0); ed.scrollTop = 0; flash('복원됨'); }

    /* --- 템플릿 (부품별 템플릿은 사진에서 고른 핀으로 채움) --- */
    let PART_TPL = [
      { id: 'servo', label: '서보', code: `#include <Servo.h>\n\nconst int SERVO_PIN = {P};\nServo servo;\n\nvoid setup() {\n  servo.attach(SERVO_PIN);\n}\n\nvoid loop() {\n  for (int a = 0; a <= 180; a += 5) {\n    servo.write(a);\n    delay(20);\n  }\n  for (int a = 180; a >= 0; a -= 5) {\n    servo.write(a);\n    delay(20);\n  }\n}\n` },
      { id: 'buzzer', label: '부저', code: `const int BUZZER_PIN = {D};\n\nvoid setup() {\n  pinMode(BUZZER_PIN, OUTPUT);\n}\n\nvoid loop() {\n  tone(BUZZER_PIN, 440);\n  delay(300);\n  noTone(BUZZER_PIN);\n  delay(700);\n}\n` },
      { id: 'sonic', label: '초음파 거리', code: `const int TRIG_PIN = {D};\nconst int ECHO_PIN = {D};\n\nvoid setup() {\n  pinMode(TRIG_PIN, OUTPUT);\n  pinMode(ECHO_PIN, INPUT);\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  digitalWrite(TRIG_PIN, LOW);\n  delayMicroseconds(2);\n  digitalWrite(TRIG_PIN, HIGH);\n  delayMicroseconds(10);\n  digitalWrite(TRIG_PIN, LOW);\n  long us = pulseIn(ECHO_PIN, HIGH);\n  Serial.println(us / 58);\n  delay(200);\n}\n` },
      { id: 'pot', label: '가변저항 → 밝기', code: `const int POT_PIN = {A};\nconst int LED_PIN = {P};\n\nvoid setup() {\n  pinMode(LED_PIN, OUTPUT);\n}\n\nvoid loop() {\n  int value = analogRead(POT_PIN);\n  analogWrite(LED_PIN, map(value, 0, 1023, 0, 255));\n  delay(10);\n}\n` },
      { id: 'temp', label: '온도 센서', code: `const int TEMP_PIN = {A};\n\nvoid setup() {\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  float volt = analogRead(TEMP_PIN) * 5.0 / 1024.0;\n  float temp = (volt - 0.5) * 100;\n  Serial.println(temp);\n  delay(500);\n}\n` },
    ];
    let TPL_ALL = CODE_TPL.concat(PART_TPL);
    Object.assign(TPL_INFO, { servo: ['Servo · PWM', '부품'], buzzer: ['tone · D', '부품'], sonic: ['HC-SR04 · D, D', '부품'], pot: ['A → PWM', '부품'], temp: ['TMP36 · A', '부품'] });
    function fillTpl(code) {                                  // {P}{D}{A} 자리에 사진에서 고른 핀을 차례로 채움
      const pins = pinList().map(p => p.id), used = new Set();
      const pool = {
        P: pins.filter(i => i[0] === 'D' && PWM_PINS.has(+i.slice(1))).concat(['D9', 'D10', 'D11', 'D6', 'D5', 'D3']),
        D: pins.filter(i => i[0] === 'D' && !PWM_PINS.has(+i.slice(1))).concat(pins.filter(i => i[0] === 'D' && PWM_PINS.has(+i.slice(1))), ['D2', 'D4', 'D7', 'D8', 'D12', 'D13']),
        A: pins.filter(i => i[0] === 'A').concat(['A0', 'A1', 'A2', 'A3', 'A4', 'A5']),
      };
      return code.replace(/\{([PDA])\}/g, (_, k) => {
        const id = pool[k].find(i => !used.has(i)) || pool[k][0]; used.add(id);
        return id[0] === 'D' ? String(+id.slice(1)) : id;
      });
    }
    let lastTpl = '';
    async function applyTemplate2(t) {
      const cur = ed.value;
      if (cur.trim() && cur !== lastTpl && !TPL_ALL.some(x => x.code === cur) &&
          !(await ask({ title: `"${t.label}" 템플릿을 불러올까요?`, desc: '지금 쓰던 코드는 사라지고 템플릿으로 바뀌어요.', ok: '불러오기' }))) return;
      snapshot('템플릿');
      const code = fillTpl(t.code); lastTpl = code;
      replaceAll(code, 0); ed.scrollTop = 0; codePos();
    }

    /* --- 드롭다운 (Dynamic Menu 형식: 알약이 패널로 열리고 항목이 하나씩 올라옴) --- */
    function makeDropMenu({ wrap, btn, menu, list, width = 300, maxH = 360, getItems, onOpen }) {
      let rows = [], isOpen = false, raf = 0, last = 0, gen = 0, hideT = 0;
      const W = S(150, 320, 26), H = S(40, 240, 22), V = S(0, 300, 28);
      const later = (fn, ms) => { const g = gen; setTimeout(() => { if (g === gen) fn(); }, ms); };
      const springs = () => [W, H, V, ...rows.map(r => r.s)];
      const full = () => Math.min(maxH, 6 + rows.length * 52 + 6 + 2);
      function render() {
        menu.style.width = Math.max(0, W.x).toFixed(2) + 'px';
        menu.style.height = Math.max(0, H.x).toFixed(2) + 'px';
        menu.style.borderRadius = Math.max(0, Math.min(22, H.x / 2, W.x / 2)).toFixed(2) + 'px';
        menu.style.opacity = clamp(V.x, 0, 1).toFixed(3);
        rows.forEach(r => { r.el.style.opacity = clamp(r.s.x, 0, 1).toFixed(3); r.el.style.transform = `translateY(${((1 - r.s.x) * 16).toFixed(2)}px)`; });
      }
      function tick(now) {
        const dt = Math.min((now - last) / 1000, 1 / 30); last = now;
        for (let n = 0; n < 4; n++) springs().forEach(sp => step(sp, dt / 4));
        render();
        raf = (isOpen || !menu.hidden) ? requestAnimationFrame(tick) : 0;
      }
      const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
      function setItems(items) {
        list.textContent = ''; list.style.maxHeight = (maxH - 14) + 'px';
        rows = items.map(it => {
          const li = document.createElement('li'), b = document.createElement('button');
          b.type = 'button'; b.className = 'cm-item'; b.setAttribute('role', 'menuitem');
          const txt = document.createElement('span'), name = document.createElement('b'), sub = document.createElement('small'), chip = document.createElement('span');
          txt.className = 'cm-txt'; name.textContent = it.title; sub.textContent = it.sub || ''; txt.append(name, sub);
          chip.className = 'cm-chip'; chip.textContent = it.chip || '';
          b.append(txt, chip); li.append(b); list.append(li);
          b.addEventListener('click', () => { if (it.keep) { it.onPick(); reload(); } else { close(true); it.onPick(); } });
          return { el: li, btn: b, s: S(0, 260, 22) };
        });
      }
      function reload() {                                   // 메뉴를 닫지 않고 목록만 바꿔 다시 올라오게 함
        setItems(getItems()); gen++;
        rows.forEach(r => { r.s.x = r.s.v = r.s.t = 0; });
        H.t = full();
        rows.forEach((r, i) => later(() => { r.s.t = 1; }, 60 + i * 35));
        later(() => rows[0] && rows[0].btn.focus({ preventScroll: true }), 320);
        wake();
      }
      function open() {
        if (isOpen) return;
        if (onOpen) onOpen();
        setItems(getItems());
        isOpen = true; gen++; clearTimeout(hideT);
        btn.setAttribute('aria-expanded', 'true'); menu.hidden = false;
        [W, H, V].forEach(sp => { sp.v = 0; });
        W.x = btn.offsetWidth; H.x = 40; V.x = 0;
        rows.forEach(r => { r.s.x = r.s.v = r.s.t = 0; });
        W.t = Math.min(width, innerWidth - 32); H.t = full(); V.t = 1;
        rows.forEach((r, i) => later(() => { r.s.t = 1; }, 90 + i * 40));
        later(() => rows[0] && rows[0].btn.focus({ preventScroll: true }), 420);
        render(); wake();
      }
      function close(skipFocus) {
        if (!isOpen) return;
        isOpen = false; gen++;
        btn.setAttribute('aria-expanded', 'false');
        rows.forEach((r, i) => later(() => { r.s.t = 0; }, (rows.length - 1 - i) * 24));
        W.t = btn.offsetWidth; H.t = 40;
        later(() => { V.t = 0; }, 180);
        hideT = setTimeout(() => { if (!isOpen) menu.hidden = true; }, 520);
        if (!skipFocus) btn.focus({ preventScroll: true });
      }
      btn.addEventListener('click', () => (isOpen ? close() : open()));
      document.addEventListener('pointerdown', e => { if (isOpen && !wrap.contains(e.target)) close(true); });
      document.addEventListener('keydown', e => {
        if (!isOpen) return;
        if (e.key === 'Escape') { e.preventDefault(); close(); return; }
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          const i = rows.findIndex(r => r.btn === document.activeElement), n = rows.length;
          rows[(i + (e.key === 'ArrowDown' ? 1 : -1) + n) % n].btn.focus();
        }
      });
      return { close };
    }
    let moreMode = 'root';
    makeDropMenu({
      wrap: $('cmWrap'), btn: $('codeTplBtn'), menu: $('codeTplMenu'), list: $('cmList'), width: 300, maxH: 360,
      onOpen: () => { moreMode = 'root'; },
      getItems: () => {
        const pj = getProject(currentId), h = (pj && pj.codeHistory) || [];
        const back = { title: '뒤로', sub: moreMode === 'tpl' ? '템플릿' : '기록', chip: '‹', keep: true, onPick: () => { moreMode = 'root'; } };
        if (moreMode === 'tpl') return [back].concat(TPL_ALL.map(t => ({ title: t.label, sub: (t.info || TPL_INFO[t.id])[0], chip: PART_TPL.includes(t) && pinList().length ? '핀 자동' : (t.info || TPL_INFO[t.id])[1], onPick: () => applyTemplate2(t) })));
        if (moreMode === 'hs') return [back].concat(h.length ? h.map(s => ({ title: fmtTime(s.t), sub: (s.code.split('\n').find(l => l.trim()) || '').trim().slice(0, 22), chip: (s.why || '자동') + ' · ' + s.code.split('\n').length + '줄', onPick: () => restoreSnap(s) })) : [{ title: '기록 없음', sub: '', chip: '', onPick() {} }]);
        return [
          { title: '템플릿', sub: TPL_ALL.length + '개', chip: '›', keep: true, onPick: () => { moreMode = 'tpl'; } },
          { title: '기록', sub: h.length + '개', chip: '›', keep: true, onPick: () => { moreMode = 'hs'; } },
        ];
      },
    });

