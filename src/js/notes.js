  /* ---------- 메모: 사진의 자리에서 점퍼선이 나와 아래 꼬리표로 이어짐 ----------
     꼬리표 안에서 문제 → 시도 → 고침이 한 선으로 이어지고, 고침을 적으면 선을 따라 전기가 흐르고 불이 초록으로 켜짐.
     못 푼 메모는 다음 사진(지금 사진)에 점선으로 이어져 나옴. 풀린 메모의 선은 가리키거나 펼쳤을 때만 보임.
     흐린 제안(Tab으로 받기)은 시도·고침을 쓸 때만: 두 사진의 실제 변화 → 전에 내가 쓴 글 → 자주 쓰는 말 순서. 문제를 쓸 때는 나오지 않음 */
  (() => {
    const COL = ['#7f77dd', '#1d9e75', '#d85a30', '#d4537e'], NS = 'http://www.w3.org/2000/svg', wait = ms => new Promise(r => setTimeout(r, ms));
    const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 13h5"/></svg>';
    const COMMON = {
      시도: ['LED 다리를 반대로 꽂아 봤어요.', '저항 값을 바꿔 봤어요.', '점퍼선을 한 줄 옆으로 옮겨 봤어요.', '다른 점퍼선으로 바꿔 봤어요.', 'GND 선을 다시 꽂아 봤어요.', '5V 선을 다시 꽂아 봤어요.', '코드의 핀 번호를 확인해 봤어요.'],
      고침: ['LED 다리를 반대로 꽂으니까 켜졌어요.', 'GND 선을 같은 줄로 옮기니까 해결됐어요.', '저항을 넣으니까 해결됐어요.', '점퍼선을 끝까지 꽂으니까 해결됐어요.', '코드의 핀 번호를 맞추니까 해결됐어요.'],
    };
    const local = new Map(), views = new Map();            // 사진 기록 id → 메모 목록(화면이 들고 있는 최신) / 사진 카드 → 화면 요소
    let groups = [], diffs = [], past = [], saving = Promise.resolve();
    const gi = rid => groups.findIndex(g => g.rid === rid), notesOf = rid => local.get(rid) || [], find = (rid, id) => notesOf(rid).find(n => n.id === id);
    const copy = l => l.map(n => ({ ...n, steps: (n.steps || []).map(x => ({ ...x })) }));
    function commit(rid, fn) {                             // 바로 화면에 반영하고 차례대로 저장. 저장에 실패하면 되돌림
      const prev = notesOf(rid), next = fn(copy(prev)); local.set(rid, next); draw();
      saving = saving.then(() => noteStore.save(rid, next)).catch(() => { if (local.get(rid) === next) { local.set(rid, prev); draw(); } toast('메모를 저장하지 못했어요'); });
    }
    const change = (rid, id, fn) => commit(rid, l => { const n = l.find(q => q.id === id); if (n) fn(n); return l; });

    /* --- 자리 --- */
    function holeAt(main, x, y) {                          // 지금 사진이면 누른 자리에서 가장 가까운 구멍
      const g = groups.find(q => q.main === main); if (!g || !g.live || !cells.length) return null;
      let best = null, bd = (pitch || 12) * .7;
      for (const c of cells) { const d = Math.hypot(c.px - x * cv.width, c.py - y * cv.height); if (d < bd) { bd = d; best = c; } }
      return best ? [best.x, best.y] : null;
    }
    function posOf(n, g, carry) {                          // 다음 사진으로 이어진 메모는 같은 구멍 자리를 찾아감 (사진 각도가 달라도)
      if (!carry) return [n.x, n.y];
      if (n.fix && n.fix.rid === g.rid) return [n.fix.x, n.fix.y];
      const c = g.live && n.hole && cells.find(q => q.x === n.hole[0] && q.y === n.hole[1]);
      return c ? [c.px / cv.width, c.py / cv.height] : [n.x, n.y];
    }
    function entries(g) {
      const i = gi(g.rid), out = notesOf(g.rid).map(n => ({ n, rid: g.rid, carry: false }));
      for (let j = 0; j < i; j++) for (const n of notesOf(groups[j].rid)) {
        if (n.ok ? n.fix && n.fix.rid === g.rid : g.live && (n.steps || []).length) out.push({ n, rid: groups[j].rid, carry: true });
      }
      return out;
    }
    /* --- 화면 --- */
    const svgEl = (n, c) => { const e = document.createElementNS(NS, n); e.setAttribute('class', c); return e; };
    function viewOf(main) {
      let v = views.get(main); if (v) return v;
      const sw = main.querySelector(':scope > .stage-wrap'), layer = document.createElement('div'), rail = document.createElement('div'), svg = svgEl('svg', 'nt-wires');
      layer.className = 'notes'; rail.className = 'nt-rail'; svg.setAttribute('aria-hidden', 'true');
      sw.append(layer); sw.after(svg, rail);
      v = { main, sw, layer, rail, svg, tags: new Map() };
      v.ro = new ResizeObserver(() => { rail.style.width = sw.offsetWidth + 'px'; wires(v); }); [main, sw, rail].forEach(e => v.ro.observe(e));
      views.set(main, v); return v;
    }
    function wipe(main) { const v = views.get(main); if (!v) return; v.ro.disconnect(); v.layer.remove(); v.rail.remove(); v.svg.remove(); views.delete(main); }
    function pathOf(v, t) {                                // 사진의 자리 → 꼬리표 위 끝. 캔버스 확대와 상관없이 카드 안 좌표로 계산
      const x = v.sw.offsetLeft + 8 + t.pos[0] * (v.sw.offsetWidth - 16), y = v.sw.offsetTop + 8 + t.pos[1] * (v.sw.offsetHeight - 16);
      const tx = v.rail.offsetLeft + t.el.offsetLeft + Math.min(t.el.offsetWidth / 2, 90), ty = v.rail.offsetTop + t.el.offsetTop + 1, dy = Math.max(30, (ty - y) * .55);
      return `M${x.toFixed(1)} ${y.toFixed(1)}C${x.toFixed(1)} ${(y + dy).toFixed(1)} ${tx.toFixed(1)} ${(ty - dy * .7).toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)}`;
    }
    function wires(v) { v.tags.forEach(t => { t.wire.setAttribute('d', pathOf(v, t)); t.wire.setAttribute('class', 'nt-w' + (t.hov || t.open ? ' hv' : '') + (t.carry && !t.ok ? ' old' : '') + (t.ok && !t.hov && !t.open ? ' off' : '')); }); }
    let token = 0;
    function follow(ms = 600) { const end = performance.now() + ms, me = ++token; (function f() { if (me !== token) return; views.forEach(wires); if (performance.now() < end) requestAnimationFrame(f); })(); }
    function draw(next, d) {
      if (next) { groups = next; diffs = d; groups.forEach(g => { if (!local.has(g.rid)) local.set(g.rid, copy(g.notes)); }); }
      [...views.keys()].forEach(m => { if (!groups.some(g => g.main === m)) wipe(m); });
      groups.forEach(g => {
        const es = entries(g); if (!es.length) { wipe(g.main); return; }
        const v = viewOf(g.main), keep = new Set();
        es.forEach(e => {
          const key = e.rid + '/' + e.n.id; keep.add(key);
          let t = v.tags.get(key); if (!t) { t = build(v, g, e); v.tags.set(key, t); }
          t.g = g; fill(v, t);
        });
        v.tags.forEach((t, key) => { if (!keep.has(key)) { t.el.remove(); t.pin.remove(); t.wire.remove(); v.tags.delete(key); } });
        wires(v);
      });
      follow(500);
    }
    function build(v, g, e) {
      const t = { key: e.rid + '/' + e.n.id, v, g, rid: e.rid, id: e.n.id, carry: e.carry, open: false, kind: '시도', ghost: '', hov: false, pos: [0, 0] };
      const el = t.el = document.createElement('div'); el.className = 'nt-tag';
      el.innerHTML = `<div class="nt-hd"><button type="button" class="nt-top"><span class="nt-led" role="img"></span><span class="nt-x"><b></b><small></small></span></button><button type="button" class="nt-more" aria-label="메모 메뉴" aria-haspopup="menu"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5.5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="18.5" cy="12" r="1.7"/></svg></button></div>
        <div class="nt-fold"><div><ol class="nt-tl"></ol><div class="nt-cp"><div class="nt-ed"><textarea rows="1" maxlength="300"></textarea><div class="nt-mir" aria-hidden="true"><span class="t"></span><span class="gs"></span></div></div><div class="nt-ft"><div class="nt-kd"></div><span role="alert"></span><button type="button" class="nt-send">추가</button></div></div></div></div>`;
      t.pin = document.createElement('button'); t.pin.type = 'button'; t.pin.className = 'note-pin'; t.pin.dataset.id = t.id; t.pin.innerHTML = ICON;
      t.wire = svgEl('path', 'nt-w'); v.rail.append(el); v.layer.append(t.pin); v.svg.append(t.wire);
      const q = s => el.querySelector(s), ta = t.ta = q('textarea');
      q('.nt-top').addEventListener('click', () => toggle(t)); t.pin.addEventListener('click', () => { toggle(t); if (t.open) reveal(t); });
      q('.nt-more').addEventListener('click', ev => { const n = find(t.rid, t.id); if (n) openNoteMenu(ev.currentTarget, { rid: t.rid, id: t.id, carry: t.carry, ok: n.ok, dropFirst: n.steps.length ? () => dropStep(t, n.steps[0]) : null }); });
      [el, t.pin].forEach(x => { x.addEventListener('mouseenter', () => hover(t, true)); x.addEventListener('mouseleave', () => hover(t, false)); });
      ta.addEventListener('input', ev => suggest(t, ev.isComposing)); ta.addEventListener('compositionend', () => setTimeout(() => suggest(t)));
      ta.addEventListener('keydown', ev => {
        if (ev.isComposing) return;
        if (ev.key === 'Tab' && t.ghost && !ev.shiftKey) { ev.preventDefault(); accept(t); }
        else if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); send(t); }
      });
      el.addEventListener('keydown', ev => {               // Esc: 제안 지우기 → 꼬리표 접기. 캔버스 단축키가 같이 눌리지 않게
        if (ev.key !== 'Escape') { if (ev.target === ta) ev.stopPropagation(); return; }
        if (ev.isComposing || !t.open) return; ev.preventDefault(); ev.stopPropagation();
        if (t.ghost) { t.ghost = ''; paint(t); } else { toggle(t, false); if (el.isConnected) q('.nt-top').focus({ preventScroll: true, focusVisible: false }); }
      });
      q('.nt-send').addEventListener('click', () => send(t));
      return t;
    }
    function hover(t, v) { t.hov = v; t.pin.classList.toggle('hv', v); t.el.classList.toggle('hv', v); wires(t.v); }
    const tagName = rid => { const g = groups.find(q => q.rid === rid); return g ? g.tag : ''; };
    const realDiff = i => (diffs[i] || '').split(' · ').filter(x => x && x !== '변화 없음' && !x.startsWith('구멍')).join(' · ');   // 구멍 개수는 인식에 따라 달라져 뺌
    function timeline(t, n) {                              // 내가 쓴 글 사이에, 사진이 바뀌며 달라진 것을 끼워 넣음
      const from = gi(t.rid), stop = n.ok && n.fix && gi(n.fix.rid) >= 0 ? gi(n.fix.rid) : groups.length - 1, out = []; let at = from;
      const pass = to => { for (; at < to; at++) { const d = realDiff(at); if (d && at < stop) out.push({ k: '변화', t: d, auto: groups[at + 1].tag }); } };
      n.steps.forEach((x, i) => { const j = gi(x.rid); if (j > at) pass(j); out.push({ ...x, i }); });
      if (n.steps.length) pass(stop);
      return out;
    }
    function fill(v, t) {
      const n = find(t.rid, t.id), el = t.el, q = s => el.querySelector(s); if (!n) return;
      n.steps = n.steps || [];
      t.ok = !!n.ok; t.pos = posOf(n, t.g, t.carry); t.color = COL[(n.c == null ? notesOf(t.rid).indexOf(n) : n.c) % COL.length];
      [el, t.pin, t.wire].forEach(x => x.style.setProperty('--c', t.color));
      t.pin.style.left = t.pos[0] * 100 + '%'; t.pin.style.top = t.pos[1] * 100 + '%'; t.pin.classList.toggle('carry', t.carry && !n.ok); t.pin.classList.toggle('ok', !!n.ok);
      el.style.order = Math.round(t.pos[0] * 1000); el.classList.toggle('ok', !!n.ok); el.classList.toggle('op', t.open);
      const first = n.steps[0], fixed = n.steps.filter(x => x.k === '고침').pop(), title = first ? (n.ok && !t.open && fixed ? fixed.t : first.t) : '무엇이 문제인가요?';
      q('.nt-x b').textContent = title; q('.nt-x small').textContent = t.carry ? `${tagName(t.rid)}에서 이어짐` : ''; q('.nt-led').setAttribute('aria-label', n.ok && !t.sending ? '고침' : '푸는 중');
      q('.nt-top').setAttribute('aria-expanded', String(t.open)); t.pin.setAttribute('aria-expanded', String(t.open)); t.pin.setAttribute('aria-label', '메모: ' + title);
      const ol = q('.nt-tl'), sig = JSON.stringify([timeline(t, n), n.ok]);
      if (sig !== t.sig) {
        t.sig = sig; ol.textContent = '';
        timeline(t, n).filter(x => x.i !== 0).forEach(x => {   // 첫 글은 제목에 이미 있음
          const li = document.createElement('li'), sm = document.createElement('small'), tx = document.createElement('span');
          li.className = (x.k === '고침' ? 'fx' : x.k === '변화' ? 'au' : '') + (x.at && x.at === t.fresh ? ' nw' : '');
          sm.textContent = x.auto ? `변화 · ${x.auto}` : x.k + (x.rid !== t.rid && tagName(x.rid) ? ' · ' + tagName(x.rid) : ''); tx.textContent = x.t; li.append(sm, tx);
          if (!x.auto) { const b = document.createElement('button'); b.type = 'button'; b.textContent = '×'; b.setAttribute('aria-label', '이 글 지우기'); b.addEventListener('click', () => dropStep(t, x)); li.append(b); }
          ol.append(li);
        });
      }
      q('.nt-cp').hidden = !!n.ok || t.sending;
      const kinds = n.steps.length ? ['시도', '고침'] : ['문제']; if (!kinds.includes(t.kind)) t.kind = kinds[0];
      const kd = q('.nt-kd'); kd.textContent = '';
      if (kinds.length > 1) kinds.forEach(k => { const b = document.createElement('button'); b.type = 'button'; b.textContent = k; b.className = t.kind === k ? 'sel' : ''; b.setAttribute('aria-pressed', String(t.kind === k)); b.addEventListener('click', () => { t.kind = k; fill(v, t); t.ta.focus({ preventScroll: true }); }); kd.append(b); });
      if (!t.busy) suggest(t);
    }
    const blank = t => { const n = find(t.rid, t.id); return t.born && n && !n.steps.length && !t.ta.value.trim(); };   // 방금 붙이고 아무것도 안 쓴 메모
    function toggle(t, want) {
      const v = want == null ? !t.open : want; if (t.sending) return;
      views.forEach(w => w.tags.forEach(o => { if (o !== t && o.open) { o.open = false; if (blank(o)) gone(o); else fill(w, o); } }));
      t.open = v;
      if (!v && blank(t)) { gone(t); return; }
      fill(t.v, t); follow();
      if (v) noteStore.past().then(l => { past = l; if (t.open && !t.busy) suggest(t); }).catch(() => {});
    }
    const gone = t => commit(t.rid, l => l.filter(n => n.id !== t.id));
    function reveal(t) { if (!workArea.classList.contains('canvas')) setTimeout(() => { if (t.el.isConnected) t.el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' }); }, reduceMotion ? 0 : 430); }

    /* --- 흐린 제안 --- */
    function fixIdea(t) {                                  // 고침을 쓸 때: 두 사진의 실제 변화로 만든 문장
      const a = gi(t.rid), me = gi(t.g.rid), b = me > a ? me : groups.length - 1; if (a < 0 || b <= a) return '';
      const part = {}; for (let i = a; i < b; i++) realDiff(i).split(' · ').forEach(x => { const m = x.match(/^(.+) ([+−])(\d+)$/); if (m) part[m[1]] = [m[2], m[3]]; });
      const has = k => part[k], plus = k => part[k] && part[k][0] === '+';
      if (has('저항')) return plus('저항') ? '저항을 넣으니까 해결됐어요.' : '저항을 빼니까 해결됐어요.';
      if (has('LED')) return plus('LED') ? 'LED를 다시 꽂으니까 해결됐어요.' : 'LED를 빼니까 해결됐어요.';
      if (has('점퍼선')) return plus('점퍼선') ? `점퍼선 ${part['점퍼선'][1]}개를 더 꽂으니까 해결됐어요.` : `점퍼선 ${part['점퍼선'][1]}개를 빼니까 해결됐어요.`;
      if (plus('GND')) return 'GND를 연결하니까 해결됐어요.';
      if (plus('5V')) return '5V를 연결하니까 해결됐어요.';
      const now = groups[b].issues().map(i => i.text), lost = groups[a].issues().find(i => !now.includes(i.text));
      return lost ? `"${lost.text}" 문제가 없어졌어요.` : '';
    }
    function suggest(t, composing) {
      const v = t.ta.value; t.ghost = '';
      const n = find(t.rid, t.id);
      if (!composing && n && !n.ok && t.kind !== '문제') {
        const idea = t.kind === '고침' ? fixIdea(t) : '';
        if (idea && idea !== v && idea.startsWith(v)) t.ghost = idea.slice(v.length);
        else if (v.trim().length >= 2) {
          const s = [...past.filter(x => x.k === t.kind).map(x => x.t).reverse(), ...COMMON[t.kind]].find(x => x !== v && x.startsWith(v));
          if (s) t.ghost = s.slice(v.length);
        }
      }
      paint(t);
    }
    function paint(t) {
      const mir = t.el.querySelector('.nt-mir'), gs = mir.querySelector('.gs'); mir.querySelector('.t').textContent = t.ta.value; gs.textContent = '';
      t.ta.setAttribute('aria-label', t.kind + ' 쓰기'); t.el.querySelector('.nt-ft span').textContent = '';
      if (!t.ghost && !t.ta.value) { const h = document.createElement('i'); h.textContent = { 문제: '예: LED가 안 켜져요', 시도: '무엇을 해 봤나요?', 고침: '어떻게 고쳤나요?' }[t.kind]; gs.append(h); }
      t.ghost.split(/( )/).forEach(w => {                  // 줄바꿈은 낱말 사이에서만
        if (w === ' ') { gs.append(' '); return; } if (!w) return;
        const o = document.createElement('span'); o.style.whiteSpace = 'nowrap'; [...w].forEach(c => { const e = document.createElement('span'); e.className = 'g'; e.textContent = c; o.append(e); }); gs.append(o);
      });
      [...gs.querySelectorAll('.g')].forEach((e, i) => setTimeout(() => e.classList.add('s'), reduceMotion ? 0 : i * 8));
      if (t.ghost) { const b = document.createElement('kbd'); b.textContent = 'Tab'; b.addEventListener('pointerdown', ev => ev.preventDefault()); b.addEventListener('click', () => accept(t)); gs.append(b); }
      t.ta.style.height = 'auto'; t.ta.style.height = Math.max(30, mir.scrollHeight, t.ta.scrollHeight) + 'px';
    }
    async function accept(t) {                             // 흐린 글자가 왼쪽부터 통통 튀며 진해짐
      if (!t.ghost || t.busy) return; t.busy = true; t.ta.readOnly = true;
      const g = t.ghost, gs = t.el.querySelector('.gs'), kb = gs.querySelector('kbd'); if (kb) kb.remove(); t.ghost = '';
      for (const e of gs.querySelectorAll('.g')) { e.classList.add('s', 'ok'); if (!reduceMotion) await wait(16); }
      await wait(reduceMotion ? 0 : 380); t.busy = false; t.ta.readOnly = false; if (!t.ta.isConnected) return;
      t.ta.value += g; suggest(t); t.ta.focus({ preventScroll: true }); t.ta.setSelectionRange(t.ta.value.length, t.ta.value.length);
    }
    async function send(t) {
      if (t.busy || t.sending) return;
      const text = t.ta.value.trim(); if (!text) { t.el.querySelector('.nt-ft span').textContent = '내용을 먼저 적어 주세요'; t.ta.focus({ preventScroll: true }); return; }
      const step = { k: t.kind, t: text, at: Date.now(), rid: t.g.rid }, fix = t.kind === '고침'; t.ta.value = ''; t.fresh = step.at; t.born = false;
      if (!fix) { change(t.rid, t.id, n => n.steps.push(step)); t.ta.focus({ preventScroll: true }); follow(); return; }
      t.sending = true; change(t.rid, t.id, n => { n.steps.push(step); n.ok = true; n.fix = { rid: t.g.rid, x: t.pos[0], y: t.pos[1] }; });   // 저장은 바로, 불은 전기가 닿은 뒤에 켜짐
      t.el.classList.add('wait');
      if (!reduceMotion) {
        const f = svgEl('path', 'nt-flow'), d = pathOf(t.v, t); f.setAttribute('d', d); t.v.svg.append(f); const L = f.getTotalLength(); f.style.strokeDasharray = `28 ${Math.ceil(L) + 60}`;
        f.animate([{ strokeDashoffset: 28 }, { strokeDashoffset: -L }], { duration: 750, easing: 'ease-in-out', fill: 'forwards' }); await wait(680); f.remove();
      }
      t.kind = '시도'; t.sending = false; t.el.classList.remove('wait'); if (!t.el.isConnected) return;
      t.el.classList.add('lit'); fill(t.v, t); follow(); const top = t.el.querySelector('.nt-top'); if (document.activeElement === document.body || t.el.contains(document.activeElement)) top.focus({ preventScroll: true, focusVisible: false });
    }
    async function dropStep(t, x) {
      const n = find(t.rid, t.id); if (!n || t.sending) return;
      if (!(await askUser({ title: '이 글을 지울까요?', desc: `"${x.t.length > 40 ? x.t.slice(0, 40) + '…' : x.t}" 되돌릴 수 없어요.`, ok: '지우기', danger: true }))) return;
      change(t.rid, t.id, m => { m.steps = m.steps.filter(q => !(q.at === x.at && q.t === x.t && q.k === x.k)); if (m.ok && !m.steps.some(q => q.k === '고침')) { m.ok = false; delete m.fix; } });
      follow();
    }
    const tagOf = (main, rid, id) => { const v = views.get(main); return v && v.tags.get(rid + '/' + id); };
    function drawIn(t) { if (reduceMotion) return; wires(t.v); const L = t.wire.getTotalLength(); t.wire.animate([{ strokeDasharray: L, strokeDashoffset: L }, { strokeDasharray: L, strokeDashoffset: 0 }], { duration: 520, easing: 'cubic-bezier(.2,.85,.25,1)' }); t.el.classList.add('in'); t.pin.classList.add('in'); }
    noteUI = {
      draw, wipe,
      add(main, x, y) {                                    // 자리를 정하면 선이 꽂히고 꼬리표가 열려 바로 쓸 수 있음
        const g = groups.find(q => q.main === main); if (!g) return false;
        const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6), hole = holeAt(main, x, y), l = notesOf(g.rid), c = l.length ? (Math.max(...l.map((n, i) => n.c == null ? i : n.c)) + 1) % COL.length : gi(g.rid) % COL.length;
        commit(g.rid, q => [...q, { id, at: Date.now(), c, x, y, ...(hole ? { hole } : {}), steps: [], ok: false }]);
        const t = tagOf(main, g.rid, id); if (!t) return false;
        t.born = true; drawIn(t); toggle(t, true); t.ta.focus({ preventScroll: true }); reveal(t); return true;
      },
      move(ref, main, x, y) {
        const g = groups.find(q => q.main === main), n = find(ref.rid, ref.id); if (!g || !n) return false;
        const hole = holeAt(main, x, y), put = m => { m.x = x; m.y = y; if (hole) m.hole = hole; else delete m.hole; return m; };
        if (g.rid === ref.rid) change(ref.rid, ref.id, put);
        else { const m = put(copy([n])[0]); if (m.fix && m.fix.rid === g.rid) delete m.fix; commit(g.rid, l => [...l, m]); commit(ref.rid, l => l.filter(q => q.id !== ref.id)); }
        const t = tagOf(main, g.rid, ref.id); if (t) drawIn(t); return true;
      },
      reopen(ref) { change(ref.rid, ref.id, n => { n.ok = false; delete n.fix; }); follow(); },
      async remove(ref) {
        const n = find(ref.rid, ref.id); if (!n) return;
        if (n.steps.length && !(await askUser({ title: '이 메모를 삭제할까요?', desc: `적은 글 ${n.steps.length}개도 함께 삭제되고 되돌릴 수 없어요.`, ok: '길게 눌러 삭제', danger: true, hold: true }))) return;
        commit(ref.rid, l => l.filter(q => q.id !== ref.id)); follow();
      },
    };
  })();

