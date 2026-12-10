part(() => {
    function cleanup() {
      stopScroll(); setView(false, true);
      active = false; on = false; drag = null; sel = null; noClick = false; closeMenu(); setSel([]); hideOverlays(); clearTimeout(fitT); clearTimeout(pairFitT); clearTimeout(saveT);
      workArea.classList.remove('canvas', 'grabbing'); btn.setAttribute('aria-pressed', 'false'); btn.setAttribute('aria-label', '캔버스로 확장');
      tb.style.translate = ''; tb.style.scale = ''; tb.style.opacity = ''; workArea.classList.remove('nogrid'); tool = 'select'; syncTools(); tooltipOff();
      workArea.style.minHeight = ''; grid.style.height = ''; grid.style.removeProperty('--bgA'); world.style.transform = ''; ghostsOff(); bgEl.style.backgroundSize = ''; bgEl.style.backgroundPosition = '';
      objList.forEach(o => { o.el.style.translate = ''; o.el.style.scale = ''; o.el.style.width = ''; o.el.style.zIndex = ''; o.el.style.removeProperty('--iz'); o.el.style.removeProperty('--ctl'); o.el.classList.remove('sel', 'in-grp'); });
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
});
