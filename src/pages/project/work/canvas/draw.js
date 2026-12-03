part(() => {
    function render() {
      ctl = ctlAt(cam.z.x);
      world.style.transform = `translate(${cam.x.x.toFixed(2)}px,${cam.y.x.toFixed(2)}px) scale(${cam.z.x.toFixed(4)})`;
      objList.forEach(o => {
        o.el.style.translate = `${o.x.x.toFixed(2)}px ${o.y.x.toFixed(2)}px`; o.el.style.scale = o.s.x.toFixed(4);
        o.el.style.setProperty('--iz', (1 / Math.max(.05, cam.z.x * o.s.x)).toFixed(3)); o.el.style.setProperty('--ctl', (ctl / Math.max(.05, o.s.x)).toFixed(3));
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
});
