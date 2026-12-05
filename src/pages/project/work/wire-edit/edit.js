part(() => {
  /* ---------- 점퍼선 편집: 편집 상태 ----------
     캔버스 카드 팝업의 '편집'에서 시작. 점퍼선을 끌면 옮겨지고(머리) 휘어지며(선), 밖에서 오는 끝을 끌면 사진 테두리를 따라 움직임. 우클릭하면 오른쪽 수정 바가 나옴.
     끌어 놓을 때마다 회로를 다시 계산하고 저장함. 원본 사진은 바뀌지 않음 */
  (() => {
    const WHY = { over: '다른 선과 겹쳐 있어 옮길 수 없어요', part: '부품과 겹쳐 있어 옮길 수 없어요', shape: '선의 모양을 알아보지 못했어요' };
    let E = null, starting = 0, runs = 0, saving = Promise.resolve(); const kept = new Map();   // kept: 나눠 둔 층 (같은 사진을 다시 편집할 때 바로 열림. 최근 3장)
    const grid = document.querySelector('.work-grid'), clone = s => ({ e: s.e.map(e => ({ ...e })), bx: s.bx, by: s.by, out: s.out ? s.out.slice() : null });
    const bar = document.createElement('div'); bar.className = 'linkslot wire-slot';
    bar.innerHTML = '<div><div class="linkbar"><span>점퍼선을 끌어 옮기고, 우클릭해 모양을 바꿔요</span><button type="button" data-wr="undo">되돌리기</button><button type="button" data-wr="reset">처음으로</button><button type="button" class="lb-done" data-wr="done">끝내기</button></div></div>';
    const say = bar.querySelector('span'), [bUndo, bReset] = bar.querySelectorAll('button');

    function liveData() {
      const parts = [resistor && resistor.bbox, led && led.bbox].filter(Boolean), legs = [];
      [[resistor, resistor && resistor.bbox], [led, led && led.bbox]].forEach(([o, b]) => { if (o && b) (o.was || o.legs).forEach(t => { if (t) legs.push([t.px, t.py, (b[0] + b[1]) / 2, (b[2] + b[3]) / 2]); }); });
      return { w: cv.width, h: cv.height, p: pitch, data: new Uint8ClampedArray(imgData.data), cells: cells.map(c => ({ x: c.x, y: c.y, px: c.px, py: c.py, inferred: c.inferred, group: c.group })), parts, legs, res: resistor && resistor.bbox ? { bbox: resistor.bbox, legs: resistor.legs.filter(Boolean).map(t => [t.px, t.py]) } : null,
        wires: wires.map(wv => { const o = wv.was || wv; return { kind: wv.kind, plugs: o.plugs.map(t => [t.px, t.py]), holes: o.plugs.map(t => [t.x, t.y]), px: Array.from(o.px) }; }), taken: [...(resistor ? resistor.legs : []), ...(led ? (ledLegsOf(led) || led.was || led.legs) : [])].filter(Boolean).map(t => t.x + ',' + t.y),
        led: (() => { const g = ledLegsOf(led); return g && led.px ? { px: Array.from(led.px), bbox: led.bbox, legs: g.map(t => [t.px, t.py, t.x, t.y]) } : null; })() };
    }
    wireData = liveData;                                   // 예전 사진(스냅샷)도 같은 것을 씀
    async function start(c) {
      if (E && E.main === c.main) { end(); return; } if (busyOn) return; await end();
      const my = ++starting, run = ++runs, BUSY = '점퍼선을 나누는 중…'; if (linking) { setLinking(false); applyRoles(); } setEditing(null); closePick();
      let J = null, old = [];
      setBusy(BUSY);
      try {
        if (c.live) { if (!cells.length || (!wires.length && !ledLegsOf(led))) { toast('옮길 수 있는 점퍼선이 없어요'); return; } J = liveData(); old = moves; }
        else { const got = await wireSource(c.rid); if (!got) { toast('사진을 불러오지 못했어요'); return; } J = got.J; old = got.moves; }
        if (my !== starting || (!J.wires.length && !J.led)) { if (my === starting) toast('옮길 수 있는 점퍼선이 없어요'); return; }
        const key = `${c.rid}|${J.w}x${J.h}|` + J.wires.map(v => v.holes.join('/') + ':' + v.px.length).join(';') + '|' + (J.led ? J.led.legs.map(t => t[2] + ',' + t[3]).join('/') : '');
        let L = kept.get(key); if (!L) { L = await splitAsync(J); if (!L) { toast('점퍼선을 나누지 못했어요'); return; } }
        kept.delete(key); kept.set(key, L); if (kept.size > 3) kept.delete(kept.keys().next().value);
        if (my !== starting || !c.main.isConnected || !workArea.classList.contains('canvas') || (c.live && imgData && imgData.width !== J.w)) return;
        const LW = L.wires; if (!LW.some(v => v.ok) && !L.led.ok) { toast(LW.length && (LW.length === 1 || LW.every(v => v.why === LW[0].why)) ? WHY[LW[0].why] : '옮길 수 있는 점퍼선이 없어요'); return; }
        open(c, J, L, old);
        if (c.live && L.led.ok && led && !led.was && !(led.legs[0] && led.legs[1])) toast('LED 다리 자리는 짐작했어요 · 다르면 끌어서 맞춰 주세요');
      } catch (err) { console.warn('점퍼선 편집:', err); if (my === starting) toast('점퍼선을 나누지 못했어요'); }
      finally { if (run === runs && busyBar.lastElementChild.textContent === BUSY) setBusy(''); }
    }
    function open(c, J0, L, old) {
      let J = J0;
      const stage = c.main.querySelector('.stage'), photo = stage.querySelector('canvas'), mk = cls => { const k = document.createElement('canvas'); k.className = cls; k.width = J.w; k.height = J.h; return k; };
      const top = mk('wr-cv'), ui = mk('wr-ui'); stage.append(top, ui);
      J = { ...J };
      const W = J.wires.map((v, i) => ({ ...v, L: L.wires[i], ok: L.wires[i].ok, s: L.wires[i].ok ? wrZero(L.wires[i].rig) : null, now: v.holes.map(h => h.slice()) })), out = new ImageData(J.w, J.h); out.data.set(J.data);
      const keep = new Set(old);                           // 꼭 맞는 선부터, 남은 것만 한 칸 다른 선과 (applyMoves 와 같은 차례)
      const D = L.led.ok ? { L: L.led, ok: true, holes: L.led.holes.map(h => h.slice()), now: L.led.holes.map(h => h.slice()), off: null } : null;   // LED
      if (!D) J = { ...J, taken: J.taken }; else { const own = new Set(D.holes.map(h => h.join())); J = { ...J, taken: J.taken.filter(k => !own.has(k)) }; const lm = [...keep].find(m => m.kind === 'led'); if (lm && lm.from.every((h, i) => Math.abs(h[0] - D.holes[i][0]) <= 1 && Math.abs(h[1] - D.holes[i][1]) <= 1)) { keep.delete(lm); D.now = lm.to.map(h => h.slice()); } }
      for (const gap of [0, 1]) [...keep].forEach(mv => { if (mv.kind) return; const w = W.find(q => q.ok && !q.back && q.holes.length === mv.from.length && q.holes.every((h, k) => Math.abs(h[0] - mv.from[k][0]) <= gap && Math.abs(h[1] - mv.from[k][1]) <= gap)); if (!w || !mv.s || !mv.s.e || mv.s.e.length !== w.s.e.length) return; keep.delete(mv); w.back = true; w.s = clone(mv.s); w.now = mv.to.map(h => h.slice()); seat(J, w); });
      E = { ...c, J, W, D, top, ui, photo, out, g: top.getContext('2d', { willReadFrequently: true }), u: ui.getContext('2d'), shade: new Float32Array(J.w * J.h), sel: null, end: 0, drag: null, aim: null, hover: null, hoverTail: null, hoverLed: false, ledSel: false, aimLed: null, ptr: null, touch: false, nearKey: '', z: 1, undo: [], keep: [...keep], changed: false, saveT: 0 };
      W.forEach(w => { if (w.ok) w.pose = wrPose(w.L.rig, w.s, J.p, J.w, J.h); });
      const fit = () => { if (E) for (const k of [top, ui]) { k.style.left = photo.offsetLeft + 'px'; k.style.top = photo.offsetTop + 'px'; k.style.width = photo.offsetWidth + 'px'; k.style.height = photo.offsetHeight + 'px'; } };
      E.ro = new ResizeObserver(fit); E.ro.observe(photo); fit();
      paint(); lines(); sync();
      c.main.prepend(bar); void bar.offsetWidth; syncBar(bar, bar.querySelector('.linkbar'), true); c.main.classList.add('wiring');
      say.textContent = E.D ? (W.some(w => w.ok) ? '끌어서 옮기고, 점퍼선은 우클릭으로 모양을, LED는 R로 방향을 바꿔요' : 'LED를 끌어 옮기고, R로 방향을 바꿔요') : '점퍼선을 끌어 옮기고, 우클릭해 모양을 바꿔요';
      canvasFocus(c.main); listen(ui); watch(E);
    }
    /* 꽂힌 구멍(now)에 맞게 옮겨진 거리를 다시 셈 */
    function seat(J, w) { w.now.forEach((h, k) => { const t = J.cells.find(q => q.x === h[0] && q.y === h[1]), home = h[0] === w.holes[k][0] && h[1] === w.holes[k][1]; w.s.e[k].dx = home || !t ? 0 : t.px - w.plugs[k][0]; w.s.e[k].dy = home || !t ? 0 : t.py - w.plugs[k][1]; }); }
    const moved = w => w.ok && !wrSame(w.s), ledMoved = () => !!E.D && (!!E.D.off || E.D.now.some((h, i) => h[0] !== E.D.holes[i][0] || h[1] !== E.D.holes[i][1]));
    const list = () => [...E.W.filter(moved).map(w => ({ L: w.L, pose: w.pose })), ...(ledMoved() ? [{ L: E.D.L }] : [])];
    const cellPx = h => { const c = E.J.cells.find(q => q.x === h[0] && q.y === h[1]); return c ? [c.px, c.py] : null; };
    function ledQ() { const D = E.D; if (!D) return null; const o = D.off || [0, 0], [A, B] = D.now.map(cellPx); if (!A || !B) return null; return ledPose(D.L, [A[0] + o[0], A[1] + o[1]], [B[0] + o[0], B[1] + o[1]], E.J.p, E.J.w, E.J.h); }
    function paint(w) {                                    // w: 모양이 바뀐 선 (없으면 전부)
      const { J } = E; let box = null;
      if (w) { w.pose = wrPose(w.L.rig, w.s, J.p, J.w, J.h); const b = wrBox(w.L.rig, w.pose, J.p), a = w.box || b, h = w.L.box; box = [Math.min(a[0], b[0], h[0]) - 2, Math.min(a[1], b[1], h[1]) - 2, Math.max(a[2], b[2], h[0] + h[2]) + 2, Math.max(a[3], b[3], h[1] + h[3]) + 2]; w.box = b; }
      if (ledMoved()) box = null;                          // LED를 옮겼으면 전체를 다시 그림 (LED가 두 번 겹쳐 그려지지 않게)
      const c = wrPaint(E.out.data, J.data, J.w, J.h, list(), J.p, box, E.shade); if (!c) return;
      if (ledMoved()) { const q = ledQ(); if (q) ledPaint(E.out.data, J.w, J.h, E.D.L, q, c); }
      E.g.putImageData(E.out, 0, 0, c[0], c[1], c[2] - c[0] + 1, c[3] - c[1] + 1);
    }
    const knob = w => { const m = 8 / E.z, t = w.pose.tail; return [clamp(t[0], m, E.J.w - 1 - m), clamp(t[1], m, E.J.h - 1 - m)]; };   // 밖에서 오는 끝의 손잡이
    const near = w => { if (!E.ptr) return 0; const [a, b] = knob(w); return clamp((64 - Math.hypot(E.ptr[0] - a, E.ptr[1] - b) * E.z) / 32, 0, 1); };   // 0~1: 화면에서 64px 안으로 들어오면 나타나기 시작
    const zoomOf = () => E.ui.getBoundingClientRect().width / E.J.w || 1;   // 사진 1픽셀이 화면에서 차지하는 크기
    function lines() {                                     // 표시는 흰 손잡이와 안내선만. 확대해도 화면에서 같은 크기
      const { u, J } = E, z = E.z = zoomOf(), dark = 'rgba(20,26,22,.55)'; u.clearRect(0, 0, J.w, J.h);
      const ring = (x, y, r, w) => { u.beginPath(); u.arc(x, y, r / z, 0, 7); u.lineWidth = w / z; u.stroke(); }, handle = (x, y, r, on) => { u.save(); u.shadowColor = 'rgba(0,0,0,.35)'; u.shadowBlur = 4; u.shadowOffsetY = 1; u.fillStyle = '#fff'; u.beginPath(); u.arc(x, y, r / z, 0, 7); u.fill(); u.restore(); u.strokeStyle = dark; ring(x, y, r, 1); if (on) { u.fillStyle = '#202522'; u.beginPath(); u.arc(x, y, r * .45 / z, 0, 7); u.fill(); } };
      const d = E.drag, tail = d ? d.kind === 'tail' && d.w : E.hoverTail;
      if (tail) { const g = 2 / z, box = () => u.strokeRect(g, g, J.w - g * 2, J.h - g * 2); u.strokeStyle = 'rgba(255,255,255,.85)'; u.lineWidth = 4 / z; box(); u.strokeStyle = 'rgba(20,26,22,.6)'; u.lineWidth = 1.5 / z; u.setLineDash([6 / z, 5 / z]); box(); u.setLineDash([]); }   // 끌 수 있는 길 = 사진 테두리
      new Set(d ? [] : [E.hover, E.sel]).forEach(w => { if (w) w.pose.ends.forEach((q, k) => handle(...q.P, 5, w === E.sel && k === E.end)); });
      E.W.forEach(w => { if (!w.ok || !w.pose.tail) return; const a = w === tail ? 1 : d ? 0 : Math.max(near(w), E.touch && w === E.sel ? 1 : 0); if (a < .02) return; u.globalAlpha = a; handle(...knob(w), w === tail ? 7 : 4 + a, w === tail); u.globalAlpha = 1; });   // 선 끝 손잡이: 마우스가 가까이 올수록 진해짐 (터치는 고른 선만)
      const lq = (E.hoverLed || E.ledSel) && !d && ledQ(); if (lq) [lq.A, lq.B].forEach(q => handle(q[0], q[1], 5, false));   // LED 다리 자리
      (E.aimLed || []).forEach(c => { u.strokeStyle = dark; ring(c.px, c.py, 8, 4); u.strokeStyle = '#fff'; ring(c.px, c.py, 8, 2); });
      if (E.aim) { const { px, py } = E.aim; u.strokeStyle = dark; ring(px, py, 8, 4); u.strokeStyle = '#fff'; ring(px, py, 8, 2); }   // 꽂힐 구멍
    }
    const watch = S2 => { if (E !== S2) return; if (Math.abs(zoomOf() / E.z - 1) > .02) lines(); requestAnimationFrame(() => watch(S2)); };
    function sync() { bUndo.disabled = !E.undo.length; bReset.disabled = !E.W.some(moved) && !ledMoved(); }
    const shot = () => Object.assign(E.W.map(w => (w.ok ? { s: clone(w.s), now: w.now.map(h => h.slice()) } : null)), { led: E.D ? E.D.now.map(h => h.slice()) : null });
    let lastTag = '', lastAt = 0;
    function mark(tag = '') { const t = Date.now(); if (tag && tag === lastTag && t - lastAt < 900) { lastAt = t; return; } lastTag = tag; lastAt = t; E.undo.push(shot()); if (E.undo.length > 60) E.undo.shift(); }   // 슬라이더를 움직이는 동안은 되돌리기 한 번으로
    function put(st) { if (E.D && st.led) { E.D.now = st.led.map(h => h.slice()); E.D.off = null; } E.W.forEach((w, i) => { if (!w.ok) return; w.glide = 0; w.s = clone(st[i].s); w.now = st[i].now.map(h => h.slice()); seat(E.J, w); w.pose = wrPose(w.L.rig, w.s, E.J.p, E.J.w, E.J.h); w.box = wrBox(w.L.rig, w.pose, E.J.p); }); paint(); lines(); fill(); commit(); }
    const undo = () => { const st = E && E.undo.pop(); if (st) { lastTag = ''; put(st); } };
    const reset = () => { if (!E || (!E.W.some(moved) && !ledMoved())) return; mark(); put(Object.assign(E.W.map(w => (w.ok ? { s: wrZero(w.L.rig), now: w.holes.map(h => h.slice()) } : null)), { led: E.D ? E.D.holes : null })); };
    const result = S2 => [...S2.keep, ...S2.W.filter(moved).map(w => ({ from: w.holes, to: w.now.map(h => h.slice()), s: clone(w.s), shape: wrShape(w.L.rig, w.pose) })), ...(S2.D && S2.D.now.some((h, i) => h.join() !== S2.D.holes[i].join()) ? [{ kind: 'led', from: S2.D.holes, to: S2.D.now.map(h => h.slice()) }] : [])];
    function commit() {                                    // 회로에 반영하고 저장
      E.changed = true; E.wait = false; sync();
      if (E.live) setMoves(result(E), E.g.getImageData(0, 0, E.J.w, E.J.h));
      else { const S2 = E; clearTimeout(S2.saveT); S2.saveT = setTimeout(() => persist(S2), 600); }
    }
    const settle = () => E.W.forEach(q => { if (q.ok && q.glide) { q.glide = 0; seat(E.J, q); paint(q); } });   // 구멍으로 들어가던 움직임을 바로 끝냄
    function persist(S2) {                                  // 예전 사진: 옮긴 내용을 그 사진 기록에
      clearTimeout(S2.saveT); const c = S2.top, mv = result(S2);
      const img = mv.length ? c.toDataURL('image/jpeg', .92) : '';
      saving = saving.then(() => saveWires(S2.rid, mv, img)).catch(() => { toast('저장하지 못했어요'); });
    }
    const home = w => { const q = w.L.rig.c[w.L.rig.c.length - 1]; return wrEdge(q[0], q[1], E.J.w, E.J.h); };
    function setOut(w, x, y) {                              // 밖에서 오는 끝을 가장 가까운 테두리로. 처음 자리 가까이에 오면 처음 자리로
      const e = wrEdge(x, y, E.J.w, E.J.h), h = home(w); w.s.out = e.side === h.side && Math.hypot(e.p[0] - h.p[0], e.p[1] - h.p[1]) < E.J.p * .7 ? null : e.p;
    }
    let soonT = 0; const soon = () => { clearTimeout(soonT); sync(); soonT = setTimeout(() => { soonT = 0; if (!E) return; if (E.drag) soon(); else commit(); }, 220); };
    function end() {                                       // 돌려주는 것: 저장이 끝나면 풀리는 약속
      starting++; if (!E) return saving;
      if (E.drag) { const d = E.drag; E.drag = E.aim = E.aimLed = null; if (d.kind === 'led') { if (E.D.off) { E.D.off = null; if (d.moved) E.undo.pop(); paint(); } } else if (d.moved) { d.w.s = d.s; E.undo.pop(); paint(d.w); } }
      if (soonT || E.wait) { clearTimeout(soonT); soonT = 0; settle(); commit(); }
      const S2 = E; panel(false); E = null; S2.ro.disconnect();
      if (S2.live || !S2.changed) { close(S2); return saving; }
      persist(S2); close(S2, saving.then(() => refreshWires(S2.rid)).catch(() => {}));   // 예전 사진: 그 사진만 다시 그림. 다 될 때까지 옮긴 모습을 그대로 보여줌
      return saving;
    }
    function close(S2, wait) {
      S2.ui.remove(); if (wait) wait.then(() => S2.top.remove()); else S2.top.remove();
      S2.main.classList.remove('wiring'); if (bar.parentElement === S2.main) { syncBar(bar, bar.querySelector('.linkbar'), false); setTimeout(() => { if (!E && bar.parentElement === S2.main) bar.remove(); }, 280); }
      if (S2.live && imgData) render();
    }
    wireEditEnd = () => end(); wireEditing = () => (E && !E.live ? E.rid : null);
    bar.addEventListener('click', e => { const b = e.target.closest('[data-wr]'); if (!b || !E) return; ({ undo, reset, done: end })[b.dataset.wr](); });

    /* --- 끌기 · 우클릭 --- */
    const at = e => { const r = E.ui.getBoundingClientRect(); return [(e.clientX - r.left) * E.J.w / r.width, (e.clientY - r.top) * E.J.h / r.height]; };
    const seg = (x, y, a, b) => { const X = b[0] - a[0], Y = b[1] - a[1], t = clamp(((x - a[0]) * X + (y - a[1]) * Y) / (X * X + Y * Y || 1), 0, 1); return Math.hypot(x - a[0] - X * t, y - a[1] - Y * t); };
    function hit(x, y) {                                   // 누른 자리의 선: 머리(옮기기) 또는 선(휘기)
      const p = E.J.p, tails = []; let best = null;
      for (const w of E.W) {
        if (!w.ok) { const q = Math.round(y) * E.J.w + Math.round(x); w.ink = w.ink || new Set(w.px); if (w.ink.has(q) && !best) best = { w, d: p, kind: 'no' }; continue; }
        if (w.pose.tail) { const [a, b] = knob(w), d = Math.hypot(x - a, y - b); if (d < Math.min(16 / zoomOf(), p * 1.2)) tails.push({ w, d, kind: 'tail' }); }   // 선 끝 손잡이: 화면에서 16px 안쪽만
        w.pose.ends.forEach((q, k) => { const d = seg(x, y, q.P, q.J), m = q.bare ? p * .75 : p * 1.05; if (d < m && (!best || d < best.d)) best = { w, d, kind: 'head', k }; });
        const C = w.pose.C; for (let i = 1; i < C.length; i++) { const d = seg(x, y, C[i - 1], C[i]); if (d < Math.max(p * .6, w.L.rig.hw * 1.3) && (!best || d < best.d - p * .25)) best = { w, d, kind: 'line', u: i / (C.length - 1) }; }
      }
      const lq = ledQ(); if (lq) { const d = ledHit(lq, x, y); if (d !== null && (!best || best.kind === 'no' || d < best.d)) best = { d, kind: 'led' }; }
      for (const t of tails) if (!best || best.kind === 'no' || t.d < best.d || (best.w === t.w && best.kind === 'line')) best = t;   // 같은 선이면 끝 손잡이가 먼저, 다른 선과는 가까운 쪽
      return best;
    }
    function holeNear(x, y, w, k) {                         // 놓을 수 있는 가장 가까운 구멍: 다른 선·부품 다리가 꽂힌 곳은 빼고, 양 끝이 꽂힌 선은 선 길이 안에서
      const used = new Set(E.J.taken); if (E.D) E.D.now.forEach(h => used.add(h.join())); E.W.forEach(q => q.now.forEach((h, i) => { if (q !== w || i !== k) used.add(h[0] + ',' + h[1]); }));
      const o = w.now.length > 1 ? E.J.cells.find(c => c.x === w.now[1 - k][0] && c.y === w.now[1 - k][1]) : null, reach = o ? (w.L.rig.len + w.L.rig.ends.reduce((t, e) => t + Math.hypot(e.j[0] - e.p[0], e.j[1] - e.p[1]), 0)) * 1.12 : 0;
      let b = null, bd = 1e9; for (const c of E.J.cells) { const d = Math.hypot(c.px - x, c.py - y); if (d >= bd || used.has(c.x + ',' + c.y) || (o && Math.hypot(c.px - o.px, c.py - o.py) > reach)) continue; b = c; bd = d; } return b;
    }
    function drop(w, k, c) {                               // 구멍으로 미끄러져 들어감
      w.now[k] = [c.x, c.y]; const e = w.s.e[k], fx = e.dx, fy = e.dy; seat(E.J, w); const tx = e.dx, ty = e.dy, t0 = performance.now(), me = w.glide = Math.random(), S2 = E; S2.wait = true;
      const f = now => { if (E !== S2 || me !== w.glide) return; const t = reduceMotion ? 1 : Math.min(1, (now - t0) / 160), q = 1 - (1 - t) ** 3; e.dx = fx + (tx - fx) * q; e.dy = fy + (ty - fy) * q; if (t >= 1) { e.dx = tx; e.dy = ty; } paint(w); lines(); if (t < 1) requestAnimationFrame(f); else { w.glide = 0; fill(); commit(); } };
      f(reduceMotion ? t0 + 999 : t0);
    }
    const ledUsed = () => { const u = new Set(E.J.taken); E.W.forEach(q => q.now.forEach(h => u.add(h.join()))); return u; };   // LED를 꽂을 수 없는 구멍
    function ledAim() {                                     // 끄는 동안 LED 다리가 들어갈 두 구멍
      const D = E.D, A = cellPx(D.now[0]); if (!A) return null; const used = ledUsed(), dv = [D.now[1][0] - D.now[0][0], D.now[1][1] - D.now[0][1]], x = A[0] + D.off[0], y = A[1] + D.off[1];
      let best = null, bd = E.J.p * 1.2; for (const c of E.J.cells) { const d = Math.hypot(c.px - x, c.py - y); if (d >= bd || used.has(c.x + ',' + c.y)) continue; const b = E.J.cells.find(q => q.x === c.x + dv[0] && q.y === c.y + dv[1]); if (!b || used.has(b.x + ',' + b.y)) continue; best = [c, b]; bd = d; }
      return best;
    }
    function ledTurn() {                                    // R: 한쪽 다리를 축으로 90도씩 (꽂을 수 없으면 반대쪽 다리를 축으로)
      const D = E.D, used = ledUsed(), [a, b] = D.now, cell = (x, y) => E.J.cells.find(q => q.x === x && q.y === y);
      for (const [p0, p1] of [[a, b], [b, a]]) for (let k = 1; k <= 3; k++) {
        let v = [p1[0] - p0[0], p1[1] - p0[1]]; for (let i = 0; i < k; i++) v = [v[1], -v[0]];
        const c = cell(p0[0] + v[0], p0[1] + v[1]); if (!c || used.has(c.x + ',' + c.y)) continue;
        mark(); D.now = p0 === a ? [a.slice(), [c.x, c.y]] : [[c.x, c.y], b.slice()]; paint(); lines(); commit(); return;
      }
      toast('LED를 돌릴 자리가 없어요');
    }
    function select(w, k = 0, show = true) { E.sel = w; E.end = w && k < w.s.e.length ? k : 0; lines(); panel(!!w && show); }
    function listen(ui) {
      const tell = w => toast(WHY[w.L.why] || WHY.shape);
      ui.addEventListener('pointerdown', e => {
        if (!E || e.button > 1 || canvasHand() || e.button === 1 || (e.ctrlKey && /Mac/i.test(navigator.platform))) return;
        E.touch = e.pointerType === 'touch'; if (E.drag) { e.stopPropagation(); return; }         // 두 번째 손가락
        const [x, y] = at(e), h = hit(x, y);
        if (!h) { if (E.sel) select(null); if (E.ledSel) { E.ledSel = false; lines(); } return; }        // 빈 곳: 캔버스가 받아 화면을 옮김
        e.stopPropagation(); if (document.activeElement && document.activeElement.blur && document.activeElement !== document.body) document.activeElement.blur();
        if (h.kind === 'no') { tell(h.w); return; }
        try { ui.setPointerCapture(e.pointerId); } catch {}
        if (h.kind === 'led') { if (E.sel) select(null); E.ledSel = true; E.drag = { kind: 'led', x, y, id: e.pointerId, moved: false }; lines(); return; }
        if (h.w.glide) { settle(); commit(); }
        E.ledSel = false;
        const open2 = $('wrPanel').classList.contains('open'), seen = E.sel === h.w; E.sel = h.w; if (h.kind === 'head') E.end = h.k; else if (!seen) E.end = 0;
        E.drag = { ...h, x, y, id: e.pointerId, s: clone(h.w.s), moved: false, touch: e.pointerType === 'touch' }; if (open2) panel(true); lines();
      });
      ui.addEventListener('pointermove', e => {
        if (!E) return; const [x, y] = at(e), d = E.drag; E.touch = e.pointerType === 'touch'; E.ptr = E.touch ? null : [x, y];
        if (!d) { const h = e.pointerType === 'touch' ? null : hit(x, y), hl = !!h && h.kind === 'led', w = h && h.kind !== 'no' && !hl ? h.w : null, t = h && h.kind === 'tail' ? h.w : null; ui.style.cursor = !h ? '' : h.kind === 'no' ? 'not-allowed' : 'grab'; const nk = E.W.map(q => (q.ok && q.pose.tail ? Math.round(near(q) * 12) : 0)).join(); if (w !== E.hover || t !== E.hoverTail || nk !== E.nearKey || hl !== E.hoverLed) { E.hover = w; E.hoverTail = t; E.nearKey = nk; E.hoverLed = hl; lines(); } return; }
        if (e.pointerId !== d.id) return; e.stopPropagation();
        if (!d.moved) { const z = E.ui.getBoundingClientRect().width / E.J.w; if (Math.hypot(x - d.x, y - d.y) * z < 4) return; d.moved = true; mark(); }
        ui.style.cursor = 'grabbing';
        if (d.kind === 'led') { E.D.off = [x - d.x, y - d.y]; E.aimLed = ledAim(); paint(); lines(); return; }
        const w = d.w, s = w.s;
        if (d.kind === 'head') { const en = s.e[d.k], st = d.s.e[d.k]; en.dx = st.dx + x - d.x; en.dy = st.dy + y - d.y; E.aim = holeNear(w.plugs[d.k][0] + en.dx, w.plugs[d.k][1] + en.dy, w, d.k); }
        else if (d.kind === 'tail') setOut(w, x, y);
        else { const n = w.pose.n, off = ((x - d.x) * n[0] + (y - d.y) * n[1]) / (E.J.p * .06), b1 = Math.sin(Math.PI * d.u) ** 2, b2 = 1.6 * b1 * Math.cos(Math.PI * d.u), q = Math.max(.12, b1 * b1 + b2 * b2); s.bx = Math.round(clamp(d.s.bx + off * b1 / q, -100, 100)); s.by = Math.round(clamp(d.s.by + off * b2 / q, -100, 100)); fill(); }   // 잡은 곳이 손을 따라오도록 휨
        paint(w); lines();
      });
      const up = e => {
        const d = E && E.drag; if (!d || e.pointerId !== d.id) return; e.stopPropagation(); ui.style.cursor = ''; const a = E.aim; E.drag = E.aim = null;
        if (d.kind === 'led') { const a2 = E.aimLed; E.aimLed = null; E.D.off = null; if (d.moved && a2 && e.type !== 'pointercancel') { E.D.now = a2.map(c => [c.x, c.y]); paint(); lines(); commit(); } else { if (d.moved) E.undo.pop(); paint(); lines(); sync(); } return; }
        if (!d.moved) { if (d.touch) select(d.w, d.kind === 'head' ? d.k : 0); lines(); return; }
        if (d.kind === 'head') { if (a && e.type !== 'pointercancel') drop(d.w, d.k, a); else { d.w.s = d.s; E.undo.pop(); paint(d.w); lines(); commit(); } } else { lines(); commit(); }
      };
      ui.addEventListener('pointerup', up); ui.addEventListener('pointercancel', up);
      ui.addEventListener('pointerleave', () => { if (E && !E.drag) { E.ptr = null; E.nearKey = ''; if (E.hover || E.hoverTail || E.W.some(q => q.pose && q.pose.tail)) { E.hover = E.hoverTail = null; lines(); } } });
      ui.addEventListener('click', e => e.stopPropagation());
      ui.addEventListener('contextmenu', e => { if (!E) return; const h = hit(...at(e)); if (!h) return; e.preventDefault(); e.stopPropagation(); if (E.drag || h.kind === 'led') return; if (h.kind === 'no') { tell(h.w); return; } const P = h.w.pose.ends, [x, y] = at(e); select(h.w, h.kind === 'head' ? h.k : P.length > 1 && Math.hypot(x - P[1].P[0], y - P[1].P[1]) < Math.hypot(x - P[0].P[0], y - P[0].P[1]) ? 1 : 0); });
    }
    document.addEventListener('keydown', e => {            // 캔버스 단축키보다 먼저
      if (!E || !E.ui.offsetParent || document.querySelector('dialog[open]')) return; const mod = e.metaKey || e.ctrlKey;
      if (e.key === 'Escape') { if (document.querySelector('.card-pop:not([hidden]), .command-palette.open')) return; e.preventDefault(); e.stopImmediatePropagation(); if (E.drag) { const d = E.drag; E.drag = E.aim = E.aimLed = null; if (d.kind === 'led') { if (E.D.off) { E.D.off = null; if (d.moved) E.undo.pop(); paint(); } } else if (d.moved) { d.w.s = d.s; E.undo.pop(); paint(d.w); commit(); } lines(); } else if (E.sel) select(null); else end(); }
      else if (!mod && !e.altKey && (e.key === 'r' || e.key === 'R' || e.code === 'KeyR') && E.D && (E.hoverLed || E.ledSel) && !E.drag && !(document.activeElement && document.activeElement.matches('textarea, input:not([type=range], [type=radio], [type=checkbox])'))) { e.preventDefault(); e.stopImmediatePropagation(); ledTurn(); }
      else if (mod && !e.shiftKey && e.key.toLowerCase() === 'z' && E.undo.length && !(document.activeElement && document.activeElement.matches('textarea, input:not([type=range], [type=radio], [type=checkbox])'))) { e.preventDefault(); e.stopImmediatePropagation(); undo(); }
    }, true);
    addEventListener('hashchange', () => { if (E && pageFromHash() !== 'project') end(); });
    new MutationObserver(() => { if (E && (workArea.hidden || !workArea.classList.contains('canvas') || !E.main.isConnected)) end(); }).observe(workArea, { attributes: true, attributeFilter: ['class', 'hidden'], childList: true, subtree: true });

    /* --- 오른쪽 수정 바 --- */
    const pn = $('wrPanel'); grid.append(pn);
    const ROWS = y => (y >= 2 && y <= 11 ? 'JIHGFEDCBA'[y - 2] : y === 0 ? '하+' : y === 1 ? '하−' : y === 12 ? '상+' : '상−');
    const rowOf = t => { const s = t.trim().toUpperCase().replace('-', '−'), i = 'JIHGFEDCBA'.indexOf(s); return s.length === 1 && i >= 0 ? i + 2 : ({ '하+': 0, '하−': 1, '상+': 12, '상−': 13 })[s] ?? null; };
    let hideT = 0;
    function panel(on) {
      clearTimeout(hideT);
      if (on) { fill(); const was = pn.classList.contains('open'); pn.hidden = false; void pn.offsetWidth; pn.classList.add('open'); if (!was && E) focusFor(); }
      else if (pn.classList.contains('open')) { pn.classList.remove('open'); hideT = setTimeout(() => { pn.hidden = true; }, 320); if (E) canvasFocus(E.main); }
    }
    const focusFor = () => (matchMedia('(max-width: 560px)').matches ? canvasFocus(E.main, 0, pn.offsetHeight) : canvasFocus(E.main, pn.offsetWidth + 24));   // 사진이 수정 바에 가리지 않게
    const num = k => Math.round(k === 'bx' || k === 'by' ? E.sel.s[k] : E.sel.s.e[E.end][k]);
    function fill() {
      if (!E || !E.sel) return; const w = E.sel, h = w.now[E.end], a = document.activeElement, val = (el, v) => { if (el !== a || !pn.contains(a) || el.type === 'range') el.value = v; };
      $('wrFrom').hidden = !w.pose.tail; if (w.pose.tail) { const sd = w.s.out ? wrEdge(w.s.out[0], w.s.out[1], E.J.w, E.J.h).side : home(w).side; pn.querySelectorAll('[name=wrSide]').forEach(r => { r.checked = +r.value === sd; }); }
      $('wrEnds').hidden = w.s.e.length < 2; pn.querySelectorAll('[name=wrEnd]').forEach(r => { r.checked = +r.value === E.end; });
      val($('wrX0'), h[0]); val($('wrY0'), ROWS(h[1])); val($('wrAng'), num('ang')); val($('wrAngR'), num('ang'));
      pn.querySelectorAll('[data-num]').forEach(i => val(i, num(i.dataset.num)));
      pn.querySelectorAll('.wr-pad').forEach(b => { const k = b.dataset.pad; b.lastElementChild.style.transform = `translate(${num(k + 'x') * .36}px,${num(k + 'y') * .36}px)`; });
    }
    function set(k, v, tag) {
      if (!E || !E.sel) return; v = Math.round(+v); if (!Number.isFinite(v)) return; mark(tag || k);
      const t = k === 'bx' || k === 'by' ? E.sel.s : E.sel.s.e[E.end];
      if (k === 'ang') { const a = (v - t.ang) * Math.PI / 180, c = Math.cos(a), n = Math.sin(a), x = t.tx, y = t.ty; t.ang = v > 180 ? v - 360 : v < -180 ? v + 360 : v; t.tx = x * c - y * n; t.ty = x * n + y * c; }   // 기울어진 채로 함께 돌아 머리 길이가 그대로
      else { t[k] = clamp(v, -100, 100); if (k === 'tx' || k === 'ty') { const o = k === 'tx' ? 'ty' : 'tx', l = Math.hypot(t.tx, t.ty); if (l > 100) t[o] = Math.sign(t[o]) * Math.sqrt(Math.max(0, 1e4 - t[k] * t[k])); } }
      paint(E.sel); lines(); fill(); soon();
    }
    $('wrX').addEventListener('click', () => { if (E) select(null); else panel(false); });
    $('wrAngR').addEventListener('input', e => set('ang', e.target.value)); $('wrAng').addEventListener('input', e => { if (/^-?\d+$/.test(e.target.value.trim())) set('ang', e.target.value); });
    pn.querySelectorAll('[data-num]').forEach(i => i.addEventListener('input', () => { if (/^-?\d+$/.test(i.value.trim())) set(i.dataset.num, i.value); }));
    pn.querySelectorAll('.wr-in input').forEach(i => { i.addEventListener('blur', () => fill()); i.addEventListener('focus', () => i.select()); i.addEventListener('keydown', e => { if (e.key === 'Enter') i.blur(); else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && (i.dataset.num || i.id === 'wrAng')) { e.preventDefault(); const k = i.dataset.num || 'ang'; set(k, num(k) + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 10 : 1)); i.value = num(k); } }); });
    pn.querySelectorAll('[data-zero]').forEach(b => b.addEventListener('click', () => { if (!E || !E.sel) return; const ks = b.dataset.zero.split(','); if (b.dataset.zero === 'out') { if (!E.sel.s.out) return; mark(); E.sel.s.out = null; paint(E.sel); lines(); fill(); commit(); return; } if (ks.every(k => !num(k))) return; lastTag = ''; ks.forEach(k => set(k, 0, 'zero')); lastTag = ''; }));
    $('wrAll').addEventListener('click', () => { if (!E || !E.sel || !moved(E.sel)) return; mark(); const w = E.sel; w.s = wrZero(w.L.rig); w.now = w.holes.map(h => h.slice()); paint(w); lines(); fill(); commit(); });
    pn.querySelectorAll('[name=wrEnd]').forEach(r => r.addEventListener('change', () => { if (E && E.sel) { E.end = +r.value; lines(); fill(); } }));
    pn.querySelectorAll('[name=wrSide]').forEach(r => r.addEventListener('change', () => {   // 그 변에서 머리와 가장 가까운 자리로
      if (!E || !E.sel || !E.sel.pose.tail) return; const w = E.sel, P = w.pose.ends[0].P, { w: W2, h: H2, p } = E.J, k = +r.value, m = p * 2, x = clamp(P[0], m, W2 - 1 - m), y = clamp(P[1], m, H2 - 1 - m); mark();
      if (k === home(w).side) w.s.out = null; else w.s.out = [[0, y], [x, 0], [W2 - 1, y], [x, H2 - 1]][k]; paint(w); lines(); fill(); commit();
    }));
    const place = () => {                                  // 위치 칸에 적은 구멍으로
      if (!E || !E.sel) return; const x = parseInt($('wrX0').value, 10), y = rowOf($('wrY0').value), w = E.sel, k = E.end; if (x === w.now[k][0] && y === w.now[k][1]) return;
      const c = y === null ? null : E.J.cells.find(q => q.x === x && q.y === y), ok = c && holeNear(c.px, c.py, w, k) === c;
      if (!ok) { toast(!c ? '그런 구멍이 없어요' : '그 구멍에는 꽂을 수 없어요'); document.activeElement.blur(); fill(); return; } mark(); drop(w, k, c);
    };
    $('wrX0').addEventListener('change', place); $('wrY0').addEventListener('change', place);
    pn.querySelectorAll('.wr-pad').forEach(b => {
      const k = b.dataset.pad, mv = e => { const r = b.getBoundingClientRect(), f = v => (Math.abs(v) < 8 ? 0 : clamp(v, -100, 100)), tag = 'pad' + k + e.pointerId; set(k + 'x', f((e.clientX - r.left - r.width / 2) / .36), tag); set(k + 'y', f((e.clientY - r.top - r.height / 2) / .36), tag); };
      b.addEventListener('pointerdown', e => { if (e.button) return; lastTag = ''; try { b.setPointerCapture(e.pointerId); } catch {} mv(e); b.onpointermove = mv; });
      ['pointerup', 'pointercancel'].forEach(t => b.addEventListener(t, () => { b.onpointermove = null; }));
      b.addEventListener('keydown', e => { const a = { ArrowLeft: ['x', -5], ArrowRight: ['x', 5], ArrowUp: ['y', -5], ArrowDown: ['y', 5] }[e.key]; if (a && E && E.sel) { e.preventDefault(); set(k + a[0], num(k + a[0]) + a[1]); } });
    });
    ['pointerdown', 'wheel', 'click', 'dblclick', 'contextmenu', 'keydown'].forEach(t => pn.addEventListener(t, e => { e.stopPropagation(); if (t === 'contextmenu') e.preventDefault(); }));   // 캔버스가 화면을 옮기거나 확대하지 않게
    window.OhmicCardActions.move = c => { if (workArea.classList.contains('canvas')) start(c); };
  })();
});
