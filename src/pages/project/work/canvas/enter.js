part(() => {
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
});
