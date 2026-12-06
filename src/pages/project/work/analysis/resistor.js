part(() => {
  /* ---------- 저항 찾기 ----------
     베이지/주황 몸통을 찾고, 몸통 양 끝에서 나온 금속 다리를 따라가 끝이 꽂힌 구멍 두 곳을 돌려준다. */
  // 흰 보드의 색을 기준으로 맞춘 색 배율: 조명이 어둡거나 누렇거나 푸르러도 같은 기준으로 비교할 수 있음
  function boardGain(cells, p) {
    const w = cv.width, h = cv.height, d = imgData.data, v = [[], [], []];
    for (const c of cells) if (!c.inferred) {
      const x = Math.round(c.px + p / 2), y = Math.round(c.py + p / 2); if (x < 0 || y < 0 || x >= w || y >= h) continue;
      for (let k = 0; k < 3; k++) v[k].push(d[(y * w + x) * 4 + k]);
    }
    return v.map(a => { a.sort((m, n) => m - n); return 200 / Math.max(30, a[a.length >> 1] || 200); });
  }
  function findResistor(cells, p) {
    if (!cells.length || !p) return null;
    const w = cv.width, h = cv.height, d = imgData.data, n = w * h;
    const tan = new Uint8Array(n), gray = new Float32Array(n), K = boardGain(cells, p), whole = cells.length >= 830;
    for (let i = 0, q = 0; i < n; i++, q += 4) {
      const r = d[q], g = d[q + 1], b = d[q + 2]; gray[i] = (r + g + b) / 3;
      const R1 = r * K[0], G1 = g * K[1], B1 = b * K[2];
      if (whole ? R1 > 60 && (R1 - B1) / R1 > .36 && R1 >= .98 * G1 : r > 80 && r - b > 45 && r >= g) tan[i] = 1;                       // 저항 몸통: 보드(r-b≈10)보다 훨씬 붉고 노란 색
    }
    const dr = Math.max(2, Math.round(p * 0.3)), fat = new Uint8Array(n);   // 색 띠로 끊긴 몸통을 이어 붙이는 팽창
    for (let y = dr; y < h - dr; y++) for (let x = dr; x < w - dr; x++) {
      const i = y * w + x; if (!tan[i]) continue;
      for (let dy = -dr; dy <= dr; dy++) for (let dx = -dr; dx <= dr; dx++) fat[i + dy * w + dx] = 1;
    }
    const bodies = labelComps(fat, w, h, p * p * 0.8).filter(c => {          // 굵고 짧은 덩어리만 (보드의 길고 얇은 빨간 전원 표시선 제외)
      const bw = c.maxx - c.minx + 1, bh = c.maxy - c.miny + 1;
      const mx = (c.minx + c.maxx) / 2, my = (c.miny + c.maxy) / 2;   // 보드 근처에 있는 것만 (책상 무늬 제외)
      return Math.min(bw, bh) >= p * (whole ? 1.2 : 0.6) && Math.max(bw, bh) <= p * 6 && cells.some(q => Math.hypot(q.px - mx, q.py - my) < 3 * p);
    }).sort((a, b) => b.area - a.area);
    if (!bodies.length) return null;
    const stretch = c => {                                                  // 몸통이 얼마나 길쭉한지 (긴 쪽 / 짧은 쪽): 저항은 길쭉하고 LED 렌즈는 둥글다
      let mx = 0, my = 0, k = 0; for (const q of c.px) if (tan[q]) { mx += q % w; my += (q / w) | 0; k++; }
      if (k < 3) return 0; mx /= k; my /= k;
      let a = 0, b = 0, e = 0; for (const q of c.px) if (tan[q]) { const x = (q % w) - mx, y = ((q / w) | 0) - my; a += x * x; b += y * y; e += x * y; }
      const t = (a + b) / 2, r = Math.sqrt(((a - b) / 2) ** 2 + e * e); return Math.sqrt((t + r) / Math.max(1e-6, t - r));
    };
    const bd = bodies.slice(0, 3).find(c => stretch(c) >= 1.8) || bodies[0];   // 가장 큰 덩어리가 둥글면(붉은 LED 렌즈 등) 다음으로 큰 길쭉한 덩어리를 씀
    let cx = 0, cy = 0, m = 0; for (const q of bd.px) if (tan[q]) { cx += q % w; cy += (q / w) | 0; m++; }
    if (m < p * p * 0.4) return null; cx /= m; cy /= m;
    let sxx = 0, syy = 0, sxy = 0;
    for (const q of bd.px) if (tan[q]) { const x = (q % w) - cx, y = ((q / w) | 0) - cy; sxx += x * x; syy += y * y; sxy += x * y; }
    const ang = 0.5 * Math.atan2(2 * sxy, sxx - syy), ax = Math.cos(ang), ay = Math.sin(ang);
    let lo = 0, hi = 0;
    for (const q of bd.px) if (tan[q]) { const t = ((q % w) - cx) * ax + (((q / w) | 0) - cy) * ay; if (t < lo) lo = t; if (t > hi) hi = t; }
    const ends = [[cx + ax * lo, cy + ay * lo], [cx + ax * hi, cy + ay * hi]];
    if (hi - lo < p * 1.2) return null;                                     // 너무 짧으면 저항이 아님

    // 다리 마스크: 주변보다 어두운 무채색 선 (이미 확실히 인식된 구멍 주변과 몸통은 제외)
    const rr = Math.round(p * 0.7), W1 = w + 1, integ = new Float64Array(W1 * (h + 1));
    for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += gray[y * w + x]; integ[(y + 1) * W1 + x + 1] = integ[y * W1 + x + 1] + row; } }
    const leg = new Uint8Array(n);
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - rr), y1 = Math.min(h, y + rr + 1);
      for (let x = 0; x < w; x++) {
        const i = y * w + x, q = i * 4; if (tan[i]) continue;
        const x0 = Math.max(0, x - rr), x1 = Math.min(w, x + rr + 1);
        const mean = (integ[y1 * W1 + x1] - integ[y0 * W1 + x1] - integ[y1 * W1 + x0] + integ[y0 * W1 + x0]) / ((x1 - x0) * (y1 - y0));
        if (gray[i] < mean - 12 && d[q + 2] - d[q] > -30) leg[i] = 1;
      }
    }
    for (const c of cells) if (!c.inferred && !c.rechecked) {   // 재확인으로 올린 구멍은 저항 다리에 반쯤 가렸을 수 있어 다리 표시를 지우지 않음
      const r0 = Math.round(p * 0.3);
      for (let dy = -r0; dy <= r0; dy++) for (let dx = -r0; dx <= r0; dx++) {
        const x = Math.round(c.px) + dx, y = Math.round(c.py) + dy;
        if (x >= 0 && x < w && y >= 0 && y < h && dx * dx + dy * dy <= r0 * r0) leg[y * w + x] = 0;
      }
    }
    const link = new Uint8Array(n);                                         // 반짝여서 끊긴 곳을 1픽셀 팽창으로 잇기
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (leg[y * w + x])
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) link[(y + dy) * w + x + dx] = 1;
    const tips = [];
    for (const [ex, ey] of ends) {                                          // 몸통 끝에서 출발해 다리를 따라 가장 먼 점 = 꽂힌 끝
      const dist = new Int32Array(n).fill(-1), qu = []; let ok = 0;
      const R = Math.round(p * 0.6);
      for (let y = Math.max(1, Math.round(ey) - R); y < Math.min(h - 1, Math.round(ey) + R); y++)
        for (let x = Math.max(1, Math.round(ex) - R); x < Math.min(w - 1, Math.round(ex) + R); x++) {
          const i = y * w + x; if (link[i] && Math.hypot(x - ex, y - ey) <= R) { dist[i] = 0; qu.push(i); ok = 1; }
        }
      if (!ok) { tips.push(null); continue; }
      let far = qu[0], fd = 0;
      for (let k = 0; k < qu.length; k++) {
        const i = qu[k], x = i % w, y = (i / w) | 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const x2 = x + dx, y2 = y + dy; if (x2 < 0 || y2 < 0 || x2 >= w || y2 >= h) continue;
          const j = y2 * w + x2; if (!link[j] || dist[j] >= 0) continue;
          dist[j] = dist[i] + 1; qu.push(j); if (dist[j] > fd) { fd = dist[j]; far = j; }
        }
      }
      const fx = far % w, fy = (far / w) | 0;
      let best = null, bdist = p * 0.8;
      for (const c of cells) { const dd = Math.hypot(c.px - fx, c.py - fy); if (dd < bdist) { bdist = dd; best = c; } }
      tips.push(best);
    }
    return { legs: tips, px: bd.px, body: [cx, cy], bbox: [bd.minx - p, bd.maxx + p, bd.miny - p, bd.maxy + p] };
  }

});
