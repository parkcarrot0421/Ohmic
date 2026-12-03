part(() => {
    /* --- 묶음(그룹) · 여러 개 선택 --- 사진+카드는 기본으로 한 묶음. 우클릭 메뉴로 해제/묶기, 기록은 사진별로 저장 */
    let grpMap = {}, selSet = new Set(), undoStack = [], redoStack = [], zBot = 0, nudgeT = 0, ctxObj = null;
    const gidOf = o => grpMap[o.key] || ('g:' + o.rid);
    const visibleObjs = () => { groups(); return objList.filter(o => !o.el.hidden && o.key); };
    const unitOf = o => visibleObjs().filter(x => gidOf(x) === gidOf(o));
    const unitsOf = list => { const m = new Map(); list.forEach(o => { const g = gidOf(o); if (!m.has(g)) m.set(g, []); m.get(g).push(o); }); return [...m.values()]; };
    const selList = () => [...selSet].filter(o => objList.includes(o) && !o.el.hidden);
    function setSel(list) { selSet = new Set(list); objList.forEach(x => { const on1 = selSet.has(x); x.el.classList.toggle('sel', on1); x.el.classList.toggle('in-grp', on1 && !!x.key && unitOf(x).length > 1); }); wake(); }   // 묶음은 점선 상자 하나로 표시
    const bboxOf = (list, now) => { let l = 1e9, t = 1e9, r = -1e9, b = -1e9;
      for (const o of list) { const x = now ? o.x.x : o.x.t, y = now ? o.y.x : o.y.t, sc = now ? o.s.x : o.s.t; l = Math.min(l, x); t = Math.min(t, y); r = Math.max(r, x + o.el.offsetWidth * sc); b = Math.max(b, y + o.el.offsetHeight * sc); }
      return { l, t, r, b }; };
    const boxPool = [], namePool = [];
    function drawGroups() {                                // 선택된 묶음 둘레 점선 상자 + 묶음 이름표(원본 / 수정본 n)
      const z = Math.max(.05, cam.z.x), inCv = workArea.classList.contains('canvas');
      const units = inCv ? unitsOf(selList()).map(u => unitOf(u[0])).filter(u => u.length > 1) : [];
      units.forEach((u, i) => {
        let el = boxPool[i]; if (!el) { el = document.createElement('div'); el.className = 'grp-box'; world.append(el); boxPool.push(el); }
        const B = bboxOf(u, true), m = 12 / z;
        el.style.display = 'block'; el.style.opacity = clamp(bgA.x, 0, 1).toFixed(3); el.style.transform = `translate(${(B.l - m).toFixed(1)}px,${(B.t - m).toFixed(1)}px)`;
        el.style.width = (B.r - B.l + 2 * m).toFixed(1) + 'px'; el.style.height = (B.b - B.t + 2 * m).toFixed(1) + 'px';
        el.style.borderWidth = (1.5 / z).toFixed(2) + 'px'; el.style.borderRadius = (16 / z).toFixed(1) + 'px';
      });
      for (let i = units.length; i < boxPool.length; i++) boxPool[i].style.display = 'none';
      const gs = inCv && chainNow ? groups() : [];
      gs.forEach((g, i) => {
        let el = namePool[i]; if (!el) { el = document.createElement('div'); el.className = 'grp-name'; world.append(el); namePool.push(el); }
        const t = (i ? `수정본 ${i}` : '원본') + (g.p === O.main ? ' · 지금' : '');
        if (el.textContent !== t) el.textContent = t;
        const sw = g.p.el.querySelector(':scope > .stage-wrap'), x = g.p.x.x + (sw ? sw.offsetLeft : 0) * g.p.s.x, y = g.p.y.x + (sw ? sw.offsetTop : 0) * g.p.s.x;
        el.style.display = 'block'; el.style.opacity = clamp(bgA.x, 0, 1).toFixed(3); el.style.transform = `translate(${(x - 10 / z).toFixed(1)}px,${y.toFixed(1)}px) scale(${(1 / z).toFixed(4)}) translate(-100%,0)`;   // 사진 왼쪽 위 바깥 (가운데 변화 칩과 안 겹치게)
      });
      for (let i = gs.length; i < namePool.length; i++) namePool[i].style.display = 'none';
    }
    const NS = 'http://www.w3.org/2000/svg', guides = document.createElementNS(NS, 'svg'), gLx = document.createElementNS(NS, 'line'), gLy = document.createElementNS(NS, 'line');
    guides.setAttribute('class', 'cv-guides'); guides.setAttribute('aria-hidden', 'true'); guides.append(gLx, gLy); world.append(guides);
    const mq = document.createElement('div'); mq.className = 'cv-marquee'; grid.append(mq);
    function hideOverlays() { mq.style.display = 'none'; gLx.style.display = gLy.style.display = 'none'; boxPool.forEach(el => el.style.display = 'none'); namePool.forEach(el => el.style.display = 'none'); }
});
