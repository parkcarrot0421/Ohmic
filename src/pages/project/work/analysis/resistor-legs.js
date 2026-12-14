part(() => {
  /* ---------- 저항 다리 ----------
     몸통 둘레에서 출발해 어둡고 색이 없는 선(금속 다리)을 따라간다. 구멍 사이의 밝은 칸은 값이 비싸서 구멍 줄을 따라가지 않는다.
     다리가 들어온 흔적이 있는 구멍 중, 서로 다른 길로 닿는 두 구멍을 고른다. 확실하지 않으면 정하지 않는다. */
  function traceResistor(cells, p, wires, rz, ledNow) {
    const w = cv.width, h = cv.height, d = imgData.data, n = w * h;
    const ev = legEvidence(cells, p, wires, rz.body[0], rz.body[1], rz.px.concat(ledNow ? ledNow.px : []), 10); if (!ev) return null;
    const cx = rz.body[0], cy = rz.body[1], R = Math.round(p * 9), ax = Math.max(0, Math.round(cx - R)), bx = Math.min(w - 1, Math.round(cx + R)), ay = Math.max(0, Math.round(cy - R)), by = Math.min(h - 1, Math.round(cy + R));
    const gw = bx - ax + 1, gh = by - ay + 1, N = gw * gh, g = new Float32Array(N);
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) g[y * gw + x] = ev.s[(y + ay) * w + x + ax];
    // 주변에서 밝은 쪽 값(반 칸 간격 표본의 상위) = 보드 바탕
    const T = Math.max(4, Math.round(p / 3)), tw = Math.ceil(gw / T), th = Math.ceil(gh / T), bg = new Float32Array(tw * th);
    for (let ty = 0; ty < th; ty++) for (let tx = 0; tx < tw; tx++) {
      const v = []; for (let y = Math.max(0, (ty - 2) * T); y < Math.min(gh, (ty + 3) * T); y += 2) for (let x = Math.max(0, (tx - 2) * T); x < Math.min(gw, (tx + 3) * T); x += 2) v.push(g[y * gw + x]);
      v.sort((a, b) => a - b); bg[ty * tw + tx] = v[Math.floor(v.length * .75)] || 200;
    }
    const top = Math.max(0, ...ev.cand.map(t => t.score)), dk = top < 60 ? [.84, .92] : [.76, .84];   // 대비가 약한 사진(다리 흔적 점수가 전체적으로 낮음)은 다리가 보드보다 조금만 어두워서 기준을 낮춤
    const cost = new Float32Array(N), block = new Uint8Array(N), bodyM = new Uint8Array(N);
    const put = (px, m) => { for (const q of px) { const x = q % w - ax, y = ((q / w) | 0) - ay; if (x >= 0 && y >= 0 && x < gw && y < gh) m[y * gw + x] = 1; } };
    put(rz.px, bodyM); if (ledNow) put(ledNow.px, block);   // 점퍼선 자리는 막지 않음: 회색 저항 다리가 커넥터 옆을 지나면 선 덩어리에 같이 묶여 다리 길까지 막힘 (선 위·선이 꽂힌 구멍은 legEvidence 에서 이미 후보에서 빠짐)
    for (let i = 0; i < N; i++) {
      const x = i % gw, y = (i / gw) | 0, q = ((y + ay) * w + x + ax) * 4, r = d[q], gg = d[q + 1], b = d[q + 2], chroma = Math.max(r, gg, b) - Math.min(r, gg, b);
      const k = g[i] / bg[((y / T) | 0) * tw + ((x / T) | 0)];
      cost[i] = chroma > 60 ? 8 : k < dk[0] ? 1 : k < dk[1] ? 2.5 : 8;
      if (cost[i] > 2.5 && (y + ay <= 1 || x + ax <= 1 || y + ay >= h - 2 || x + ax >= w - 2)) cost[i] = 2.5;   // 사진 끝: 다리가 사진 밖으로 나갔다가 다시 들어오기도 함 → 사진 테두리를 따라 이어 봄
    }
    const dist = new Float32Array(N).fill(1e9), len = new Float32Array(N), par = new Int32Array(N).fill(-1), bk = [];
    const push = (i, c) => { const k = Math.round(c * 4); (bk[k] || (bk[k] = [])).push(i); };
    const br = Math.max(1, Math.round(p * .15));
    for (let i = 0; i < N; i++) if (bodyM[i]) { const x = i % gw, y = (i / gw) | 0; for (let dy = -br; dy <= br; dy++) for (let dx = -br; dx <= br; dx++) { const a = x + dx, b = y + dy; if (a >= 0 && b >= 0 && a < gw && b < gh && dist[b * gw + a] > 0) { dist[b * gw + a] = 0; push(b * gw + a, 0); } } }
    const done = new Uint8Array(N);
    for (let k = 0; k < bk.length && k < p * 4 * 60; k++) for (const i of bk[k] || []) {
      if (done[i]) continue; done[i] = 1; const x = i % gw, y = (i / gw) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const a = x + dx, b = y + dy; if (a < 0 || b < 0 || a >= gw || b >= gh) continue;
        const j = b * gw + a; if (done[j] || block[j]) continue;
        const st = dx && dy ? 1.414 : 1, c = dist[i] + cost[j] * st;
        if (c < dist[j] - .2) { dist[j] = c; len[j] = len[i] + st; par[j] = i; push(j, c); }
      }
    }
    const found = [];
    const need = Math.min(40, top * .55);   // 대비가 약한 사진(어둡거나 흐림)은 점수가 전체적으로 낮아서, 그 사진의 가장 뚜렷한 흔적에 맞춰 기준을 낮춤
    for (const t of ev.cand) {
      if (t.score < need || (ledNow && ledNow.legs.includes(t.c))) continue;
      // LED 다리가 지나가는 길(렌즈 → 꽂힌 구멍) 바로 옆 구멍은 LED 다리의 흔적이므로 제외
      if (ledNow && ledNow.legs.some(l => {
        if (!l) return false; const vx = l.px - ledNow.body[0], vy = l.py - ledNow.body[1], k = ((t.c.px - ledNow.body[0]) * vx + (t.c.py - ledNow.body[1]) * vy) / (vx * vx + vy * vy || 1), u = Math.max(0, Math.min(1, k));
        return Math.hypot(t.c.px - ledNow.body[0] - u * vx, t.c.py - ledNow.body[1] - u * vy) < .95 * p;
      })) continue;
      let e = -1; const r0 = Math.round(p * .22), X = Math.round(t.c.px) - ax, Y = Math.round(t.c.py) - ay;
      for (let dy = -r0; dy <= r0; dy++) for (let dx = -r0; dx <= r0; dx++) { const a = X + dx, b = Y + dy; if (a < 0 || b < 0 || a >= gw || b >= gh) continue; const j = b * gw + a; if (e < 0 || dist[j] < dist[e]) e = j; }
      if (e < 0 || dist[e] > 1e8) continue;
      const path = []; for (let i = e; i >= 0; i = par[i]) path.push(i);
      found.push({ c: t.c, score: t.score, len: len[e] / p, extra: (dist[e] - len[e]) / p, path });
    }
    rz.debug = found.map(f => [f.c.x, f.c.y, Math.round(f.score), +f.len.toFixed(1), +f.extra.toFixed(1)]).sort((a, b) => a[4] - b[4]).slice(0, 10);
    const good = found.filter(f => f.len > .5 && f.extra < 1.2 + .9 * f.len).sort((a, b) => b.len - a.len);
    // 다른 다리의 길이 바로 옆을 지나가는 구멍은 지나친 구멍이므로 제외
    const passed = (f, o) => o.path.some((i, k) => k > p * .8 && Math.hypot(i % gw + ax - f.c.px, ((i / gw) | 0) + ay - f.c.py) < .75 * p);   // 다리가 비스듬히 지나가면 지나친 구멍과 0.7칸쯤 떨어짐
    const ends = good.filter(f => !good.some(o => o !== f && o.len > f.len && o.extra < f.extra + 1 && passed(f, o)));   // 더 먼 구멍까지 가는 길이 어두운 다리 흔적을 벗어나 크게 돌아가면(extra 큼) 진짜 다리가 아님 → 지나친 구멍으로 보지 않음
    const opts = [];
    for (let i = 0; i < ends.length; i++) for (let j = i + 1; j < ends.length; j++) {
      const A = ends[i], B = ends[j], a = new Set(A.path), share = B.path.filter(q => a.has(q)).length / Math.min(A.path.length, B.path.length);
      if (share > .3) continue;
      const sc = Math.min(A.score, 90) + Math.min(B.score, 90) - 25 * (A.extra + B.extra) - 6 * (A.len + B.len);
      opts.push({ sc, legs: [A.c, B.c], paths: [A.path, B.path] });
    }
    opts.sort((x, y) => y.sc - x.sc);
    if (!opts.length) return null;
    {                                                                         // 짝 중 한 다리가 크게 돌아가야만 닿으면(흔적이 흐린 사진) 엉뚱한 구멍과 짝짓지 않고 확실한 다리 하나만
      const solo = ends.filter(f => f.extra < 1).sort((a, b) => b.score - a.score)[0], worst = Math.max(...opts[0].legs.map(c => ends.find(f => f.c === c).extra));
      if (solo && worst > 3.5) { rz.unsure = true; rz.path = solo.path.map(i => (((i / gw) | 0) + ay) * w + i % gw + ax); return [solo.c, null]; }
    }
    rz.unsure = opts.length > 1 && opts[0].sc - opts[1].sc < 12;   // 비슷한 답이 둘이면 확인 필요
    rz.path = opts[0].paths.flat().map(i => (((i / gw) | 0) + ay) * w + i % gw + ax);   // 두 다리가 지나간 자리 (사진 좌표): LED 다리를 다시 찾을 때 뺌
    return opts[0].legs;
  }

});
