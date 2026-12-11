part(() => {
    /* --- 패널 아래 툴바 (Morph Tooltip): 도구 사이를 늘어나며 이동하는 하나의 툴팁 --- */
    const tb = $('cvTools'), tip = $('cvTip'), tail = $('cvTail'), thl = $('cvHl'), tbtn = [...tb.querySelectorAll('.cvtool')], labs = [...tip.querySelectorAll('.lab')].map(el => ({ el, o: S(0, 420, 32), dir: 0, w: 96 }));
    const PAD = 6, LEAD = [620, 36], TRAIL = [190, 19], bw = i => tbtn[i].offsetWidth || 52, cxp = i => (tbtn[i].offsetLeft || PAD + i * 56) + bw(i) / 2, barW = () => $('cvBar').offsetWidth || 288;
    const TL = S(0, ...LEAD), TR = S(0, ...LEAD), TX = S(0, 300, 22), HL = S(0, ...LEAD), HR = S(0, ...LEAD), TA = S(0, 420, 24), icp = tbtn.map(() => S(.2, 520, 16));
    let tool = 'select', cur = -1, hideT = 0, traf = 0, tlast = 0;
    const tsp = () => [TL, TR, TX, HL, HR, TA, ...labs.map(l => l.o), ...icp];
    function placeTools() {                                 // 캔버스 아래 가운데에 고정 (오브젝트를 따라다니지 않음)
      const a = clamp(showT.x, 0, 1), r = grid.getBoundingClientRect(), lift = clamp(r.bottom - viewH(), 0, Math.max(0, r.height - 90));   // 캔버스 아래쪽이 화면 밖이면 보이는 곳까지 올림
      tb.style.translate = `0 ${((1 - a) * 16 - lift).toFixed(2)}px`; tb.style.scale = (.9 + .1 * a).toFixed(4); tb.style.opacity = a.toFixed(3);
    }
    function trender() {
      const a = clamp(TA.x, 0, 1.15), op = clamp(TA.x, 0, 1), l0 = Math.min(TL.x, TR.x - 30), w = TR.x - l0;
      tip.style.width = w.toFixed(2) + 'px'; tip.style.opacity = op.toFixed(3);
      tip.style.transform = `translate(${l0.toFixed(2)}px,${((1 - a) * 6).toFixed(2)}px) scale(${(.72 + .28 * a).toFixed(4)})`;
      const tx = clamp(TX.x, l0 + 12, l0 + w - 12);
      tail.style.opacity = op.toFixed(3); tail.style.transform = `translate(${(tx - 6).toFixed(2)}px,${((1 - a) * 8).toFixed(2)}px) rotate(45deg) scale(${a.toFixed(3)})`;
      thl.style.opacity = op.toFixed(3);
      const W = barW(), hx = clamp(Math.min(HL.x, HR.x - 20), PAD, W - PAD - 20), hr = clamp(HR.x, hx + 20, W - PAD);
      thl.style.width = (hr - hx).toFixed(2) + 'px'; thl.style.transform = `translateX(${hx.toFixed(2)}px)`;
      labs.forEach(lb => { const o = clamp(lb.o.x, 0, 1); lb.el.style.opacity = o.toFixed(3); lb.el.style.transform = `translateX(calc(-50% + ${(lb.dir * (1 - o) * 14).toFixed(2)}px))`; lb.el.style.filter = o > .02 && o < .98 ? `blur(${((1 - o) * 3).toFixed(2)}px)` : 'none'; });
      tbtn.forEach((b, i) => { b.firstElementChild.style.transform = `scale(${icp[i].x.toFixed(4)})`; });
    }
    function ttick(now) {
      const dt = Math.min((now - tlast) / 1000, 1 / 30); tlast = now;
      if (reduceMotion) tsp().forEach(sp => { sp.x = sp.t; sp.v = 0; }); else for (let n = 0; n < 4; n++) tsp().forEach(sp => step(sp, dt / 4));
      trender();
      traf = (cur > -1 || !tsp().every(sp => Math.abs(sp.x - sp.t) < .01 && Math.abs(sp.v) < .05)) ? requestAnimationFrame(ttick) : 0;
    }
    const twake = () => { if (!traf) { tlast = performance.now(); traf = requestAnimationFrame(ttick); } };
    const place = (i, now) => { const c = cxp(i), half = labs[i].w / 2; [[TL, c - half], [TR, c + half], [TX, c], [HL, c - bw(i) / 2], [HR, c + bw(i) / 2]].forEach(([sp, v]) => { sp.t = v; if (now) { sp.x = v; sp.v = 0; } }); };
    function point(i) {
      clearTimeout(hideT); labs.forEach(l => { l.w = l.el.offsetWidth || l.w; });
      if (i === cur) { TA.t = 1; twake(); return; }
      const dir = cur < 0 ? 0 : Math.sign(i - cur);
      if (TA.x < .3) { place(i, true); labs.forEach((l, k) => { l.o.x = l.o.t = k === i ? 1 : 0; l.o.v = 0; l.dir = 0; }); }
      else {
        const right = dir >= 0;
        [TR, HR].forEach(sp => { sp.k = (right ? LEAD : TRAIL)[0]; sp.c = (right ? LEAD : TRAIL)[1]; }); [TL, HL].forEach(sp => { sp.k = (right ? TRAIL : LEAD)[0]; sp.c = (right ? TRAIL : LEAD)[1]; });
        place(i, false); labs.forEach((l, k) => { if (k === i) { l.dir = dir; l.o.t = 1; } else if (l.o.t === 1) { l.dir = -dir; l.o.t = 0; } });
      }
      cur = i; TA.t = 1; twake();
    }
    const leave = () => { clearTimeout(hideT); hideT = setTimeout(() => { TA.t = 0; cur = -1; twake(); }, 140); };
    function tooltipOff() { clearTimeout(hideT); cur = -1; TA.x = TA.t = 0; labs.forEach(l => { l.o.x = l.o.t = 0; }); trender(); }
    let view3d = false;                                    // 캔버스 / 3D 중 지금 보는 것
    function syncTools() { tbtn.forEach(b => { const t = b.dataset.tool; if (t.startsWith('v3')) return; b.setAttribute('aria-pressed', String(t === 'grid' ? gridOn : t === 'view2d' ? !view3d : t === 'view3d' ? view3d : t === tool)); }); }
    function setView(want3d, now) {                        // 3D로 바꾸거나 캔버스로 돌아옴 (now: 애니메이션 없이 바로)
      if (want3d === view3d) return;
      tooltipOff(); view3d = want3d; workArea.classList.toggle('v3on', view3d); syncTools();
      if (view3d) { setSel([]); closeMenu(); v3Open(); } else v3Close(now);
      const i = tbtn.findIndex(b => b.dataset.tool === (view3d ? 'view3d' : 'view2d')); if (i > -1) { icp[i].x = .7; twake(); }
    }
    const ix = t => tbtn.findIndex(b => b.dataset.tool === t), pop = t => { const i = ix(t); if (i > -1) { icp[i].x = .7; twake(); } };
    const V3_TOOLS = { v3undo: 'undo', v3redo: 'redo', v3home: 'home', fit: 'fit', v3zout: 'zout', v3zin: 'zin', v3help: 'help' };   // 3D 도구 막대 → view3d/tools.js 의 v3Actions
    function setTool(t) {
      if (t === 'view2d' || t === 'view3d') { setView(t === 'view3d'); return; }
      if (view3d) { if (V3_TOOLS[t] && v3) { v3Tw = null; v3Actions[V3_TOOLS[t]](); pop(t); } return; }   // 3D에서는 선택·손·확대·격자 대신 3D 도구
      if (t === 'fit') { fitAll(); pop(t); return; }
      if (t === 'grid') { gridOn = !gridOn; workArea.classList.toggle('nogrid', !gridOn); syncTools(); pop(t); return; }
      if (!['select', 'hand', 'zoom'].includes(t)) return;
      tool = t; grid.style.cursor = t === 'hand' ? 'grab' : t === 'zoom' ? 'zoom-in' : ''; syncTools(); pop(t);
    }
    tbtn.forEach((b, i) => {
      b.addEventListener('pointerenter', () => point(i)); b.addEventListener('focus', () => point(i)); b.addEventListener('blur', leave);
      b.addEventListener('click', () => { if (!b.disabled) setTool(b.dataset.tool); });
    });
    $('cvBar').addEventListener('pointerleave', leave);
});
