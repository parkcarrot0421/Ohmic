part(() => {
    /* --- 화면 --- */
    const svgEl = (n, c) => { const e = document.createElementNS(NS, n); e.setAttribute('class', c); return e; };
    function viewOf(main) {
      let v = views.get(main); if (v) return v;
      const sw = main.querySelector(':scope > .stage-wrap'), layer = document.createElement('div'), rail = document.createElement('div'), svg = svgEl('svg', 'nt-wires');
      layer.className = 'notes'; rail.className = 'nt-rail'; svg.setAttribute('aria-hidden', 'true');
      sw.append(layer); sw.after(svg, rail);
      v = { main, sw, layer, rail, svg, tags: new Map() };
      v.ro = new ResizeObserver(() => { rail.style.width = sw.offsetWidth + 'px'; wires(v); }); [main, sw, rail].forEach(e => v.ro.observe(e));
      views.set(main, v); return v;
    }
    function wipe(main) { const v = views.get(main); if (!v) return; v.ro.disconnect(); v.layer.remove(); v.rail.remove(); v.svg.remove(); views.delete(main); }
    function pathOf(v, t) {                                // 사진의 자리 → 꼬리표 위 끝. 캔버스 확대와 상관없이 카드 안 좌표로 계산
      const x = v.sw.offsetLeft + 8 + t.pos[0] * (v.sw.offsetWidth - 16), y = v.sw.offsetTop + 8 + t.pos[1] * (v.sw.offsetHeight - 16);
      const tx = v.rail.offsetLeft + t.el.offsetLeft + Math.min(t.el.offsetWidth / 2, 90), ty = v.rail.offsetTop + t.el.offsetTop + 1, dy = Math.max(30, (ty - y) * .55);
      return `M${x.toFixed(1)} ${y.toFixed(1)}C${x.toFixed(1)} ${(y + dy).toFixed(1)} ${tx.toFixed(1)} ${(ty - dy * .7).toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)}`;
    }
    function wires(v) { v.tags.forEach(t => { t.wire.setAttribute('d', pathOf(v, t)); t.wire.setAttribute('class', 'nt-w' + (t.hov || t.open ? ' hv' : '') + (t.carry && !t.ok ? ' old' : '') + (t.ok && !t.hov && !t.open ? ' off' : '')); }); }
    let token = 0;
    function follow(ms = 600) { const end = performance.now() + ms, me = ++token; (function f() { if (me !== token) return; views.forEach(wires); if (performance.now() < end) requestAnimationFrame(f); })(); }
    function draw(next, d) {
      if (next) { groups = next; diffs = d; groups.forEach(g => { if (!local.has(g.rid)) local.set(g.rid, copy(g.notes)); }); }
      [...views.keys()].forEach(m => { if (!groups.some(g => g.main === m)) wipe(m); });
      groups.forEach(g => {
        const es = entries(g); if (!es.length) { wipe(g.main); return; }
        const v = viewOf(g.main), keep = new Set();
        es.forEach(e => {
          const key = e.rid + '/' + e.n.id; keep.add(key);
          let t = v.tags.get(key); if (!t) { t = build(v, g, e); v.tags.set(key, t); }
          t.g = g; fill(v, t);
        });
        v.tags.forEach((t, key) => { if (!keep.has(key)) { t.el.remove(); t.pin.remove(); t.wire.remove(); v.tags.delete(key); } });
        wires(v);
      });
      follow(500);
    }
});
