part(() => {
    const objOf = el => objList.find(o => o.el === el);
    const pts = new Map(); let pinch = null, marq = null;   // 터치 두 손가락: 확대·축소 + 이동 / marq: 끌어서 고르는 사각형
    const pinchState = () => { const [a, b] = [...pts.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; };
    const screenBox = o => { const z = cam.z.x, l = cam.x.x + o.x.x * z, t = cam.y.x + o.y.x * z; return { l, t, r: l + o.el.offsetWidth * o.s.x * z, b: t + o.el.offsetHeight * o.s.x * z }; };
    grid.addEventListener('pointerdown', e => {
      if (on && e.pointerType === 'touch') {
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pts.size === 2) { drag = null; marq = null; mq.style.display = 'none'; const p = pinchState(), r = grid.getBoundingClientRect(); pinch = { d: p.d, mx: p.mx - r.left, my: p.my - r.top, cx: cam.x.x, cy: cam.y.x, z: cam.z.x }; return; }
        if (pts.size > 2) return;
      }
      if (!on || e.button > 1) return;
      if (e.button === 0 && e.ctrlKey && /Mac/i.test(navigator.platform)) return;   // 맥 Ctrl+클릭 = 우클릭 (메뉴가 열리기 전에 고르기가 바뀌지 않게)
      if (typing() && !e.target.closest('input, textarea, select')) document.activeElement.blur();   // 캔버스를 누르면 입력칸에서 빠져나와 단축키가 동작
      const oe = e.target.closest('.work-main, .circuit'), o = oe && objOf(oe);
      const hard = e.target.closest('button, summary, input, a, label, textarea, select, canvas, .rb, .rlist, .linkslot');
      const ctl = e.target.closest('button, summary, input, a, label, textarea, select, .linkslot');   // 누르면 바로 동작해야 하는 조작부
      let kind = null; noClick = false;
      if (e.target.closest('.cvtools, .cvx-btn, .cv-menu')) return;
      if (e.target.closest('.cvscale')) kind = 'scale';
      else if (tool === 'hand' || space || e.button === 1) kind = 'pan';                  // 손 도구 · Space+드래그 · 가운데 버튼: 화면 이동
      else if (tool === 'zoom' && !hard) { zoomAt(e, e.altKey ? 1 / 1.4 : 1.4); return; } // 확대 도구: 클릭 확대, Alt+클릭 축소
      else if (e.target.closest('.wr-ui')) kind = 'pan';                                  // 점퍼선 편집 중: 사진의 빈 곳은 화면 이동
      else if (e.target.closest('.cvgrip')) kind = 'move';                                // 사진 위 손잡이
      else if (!o) kind = e.pointerType === 'touch' ? 'pan' : 'marquee';                 // 빈 곳: 끌어서 고르기 (터치는 화면 이동)
      else if (!ctl) kind = hard ? 'press' : 'move';   // 사진(점퍼선 고르기)·말풍선 위는 5px 넘게 끌 때부터 이동, 그냥 누르면 원래 클릭 동작
      if (!kind) return;
      if (o && e.shiftKey && kind !== 'scale' && kind !== 'pan') {   // Shift+클릭: 묶음 단위로 고르기에 더하기/빼기
        e.preventDefault(); const u = unitOf(o), all = u.every(x => selSet.has(x)), next = new Set(selSet);
        u.forEach(x => all ? next.delete(x) : next.add(x)); setSel([...next]); if (kind === 'press') noClick = true; return;
      }
      if (kind === 'marquee') {
        e.preventDefault(); const r = grid.getBoundingClientRect();
        marq = { x0: e.clientX - r.left, y0: e.clientY - r.top, base: e.shiftKey ? new Set(selSet) : new Set() }; if (!e.shiftKey) setSel([]);
        drag = { kind }; try { grid.setPointerCapture(e.pointerId); } catch {} return;
      }
      if (kind !== 'press') e.preventDefault();
      if (o && kind !== 'pan' && !selSet.has(o)) setSel(unitOf(o));   // 누른 것이 골라져 있지 않으면 그 묶음을 고름 (같이 움직임)
      const items = kind === 'pan' ? [] : selList().map(x => [x, x.x.x, x.y.x, x.s.x]);
      drag = { kind, o, id: e.pointerId, sx: e.clientX, sy: e.clientY, cx: cam.x.x, cy: cam.y.x, items, bb: items.length ? bboxOf(items.map(i => i[0]), true) : null, s0: o ? o.s.x : 1, w: o ? o.el.offsetWidth : 1, ox0: o ? o.x.x : 0, moved: false };
      if (kind === 'press') return;
      workArea.classList.add('grabbing');
      try { grid.setPointerCapture(e.pointerId); } catch {}
    });
    function snapMove(mx, my, free) {                      // 끌 때 다른 사진·카드의 가장자리·가운데와 맞으면 달라붙고 빨간 안내선 표시 (Alt: 끔)
      gLx.style.display = gLy.style.display = 'none';
      if (free || !drag.bb) return [mx, my];
      const z = Math.max(.05, cam.z.x), th = 6 / z, mov = new Set(drag.items.map(i => i[0])), others = visibleObjs().filter(o => !mov.has(o));
      const B = drag.bb, mine = { x: [B.l + mx, (B.l + B.r) / 2 + mx, B.r + mx], y: [B.t + my, (B.t + B.b) / 2 + my, B.b + my] };
      let bx = null, by = null;
      for (const o of others) {
        const ob = bboxOf([o]), ox = [ob.l, (ob.l + ob.r) / 2, ob.r], oy = [ob.t, (ob.t + ob.b) / 2, ob.b];
        for (const c of ox) for (const m of mine.x) { const d = c - m; if (Math.abs(d) < th && (!bx || Math.abs(d) < Math.abs(bx.d))) bx = { d, c, ob }; }
        for (const c of oy) for (const m of mine.y) { const d = c - m; if (Math.abs(d) < th && (!by || Math.abs(d) < Math.abs(by.d))) by = { d, c, ob }; }
      }
      const w = (1 / z).toFixed(3);
      if (bx) { mx += bx.d; const t0 = Math.min(bx.ob.t, B.t + my), t1 = Math.max(bx.ob.b, B.b + my); Object.entries({ x1: bx.c, x2: bx.c, y1: t0 - 20 / z, y2: t1 + 20 / z }).forEach(([k, v]) => gLx.setAttribute(k, v.toFixed(1))); gLx.style.strokeWidth = w; gLx.style.display = ''; }
      if (by) { my += by.d; const l0 = Math.min(by.ob.l, B.l + mx), l1 = Math.max(by.ob.r, B.r + mx); Object.entries({ y1: by.c, y2: by.c, x1: l0 - 20 / z, x2: l1 + 20 / z }).forEach(([k, v]) => gLy.setAttribute(k, v.toFixed(1))); gLy.style.strokeWidth = w; gLy.style.display = ''; }
      return [mx, my];
    }
    grid.addEventListener('pointermove', e => {
      if (pts.has(e.pointerId)) pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && pts.size >= 2) {
        const p = pinchState(), r = grid.getBoundingClientRect(), z1 = clamp(pinch.z * p.d / pinch.d, MIN_Z, MAX_Z), px = p.mx - r.left, py = p.my - r.top;
        snap(cam.z, z1); snap(cam.x, px - (pinch.mx - pinch.cx) * z1 / pinch.z); snap(cam.y, py - (pinch.my - pinch.cy) * z1 / pinch.z); wake(); return;
      }
      if (!drag) return;
      if (drag.kind === 'marquee') {                       // 끌어서 고르기: 사각형에 걸친 것과 그 묶음
        const r = grid.getBoundingClientRect(), x1 = e.clientX - r.left, y1 = e.clientY - r.top;
        const L = Math.min(marq.x0, x1), T = Math.min(marq.y0, y1), R = Math.max(marq.x0, x1), B = Math.max(marq.y0, y1);
        Object.assign(mq.style, { display: 'block', transform: `translate(${L}px,${T}px)`, width: (R - L) + 'px', height: (B - T) + 'px' });
        if (R - L > 3 || B - T > 3) { const next = new Set(marq.base); visibleObjs().forEach(o => { const b = screenBox(o); if (b.l < R && b.r > L && b.t < B && b.b > T) unitOf(o).forEach(x => next.add(x)); }); setSel([...next]); }
        return;
      }
      const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (drag.kind === 'press') {                         // 눌러서 5px 넘게 움직이면 그때부터 이동 (뒤따르는 클릭은 무시)
        if (e.pointerType === 'mouse' && e.buttons === 0) { endDrag(); return; }   // 캔버스 밖에서 버튼을 뗀 경우: 남은 누름 취소
        if (Math.hypot(dx, dy) < 5) return;
        drag.kind = 'move'; noClick = true; workArea.classList.add('grabbing'); $('tip').style.display = 'none'; closePick();
        try { grid.setPointerCapture(drag.id); } catch {}
      }
      if (drag.kind !== 'pan' && !drag.moved) { pushUndo(); bake(); drag.moved = true; drag.items.forEach(([o]) => { o.el.style.zIndex = ++zTop; }); }   // 끄는 것은 맨 앞으로
      if (drag.kind !== 'pan') arranged = true;            // 사진·카드를 직접 옮기거나 크기를 바꾸면 그 배치를 기억 (다음에 그대로 복원)
      const z = cam.z.x;
      if (drag.kind === 'pan') { snap(cam.x, drag.cx + dx); snap(cam.y, drag.cy + dy); }
      else if (drag.kind === 'scale') {                    // 카드 모서리 손잡이: 고른 묶음 전체를 같은 비율로 확대·축소 (왼쪽 위 기준)
        const ax = drag.bb.l, ay = drag.bb.t, R0 = drag.ox0 + drag.w * drag.s0, lo = Math.max(...drag.items.map(i => .5 / i[3])), hi = Math.min(...drag.items.map(i => 2.5 / i[3]));
        const f = clamp((R0 - ax + dx / z) / Math.max(1, R0 - ax), lo, hi);   // 손잡이가 커서를 그대로 따라가도록 기준점(왼쪽 위)에서 손잡이까지 거리로 비율 계산
        drag.items.forEach(([o, x, y, sc]) => { snap(o.s, sc * f); snap(o.x, ax + (x - ax) * f); snap(o.y, ay + (y - ay) * f); });
      } else {
        const [mx, my] = snapMove(dx / z, dy / z, e.altKey);
        drag.items.forEach(([o, x, y]) => { snap(o.x, x + mx); snap(o.y, y + my); });
      }
      wake();
    });
    const endDrag = () => {
      if (drag && drag.kind === 'marquee') { mq.style.display = 'none'; marq = null; }
      if (drag && !drag.moved && drag.o && (drag.kind === 'move' || drag.kind === 'press') && unitsOf(selList()).length > 1) setSel(unitOf(drag.o));   // 여러 개 골라 둔 상태에서 끌지 않고 누르기만 하면 그것만 고름
      if (drag && drag.moved) saveSoon(); drag = null; gLx.style.display = gLy.style.display = 'none';
      workArea.classList.remove('grabbing'); if (noClick) setTimeout(() => { noClick = false; }, 0);   // 막을 클릭은 pointerup 직후뿐
    };
    grid.addEventListener('click', e => { if (noClick && e.detail > 0) { noClick = false; e.stopPropagation(); e.preventDefault(); } }, true);   // 끌어서 옮긴 뒤에는 사진 클릭(점퍼선 선택)이 열리지 않게
    const upPt = e => { if (pts.delete(e.pointerId) && pinch) { if (pts.size < 2) { pinch = null; saveSoon(); } return; } endDrag(); };
    grid.addEventListener('pointerup', upPt); grid.addEventListener('pointercancel', upPt);
    grid.addEventListener('dblclick', e => { if (on && !e.target.closest('.work-main, .circuit, .cvtools, .cv-menu')) fitAll(); });   // 빈 곳 더블클릭: 화면에 맞춤
    grid.addEventListener('wheel', e => {                  // ⌘/Ctrl+휠·핀치: 확대 · 일반 휠: 이동
      if (!on) return;
      e.preventDefault(); closeMenu();
      const k = e.deltaMode === 1 ? 16 : 1, r = grid.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) {
        const z0 = cam.z.x, z1 = clamp(z0 * Math.exp(-e.deltaY * k * .01), MIN_Z, MAX_Z), px = e.clientX - r.left, py = e.clientY - r.top;
        snap(cam.x, px - (px - cam.x.x) * z1 / z0); snap(cam.y, py - (py - cam.y.x) * z1 / z0); snap(cam.z, z1);
      } else { snap(cam.x, cam.x.x - e.deltaX * k); snap(cam.y, cam.y.x - e.deltaY * k); }
      wake(); saveSoon();
    }, { passive: false });
});
