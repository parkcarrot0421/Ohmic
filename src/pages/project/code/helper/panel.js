part(() => {
    /* --- 오른쪽 패널: 탭 (Segmented Control) --- */
    const cxSeg = $('cxSeg'), cxHl = $('cxHl'), cxBtns = [...cxSeg.querySelectorAll('button')], cxPanes = ['pins', 'check', 'ref'].map(k => $('cx-' + k));
    const cxX = S(0, 300, 20);
    let cxIdx = 0, cxRaf = 0, cxLast = 0;
    function cxRender() {
      const b = cxBtns[cxIdx], sp = clamp(Math.abs(cxX.v) / 1400, 0, .22);
      cxHl.style.width = b.offsetWidth + 'px';
      cxHl.style.transform = `translateX(${cxX.x.toFixed(2)}px) scale(${(1 + sp).toFixed(4)},${(1 - sp * .5).toFixed(4)})`;
    }
    function cxTick(now) {
      const dt = Math.min((now - cxLast) / 1000, 1 / 30); cxLast = now;
      cxX.t = cxBtns[cxIdx].offsetLeft;
      for (let n = 0; n < 4; n++) step(cxX, dt / 4);
      cxRender();
      cxRaf = (Math.abs(cxX.x - cxX.t) > .01 || Math.abs(cxX.v) > .05) ? requestAnimationFrame(cxTick) : 0;
    }
    function cxTab(i, animate = true) {
      cxIdx = i;
      cxBtns.forEach((b, k) => { b.setAttribute('aria-selected', String(k === i)); b.tabIndex = k === i ? 0 : -1; });
      cxPanes.forEach((p, k) => { p.hidden = k !== i; });
      cxX.t = cxBtns[i].offsetLeft;
      if (!animate) { cxX.x = cxX.t; cxX.v = 0; }
      cxRender();
      if (!cxRaf) { cxLast = performance.now(); cxRaf = requestAnimationFrame(cxTick); }
      if (i === 0) { renderPins(); renderPrev(); } else if (i === 1) renderIssues(true); else renderRef(true);
    }
    cxBtns.forEach((b, i) => b.addEventListener('click', () => cxTab(i)));
    cxSeg.addEventListener('keydown', e => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const n = (cxIdx + (e.key === 'ArrowRight' ? 1 : -1) + 3) % 3; cxBtns[n].focus(); cxTab(n);
    });

});
