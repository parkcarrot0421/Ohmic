part(() => {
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

});
