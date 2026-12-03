part(() => {
    function zoomAt(e, f) {                                 // 클릭한 지점을 기준으로 부드럽게 확대·축소
      const r = grid.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, z0 = cam.z.t, z1 = clamp(z0 * f, MIN_Z, MAX_Z);
      cam.x.t = px - (px - cam.x.t) * z1 / z0; cam.y.t = py - (py - cam.y.t) * z1 / z0; cam.z.t = z1; wake(); saveSoon();
    }
    canvasOff = () => { if (active) cleanup(); };
    canvasResume = () => { if (on || workArea.hidden) return; enter(); if (!on) return; springs().forEach(sp => { sp.x = sp.t; sp.v = 0; }); sc.scrollTop = scr.t; stopScroll(); render(); };
});
