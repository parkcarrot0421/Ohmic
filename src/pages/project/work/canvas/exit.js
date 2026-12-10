part(() => {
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
      setView(false); wireEditEnd(); saveView(); on = false; sel = null; drag = null; noClick = false; clearTimeout(fitT); clearTimeout(pairFitT); workArea.classList.remove('grabbing');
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
});
