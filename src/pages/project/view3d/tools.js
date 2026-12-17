part(() => {
  /* ---------- 3D 편집 도구: 다른 회로 편집기(브레드보드 시뮬레이터)에서 흔히 쓰는 것들 ----------
     · 구멍에 마우스를 올리면 함께 이어진 구멍(세로 5칸 / 전원 줄 전체)을 강조하고 이름을 보여 줌
     · 부품을 끄는 동안 놓으면 꽂힐 구멍을 미리 강조 (꽂을 수 없으면 빨강)
     · 부품을 누르면 선택: 돌리기(R) · 삭제(Delete) · 색 바꾸기(점퍼선 1~8)
     · 되돌리기(⌘Z) · 다시 실행(⌘⇧Z) · 보기 단추(위치 조정 · 위에서 · 확대 · 축소) · 단축키 도움말(?)
     · 3D 단추에 마우스를 올리면 3D 도구를 미리 불러 와 처음 열 때 기다리는 시간을 줄임 */
  let v3Sel = null, v3Hl = null, v3SelBox = null, v3Nets = null;   // v3Sel = {k, i}: 선택한 부품
  const v3UndoList = [], v3RedoList = [], V3_UNDO_MAX = 60;
  const v3SelBar = $('v3dSel'), v3SelName = $('v3dSelName'), v3SelColors = $('v3dSelColors'), v3Tip = $('v3dTip'), v3Help = $('v3dHelp');
  const V3_HUES = [...document.querySelectorAll('#v3dBin .v3d-item[data-hue]')].map(b => ({ hex: b.dataset.hue, name: b.textContent.trim().replace(/^LED\s*/, '') }));
  const V3_ROWS = 'abcdefghij';

  function v3ToolsSetup() {                                 // 장면을 만들 때 한 번: 구멍 강조판 · 선택 테두리 · 구멍 묶음표
    const T = v3T;
    v3Hl = document.createElement('canvas'); v3Hl.className = 'v3d-hl'; v3.renderer.domElement.after(v3Hl);   // 구멍 강조는 3D 위에 덧그림: 마우스만 움직일 때 3D를 다시 그리지 않아 말풍선이 안 끊김
    v3SelBox = new T.Box3Helper(new T.Box3(), new T.Color('#d42a25')); v3SelBox.visible = false; v3.scene.add(v3SelBox);
    v3Nets = new Map(); for (const sp of v3.spots) { const k = v3Net(sp); if (!v3Nets.has(k)) v3Nets.set(k, []); v3Nets.get(k).push(sp); }
  }
  const v3HoleName = ([x, y]) => isRail(y) ? `${y <= 1 ? '아래' : '위'} 전원 ${y === 0 || y === 13 ? '바깥' : '안쪽'} ${x + 1}` : unitHole(V3_ROWS[y - 2], x + 1);
  /* 구멍 강조: holes 와 이어진 구멍을 모두 칠함. color 를 안 주면 지움 */
  let v3Marked = [], v3MarkColor = '';
  function v3Mark(holes, color = '#2bb36a') {
    if (!v3Hl) return;
    const seen = new Map();
    for (const h of holes || []) for (const sp of v3Nets.get(v3Net(h)) || [h]) if (seen.size < 64) seen.set(sp[0] + ',' + sp[1], sp);
    if (!seen.size && !v3Marked.length) return;
    v3Marked = [...seen.values()]; v3MarkColor = color; v3Paint();
  }
  function v3Paint() {                                      // 강조할 구멍을 지금 화면 위치에 칠함 (3D를 그릴 때마다도 부름)
    if (!v3Hl) return;
    const w = v3Stage.clientWidth, h = v3Stage.clientHeight, k = Math.min(devicePixelRatio || 1, 2), g = v3Hl.getContext('2d');
    if (v3Hl.width !== Math.round(w * k) || v3Hl.height !== Math.round(h * k)) { v3Hl.width = Math.round(w * k); v3Hl.height = Math.round(h * k); }
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); if (!v3Marked.length) return;
    v3.camera.updateMatrixWorld(); g.globalAlpha = .62; g.fillStyle = v3MarkColor; g.beginPath();
    for (const sp of v3Marked) {
      const c = v3Pos(sp[0], sp[1], .06);
      [[-.41, -.41], [.41, -.41], [.41, .41], [-.41, .41]].forEach(([dx, dz], n) => {
        const p = c.clone(); p.x += dx; p.z += dz; p.project(v3.camera); g[n ? 'lineTo' : 'moveTo']((p.x + 1) / 2 * w, (1 - p.y) / 2 * h); });
      g.closePath();
    }
    g.fill();
  }
  /* 구멍 정보 말풍선: 마우스가 움직일 때마다 바로 그 자리에 붙음(따라오며 늦지 않게). 구멍 사이를 지나도 잠깐은 그대로 두어 깜빡이지 않음 */
  let v3TipKey = '', v3TipOff = 0, v3TipSized = '', v3TipW = 0, v3TipH = 0;
  function v3TipAt(x, y) {                                  // pointermove 마다 부름: 위치만 옮김
    if (v3Tip.hidden) return;
    const r = v3Stage.getBoundingClientRect();
    if (v3TipKey !== v3TipSized) { v3TipSized = v3TipKey; v3TipW = v3Tip.offsetWidth; v3TipH = v3Tip.offsetHeight; }   // 크기는 글자가 바뀔 때만 잼
    const px = x - r.left, py = y - r.top, left = px + 12 + v3TipW > r.width ? px - 12 - v3TipW : px + 12, top = py + 14 + v3TipH > r.height ? py - 14 - v3TipH : py + 14;
    v3Tip.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
  }
  function v3HoverHole(e, now) {                            // 빈 곳에 마우스를 올리면 가장 가까운 구멍과 이어진 구멍
    if (v3WireFrom && !e) return; const at = e && v3HoleAt(e, 1.6);   // 1.6: 가운데 홈(3칸)·전원줄 사이 홈 위에서도 가까운 구멍을 계속 보여 줌
    if (!at) {
      clearTimeout(v3TipOff);
      const off = () => { v3Tip.hidden = true; v3TipKey = ''; v3Mark(null); };
      if (now || !e) off(); else v3TipOff = setTimeout(off, 180);   // 보드 밖·가운데 홈을 잠깐 지날 때는 바로 끄지 않음
      return;
    }
    clearTimeout(v3TipOff);
    const key = at[0] + ',' + at[1];
    if (key !== v3TipKey) {                                 // 구멍이 바뀔 때만 글자와 강조를 바꿈
      v3TipKey = key;
      const n = (v3Nets.get(v3Net(at)) || []).length;
      v3Tip.textContent = `${v3HoleName(at)} · ${isRail(at[1]) ? '가로 줄 전체' : `세로 ${n}칸`} 연결`;
      v3Mark(v3WireFrom ? [v3WireFrom.at, at] : [at]);
    }
    const was = v3Tip.hidden; v3Tip.hidden = false; if (was) v3TipAt(e.clientX, e.clientY);
  }
  function v3DropHint(h, trash) {                           // 끄는 동안: 놓으면 꽂힐 구멍
    clearTimeout(v3TipOff); v3Tip.hidden = true; v3TipKey = '';
    if (trash || h.i < 0) { v3Mark(null); return; }
    const it = v3M[h.k][h.i];
    if (h.end) { const hole = v3HoleNear(h.endW, 2.2); v3Mark(hole && [hole]); return; }
    const legs = h.k === 'J' ? [it.a.h, it.b.h] : it.legs; if (!legs.every(Boolean)) return;
    const at = v3HoleNear(v3Pos(legs[0][0], legs[0][1]).add(h.off));
    const to = at ? legs.map(q => [q[0] + at[0] - legs[0][0], q[1] + at[1] - legs[0][1]]) : legs;
    v3Mark(to.filter(v3Ok), to.every(v3Ok) ? '#2bb36a' : '#e5484d');
  }

  /* ---------- 선택 ---------- */
  const v3PartName = (k, it) => k === 'X' ? { C: '커패시터', D: '다이오드', B: '부저', P: '조도 센서', V: `가변저항 10kΩ ${Math.round((it.pos ?? 1) * 100)}% (다시 누르거나 휠)`, G: 'RGB LED', N: 'NPN 트랜지스터(C·B·E)', E: '서보 모터(GND·VCC·신호)', 7: '7세그먼트(공통 음극)', U: '초음파 센서(VCC·Trig·Echo·GND)', S: it.on ? '버튼(눌림 · 한 번 더 누르면 뗌)' : '버튼(한 번 더 누르면 눌림)' }[it.t] : k === 'J' ? '점퍼선' : k === 'R' ? '저항 ' + unitRes() : 'LED ' + ((V3_HUES.find(h => h.hex.toLowerCase() === String(it.hue).toLowerCase()) || {}).name || '');
  function v3Select(s) {
    v3Sel = s && v3M && v3M[s.k] && v3M[s.k][s.i] ? { k: s.k, i: s.i } : null;
    v3SelBar.hidden = !v3Sel;
    if (v3Sel) {
      const it = v3M[v3Sel.k][v3Sel.i], ends = v3Sel.k === 'J' ? [it.a, it.b].map(e => e.h ? v3HoleName(e.h) : e.pin || '핀 안 고름') : it.legs.map(v3HoleName);
      v3SelName.textContent = `${v3PartName(v3Sel.k, it)} · ${ends.join(' – ')}`;
      const list = v3Sel.k === 'J' ? V3_PAL.map((hex, n) => ({ hex, name: `색 ${n + 1}` })) : v3Sel.k === 'L' ? V3_HUES : [];
      const cur = String(v3Sel.k === 'J' ? it.color : it.hue).toLowerCase();
      v3SelColors.replaceChildren(...list.map((c, n) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'v3d-swatch'; b.style.setProperty('--c', c.hex);
        b.setAttribute('aria-label', (v3Sel.k === 'J' ? `점퍼선 색 ${n + 1}` : `LED ${c.name}`)); b.title = b.getAttribute('aria-label') + (v3Sel.k === 'J' ? ` (${n + 1})` : '');
        b.setAttribute('aria-pressed', String(c.hex.toLowerCase() === cur)); b.addEventListener('click', () => v3Recolor(c.hex)); return b;
      }));
      v3SelColors.hidden = !list.length;
      $('v3dRotate').disabled = v3Sel.k === 'J' && !(it.a.h && it.b.h);
    }
    v3SelSync(); if (v3) v3Draw();
  }
  function v3SelCheck() { if (v3Sel && !(v3M && v3M[v3Sel.k] && v3M[v3Sel.k][v3Sel.i])) v3Select(null); }
  function v3SelSync() {                                    // 선택 테두리를 부품에 맞춤 (끄는 동안에도 따라감)
    if (!v3SelBox) return;
    const grp = v3Sel && v3.items.get(v3Sel.k + v3Sel.i);
    v3SelBox.visible = !!grp; if (!grp) return;
    const box = v3SelBox.box.makeEmpty(); grp.updateMatrixWorld(true);
    grp.traverse(o => { if (o.isMesh) box.expandByObject(o); });
    box.expandByScalar(.25);
  }

  /* ---------- 되돌리기: 바꾸기 전 모습을 쌓아 둠 ---------- */
  function v3Track(before) {
    if (!before || before === JSON.stringify(v3M)) return;
    v3UndoList.push(before); if (v3UndoList.length > V3_UNDO_MAX) v3UndoList.shift(); v3RedoList.length = 0; v3UndoSync();
  }
  function v3UndoSync() { $('v3dUndo').disabled = !v3UndoList.length; $('v3dRedo').disabled = !v3RedoList.length; }
  function v3Step(back) {
    const from = back ? v3UndoList : v3RedoList, to = back ? v3RedoList : v3UndoList; if (!from.length || !v3M || v3Hold) return;
    to.push(JSON.stringify(v3M)); v3M = JSON.parse(from.pop()); v3Edited = true; v3Select(null); v3Parts(); v3UndoSync();
    v3Say(''); v3Flash(back ? '되돌림' : '다시 실행');
  }
  function v3Edit(fn) {                                     // 선택한 부품을 바꾸고 다시 그림
    if (!v3Sel || !v3M || v3Hold) return; const before = JSON.stringify(v3M), keep = { ...v3Sel };
    if (fn(v3M[keep.k][keep.i]) === false) return;
    v3Edited = true; v3Track(before); v3Parts(); v3Select(v3M[keep.k][keep.i] ? keep : null);
  }
  const v3Rotate = () => v3Edit(it => {                     // 첫 다리를 축으로 90°씩: 꽂을 수 있는 첫 방향으로
    if (it.t === '7') { v3Flash('7세그먼트: 가운데 홈에 걸친 방향만 가능'); return false; }
    const legs = v3Sel.k === 'J' ? [it.a.h, it.b.h] : it.legs; if (!legs.every(Boolean)) return false;
    const a = legs[0], turns = [([x, y]) => [-y, x], ([x, y]) => [-x, -y], ([x, y]) => [y, -x]]
      .map(f => legs.map(q => { const [dx, dy] = f([q[0] - a[0], q[1] - a[1]]); return [a[0] + dx, a[1] + dy]; })).filter(l => l.every(v3Ok));
    const to = turns.find(l => new Set(l.map(v3Net).map(String)).size === l.length) || turns[0];   // 다리가 같은 세로 5칸에 함께 들어가면 부품이 쓸모없으니 다른 방향부터
    if (to) { if (v3Sel.k === 'J') it.b = { h: to[1] }; else it.legs = to; return; }
    v3Flash('돌릴 자리 없음'); return false;
  });
  function v3Remove() {
    if (!v3Sel || !v3M || v3Hold) return; const before = JSON.stringify(v3M);
    v3M[v3Sel.k].splice(v3Sel.i, 1); v3Edited = true; v3Select(null); v3Track(before); v3Parts(); v3Flash('뺌 · ⌘Z로 되돌리기');
  }
  const v3Recolor = hex => v3Edit(it => { if (v3Sel.k === 'J') it.color = hex; else if (v3Sel.k === 'L') it.hue = hex; else return false; });
  let v3FlashT = 0;
  function v3Flash(text) { const el = $('v3dFlash'); el.textContent = text; el.hidden = false; clearTimeout(v3FlashT); v3FlashT = setTimeout(() => { el.hidden = true; }, 1600); }

  /* ---------- 보기 ---------- */
  function v3TopView() {                                    // 위에서 똑바로: 보드 전체가 보이는 거리 (보관함에 가리지 않게)
    const t = Math.tan(16 * Math.PI / 180), binW = v3Bin.classList.contains('closed') ? 0 : v3Bin.offsetWidth || 0;
    const W = Math.max(200, (v3Stage.clientWidth || 800) - binW), H = v3Stage.clientHeight || 600, r = Math.max(96 / (2 * t * W / H), 34 / (2 * t)) * 1.06;
    const o = { tx: -14, ty: 0, tz: 0, th: 2 * Math.PI * Math.round(v3View.th / (2 * Math.PI)), ph: .02, r }, k = r / H * .573;
    o.tx += binW / 2 * Math.cos(o.th) * k; o.tz -= binW / 2 * Math.sin(o.th) * k; return o;
  }
  function v3HelpOpen(open) { v3Help.hidden = !open; $('v3dHelpBtn').setAttribute('aria-expanded', String(open)); }
  const v3Actions = {
    undo: () => v3Step(true), redo: () => v3Step(false),
    home: () => v3Home(), layout: () => v3LayoutSet(!v3Layout), top: () => v3Fly(v3TopView(), 700), fit: () => v3Fly(v3Top(), 700),   // fit: 캔버스에서 보던 사진 자리·크기·방향 그대로 위에서
    zin: () => v3ZoomBy(1 / 1.25), zout: () => v3ZoomBy(1.25),
    help: () => v3HelpOpen(v3Help.hidden),
    rotate: v3Rotate, remove: v3Remove, deselect: () => { v3WireStop(); v3Select(null); },
  };
  v3Stage.addEventListener('click', e => { const b = e.target.closest('[data-v3]'); if (b && !b.disabled && v3) { v3Tw = null; v3Actions[b.dataset.v3](); } });
  ['pointerdown', 'dblclick', 'wheel'].forEach(t => [v3SelBar, v3Help].forEach(el => el.addEventListener(t, e => e.stopPropagation(), { passive: true })));   // 단추를 눌러도 화면이 돌거나 부품이 잡히지 않게

  /* ---------- 단축키: 3D가 열려 있으면 캔버스 단축키보다 먼저 (캔버스의 ⌘Z가 보이지 않는 사진을 바꾸지 않게) ---------- */
  document.addEventListener('keydown', e => {
    if (!v3 || v3Stage.hidden || !v3Stage.classList.contains('in') || document.querySelector('dialog[open]')) return;
    const a = e.target; if (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName || '')) return;
    const mod = e.metaKey || e.ctrlKey, k = e.key.charCodeAt(0) > 127 && /^Key[A-Z]$/.test(e.code) ? e.code[3].toLowerCase() : e.key.toLowerCase(); let act = null;   // 한글 입력 상태면 자판 자리로 읽음
    if (mod && k === 'z') act = e.shiftKey ? 'redo' : 'undo';
    else if (mod && k === 'y') act = 'redo';
    else if (mod || e.altKey) return;
    else if (e.key === 'Escape') act = !v3Help.hidden ? 'help' : v3Layout ? 'layout' : v3WireFrom ? 'deselect' : v3Sel ? 'deselect' : null;
    else if ((e.key === 'Delete' || e.key === 'Backspace') && v3Sel) act = 'remove';
    else if (k === 'r' && v3Sel) act = 'rotate';
    else if (e.key === '+' || e.key === '=') act = 'zin';
    else if (e.key === '-' || e.key === '_') act = 'zout';
    else if (e.key === '0') act = 'home';
    else if (k === 'f') act = 'fit';
    else if (k === 't') act = 'top';
    else if (k === 'm') act = 'layout';                       // 위치 조정 켜기·끄기
    else if (e.key === '?') act = 'help';
    else if (/^[1-8]$/.test(e.key) && v3Sel && v3Sel.k === 'J') { e.preventDefault(); e.stopImmediatePropagation(); v3Recolor(V3_PAL[+e.key - 1]); return; }
    if (!act) return;
    e.preventDefault(); e.stopImmediatePropagation(); v3Tw = null; v3Actions[act]();
  }, true);

  /* ---------- 미리 불러오기: 3D 단추에 마우스를 올리거나 포커스가 가면 Three.js 를 받아 두고, 한가할 때 장면도 미리 만듦 ---------- */
  const v3Warm = () => { if (v3) return; v3Three().then(() => (window.requestIdleCallback || setTimeout)(() => { if (!v3 && v3T) { v3Setup(); v3Prewarm(); } })).catch(() => {}); };
  document.querySelectorAll('[data-tool="view3d"]').forEach(b => { b.addEventListener('pointerenter', v3Warm, { once: true }); b.addEventListener('focus', v3Warm, { once: true }); });
  v3UndoSync();

  /* ---------- 3D 아래 코드 창: 코드 탭의 코드·실행·컴파일을 그대로 씀 (여기서 고치면 코드 탭 편집기에 넣고, 단추는 코드 탭 단추를 누름) ---------- */
  const v3Code = $('v3dCode'), v3CodeEd = $('v3dCodeEd'), v3CodeNums = $('v3dCodeNums');
  function v3CodeNumbers() { const n = v3CodeEd.value.split('\n').length; v3CodeNums.textContent = Array.from({ length: n }, (_, i) => i + 1).join('\n'); v3CodeNums.scrollTop = v3CodeEd.scrollTop; }
  function v3CodeState() {                                  // 실행·컴파일 상태를 코드 탭에서 읽어 옴
    if (v3Code.hidden) return;
    const on = $('codeRun').getAttribute('aria-pressed') === 'true', shown = id => { const el = $(id); return el && !el.closest('[hidden]:not(#panel-code)') ? el.textContent.trim() : ''; };
    $('v3dCodeRun').disabled = on; $('v3dCodeStop').disabled = !on; $('v3dCodeCompile').hidden = $('codeCompile').hidden; $('v3dCodeCompile').disabled = $('codeCompile').disabled;
    $('v3dCodeFile').textContent = $('codeFile').textContent;
    const issue = $('compilerIssues').hidden ? '' : $('compilerIssues').firstElementChild?.textContent.trim();
    $('v3dCodeStatus').textContent = [on ? '실행 중' : '', shown('compilerStatus'), issue, shown('unoStatus')].filter(Boolean).join(' · ');
  }
  function v3CodeOpen(open) {
    if (v3Code.hidden === !open) return;
    v3Code.hidden = !open; v3Stage.parentElement.classList.toggle('v3code', open); $('v3dCodeOpen').setAttribute('aria-expanded', String(open));
    if (open) { v3CodeEd.value = $('codeEd').value; v3CodeNumbers(); v3CodeState(); }
  }
  new MutationObserver(v3CodeState).observe($('panel-code'), { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['aria-pressed', 'hidden', 'disabled'] });
  const v3CodePush = () => { const ed = $('codeEd'); if (ed.value !== v3CodeEd.value) { ed.value = v3CodeEd.value; ed.dispatchEvent(new Event('input', { bubbles: true })); } v3CodeNumbers(); };
  v3CodeEd.addEventListener('input', v3CodePush);
  v3CodeEd.addEventListener('scroll', () => { v3CodeNums.scrollTop = v3CodeEd.scrollTop; });
  v3CodeEd.addEventListener('keydown', e => {
    if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); v3CodeEd.setRangeText('  ', v3CodeEd.selectionStart, v3CodeEd.selectionEnd, 'end'); v3CodePush(); }
    else if ((e.metaKey || e.ctrlKey) && e.code === 'KeyS') e.preventDefault();   // 코드는 저절로 저장됨
  });
  $('v3dCodeOpen').addEventListener('click', () => v3CodeOpen(v3Code.hidden));
  ['pointerdown', 'dblclick'].forEach(t => $('v3dCodeOpen').addEventListener(t, e => e.stopPropagation()));   // 뒤의 3D가 눌림을 가로채지 않게
  $('v3dCodeClose').addEventListener('click', () => v3CodeOpen(false));
  addEventListener('hashchange', () => v3CodeOpen(false));   // 다른 프로젝트·화면으로 가면 닫음 (앞 프로젝트 코드가 남아 덮어쓰지 않게)
  $('v3dCodeCompile').addEventListener('click', () => $('codeCompile').click());
  $('v3dCodeRun').addEventListener('click', () => { if ($('codeRun').getAttribute('aria-pressed') !== 'true') $('codeRun').click(); });
  $('v3dCodeStop').addEventListener('click', () => { if ($('codeRun').getAttribute('aria-pressed') === 'true') $('codeRun').click(); });
  ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'gesturestart', 'gesturechange', 'click', 'dblclick', 'contextmenu'].forEach(t => v3Code.addEventListener(t, e => e.stopPropagation(), { passive: true }));   // 뒤의 2D 캔버스가 같이 움직이지 않게
});
