part(() => {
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
    /* 버튼·이름표·손잡이·변화 표시의 크기: 축소해도 화면에서 같은 크기로 보이게 키우되, 버튼 두 개가 사진 높이 안에 들어올 때까지만. 더 축소하면 사진과 같은 비율로 작아짐 */
    const CTL_MAX = 3, CTL_H = 78, CTL_W = 30;             // CTL_H: 사진 위 끝에서 아래 버튼 끝까지, CTL_W: 버튼 폭 (커지기 전)
    let ctl = 1;                                           // 지금 크기 (render 가 프레임마다 다시 셈)
    function ctlCap() {
      const hs = objList.map(o => { const sw = !o.el.hidden && o.el.querySelector(':scope > .stage-wrap'); return sw ? sw.offsetHeight * o.s.t : 0; }).filter(h => h > 0);
      return hs.length ? clamp(Math.min(...hs) * .84 / CTL_H, 1, CTL_MAX) : CTL_MAX;
    }
    const ctlAt = z => Math.min(1 / Math.max(.05, z), ctlCap());
    const settled = () => springs().every(sp => Math.abs(sp.x - sp.t) < .001 && Math.abs(sp.v) < .01);   // 거의 정확히 도착한 뒤에 화면을 바꿈 (배율 1% 차이도 10px 튐)
});
