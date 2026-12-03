    /* --- 자동완성 · 함수 설명 --- */
    const acEl = $('codeAc'), tipEl = $('codeTip'), area = ed.parentElement;
    const mirror = document.createElement('div'); mirror.className = 'code-mirror'; mirror.setAttribute('aria-hidden', 'true'); area.append(mirror);
    function caretXY() {
      mirror.textContent = ed.value.slice(0, ed.selectionStart);
      const sp = document.createElement('span'); sp.textContent = '​'; mirror.append(sp);
      return { x: sp.offsetLeft - ed.scrollLeft, y: sp.offsetTop - ed.scrollTop };
    }
    const AC_KINDS = { snip: '＋', fn: 'ƒ', const: '=', kw: 'k', pin: '#' };
    let ac = { items: [], sel: 0, from: 0 };
    function acSource() {
      if (LANG === 'py') { const l = Object.keys(SNIP).map(k => ({ k, kind: 'snip' })); PY_KW.forEach(k => l.push({ k, kind: 'kw' })); PY_FN.forEach(k => l.push({ k, kind: 'fn' })); return l; }
      const list = Object.keys(SNIP).map(k => ({ k, kind: 'snip' }));
      FUNCS.forEach(k => { if (!SNIP[k] && k !== 'setup' && k !== 'loop') list.push({ k, kind: 'fn' }); });
      ['HIGH', 'LOW', 'INPUT', 'OUTPUT', 'INPUT_PULLUP', 'LED_BUILTIN', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5'].forEach(k => list.push({ k, kind: 'const' }));
      KEYWORDS.forEach(k => { if (!SNIP[k]) list.push({ k, kind: 'kw' }); });
      TYPES.forEach(k => list.push({ k, kind: 'kw' }));
      Object.keys(an.consts).forEach(k => { if (pinId(an.consts[k]) && !list.some(x => x.k === k)) list.push({ k, kind: 'pin' }); });
      return list;
    }
    function acClose() { ac.items = []; acEl.classList.remove('on'); }
    function acUpdate() {
      const pos = ed.selectionStart, before = ed.value.slice(0, pos), m = /[A-Za-z_]\w*$/.exec(before);
      const lineText = before.slice(before.lastIndexOf('\n') + 1);
      if (!m || m[0].length < 2 || ed.selectionStart !== ed.selectionEnd || /\/\//.test(lineText) || (lineText.match(/"/g) || []).length % 2) return acClose();
      const w = m[0].toLowerCase();
      const items = acSource().filter(x => x.k.toLowerCase().startsWith(w) && x.k !== m[0]).sort((a, b) => a.k.length - b.k.length).slice(0, 6);
      if (!items.length) return acClose();
      ac = { items, sel: 0, from: pos - m[0].length };
      acEl.textContent = '';
      items.forEach((it, i) => {
        const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'option'); b.setAttribute('aria-selected', String(i === 0)); b.tabIndex = -1;
        const nm = document.createElement('span'); nm.textContent = it.k; const kd = document.createElement('small'); kd.textContent = AC_KINDS[it.kind]; b.append(nm, kd);
        b.addEventListener('mousedown', e => { e.preventDefault(); acAccept(i); });
        acEl.append(b);
      });
      const c = caretXY();
      acEl.style.left = Math.max(4, Math.min(c.x + 16, area.clientWidth - 190)) + 'px';
      acEl.style.top = Math.min(c.y + 14 + 21, area.clientHeight - 20) + 'px';
      acEl.classList.add('on');
    }
    function acMove(d) { ac.sel = (ac.sel + d + ac.items.length) % ac.items.length; [...acEl.children].forEach((b, i) => b.setAttribute('aria-selected', String(i === ac.sel))); }
    function acAccept(i) {
      const it = ac.items[i]; if (!it) return;
      const from = ac.from, to = ed.selectionStart; acClose();
      if (it.kind === 'snip') { insertSnippet(it.k, from); return; }
      ed.setSelectionRange(from, to);
      if (it.kind === 'fn') { insertText(it.k + '()'); if (!['millis', 'micros'].includes(it.k)) ed.setSelectionRange(from + it.k.length + 1, from + it.k.length + 1); }
      else insertText(it.k);
    }
    ed.addEventListener('input', acUpdate);
    ed.addEventListener('blur', () => setTimeout(acClose, 120));
    ed.addEventListener('click', acClose);
    // 마우스를 올리면 함수·상수 설명 (글자 색을 입힌 층에서 찾음)
    let tipT = 0, tipFor = null;
    ed.addEventListener('mousemove', e => {
      clearTimeout(tipT);
      tipT = setTimeout(() => {
        ed.style.pointerEvents = 'none'; hlCode.parentElement.style.pointerEvents = 'auto';
        const el = document.elementFromPoint(e.clientX, e.clientY);
        ed.style.pointerEvents = ''; hlCode.parentElement.style.pointerEvents = '';
        const w = el && el.classList && /^tk-[fkxt]$/.test(el.className) ? el.textContent : null, d = w && FN_DOC[w];
        if (!d) { tipEl.classList.remove('on'); tipFor = null; return; }
        if (tipFor !== w) { tipEl.innerHTML = ''; const b = document.createElement('b'), s = document.createElement('span'); b.textContent = d[0]; s.textContent = d[1]; tipEl.append(b, s); tipFor = w; }
        const r = area.getBoundingClientRect();
        tipEl.style.left = Math.max(4, Math.min(e.clientX - r.left + 12, area.clientWidth - 230)) + 'px';
        tipEl.style.top = (e.clientY - r.top + 18) + 'px';
        tipEl.classList.add('on');
      }, 350);
    });
    ed.addEventListener('mouseleave', () => { clearTimeout(tipT); tipEl.classList.remove('on'); tipFor = null; });
    ed.addEventListener('scroll', () => tipEl.classList.remove('on'));

    /* --- 편집 단축키: 괄호 짝 · 주석 · 줄 이동/복제 · 찾기 (자동완성이 먼저 처리) --- */
    const PAIRS = { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'" };
    const lineBlock = () => {
      const v = ed.value, s0 = ed.selectionStart; let e0 = ed.selectionEnd; if (e0 > s0 && v[e0 - 1] === '\n') e0--;
      const a = v.lastIndexOf('\n', s0 - 1) + 1; let b = v.indexOf('\n', e0); if (b < 0) b = v.length;
      return [a, b];
    };
    function toggleComment() {
      const v = ed.value, [a, b] = lineBlock(), lines = v.slice(a, b).split('\n');
      const cre = new RegExp('^(\\s*)' + escapeRe(COMMENT) + ' ?'), all = lines.filter(l => l.trim()).every(l => cre.test(l));
      const next = lines.map(l => !l.trim() ? l : all ? l.replace(cre, '$1') : l.replace(/^(\s*)/, '$1' + COMMENT + ' ')).join('\n');
      ed.setSelectionRange(a, b); insertText(next); ed.setSelectionRange(a, a + next.length);
    }
    function moveLines(dir, dup) {
      const v = ed.value, [a, b] = lineBlock(), block = v.slice(a, b);
      if (dup) { ed.setSelectionRange(dir > 0 ? b : a, dir > 0 ? b : a); insertText(dir > 0 ? '\n' + block : block + '\n'); const s0 = dir > 0 ? b + 1 : a; ed.setSelectionRange(s0, s0 + block.length); return; }
      if (dir < 0) {
        if (!a) return; const pa = v.lastIndexOf('\n', a - 2) + 1, prev = v.slice(pa, a - 1);
        ed.setSelectionRange(pa, b); insertText(block + '\n' + prev); ed.setSelectionRange(pa, pa + block.length);
      } else {
        if (b >= v.length) return; let nb = v.indexOf('\n', b + 1); if (nb < 0) nb = v.length; const next = v.slice(b + 1, nb);
        ed.setSelectionRange(a, nb); insertText(next + '\n' + block); ed.setSelectionRange(a + next.length + 1, a + next.length + 1 + block.length);
      }
    }
    ed.addEventListener('keydown', e => {
      if (e.isComposing) return;
      const stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
      if (ac.items.length && acEl.classList.contains('on')) {
        if (e.key === 'ArrowDown') { stop(); acMove(1); return; }
        if (e.key === 'ArrowUp') { stop(); acMove(-1); return; }
        if (e.key === 'Enter' || e.key === 'Tab') { stop(); acAccept(ac.sel); return; }
        if (e.key === 'Escape') { stop(); acClose(); return; }
      }
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key === '/') { stop(); toggleComment(); return; }
      if (mod && !e.shiftKey && e.key.toLowerCase() === 'f') { stop(); openFind(); return; }
      if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { stop(); moveLines(e.key === 'ArrowDown' ? 1 : -1, e.shiftKey); return; }
      if (mod || e.altKey) return;
      const v = ed.value, s0 = ed.selectionStart, e0 = ed.selectionEnd, lineText = v.slice(v.lastIndexOf('\n', s0 - 1) + 1, s0);
      if (PAIRS[e.key] && !/\/\//.test(lineText)) {
        if (s0 !== e0) { stop(); insertText(e.key + v.slice(s0, e0) + PAIRS[e.key]); ed.setSelectionRange(s0 + 1, e0 + 1); return; }
        if ((e.key === '"' || e.key === "'")) {
          if (v[s0] === e.key) { stop(); ed.setSelectionRange(s0 + 1, s0 + 1); return; }
          if (/\w/.test(v[s0 - 1] || '')) return;
        }
        stop(); insertText(e.key + PAIRS[e.key]); ed.setSelectionRange(s0 + 1, s0 + 1); return;
      }
      if (s0 === e0 && ')]}'.includes(e.key) && v[s0] === e.key) { stop(); ed.setSelectionRange(s0 + 1, s0 + 1); return; }
      if (e.key === 'Backspace' && s0 === e0 && PAIRS[v[s0 - 1]] && PAIRS[v[s0 - 1]] === v[s0]) { stop(); ed.setSelectionRange(s0 - 1, s0 + 1); document.execCommand('delete'); return; }
      if (e.key === 'Enter' && !e.shiftKey && s0 === e0 && v[s0 - 1] === '{' && v[s0] === '}') {
        stop(); const ind = lineText.match(/^[ \t]*/)[0];
        insertText('\n' + ind + '  \n' + ind); const c = s0 + 1 + ind.length + 2; ed.setSelectionRange(c, c);
      }
    }, true);

    /* --- 찾기 · 바꾸기 --- */
    const fd = $('codeFind'), fdQ = $('fdQ'), fdR = $('fdR'), fdCount = $('fdCount');
    function findAll() {
      const q = fdQ.value, out = []; if (!q) return out;
      const v = ed.value.toLowerCase(), ql = q.toLowerCase(); let i = 0;
      while ((i = v.indexOf(ql, i)) >= 0) { out.push([i, i + q.length]); i += Math.max(1, q.length); }
      return out;
    }
    function showMatch(scroll) {
      fdCount.textContent = marks.find.length ? `${marks.cur + 1}/${marks.find.length}` : (fdQ.value ? '0' : '');
      renderMarks();
      if (scroll && marks.cur >= 0) {
        const a = marks.find[marks.cur][0], line = ed.value.slice(0, a).split('\n').length;
        ed.scrollTo({ top: Math.max(0, (line - 5) * 21), behavior: 'smooth' });
      }
    }
    function runFind(keep) {
      marks.find = findAll();
      if (!marks.find.length) marks.cur = -1;
      else if (!keep || marks.cur < 0 || marks.cur >= marks.find.length) { const p = ed.selectionStart; const i = marks.find.findIndex(r => r[0] >= p); marks.cur = i < 0 ? 0 : i; }
      showMatch(true);
    }
    function stepFind(d) {
      if (!marks.find.length) return runFind();
      marks.cur = (marks.cur + d + marks.find.length) % marks.find.length; showMatch(true);
    }
    function openFind() {
      fd.hidden = false; fd.style.animation = 'none'; void fd.offsetWidth; fd.style.animation = '';
      const sel = ed.value.slice(ed.selectionStart, ed.selectionEnd); if (sel && !sel.includes('\n')) fdQ.value = sel;
      fdQ.focus(); fdQ.select(); runFind();
    }
    function closeFind() { fd.hidden = true; marks.find = []; marks.cur = -1; renderMarks(); ed.focus(); }
    function replaceOne() {
      if (marks.cur < 0) return runFind();
      const [a, b] = marks.find[marks.cur]; ed.focus(); ed.setSelectionRange(a, b); insertText(fdR.value);
      runFind(true); fdQ.focus();
    }
    function replaceEvery() {
      const list = findAll(); if (!list.length) return;
      snapshot('바꾸기');
      let out = '', pos = 0; const v = ed.value;
      list.forEach(([a, b]) => { out += v.slice(pos, a) + fdR.value; pos = b; });
      replaceAll(out + v.slice(pos)); runFind(); flash(list.length + '곳 바꿈');
    }
    fdQ.addEventListener('input', () => runFind());
    fd.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeFind(); }
      else if (e.key === 'Enter') { e.preventDefault(); if (e.target === fdR) replaceOne(); else stepFind(e.shiftKey ? -1 : 1); }
    });
    $('fdPrev').addEventListener('click', () => stepFind(-1)); $('fdNext').addEventListener('click', () => stepFind(1));
    $('fdRep').addEventListener('click', replaceOne); $('fdAll').addEventListener('click', replaceEvery); $('fdX').addEventListener('click', closeFind);
    ed.addEventListener('input', () => { if (!fd.hidden) runFind(true); });

    /* --- 정리 (들여쓰기) --- */
    function formatCode(src) {
      let depth = 0, inBlock = false;
      return src.split('\n').map(raw => {
        const t = raw.trim(); if (!t) return '';
        const startBlock = inBlock;
        if (inBlock && t.includes('*/')) inBlock = false; else if (!inBlock && /\/\*(?!.*\*\/)/.test(t)) inBlock = true;
        if (startBlock) return '  '.repeat(Math.max(0, depth)) + (t.startsWith('*') ? ' ' : '') + t;
        const clean = stripCode(t), lead = (clean.match(/^\}+/) || [''])[0].length;
        const ind = '  '.repeat(Math.max(0, depth - lead));
        depth += (clean.match(/\{/g) || []).length - (clean.match(/\}/g) || []).length;
        return ind + t;
      }).join('\n');
    }
    $('codeFmt').addEventListener('click', () => {
      if (LANG === 'py') { flash('Python은 직접 정리'); return; }
      const out = formatCode(ed.value); if (out === ed.value) { flash('이미 정리됨'); return; }
      snapshot('정리'); replaceAll(out); flash('정리됨');
    });

    /* --- 핀 넣기 (이미 있는 상수는 건너뜀) --- */
    $('codePins').addEventListener('click', () => {
      const ids = pinList().map(p => p.id);
      if (!ids.length) { flash('고른 핀 없음'); return; }
      const lines = ids.filter(id => !new RegExp('\\bPIN_' + id + '\\b').test(ed.value)).map(id => LANG === 'py' ? `PIN_${id} = ${id.slice(4)}` : boardKey === 'stm32' ? `const int PIN_${id} = ${id};` : `const int PIN_${id} = ${id[0] === 'D' ? id.slice(1) : id};`);
      if (!lines.length) { flash('이미 있음'); return; }
      const v = ed.value, ls = v.lastIndexOf('\n', ed.selectionStart - 1) + 1;
      ed.focus(); ed.setSelectionRange(ls, ls);
      insertText(COMMENT + ' 사진에서 가져온 핀\n' + lines.join('\n') + '\n\n'); flash(lines.length + '개 넣음');
    });

    /* --- 실행 (간이 시뮬레이터): 안전하게 작업자(Worker)에서 계산하고, 핀 값을 미리보기에 재생 --- */
    const WORKER_SRC = `
self.onmessage = function (e) {
  var d = e.data, events = [], t = 0, LIMIT = d.limit, CAP = 3000, inputs = d.inputs, reason = 'end';
  function ev(a) { events.push(a); if (events.length > CAP) throw 'cap'; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  var api = {
    HIGH: 1, LOW: 0, INPUT: 0, OUTPUT: 1, INPUT_PULLUP: 2, LED_BUILTIN: 13, A0: 14, A1: 15, A2: 16, A3: 17, A4: 18, A5: 19, PI: Math.PI,
    pinMode: function (p, m) { ev([t, 'm', p, m]); },
    digitalWrite: function (p, v) { ev([t, 'd', p, v ? 1 : 0]); },
    analogWrite: function (p, v) { ev([t, 'a', p, clamp(+v || 0, 0, 255) / 255]); },
    digitalRead: function (p) { var v = inputs[p]; return v == null ? 0 : v; },
    analogRead: function (p) { var v = inputs[p]; return v == null ? 512 : v; },
    tone: function (p) { ev([t, 'a', p, .5]); }, noTone: function (p) { ev([t, 'a', p, 0]); },
    millis: function () { return Math.floor(t); }, micros: function () { return Math.floor(t * 1000); },
    delay: function* (ms) { yield +ms || 0; }, delayMicroseconds: function* (us) { yield (+us || 0) / 1000; },
    map: function (x, a, b, c, d2) { return Math.trunc((x - a) * (d2 - c) / (b - a) + c); },
    constrain: clamp, min: Math.min, max: Math.max, abs: Math.abs, pow: Math.pow, sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, tan: Math.tan,
    random: function (a, b) { if (b == null) { b = a; a = 0; } return a + Math.floor(Math.random() * (b - a)); },
    randomSeed: function () {}, F: function (s) { return s; }, __t: Math.trunc, pulseIn: function () { return 0; },
    Serial: { begin: function () {}, print: function (x) { ev([t, 's', String(x), 0]); }, println: function (x) { ev([t, 's', x === undefined ? '' : String(x), 1]); } }
  };
  if (d.pins) for (var pk in d.pins) api[pk] = d.pins[pk];
  try {
    var names = Object.keys(api);
    var prog = new Function(names.join(','), d.js).apply(null, names.map(function (k) { return api[k]; }));
    var drive = function (g) { var r = g.next(); while (!r.done) { t += r.value; if (t > LIMIT) return false; r = g.next(); } return true; };
    var ok = true;
    if (prog.setup) ok = drive(prog.setup());
    var idle = 0;
    while (ok && prog.loop) { var t0 = t; ok = drive(prog.loop()); if (t === t0) { if (++idle > 3000) { reason = 'nodelay'; break; } } else idle = 0; }
  } catch (err) { if (err === 'cap') reason = 'cap'; else { self.postMessage({ error: String(err && err.message || err) }); return; } }
  self.postMessage({ events: events, end: Math.min(t, LIMIT), reason: reason });
};`;
    function wrapCalls(src, names) {                           // delay·사용자 함수 호출을 (yield* …) 로 감쌈
      let out = '', i = 0; const idRe = /[A-Za-z_]\w*/y;
      while (i < src.length) {
        const c = src[i];
        if (c === '"' || c === "'") { let j = i + 1; while (j < src.length && src[j] !== c) { if (src[j] === '\\') j++; j++; } out += src.slice(i, j + 1); i = j + 1; continue; }
        if (/[A-Za-z_]/.test(c)) {
          idRe.lastIndex = i; const name = idRe.exec(src)[0]; const j = i + name.length; let k = j; while (/\s/.test(src[k] || '')) k++;
          if (names.has(name) && src[k] === '(' && !/function\*?\s*$/.test(out) && !/\.\s*$/.test(out)) {
            let depth = 0, p = k, q = null;
            for (; p < src.length; p++) { const ch = src[p]; if (q) { if (ch === '\\') p++; else if (ch === q) q = null; continue; } if (ch === '"' || ch === "'") q = ch; else if (ch === '(') depth++; else if (ch === ')') { depth--; if (!depth) break; } }
            out += `(yield* ${name}(${wrapCalls(src.slice(k + 1, p), names)}))`; i = p + 1; continue;
          }
          out += name; i = j; continue;
        }
        out += c; i++;
      }
      return out;
    }
    function toJS(src) {
      let code = removeComments(src); const defs = [], statics = [], names = new Set(['delay', 'delayMicroseconds']);
      const TYPE = '(?:unsigned\\s+)?(?:void|int|long|float|double|bool|boolean|byte|char|word|short|String|uint8_t|uint16_t|uint32_t|int8_t|int16_t|int32_t)';
      code = code.replace(/^\s*#\s*define\s+(\w+)\s+(.+)$/gm, (_, n, v) => { defs.push(`const ${n} = ${v};`); return ''; });
      code = code.replace(/^\s*#.*$/gm, '');
      code = code.replace(/\bstatic\s+(?:const\s+)?(?:unsigned\s+)?(?:long|int|byte|bool|boolean|float|double|char|word|short)\s+(\w+)\s*(?:=\s*([^;]+))?;/g, (_, n, v) => { statics.push(`let ${n} = ${v == null ? '0' : v};`); return ''; });
      code = code.replace(new RegExp('^\\s*' + TYPE + '\\s+(\\w+)\\s*\\(([^)]*)\\)\\s*\\{', 'gm'), (_, name, params) => {
        names.add(name);
        const ps = params.split(',').map(p => p.trim()).filter(p => p && p !== 'void').map(p => p.replace(/^.*?(\w+)\s*(?:\[\s*\])?$/, '$1')).join(', ');
        return `function* ${name}(${ps}) {`;
      });
      code = code.replace(new RegExp('\\(\\s*(?:unsigned\\s+)?(?:int|long|byte|char|uint8_t)\\s*\\)\\s*\\(', 'g'), '__t(');
      code = code.replace(new RegExp('\\(\\s*(?:unsigned\\s+)?(?:int|long|byte|char|uint8_t)\\s*\\)\\s*(\\w+(?:\\([^()]*\\))?)', 'g'), '__t($1)');
      code = code.replace(/\(\s*(?:float|double)\s*\)\s*/g, '');
      code = code.replace(new RegExp('\\b(?:const\\s+|volatile\\s+)*' + TYPE + '\\s+(?=[A-Za-z_]\\w*\\s*(?:=|;|,|\\[))', 'g'), 'let ');
      code = code.replace(/let\s+(\w+)\s*\[\s*\w*\s*\]\s*=\s*\{([^}]*)\}/g, 'let $1 = [$2]').replace(/let\s+(\w+)\s*\[\s*(\w+)\s*\]\s*;/g, 'let $1 = new Array($2).fill(0);');
      code = wrapCalls(code, names);
      return defs.join('\n') + '\n' + statics.join('\n') + '\n' + code + '\nreturn { setup: typeof setup === "function" ? setup : null, loop: typeof loop === "function" ? loop : null };';
    }
    const sim = { worker: null, on: false, ev: [], i: 0, t0: 0, end: 0, raf: 0, dog: 0 };
    const runBtn = $('codeRun');
    function setRunUI(on) { runBtn.setAttribute('aria-pressed', String(on)); runBtn.querySelector('span').textContent = on ? '정지' : '실행'; }
    let logLines = [], logCur = '';
    function pushLog(text, nl) { logCur += text; if (nl) { logLines.push(logCur); logCur = ''; } logLines = logLines.slice(-6); cxLog.textContent = logLines.concat(logCur ? [logCur] : []).join('\n'); cxLog.hidden = false; }
    function stopSim(silent) {
      clearTimeout(sim.dog); cancelAnimationFrame(sim.raf);
      if (sim.worker) { sim.worker.terminate(); sim.worker = null; }
      sim.on = false; simState = {}; setRunUI(false);
      if (!silent) { updateDots(); drawPrev(); }
    }
    let rerunT = 0;
    const rerunSim = () => { clearTimeout(rerunT); rerunT = setTimeout(runSim, 200); };
    function applyEv(a) {
      if (a[1] === 's') { pushLog(a[2], a[3]); return; }
      if (a[1] === 'm') return;
      simState[idOfNum(a[2])] = a[3];
    }
    function startPlayback(d) {
      sim.ev = d.events; sim.i = 0; sim.end = d.end; sim.t0 = performance.now(); simState = {};
      const tick = now => {
        const vt = now - sim.t0;
        while (sim.i < sim.ev.length && sim.ev[sim.i][0] <= vt) applyEv(sim.ev[sim.i++]);
        updateDots(); drawPrev();
        if (vt >= sim.end && sim.i >= sim.ev.length) { stopSim(false); flash(d.reason === 'nodelay' && !d.events.length ? '동작 없음' : d.reason === 'nodelay' ? 'delay 없음' : d.reason === 'cap' ? '중단' : '끝'); return; }
        sim.raf = requestAnimationFrame(tick);
      };
      sim.raf = requestAnimationFrame(tick);
    }
    function runSim() {
      stopSim(true); logLines = []; logCur = ''; cxLog.hidden = true;
      if (cxIdx !== 0) cxTab(0);
      let js; try { js = toJS(ed.value); } catch (e) { flash('지원 안 함'); return; }
      const inputs = {};
      pinRows().forEach(r => { const m = modeOf(r.id); if (m === 'IN' || m === 'UP' || m === 'AIN') inputs[pinNum(r.id)] = getIn(r.id); });
      let w;
      try { const url = URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' })); w = new Worker(url); URL.revokeObjectURL(url); } catch (e) { flash('실행 불가'); return; }
      sim.worker = w; sim.on = true; setRunUI(true);
      sim.dog = setTimeout(() => { if (sim.worker === w) { stopSim(false); flash('멈춤'); } }, 1500);
      w.onmessage = e => {
        clearTimeout(sim.dog); w.terminate(); if (sim.worker === w) sim.worker = null;
        if (e.data.error) { stopSim(false); flash('지원 안 함'); return; }
        startPlayback(e.data);
      };
      w.onerror = () => { stopSim(false); flash('지원 안 함'); };
      w.postMessage({ js, inputs, limit: 30000, pins: boardKey === 'arduino' ? null : Object.fromEntries(BOARDS[boardKey].digital.map((id, i) => [id, i]).concat([['LED_BUILTIN', BOARDS[boardKey].digital.indexOf('PC13')]])) });
    }
    runBtn.addEventListener('click', () => (sim.on ? stopSim(false) : runSim()));


