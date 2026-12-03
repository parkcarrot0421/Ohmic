part(() => {
    /* --- 미니 회로 미리보기 --- */
    const prevImg = $('cxImg'), prevCv = $('cxCv'), prevEmpty = $('cxPrevEmpty');
    function renderPrev() {
      const th = currentRec && currentRec.thumb;
      prevEmpty.hidden = !!th;
      if (!th) { prevImg.removeAttribute('src'); prevCv.width = prevCv.height = 0; return; }
      if (prevImg.getAttribute('src') !== th) { prevImg.onload = drawPrev; prevImg.src = th; }
      else drawPrev();
    }
    function drawPrev() {
      const W = prevImg.naturalWidth, Hh = prevImg.naturalHeight; if (!W || !cv.width) return;
      prevCv.width = W; prevCv.height = Hh;
      const g = prevCv.getContext('2d'), k = W / cv.width;
      g.clearRect(0, 0, W, Hh);
      pinList().forEach(p => {
        if (!p.cell) return;
        const x = p.cell.px * k, y = p.cell.py * k, v = simState[p.id] || 0, rc = roleColor(p.id), r = Math.max(5, W * .022) * (hot === p.id ? 1.5 : 1);
        g.beginPath(); g.arc(x, y, r, 0, 6.283);
        if (v > 0.02) { g.shadowColor = rc; g.shadowBlur = 8 + 14 * v; g.globalAlpha = .35 + .65 * v; g.fillStyle = rc; g.fill(); g.globalAlpha = 1; g.shadowBlur = 0; }
        g.lineWidth = Math.max(2, W * .006); g.strokeStyle = rc; g.stroke();
        g.font = `bold ${Math.round(Math.max(9, W * .03))}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'bottom';
        g.lineWidth = 3; g.strokeStyle = '#000'; g.strokeText(p.id, x, y - r - 2); g.fillStyle = '#fff'; g.fillText(p.id, x, y - r - 2);
      });
    }
    function prevPinAt(e) {                                   // 미리보기에서 가장 가까운 핀 (object-fit: contain 계산)
      const r = prevCv.getBoundingClientRect(), W = prevCv.width, Hh = prevCv.height; if (!W) return null;
      const sc = Math.min(r.width / W, r.height / Hh), ox = (r.width - W * sc) / 2, oy = (r.height - Hh * sc) / 2, k = W / cv.width;
      let best = null, bd = 22;
      pinList().forEach(p => { if (!p.cell) return; const d = Math.hypot(ox + p.cell.px * k * sc - (e.clientX - r.left), oy + p.cell.py * k * sc - (e.clientY - r.top)); if (d < bd) { bd = d; best = p; } });
      return best;
    }
    prevCv.addEventListener('mousemove', e => { const p = prevPinAt(e); prevCv.style.cursor = p ? 'pointer' : ''; const id = p ? p.id : null; if (id !== hot) { hot = id; drawPrev(); } });
    prevCv.addEventListener('mouseleave', () => { hot = null; drawPrev(); });
    prevCv.addEventListener('click', e => {
      const p = prevPinAt(e); if (!p) return;
      const use = an.uses.get(p.id);
      if (use) jumpToLine(use[0].line); else flash(p.id + ' 안 씀');
    });

});
