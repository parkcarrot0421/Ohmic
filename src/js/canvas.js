  /* ---------- 캔버스 모드: 사진과 회로 정보를 캔버스 위 오브젝트로 (끌어서 이동 · 확대 · 선택) ---------- */
  (() => {
    const grid = document.querySelector('.work-grid'), world = $('world'), bgEl = $('canvasBg'), btn = $('cvxBtn');
    const SK = 150, SC = 25;                               // 사진·카드·화면 이동: 튕기지 않고 미끄러지듯 (임계 감쇠)
    const mkObj = el => ({ el, x: S(0, SK, SC), y: S(0, SK, SC), s: S(1, SK, SC), home: null });
    const O = { main: mkObj(document.querySelector('.work-main:not(.snap)')), panel: mkObj($('circuit')) };   // 지금 사진 + 카드. 수정본 스냅샷은 줄에 따라 늘어남
    const cam = { x: S(0, SK, SC), y: S(0, SK, SC), z: S(1, SK, SC) }, bgA = S(0, 140, 24), gh = S(0, SK, SC), showT = S(0, 220, 24), scr = S(0, SK, SC);   // scr: 열고 닫을 때 페이지 스크롤도 사진과 같은 움직임으로
    let objList = [O.main, O.panel];
    const springs = () => [cam.x, cam.y, cam.z, bgA, gh, showT, scr, ...objList.flatMap(o => [o.x, o.y, o.s])];
    let scrollAnim = false;
    const stopScroll = () => { scrollAnim = false; scr.x = scr.t; scr.v = 0; };   // 스크롤 조종을 놓음 (사진 애니메이션이 끝나길 기다리지 않게 즉시 '도착' 처리)
    const objByEl = new Map(objList.map(o => [o.el, o]));
    function syncObjs() {                                  // 수정본 줄(화면 요소) → 캔버스 오브젝트 목록 맞추기. 새로 생긴 것을 돌려줌
      const want = new Set([O.main.el, O.panel.el]); if (chainNow) chainNow.groups.forEach(g => { want.add(g.main); want.add(g.panel); });
      for (const el of [...objByEl.keys()]) if (!want.has(el)) { objByEl.delete(el); ro.unobserve(el); }
      const added = []; want.forEach(el => { if (!objByEl.has(el)) { const o = mkObj(el); objByEl.set(el, o); ro.observe(el); added.push(o); } });
      objList = [...objByEl.values()]; return added;
    }
    const groups = () => {                                 // 사진+카드 묶음 목록 (원본 → 수정본 순서). 오브젝트마다 사진 기록 id 기반 이름(key)을 붙임
      const gs = chainNow ? chainNow.groups.map(g => ({ rid: g.rid, p: objByEl.get(g.main), c: objByEl.get(g.panel) })).filter(g => g.p && g.c) : [{ rid: liveRid, p: O.main, c: O.panel }];
      gs.forEach(g => { g.p.key = g.rid + ':p'; g.c.key = g.rid + ':c'; g.p.rid = g.c.rid = g.rid; });
      return gs;
    };
    const posOf = g => [g.p.x.t, g.p.y.t - (g.p.pushY || 0), g.p.s.t, g.c.x.t, g.c.y.t - (g.c.pushY || 0), g.c.s.t];   // 저장은 '밀리기 전' 자리 (자세히 보기로 잠깐 밀린 건 저장 안 함)
    const bake = () => objList.forEach(o => { o.pushY = 0; });   // 지금 보이는 자리를 그대로 원래 자리로 확정 (직접 옮길 때)
    const ok6 = a => Array.isArray(a) && a.length === 6 && a.every(Number.isFinite);
    let arranged = false, ridPos = {}, prevGroups = [];   // arranged: 캔버스에서 사진·카드를 직접 옮겼는가. ridPos: 사진(기록 id)별 [사진 x,y,배율, 카드 x,y,배율]
    let on = false, active = false, raf = 0, last = 0, layoutH = 0, sel = null, space = false, drag = null, zTop = 1, fitT = 0, pairFitT = 0, noClick = false;
    const MIN_Z = .1, MAX_Z = 3, CELL = 16, PHOTO_PAD = 30;   // PHOTO_PAD: 사진 오브젝트 안에서 사진 좌우 여백   // 수정본이 많이 쌓여도 '맞춤'으로 전부 보이게
    const viewH = () => Math.min(innerHeight, document.querySelector('.workspace').getBoundingClientRect().bottom);   // 화면 아래 끝 (휴대폰에서는 아래 메뉴 위까지)
  const topPad = () => $('pjTabs').offsetHeight + (parseFloat(getComputedStyle($('pjTabs')).top) || 0) + 12;   // 화면 위에 붙는 탭 줄에 가리지 않게
    const vkey = () => { const id = canvasProject(); return id ? 'ohmic.canvas.' + id : null; };
    let saveT = 0, gridOn = true, scroll0 = 0;
    const sc = document.querySelector('.workspace');
    function saveView() {                                  // 프로젝트별 확대 위치 + 직접 옮긴 배치(사진별) 기억
      const k = vkey(); if (!k || !on) return;
      groups().forEach(g => { if (g.rid) ridPos[g.rid] = posOf(g); });
      try { localStorage.setItem(k, JSON.stringify({ c: [cam.x.t, cam.y.t, cam.z.t], g: gridOn, a: arranged, ver: 2, pos: arranged ? ridPos : {}, grp: grpMap })); } catch {}
    }
    const saveSoon = () => { clearTimeout(saveT); saveT = setTimeout(saveView, 300); };
    function loadView() {
      const k = vkey(); if (!k) return null;
      try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && Array.isArray(v.c) && v.c.length === 3 && v.c.every(Number.isFinite) ? v : null; } catch { return null; }
    }
    function offscreen() {                                 // 사진이나 패널이 화면 밖으로 완전히 나갔는가
      const gw = grid.clientWidth, gH = gh.t;
      return objList.some(o => {
        if (o.el.hidden) return false;
        const l = cam.x.t + o.x.t * cam.z.t, t = cam.y.t + o.y.t * cam.z.t, w = o.el.offsetWidth * o.s.t * cam.z.t, h = o.el.offsetHeight * o.s.t * cam.z.t;
        return l + w < 48 || t + h < 48 || l > gw - 48 || t > gH - 48;
      });
    }
    const settled = () => springs().every(sp => Math.abs(sp.x - sp.t) < .001 && Math.abs(sp.v) < .01);   // 거의 정확히 도착한 뒤에 화면을 바꿈 (배율 1% 차이도 10px 튐)
    const cvxLayer = document.createElement('div'); cvxLayer.className = 'cvx-layer'; world.append(cvxLayer);
    function syncGhosts() {                                // 사진마다 돌아가기 버튼을 위쪽 층에 하나씩 두고 사진 오른쪽 위 끝을 따라가게 함 (화면에서 늘 같은 크기)
      const z = Math.max(.05, cam.z.x), keep = new Set();
      objList.forEach(o => {
        if (o.el.hidden) return;
        if (!o.realBtn || !o.el.contains(o.realBtn)) o.realBtn = o.el.querySelector(':scope > .stage-wrap > .cvx-btn');
        const rb = o.realBtn; if (!rb) return;
        let g = o.ghost;
        if (!g || o.ghostFor !== rb) {
          if (g) g.remove();
          g = o.ghost = rb.cloneNode(true); o.ghostFor = rb;
          g.removeAttribute('id'); g.setAttribute('aria-label', '캔버스 닫기');
          g.addEventListener('click', e => { e.stopPropagation(); rb.click(); });
          cvxLayer.append(g);
          if (!reduceMotion) {                           // 원래 버튼처럼 '확장' 아이콘이 '닫기' 아이콘으로 부드럽게 바뀜 (CSS 전환은 새로 생긴 요소에선 안 돌아서 직접 재생)
            const ease = 'cubic-bezier(.2,.85,.25,1)', io = g.querySelector('.i-out'), ii = g.querySelector('.i-in');
            io.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease' });
            io.animate([{ transform: 'none' }, { transform: 'scale(.6) rotate(45deg)' }], { duration: 400, easing: ease });
            ii.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease' });
            ii.animate([{ transform: 'scale(.6) rotate(-45deg)' }, { transform: 'none' }], { duration: 400, easing: ease });
          }
        }
        keep.add(g);
        const sw = rb.parentElement, x = o.x.x + (sw.offsetLeft + sw.offsetWidth) * o.s.x, y = o.y.x + sw.offsetTop * o.s.x + 14 / z;
        g.style.translate = `${x.toFixed(2)}px ${y.toFixed(2)}px`; g.style.scale = (1 / z).toFixed(4);
      });
      [...cvxLayer.children].forEach(g => { if (!keep.has(g)) g.remove(); });
    }
    function ghostsOff() { cvxLayer.textContent = ''; objList.forEach(o => { o.ghost = null; o.ghostFor = null; }); }
    function render() {
      world.style.transform = `translate(${cam.x.x.toFixed(2)}px,${cam.y.x.toFixed(2)}px) scale(${cam.z.x.toFixed(4)})`;
      objList.forEach(o => {
        o.el.style.translate = `${o.x.x.toFixed(2)}px ${o.y.x.toFixed(2)}px`; o.el.style.scale = o.s.x.toFixed(4);
        o.el.style.setProperty('--iz', (1 / Math.max(.05, cam.z.x * o.s.x)).toFixed(3));
      });
      syncGhosts();
      const c = CELL * cam.z.x;
      bgEl.style.backgroundSize = `${c}px ${c}px`; bgEl.style.backgroundPosition = `${cam.x.x}px ${cam.y.x}px`;
      grid.style.setProperty('--bgA', clamp(bgA.x, 0, 1).toFixed(3));
      grid.style.height = Math.max(0, gh.x).toFixed(2) + 'px';
      if (scrollAnim) {                                    // 스크롤은 0.5px 안으로 오면 바로 끝냄 (사진의 마지막 미세 조정에 붙잡히지 않게)
        if (Math.abs(scr.x - scr.t) < .5 && Math.abs(scr.v) < 20) { sc.scrollTop = scr.t; stopScroll(); } else sc.scrollTop = scr.x;
      }
      placeTools(); drawLinks(); drawGroups();
    }
    const revObj = () => { const g = groups(); return g[g.length - 1].p; };   // 가장 최근 수정본(줄의 맨 아래)
    const pairSvg = $('pairSvg'), links = [{ a: $('pairA'), b: $('pairB'), chip: $('pairChip') }];   // 이웃한 두 사진 사이마다 선 2개(사진·카드) + 변화 칩
    function link(a, b, path, k) {                           // 서로 마주 보는 모서리끼리 이음: 어디로 끌어도 이어짐
      const z = Math.max(.05, cam.z.x), bx = o => ({ l: o.x.x, t: o.y.x, r: o.x.x + o.el.offsetWidth * o.s.x, b: o.y.x + o.el.offsetHeight * o.s.x });
      const A = bx(a), B = bx(b), gx = Math.max(A.l, B.l) - Math.min(A.r, B.r), gy = Math.max(A.t, B.t) - Math.min(A.b, B.b);
      let p0, p1, v;
      if (gy > 0 && gy >= gx) { const [u, d] = A.t < B.t ? [A, B] : [B, A]; p0 = [(u.l + u.r) / 2, u.b]; p1 = [(d.l + d.r) / 2, d.t]; v = true; }
      else if (gx > 0) { const [u, d] = A.l < B.l ? [A, B] : [B, A]; p0 = [u.r, (u.t + u.b) / 2]; p1 = [d.l, (d.t + d.b) / 2]; v = false; }
      else { path.removeAttribute('d'); return null; }
      const h = (v ? Math.abs(p1[1] - p0[1]) : Math.abs(p1[0] - p0[0])) / 2, f = n => n.toFixed(1);
      path.setAttribute('d', v ? `M${f(p0[0])} ${f(p0[1])}C${f(p0[0])} ${f(p0[1] + h)} ${f(p1[0])} ${f(p1[1] - h)} ${f(p1[0])} ${f(p1[1])}` : `M${f(p0[0])} ${f(p0[1])}C${f(p0[0] + h)} ${f(p0[1])} ${f(p1[0] - h)} ${f(p1[1])} ${f(p1[0])} ${f(p1[1])}`);
      path.style.strokeWidth = (k * 2 / z).toFixed(2); path.style.strokeDasharray = `${(7 / z).toFixed(1)} ${(6 / z).toFixed(1)}`;
      return [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
    }
    function drawLinks() {
      const gs = groups(), n = gs.length - 1, paired = workArea.classList.contains('canvas') && n > 0;
      workArea.classList.toggle('paired', paired); if (!paired) return;
      while (links.length < n) {
        const a = document.createElementNS('http://www.w3.org/2000/svg', 'path'), b = document.createElementNS('http://www.w3.org/2000/svg', 'path'), chip = document.createElement('div');
        chip.className = 'pair-chip'; pairSvg.append(a, b); world.append(chip); links.push({ a, b, chip });
      }
      const z = Math.max(.05, cam.z.x);
      links.forEach((L, i) => {
        if (i >= n) { L.a.removeAttribute('d'); L.b.removeAttribute('d'); L.chip.classList.remove('on'); return; }
        const m = link(gs[i].p, gs[i + 1].p, L.a, 1); link(gs[i].c, gs[i + 1].c, L.b, .6); L.a.style.opacity = ''; L.b.style.opacity = .55;   // 작업 화면의 선과 같은 자리에서 그대로 이어받아 끊기지 않음
        const txt = (chainNow && chainNow.diffs[i]) || '';
        L.chip.classList.toggle('on', !!txt && !!m); if (txt && m) { if (L.chip.textContent !== txt) L.chip.textContent = txt; L.chip.style.transform = `translate(${m[0].toFixed(1)}px,${m[1].toFixed(1)}px) scale(${(1 / z).toFixed(4)}) translate(-50%,-50%)`; }
      });
    }
    function cleanup() {
      stopScroll();
      active = false; on = false; drag = null; sel = null; noClick = false; closeMenu(); setSel([]); hideOverlays(); clearTimeout(fitT); clearTimeout(pairFitT); clearTimeout(saveT);
      workArea.classList.remove('canvas', 'grabbing'); btn.setAttribute('aria-pressed', 'false'); btn.setAttribute('aria-label', '캔버스로 확장');
      tb.style.translate = ''; tb.style.scale = ''; tb.style.opacity = ''; workArea.classList.remove('nogrid'); tool = 'select'; syncTools(); tooltipOff();
      workArea.style.minHeight = ''; grid.style.height = ''; grid.style.removeProperty('--bgA'); world.style.transform = ''; ghostsOff(); bgEl.style.backgroundSize = ''; bgEl.style.backgroundPosition = '';
      objList.forEach(o => { o.el.style.translate = ''; o.el.style.scale = ''; o.el.style.width = ''; o.el.style.zIndex = ''; o.el.style.removeProperty('--iz'); o.el.classList.remove('sel', 'in-grp'); });
      cancelAnimationFrame(raf); raf = 0;                  // 애니메이션 도중 탭을 바꿔도 남은 프레임이 캔버스 모양을 되살리지 않게
    }
    function tick(now) {
      const dt = Math.min((now - last) / 1000, 1 / 50); last = now;   // 느린 프레임 뒤에도 한 번에 크게 건너뛰지 않음
      if (reduceMotion) springs().forEach(sp => snap(sp, sp.t)); else for (let n = 0; n < 4; n++) springs().forEach(sp => step(sp, dt / 4));
      render();
      if (!on && settled()) { cleanup(); raf = 0; return; }
      raf = active ? requestAnimationFrame(tick) : 0;
    }
    const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
    const snap = (sp, v) => { sp.x = sp.t = v; sp.v = 0; };
    function fit(animate = true, list = null) {           // 사진과 패널이 한눈에 보이게 맞춤 (list: 고른 것만)
      const gw = grid.clientWidth, gH = gh.t, pad = 36, top = list ? pad : 64, bot = list ? pad : 88;   // 아래는 도구 막대, 위는 수정·연결 창 자리를 비워 둠
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      (list || objList).forEach(o => { if (o.el.hidden) return; const w = o.el.offsetWidth * o.s.t, h = o.el.offsetHeight * o.s.t; x0 = Math.min(x0, o.x.t); y0 = Math.min(y0, o.y.t); x1 = Math.max(x1, o.x.t + w); y1 = Math.max(y1, o.y.t + h); });
      const bw = x1 - x0, bh = y1 - y0, z = clamp(Math.min((gw - pad * 2) / bw, (gH - top - bot) / bh, list ? 2 : 1), MIN_Z, MAX_Z);
      const tx = (gw - bw * z) / 2 - x0 * z, ty = top + (gH - top - bot - bh * z) / 2 - y0 * z;
      if (animate) { cam.x.t = tx; cam.y.t = ty; cam.z.t = z; } else { snap(cam.x, tx); snap(cam.y, ty); snap(cam.z, z); }
      wake(); saveSoon();
    }
    // 돌아가기 버튼은 확대·축소해도 화면에서 늘 같은 크기인데 카드는 배율대로 줄어서, 축소하면 카드가 버튼을 가림.
    // 그래서 사진~카드 간격을 '지금 배율에서 버튼 자리 + 여백이 화면에 같은 픽셀로 남도록' 넓힘 (배율 1이면 기존 56px 그대로)
    const stacked = () => matchMedia('(max-width: 980px)').matches;   // 좁은 화면: 카드를 사진 아래에 두어 사진이 크게 보이게
    const cardGap = () => Math.max(NEXT_GAP, BTN_CLEAR / Math.max(MIN_Z, cam.z.t));
    function spaceCards() {                                // 기본 배치일 때만 (직접 옮긴 배치는 그대로)
      if (arranged || stacked()) return;
      const gap = cardGap();
      groups().forEach(g => {
        const sw = g.p.el.querySelector(':scope > .stage-wrap');
        const want = g.p.x.t + (sw ? sw.offsetLeft + sw.offsetWidth : g.p.el.offsetWidth - PHOTO_PAD) * g.p.s.t + gap;
        if (Math.abs(g.c.x.t - want) > .5) g.c.x.t = want;   // 스프링 목표만 바꾸므로 열릴 때는 카드가 부드럽게 더 오른쪽으로, 닫을 때는 원래 자리로 되돌아감
      });
    }
    const fitAll = () => { fit(); spaceCards(); fit(); };   // 맞춤 → 카드 간격 → 넓어진 만큼 다시 맞춤
    // 일반 화면에서는 사진 위에 연결선·창이 끼어 있지만 캔버스에서는 빠짐 → 그만큼 사진이 카드 안에서 위로 올라가므로, 바뀌는 순간 튀지 않게 보정할 거리
    const photoTop = o => { const sw = o.el.querySelector(':scope > .stage-wrap'); return sw ? sw.getBoundingClientRect().top - o.el.getBoundingClientRect().top : null; };
    const lost = o => { const sw = o.homeTop != null && o.el.querySelector(':scope > .stage-wrap'); return sw ? o.homeTop - sw.offsetTop : 0; };
    function enter() {
      if (on || workArea.hidden) return;
      workArea.style.minHeight = ''; const pad = topPad(); if (!active) scroll0 = sc.scrollTop;   // 닫히는 도중에 다시 열면 처음 열기 전 위치를 그대로 기억
      const gr = grid.getBoundingClientRect(); layoutH = gr.height;
      const want = Math.max(0, sc.scrollTop + gr.top - sc.getBoundingClientRect().top - pad);   // 캔버스 위 끝을 위에 붙은 탭 줄 바로 아래로 → 제목 줄은 올라가고, 작업 버튼은 탭 줄에 합쳐짐 (넓은 화면)
      const topEnd = gr.top - (want - sc.scrollTop), finalH = Math.max(440, viewH() - Math.max(pad, topEnd) - 20);
      objList.forEach(o => {                               // 지금 화면 위치 그대로 캔버스 위에 올려 두기 (튀지 않게). 사진 오브젝트는 폭을 사진에 딱 맞게 줄임
        if (o.el.hidden) { o.home = null; return; }
        const r = o.el.getBoundingClientRect(), sw = o.el.querySelector(':scope > .stage-wrap'); o.home = { x: r.left - gr.left, y: r.top - gr.top }; o.homeW = r.width;
        const w = sw ? Math.min(r.width, sw.offsetWidth + 2 * PHOTO_PAD) : r.width;
        o.el.style.width = w + 'px'; snap(o.x, o.home.x + (r.width - w) / 2); snap(o.y, o.home.y); snap(o.s, 1);
      });
      objList.forEach(o => { o.homeTop = o.el.hidden ? null : photoTop(o); });
      [cam.x, cam.y].forEach(sp => snap(sp, 0)); snap(cam.z, 1); snap(bgA, 0); snap(gh, Math.max(layoutH, finalH));
      grid.style.height = gh.x + 'px';                     // 캔버스로 바뀌는 순간 높이가 0이 되어 페이지가 줄고 스크롤이 맨 위로 튀지 않게 (+ 끝까지 스크롤할 수 있을 만큼 미리 확보)
      workArea.classList.add('canvas'); on = true; active = true;
      objList.forEach(o => { if (o.home) snap(o.y, o.home.y + lost(o)); });
      btn.setAttribute('aria-pressed', 'true'); btn.setAttribute('aria-label', '캔버스 닫기');
      snap(scr, sc.scrollTop); scr.t = want; scrollAnim = true;   // 스크롤도 사진·카드·확대와 같은 움직임으로
      bgA.t = 1; gh.t = finalH; snap(showT, 0); icp.forEach(sp => snap(sp, .2)); trender();
      revObj().el.style.zIndex = ++zTop;                   // 확장한 사진(수정본)을 맨 위로
      document.querySelectorAll('.snap-load').forEach(b => b.setAttribute('aria-label', '캔버스 닫기'));
      prevGroups = groups(); arranged = false; grpMap = {}; undoStack = []; redoStack = []; setSel([]);
      layoutHome(true);                                    // 카드가 사진 바로 옆으로 붙음 (위에서 잰 작업 화면 위치 사용)
      render(); wake();
      {                                                    // 저장된 배치·확대를 바로 적용 → 사진·카드 이동과 화면 확대가 한 번에 같이 움직임
        const v = loadView();
        if (v) { gridOn = v.g !== false; workArea.classList.toggle('nogrid', !gridOn); syncTools(); grpMap = v.grp && typeof v.grp === 'object' ? { ...v.grp } : {}; }
        if (v && v.a && v.ver >= 2 && v.pos && typeof v.pos === 'object') {   // ver 2 이전 배치는 예전 겹침 처리로 카드가 사진에서 떨어진 채 저장됐을 수 있어 새로 시작   // 전에 직접 옮겨 둔 배치가 있으면 그대로 복원 (없는 사진은 앞 사진 아래에 같은 모양으로)
          arranged = true; ridPos = { ...v.pos }; applyPos();
          cam.x.t = v.c[0]; cam.y.t = v.c[1]; cam.z.t = clamp(v.c[2], MIN_Z, MAX_Z);
          if (offscreen()) fit(); else wake();
        } else { arranged = false; ridPos = {}; fitAll(); }   // 처음: 작업 화면 배치에서 카드만 사진 옆으로, 화면에 맞게 확대
      }
      setTimeout(() => { if (!on) return; showT.t = 1; icp.forEach((sp, i) => setTimeout(() => { if (!on) return; sp.t = 1; twake(); }, 60 + i * 45)); wake(); }, 380);   // 패널 아래에서 툴바가 올라오고 아이콘이 차례로 나타남
    }
    let homeTop = 0, homeMax = 0;
    function measureHomes() {                              // 닫을 때 돌아갈 원래 자리를 지금 레이아웃 기준으로 다시 잼 (같은 프레임 안에서 원상복구해 깜빡임 없음)
      const keep = objList.map(o => [o.el.style.translate, o.el.style.scale, o.el.style.width]), gH = grid.style.height, wt = world.style.transform, top0 = sc.scrollTop;
      objList.forEach(o => { o.el.style.translate = ''; o.el.style.scale = ''; o.el.style.width = ''; });
      grid.style.height = ''; world.style.transform = ''; workArea.classList.remove('canvas');
      const gr = grid.getBoundingClientRect(); layoutH = gr.height;
      homeTop = sc.scrollTop + gr.top - sc.getBoundingClientRect().top; homeMax = Math.max(0, sc.scrollHeight - sc.clientHeight);   // 일반 화면에서 캔버스 영역의 위치와 스크롤 끝 (카드를 가운데로 보낼 때 씀)
      objList.forEach(o => { if (o.el.hidden) { o.home = null; return; } const r = o.el.getBoundingClientRect(); o.home = { x: r.left - gr.left, y: r.top - gr.top }; o.homeW = r.width; o.homeH = r.height; o.homeTop = photoTop(o); });
      workArea.classList.add('canvas');
      objList.forEach((o, i) => { o.el.style.translate = keep[i][0]; o.el.style.scale = keep[i][1]; o.el.style.width = keep[i][2]; });
      grid.style.height = gH; world.style.transform = wt;
      if (sc.scrollTop !== top0) sc.scrollTop = top0;      // 재는 동안 페이지가 짧아져 스크롤이 맨 위로 튄 것을 되돌림 (원본만 있을 때)
    }
    function focusScroll(el) {                             // 돌아가기 버튼을 누른 카드(사진+회로 정보 한 쌍)가 화면 세로 가운데 오게 할 스크롤 위치. 못 찾으면 null
      const o = el && objByEl.get(el), g = o && groups().find(h => h.p === o || h.c === o);
      if (!g || !g.p.home || !g.c.home) return null;
      const top = Math.min(g.p.home.y, g.c.home.y), bot = Math.max(g.p.home.y + g.p.homeH, g.c.home.y + g.c.homeH);
      const pad = topPad(), view = sc.clientHeight - pad;          // 위에 붙은 탭 줄 아래가 실제로 보이는 영역
      const want = bot - top > view ? homeTop + top - pad - 8      // 화면보다 크면 윗부분이 보이게
        : homeTop + (top + bot) / 2 - pad - view / 2;
      return clamp(want, 0, homeMax);
    }
    function exit(focusEl) {
      if (!on) return;
      saveView(); on = false; sel = null; drag = null; noClick = false; clearTimeout(fitT); clearTimeout(pairFitT); workArea.classList.remove('grabbing');
      icp.forEach(sp => { sp.t = 1; }); twake();          // 들어가는 도중에 닫아도 아이콘이 작은 채로 남지 않게
      measureHomes();
      workArea.style.minHeight = workArea.offsetHeight + 'px';   // 닫히는 동안 페이지가 먼저 짧아져 스크롤이 끌려가지 않게 (끝나면 cleanup 에서 풂)
      objList.forEach(o => { o.el.classList.remove('sel', 'in-grp'); o.pushY = 0; if (o.home) { o.x.t = o.home.x + ((o.homeW || o.el.offsetWidth) - o.el.offsetWidth) / 2; o.y.t = o.home.y + lost(o); } o.s.t = 1; });   // 사진 폭을 줄여 둔 만큼 보정 (닫힌 뒤 옆으로 튀지 않게)
      cam.x.t = 0; cam.y.t = 0; cam.z.t = 1; bgA.t = 0; gh.t = layoutH; showT.t = 0; tooltipOff();
      btn.setAttribute('aria-pressed', 'false'); btn.setAttribute('aria-label', '캔버스로 확장');
      document.querySelectorAll('.snap-load').forEach(b => b.setAttribute('aria-label', '캔버스로 확장'));
      const fs = focusScroll(focusEl);                         // 카드 옆 버튼으로 닫으면 그 카드가 가운데, 그 밖(Esc 등)은 열기 전 스크롤 위치로
      snap(scr, sc.scrollTop); scr.t = fs != null ? fs : scroll0; scrollAnim = true;   // 사진이 돌아가는 움직임과 함께
      wake();
    }
    /* --- 패널 아래 툴바 (Morph Tooltip): 도구 사이를 늘어나며 이동하는 하나의 툴팁 --- */
    const tb = $('cvTools'), tip = $('cvTip'), tail = $('cvTail'), thl = $('cvHl'), tbtn = [...tb.querySelectorAll('.cvtool')], labs = [...tip.querySelectorAll('.lab')].map(el => ({ el, o: S(0, 420, 32), dir: 0, w: 96 }));
    const BW = 52, PAD = 6, LEAD = [620, 36], TRAIL = [190, 19], cxp = i => PAD + i * (BW + 4) + BW / 2;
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
      const hx = clamp(Math.min(HL.x, HR.x - 20), PAD, 288 - PAD - 20), hr = clamp(HR.x, hx + 20, 288 - PAD);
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
    const place = (i, now) => { const c = cxp(i), half = labs[i].w / 2; [[TL, c - half], [TR, c + half], [TX, c], [HL, c - BW / 2], [HR, c + BW / 2]].forEach(([sp, v]) => { sp.t = v; if (now) { sp.x = v; sp.v = 0; } }); };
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
    function syncTools() { tbtn.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tool === (b.dataset.tool === 'grid' ? (gridOn ? 'grid' : '') : tool)))); }
    function setTool(t) {
      if (t === 'fit') { fitAll(); const b = tbtn[3].firstElementChild; icp[3].x = .7; twake(); return; }
      if (t === 'grid') { gridOn = !gridOn; workArea.classList.toggle('nogrid', !gridOn); syncTools(); icp[4].x = .7; twake(); return; }
      tool = t; grid.style.cursor = t === 'hand' ? 'grab' : t === 'zoom' ? 'zoom-in' : ''; syncTools(); const i = ['select', 'hand', 'zoom'].indexOf(t); if (i > -1) { icp[i].x = .7; twake(); }
    }
    tbtn.forEach((b, i) => {
      b.addEventListener('pointerenter', () => point(i)); b.addEventListener('focus', () => point(i)); b.addEventListener('blur', leave);
      b.addEventListener('click', () => setTool(b.dataset.tool));
    });
    $('cvBar').addEventListener('pointerleave', leave);
    function zoomAt(e, f) {                                 // 클릭한 지점을 기준으로 부드럽게 확대·축소
      const r = grid.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, z0 = cam.z.t, z1 = clamp(z0 * f, MIN_Z, MAX_Z);
      cam.x.t = px - (px - cam.x.t) * z1 / z0; cam.y.t = py - (py - cam.y.t) * z1 / z0; cam.z.t = z1; wake(); saveSoon();
    }
    canvasOff = () => { if (active) cleanup(); };
    canvasResume = () => { if (on || workArea.hidden) return; enter(); if (!on) return; springs().forEach(sp => { sp.x = sp.t; sp.v = 0; }); sc.scrollTop = scr.t; stopScroll(); render(); };
    const PAIR_GAP = 88, CARD_GAP = 20, NEXT_GAP = 56, BTN_CLEAR = 56;   // BTN_CLEAR: 돌아가기 버튼(화면에서 항상 같은 크기)이 차지하는 38px + 카드와의 여백 18px (작업 화면과 같은 간격)   // NEXT_GAP: 사진 오른쪽 끝~카드 (사이에 확대 버튼이 들어감)
    const box = o => ({ l: o.x.t, t: o.y.t, r: o.x.t + o.el.offsetWidth * o.s.t, b: o.y.t + o.el.offsetHeight * o.s.t });
    function applyPos() {                                 // 기억한 배치(ridPos)대로 놓기. 처음 보는 사진은 앞 사진 묶음 바로 아래에 같은 모양(카드 위치)으로
      const gs = groups();
      gs.forEach((g, i) => {
        const a = ridPos[g.rid];
        g.p.pushY = g.c.pushY = 0;
        if (ok6(a)) { [[g.p, 0], [g.c, 3]].forEach(([o, k]) => { o.x.t = a[k]; o.y.t = a[k + 1]; o.s.t = clamp(a[k + 2], .5, 2.5); }); return; }
        const pv = gs[i - 1], nx = gs.slice(i + 1).find(h => ok6(ridPos[h.rid]));
        if (pv) {
          const dx = pv.c.x.t - pv.p.x.t, dy = pv.c.y.t - pv.p.y.t;
          g.p.x.t = pv.p.x.t; g.p.s.t = pv.p.s.t; g.p.y.t = Math.max(box(pv.p).b, box(pv.c).b) + PAIR_GAP;
          g.c.x.t = g.p.x.t + dx; g.c.y.t = g.p.y.t + dy; g.c.s.t = pv.c.s.t;
        } else if (nx) {                                   // 맨 앞(원본)인데 기억이 없으면 다음 사진 위에
          const b = ridPos[nx.rid], h = Math.max(g.p.el.offsetHeight, g.c.el.offsetHeight + (b[4] - b[1]));
          g.p.x.t = b[0]; g.p.y.t = b[1] - h - PAIR_GAP; g.c.x.t = b[3]; g.c.y.t = g.p.y.t + (b[4] - b[1]);
        }
        ridPos[g.rid] = posOf(g);
      });
      pushApart(); wake();
    }
    function layoutHome(measured) {                        // 직접 옮긴 적 없을 때의 배치: 작업 화면에서 첫 사진 자리부터 위→아래로, 카드는 사진 바로 오른쪽(위 끝 맞춤)
      if (!measured) measureHomes();                       // 열 때는 방금 잰 값을 그대로 씀 (레이아웃을 두 번 재면 첫 프레임이 늦어져 덜컥거림)
      const gs = groups(), p0 = gs[0] && gs[0].p; if (!p0 || !p0.home) return;
      const x0 = p0.home.x + ((p0.homeW || p0.el.offsetWidth) - p0.el.offsetWidth) / 2; let y = p0.home.y;
      gs.forEach(g => {
        const pw = g.p.el.offsetWidth, sw = g.p.el.querySelector(':scope > .stage-wrap'), top = sw ? sw.offsetTop : 0;
        g.p.x.t = x0; g.p.y.t = y; g.p.s.t = 1; g.p.pushY = g.c.pushY = 0;
        if (stacked()) { g.c.x.t = x0 + (pw - g.c.el.offsetWidth) / 2; g.c.y.t = y + g.p.el.offsetHeight + CARD_GAP; }
        else { g.c.x.t = x0 + (sw ? sw.offsetLeft + sw.offsetWidth : pw - PHOTO_PAD) + cardGap(); g.c.y.t = y + top; }
        g.c.s.t = 1;   // 사진 오른쪽 끝에서 56px (축소돼 있으면 그만큼 더)
        y = Math.max(y + g.p.el.offsetHeight, g.c.y.t + g.c.el.offsetHeight) + PAIR_GAP;
      });
      wake();
    }
    const vbox = o => {                                    // 눈에 보이는 범위: 사진 오브젝트는 좌우 여백을 빼고 사진 폭만
      const B = box(o), sw = o.el.classList.contains('work-main') ? o.el.querySelector(':scope > .stage-wrap') : null;
      return sw ? { l: o.x.t + sw.offsetLeft * o.s.t, r: o.x.t + (sw.offsetLeft + sw.offsetWidth) * o.s.t, t: B.t, b: B.b } : B;
    };
    function pushApart() {                                 // 직접 옮긴 배치에서 크기가 커져 다른 묶음과 겹치면 그 묶음을 통째로 아래로 (줄어들면 다시 원래 자리로)
      const v = objList.filter(o => !o.el.hidden && o.key);
      let moved = false;
      v.forEach(o => { if (o.pushY) { o.y.t -= o.pushY; o.pushY = 0; moved = true; } });   // 먼저 이전에 밀었던 만큼 되돌림
      const us = unitsOf(v).map(u => ({ u, b: null })).sort((a, b) => Math.min(...a.u.map(o => o.y.t)) - Math.min(...b.u.map(o => o.y.t)));
      const ub = u => { let l = 1e9, t = 1e9, r = -1e9, b = -1e9; u.forEach(o => { const B = vbox(o); l = Math.min(l, B.l); t = Math.min(t, B.t); r = Math.max(r, B.r); b = Math.max(b, B.b); }); return { l, t, r, b }; };
      us.forEach((U, i) => {
        let B = ub(U.u);
        for (let pass = 0; pass < 3; pass++) for (let j = 0; j < i; j++) {
          const A = us[j].b;
          if (A.l < B.r - 1 && B.l < A.r - 1 && A.t < B.b - 1 && B.t < A.b - 1) {
            const dy = A.b + CARD_GAP - B.t; U.u.forEach(o => { o.y.t += dy; o.pushY = (o.pushY || 0) + dy; }); B = ub(U.u); moved = true;
          }
        }
        U.b = B;
      });
      if (moved) wake(); return moved;
    }
    let relayT = 0;
    const onResize = () => {                               // 분석 말풍선·자세히 보기 등으로 높이가 바뀌면
      if (!on || drag) return;
      cancelAnimationFrame(relayT); relayT = requestAnimationFrame(() => { if (!on) return; if (arranged) pushApart(); else layoutHome(); });
    };
    const ro = new ResizeObserver(onResize); objList.forEach(o => ro.observe(o.el));
    canvasChain = type => {                                // 수정본 줄이 바뀜 (수정본 업로드, 다른 사진 불러오기 등)
      if (on) prevGroups.forEach(g => { if (g.rid) ridPos[g.rid] = posOf(g); });   // 바뀌기 전 사진별 자리 기억 (지금 사진 → 스냅샷이 되면 그 자리를 이어받음)
      const added = syncObjs(), gs = groups();
      if (selSet.size) selSet = new Set(selList());       // 사라진 스냅샷은 고르기에서 뺌
      if (!on || type === 'refresh') { prevGroups = gs; if (on) wake(); return; }
      added.forEach(o => {                                 // 새로 생긴 스냅샷은 그 사진이 있던 자리(대개 방금까지의 지금 사진 자리)에서 나타남
        const g = gs.find(h => h.p === o || h.c === o), card = o.el.classList.contains('circuit'), a = g && ridPos[g.rid], src = card ? O.panel : O.main;
        o.el.style.width = src.el.offsetWidth + 'px';
        if (ok6(a)) { snap(o.x, a[card ? 3 : 0]); snap(o.y, a[card ? 4 : 1]); snap(o.s, a[card ? 5 : 2]); } else { snap(o.x, src.x.t); snap(o.y, src.y.t); snap(o.s, src.s.t); }
      });
      prevGroups = gs;
      if (arranged) applyPos(); else layoutHome();         // 직접 옮긴 배치면 그대로 두고 새 사진만 아래에 / 아니면 기본 배치(카드는 사진 옆)
      clearTimeout(pairFitT); pairFitT = setTimeout(() => { if (on && (!arranged || offscreen())) fitAll(); }, 420); wake(); saveSoon();   // enter()의 저장된 보기 복원 타이머(fitT)와 따로 둠
    };
    canvasClose = ids => {                                 // 사진을 지우면 그 아래 사진·카드들이 지운 자리만큼 올라와 빈 곳을 메움 (스프링으로 부드럽게)
      if (!on) return; const gs = groups();
      gs.forEach((g, i) => {
        if (!ids.includes(g.rid) || !gs[i + 1]) return;
        const dy = g.p.y.t - gs[i + 1].p.y.t; if (!(dy < -1)) return;   // 아래로 쌓인 배치일 때만
        gs.slice(i + 1).forEach(h => { h.p.y.t += dy; h.c.y.t += dy; });
      });
      wake();
    };
    btn.addEventListener('click', () => (on ? exit(O.main.el) : enter()));
    canvasOpen = el => { if (on) { exit(el); return; } enter(); const o = objByEl.get(el); if (o && on) o.el.style.zIndex = ++zTop; };   // 이전 사진의 확대 버튼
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
    /* 되돌리기: 사진별 이름(key)으로 위치·배율·묶음 상태를 기억 */
    const snapState = () => ({ pos: Object.fromEntries(visibleObjs().map(o => [o.key, [o.x.t, o.y.t, o.s.t]])), grp: { ...grpMap }, arranged });
    function pushUndo() { undoStack.push(snapState()); if (undoStack.length > 60) undoStack.shift(); redoStack = []; }
    function restoreState(st) {
      grpMap = { ...st.grp }; arranged = st.arranged;
      visibleObjs().forEach(o => { const a = st.pos[o.key]; if (a) { o.x.t = a[0]; o.y.t = a[1]; o.s.t = a[2]; o.pushY = 0; } });
      setSel(selList()); wake(); saveSoon();
    }
    const undo = () => { if (!undoStack.length) return; redoStack.push(snapState()); restoreState(undoStack.pop()); };
    const redo = () => { if (!redoStack.length) return; undoStack.push(snapState()); restoreState(redoStack.pop()); };
    const canGroup = () => unitsOf(selList()).length > 1;
    const canUngroup = () => selList().some(o => unitOf(o).length > 1);
    function groupSel() { if (!canGroup()) return; pushUndo(); const id = 'u' + Date.now().toString(36); selList().forEach(o => { grpMap[o.key] = id; }); setSel(selList()); saveSoon(); }
    function ungroupSel() { if (!canUngroup()) return; pushUndo(); selList().forEach(o => { if (grpMap[o.key] && grpMap[o.key][0] === 'u') delete grpMap[o.key]; else grpMap[o.key] = 'o:' + o.key; }); setSel(ctxObj && selSet.has(ctxObj) && objList.includes(ctxObj) ? [ctxObj] : []); ctxObj = null; saveSoon(); }   // 해제 후엔 우클릭한 것만 골라 둠 → 바로 따로 옮길 수 있음
    const selectAll = () => setSel(visibleObjs());
    function moveUnit(u, dx, dy) { u.forEach(o => { o.x.t += dx; o.y.t += dy; }); }
    function align(mode) {                                 // 고른 묶음들을 왼쪽·위 맞춤, 세로 간격 똑같이
      const us = unitsOf(selList()); if (us.length < 2) return;
      pushUndo(); bake(); arranged = true;
      const bs = us.map(u => bboxOf(u));
      if (mode === 'left') { const L = Math.min(...bs.map(b => b.l)); us.forEach((u, i) => moveUnit(u, L - bs[i].l, 0)); }
      else if (mode === 'top') { const T = Math.min(...bs.map(b => b.t)); us.forEach((u, i) => moveUnit(u, 0, T - bs[i].t)); }
      else {
        const ord = us.map((u, i) => [u, bs[i]]).sort((a, b) => a[1].t - b[1].t);
        const first = ord[0][1], lastB = Math.max(...ord.map(([, b]) => b.b)), hs = ord.reduce((sm, [, b]) => sm + (b.b - b.t), 0);
        const gap = Math.max(CARD_GAP, (lastB - first.t - hs) / (ord.length - 1)); let y = first.t;
        ord.forEach(([u, b]) => { moveUnit(u, 0, y - b.t); y += (b.b - b.t) + gap; });
      }
      wake(); saveSoon();
    }
    function order(front) { const l = selList(); if (!l.length) return; l.forEach(o => { o.el.style.zIndex = front ? ++zTop : --zBot; }); }
    function resetLayout() { pushUndo(); bake(); arranged = false; ridPos = {}; grpMap = {}; setSel([]); layoutHome(); clearTimeout(pairFitT); pairFitT = setTimeout(() => { if (on) fitAll(); }, 300); saveSoon(); }
    function nudge(dx, dy) {                               // 방향키: 1, Shift+방향키: 10 (연속으로 누르는 동안은 되돌리기 한 번으로)
      const l = selList(); if (!l.length) return; bake();
      if (!nudgeT) pushUndo(); clearTimeout(nudgeT); nudgeT = setTimeout(() => { nudgeT = 0; }, 700);
      arranged = true; l.forEach(o => { o.x.t += dx; o.y.t += dy; }); wake(); saveSoon();
    }
    /* --- 우클릭 메뉴 --- */
    const menu = document.createElement('div'); menu.className = 'cv-menu'; menu.setAttribute('role', 'menu'); grid.append(menu);
    const MENU = [
      ['그룹으로 묶기', '⌘G', canGroup, groupSel], ['그룹 해제', '⇧⌘G', canUngroup, ungroupSel], '-',
      ['왼쪽 맞춤', '', () => unitsOf(selList()).length > 1, () => align('left')], ['위 맞춤', '', () => unitsOf(selList()).length > 1, () => align('top')],
      ['세로 간격 똑같이', '', () => unitsOf(selList()).length > 2, () => align('space')], '-',
      ['맨 앞으로', '', () => selList().length > 0, () => order(true)], ['맨 뒤로', '', () => selList().length > 0, () => order(false)],
      ['선택한 것 크게 보기', '', () => selList().length > 0, () => fit(true, selList())], '-',
      ['전체 선택', '⌘A', () => true, selectAll], ['되돌리기', '⌘Z', () => undoStack.length > 0, undo], ['다시 하기', '⇧⌘Z', () => redoStack.length > 0, redo], '-',
      ['배치 초기화', '', () => true, resetLayout],
    ];
    const selRids = () => { groups(); return [...new Set(selList().map(o => o.rid).filter(Boolean))]; };
    canvasMenu = { items: MENU, pick: el => { const o = objOf(el); if (on && o && !selSet.has(o)) setSel(unitOf(o)); }, selRids, selCount: () => selRids().length };   // 카드 팝업의 '사용자화...' 가 같은 항목을 보여줌
    const closeMenu = () => { menu.classList.remove('on'); };
    function openMenu(cx, cy) {
      menu.textContent = '';
      usable(MENU).forEach(it => {
        if (it === '-') { menu.append(document.createElement('hr')); return; }
        const [label, key, ok, run] = it, b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'menuitem');
        b.innerHTML = `<span></span>${key ? '<kbd></kbd>' : ''}`; b.firstChild.textContent = label; if (key) b.lastChild.textContent = key;
        b.disabled = !ok(); b.addEventListener('click', () => { closeMenu(); run(); }); menu.append(b);
      });
      menu.classList.add('on');
      const r = grid.getBoundingClientRect(), mw = menu.offsetWidth, mh = menu.offsetHeight;
      menu.style.left = clamp(cx - r.left, 8, r.width - mw - 8) + 'px'; menu.style.top = clamp(cy - r.top, 8, Math.max(8, Math.min(r.height, innerHeight - r.top) - mh - 8)) + 'px';
      const f = menu.querySelector('button:not(:disabled)'); if (f) f.focus({ preventScroll: true });
    }
    document.addEventListener('pointerdown', e => { if (menu.classList.contains('on') && !menu.contains(e.target)) closeMenu(); }, true);
    menu.addEventListener('keydown', e => {                // 메뉴 안 위·아래 방향키
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; e.preventDefault(); e.stopPropagation();
      const bs = [...menu.querySelectorAll('button:not(:disabled)')], i = bs.indexOf(document.activeElement);
      const n = bs[(i + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length]; if (n) n.focus();
    });
    grid.addEventListener('contextmenu', e => {
      if (!on || e.target.closest('.cvtools, .cv-menu')) return;
      e.preventDefault();
      const oe = e.target.closest('.work-main, .circuit'), o = oe && objOf(oe);
      ctxObj = o || null;
      if (o && !selSet.has(o)) setSel(unitOf(o));          // 고르지 않은 것 위에서 우클릭하면 그 묶음을 고름
      if (o) { closeMenu(); openCardPopup(oe, e.clientX, e.clientY, true); }   // 카드 위: 카드 작업 팝업 (배치 메뉴는 '사용자화...' 안으로)
      else openMenu(e.clientX, e.clientY);                // 빈 곳: 예전 배치 메뉴 그대로
    });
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
    const typing = () => { const a = document.activeElement; return a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable); };
    document.addEventListener('keydown', e => {
      if (!on || typing() || pjDialog.open || setDialog.open) return;
      const mod = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
      if (e.key === 'Escape') { e.preventDefault(); if (menu.classList.contains('on')) closeMenu(); else if (selList().length) setSel([]); else exit(); }   // 메뉴 닫기 → 선택 해제 → 캔버스 닫기
      else if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
      else if (mod && k === 'y') { e.preventDefault(); redo(); }
      else if (mod && k === 'g') { e.preventDefault(); ctxObj = null; e.shiftKey ? ungroupSel() : groupSel(); }
      else if (mod && k === 'a') { e.preventDefault(); selectAll(); }
      else if (!mod && e.key.startsWith('Arrow') && selList().length && [document.body, document.documentElement, grid, null].includes(document.activeElement)) {   // 다른 조작부(핀 선택창·메뉴·탭)에 포커스가 있으면 그쪽 방향키로 둠
        e.preventDefault(); const st = e.shiftKey ? 10 : 1;
        nudge(e.key === 'ArrowLeft' ? -st : e.key === 'ArrowRight' ? st : 0, e.key === 'ArrowUp' ? -st : e.key === 'ArrowDown' ? st : 0);
      }
      else if (e.key === ' ' && !menu.contains(document.activeElement)) { e.preventDefault(); space = true; }
      else if (!mod && !e.altKey && 'vhzfg'.includes(k) && e.key.length === 1) { e.preventDefault(); setTool({ v: 'select', h: 'hand', z: 'zoom', f: 'fit', g: 'grid' }[k]); }
    });
    document.addEventListener('keyup', e => { if (e.key === ' ') space = false; });
    addEventListener('resize', () => { if (on) { gh.t = Math.max(440, viewH() - Math.max(topPad(), grid.getBoundingClientRect().top) - 20); if (offscreen()) fitAll(); wake(); } });
    document.querySelector('.workspace').addEventListener('scroll', () => { if (active) placeTools(); }, { passive: true });
    // 직접 스크롤하면 즉시 손을 뗌: 닫히는 중이거나 닫힌 뒤엔 어디서든, 열려 있을 땐 캔버스 밖에서 (캔버스 안 휠은 화면 이동·확대)
    sc.addEventListener('wheel', e => { if (scrollAnim && (!on || !e.target.closest('.work-grid'))) stopScroll(); }, { passive: true });
    sc.addEventListener('touchstart', () => { if (scrollAnim) stopScroll(); }, { passive: true });
    sc.addEventListener('pointerdown', e => { if (scrollAnim && e.target === sc) stopScroll(); });   // 스크롤 막대를 잡을 때
    addEventListener('keydown', e => { if (scrollAnim && (['PageDown', 'PageUp', 'Home', 'End'].includes(e.key) || (!on && ['ArrowDown', 'ArrowUp', ' '].includes(e.key)))) stopScroll(); });   // 페이지를 스크롤해도 툴바가 보이는 자리에 있게
  })();

