part(() => {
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
});
