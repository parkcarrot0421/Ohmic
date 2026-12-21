part(() => {
  // 구멍마다 금속 다리가 들어온 흔적(양옆보다 어두운 가는 선)을 잰다. bx, by = 부품 몸통 위치, blockPx = 다리로 세지 않을 곳
  function legEvidence(cells, p, wires, bx, by, blockPx, far, bright, rim) {   // rim: 막는 자리 둘레를 넓게 (LED 렌즈의 흐린 테두리)   // bright: 보드보다 밝게 반짝이는 은색 다리(어두운 사진)를 찾음
    const w = cv.width, h = cv.height, d = imgData.data, n = w * h, gray = new Float32Array(n);
    for (let i = 0, q = 0; i < n; i++, q += 4) gray[i] = .299 * d[q] + .587 * d[q + 1] + .114 * d[q + 2];
    const NX = v => (v - 31) / 31, NY = v => (v - 9.5) / 10, sc = Math.max(w, h) / 2, use = cells.filter(c => !c.inferred);
    const gp = use.map(c => [NX(c.x), NY(PHYS[c.y])]), ip = use.map(c => [(c.px - w / 2) / sc, (c.py - h / 2) / sc]);
    const H = fitHomography(gp, ip), G = fitHomography(ip, gp); if (!H || !G) return null;
    const ap = (t, a, b) => { const k = t[6] * a + t[7] * b + 1; return [(t[0] * a + t[1] * b + t[2]) / k, (t[3] * a + t[4] * b + t[5]) / k]; };
    const P = (x, y) => { const q = ap(H, NX(x), NY(y)); return [q[0] * sc + w / 2, q[1] * sc + h / 2]; };
    const Q = (x, y) => { const q = ap(G, (x - w / 2) / sc, (y - h / 2) / sc); return [q[0] * 31 + 31, q[1] * 10 + 9.5]; };
    // 렌즈와 이미 찾은 선은 다리로 세지 않음
    const no = new Uint8Array(n); let dr = Math.max(1, Math.round(p * .1));
    const mark = q => { const x = q % w, y = (q / w) | 0; for (let dy = -dr; dy <= dr; dy++) for (let dx = -dr; dx <= dr; dx++) { const a = x + dx, b = y + dy; if (a >= 0 && b >= 0 && a < w && b < h) no[b * w + a] = 1; } };
    wires.forEach(wv => {                      // 커넥터 머리 직사각형을 알면: 머리와 머리에서 멀리(2.5칸 넘게) 간 선만 막음. 머리 옆에 번진 덩어리(저항 다리가 커넥터 옆을 지나며 같이 묶임)는 막지 않음
      const B = wv.boxes, pl = (wv.plugs || []).filter(Boolean);
      if (!B || !B.length || !pl.length) { wv.px.forEach(mark); return; }
      for (const q of wv.px) { const x = q % w, y = (q / w) | 0;
        if (B.some(b => { const a = (x - b.cx) * b.ex + (y - b.cy) * b.ey, c = (y - b.cy) * b.ex - (x - b.cx) * b.ey; return Math.abs(c) <= b.hw && a >= b.lo && a <= b.hi; }) || pl.every(c => Math.hypot(c.px - x, c.py - y) > 2.5 * p)) mark(q); }
    });
    const dr0 = dr; dr = rim ? Math.max(dr0, Math.round(p * .22)) : dr0; blockPx.forEach(mark); dr = dr0;   // 렌즈·저항 둘레의 어두운 테두리(흐림)도 다리로 세지 않게 조금 넓게
    const s = new Float32Array(n), K = [.24, .52, .24];
    const tmp = new Float32Array(n); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let t = 0; for (let k = -1; k <= 1; k++) t += K[k + 1] * gray[y * w + Math.min(w - 1, Math.max(0, x + k))]; tmp[y * w + x] = t; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let t = 0; for (let k = -1; k <= 1; k++) t += K[k + 1] * tmp[Math.min(h - 1, Math.max(0, y + k)) * w + x]; s[y * w + x] = t; }
    const ix = q => Math.min(h - 1, Math.max(0, Math.round(q[1]))) * w + Math.min(w - 1, Math.max(0, Math.round(q[0])));
    const C = Q(bx, by);
    const near = cells.filter(c => Math.hypot(C[0] - c.x, C[1] - PHYS[c.y]) < 12);
    // 반경이 닿는 칸에만 구멍을 등록해 같은 거리 판정을 반복할 때 전체 목록을 순회하지 않는다.
    const bins = new Map(), radius = .3*p, stride = Math.ceil(w/p)+4;
    for (const c of near) {
      for (let j=Math.floor((c.py-radius)/p); j<=Math.floor((c.py+radius)/p); j++)
        for (let i=Math.floor((c.px-radius)/p); i<=Math.floor((c.px+radius)/p); i++) {
          const k = j*stride+i;
          if (!bins.has(k)) bins.set(k,[]);
          bins.get(k).push(c);
        }
    }
    const onHole = ([x,y]) => bins.get(Math.floor(y/p)*stride+Math.floor(x/p))?.some(c =>
      (c.px-x)**2+(c.py-y)**2 < radius*radius) || false;
    const lv = use.map(c => s[ix([c.px + p / 2, c.py + p / 2])]).sort((a, b) => a - b), gain = Math.min(1.8, Math.max(.8, 200 / Math.max(60, lv[lv.length >> 1])));   // 어두운 사진 보정
    const cand = [];
    for (const c of near) {
      const gy = PHYS[c.y], dist = Math.hypot(C[0] - c.x, C[1] - gy); if (dist > far) continue;
      if (c.px < 0 || c.py < 0 || c.px >= w || c.py >= h) continue;
      if (wires.some(wv => wv.plugs.includes(c)) || no[ix([c.px, c.py])]) continue;
      const [x0, y0] = P(c.x, gy), ox = c.px - x0, oy = c.py - y0, at = (a, b) => { const q = P(a, b); return [q[0] + ox, q[1] + oy]; };
      const th = Math.atan2(C[1] - gy, C[0] - c.x); let best = -1;
      for (const sx of [-.18, 0, .18]) for (const sy of [-.1, .1]) for (let da = -75; da <= 75; da += 5) {
        const t = th + da * Math.PI / 180, ux = Math.cos(t), uy = Math.sin(t), v = [];
        for (let k = 0; k < 8; k++) {
          const r = .36 + .07 * k, a = c.x + sx + ux * r, b = gy + sy + uy * r, X = at(a, b);
          if (X[0] < 0 || X[1] < 0 || X[0] >= w - 1 || X[1] >= h - 1 || no[ix(X)]) break;
          if (onHole(X)) continue;
          const pick = bright ? Math.max : Math.min, none = bright ? -1e9 : 1e9;
          let ce = none; for (const o of [-.06, 0, .06]) ce = pick(ce, s[ix(at(a - uy * o, b + ux * o))]);
          let sd = none; for (const o of [-.26, .26]) { const W = at(a - uy * o, b + ux * o); if (!onHole(W) && !no[ix(W)]) sd = pick(sd, s[ix(W)]); }
          if (sd !== none) v.push(bright ? ce - sd : sd - ce);
        }
        if (v.length >= 3) { v.sort((a, b) => a - b); best = Math.max(best, v[Math.min(1, v.length - 3)]); }
      }
      if (best > 0) cand.push({ c, gx: c.x, gy, dist, score: best * gain });
    }
    return { cand, s, gain, blocked: no, onHole };
  }

});
