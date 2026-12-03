part(() => {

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
});
