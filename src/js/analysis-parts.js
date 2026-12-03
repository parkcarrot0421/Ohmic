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
    const cost = new Float32Array(N), block = new Uint8Array(N), bodyM = new Uint8Array(N);
    const put = (px, m) => { for (const q of px) { const x = q % w - ax, y = ((q / w) | 0) - ay; if (x >= 0 && y >= 0 && x < gw && y < gh) m[y * gw + x] = 1; } };
    put(rz.px, bodyM); if (ledNow) put(ledNow.px, block); wires.forEach(wv => put(wv.px, block));
    for (let i = 0; i < N; i++) {
      const x = i % gw, y = (i / gw) | 0, q = ((y + ay) * w + x + ax) * 4, r = d[q], gg = d[q + 1], b = d[q + 2], chroma = Math.max(r, gg, b) - Math.min(r, gg, b);
      const k = g[i] / bg[((y / T) | 0) * tw + ((x / T) | 0)];
      cost[i] = chroma > 60 ? 8 : k < .76 ? 1 : k < .84 ? 2.5 : 8;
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
    for (const t of ev.cand) {
      if (t.score < 40 || (ledNow && ledNow.legs.includes(t.c))) continue;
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
    const passed = (f, o) => o.path.some((i, k) => k > p * .8 && Math.hypot(i % gw + ax - f.c.px, ((i / gw) | 0) + ay - f.c.py) < .55 * p);
    const ends = good.filter(f => !good.some(o => o !== f && o.len > f.len && passed(f, o)));
    const opts = [];
    for (let i = 0; i < ends.length; i++) for (let j = i + 1; j < ends.length; j++) {
      const A = ends[i], B = ends[j], a = new Set(A.path), share = B.path.filter(q => a.has(q)).length / Math.min(A.path.length, B.path.length);
      if (share > .3) continue;
      const sc = Math.min(A.score, 90) + Math.min(B.score, 90) - 25 * (A.extra + B.extra) - 6 * (A.len + B.len);
      opts.push({ sc, legs: [A.c, B.c] });
    }
    opts.sort((x, y) => y.sc - x.sc);
    if (!opts.length) return null;
    rz.unsure = opts.length > 1 && opts[0].sc - opts[1].sc < 12;   // 비슷한 답이 둘이면 확인 필요
    return opts[0].legs;
  }

  /* ---------- LED 찾기 ----------
     색이 진하고 둥글고 굵은 덩어리(렌즈)를 찾고, 주변 구멍마다 금속 다리가 들어온 흔적(양옆보다 어두운 가는 선)을 잰다.
     가장 먼 뚜렷한 구멍 = 첫 다리, 첫 다리와 같은 줄에서 고른 구멍 = 둘째 다리(렌즈에 가려지기 쉬워 unsure 로 표시할 수 있음). */
  function findLed(cells, p, wires) {
    if (cells.length < 830 || !p) return null;
    const w = cv.width, h = cv.height, d = imgData.data, n = w * h, m = new Uint8Array(n), K = boardGain(cells, p);
    for (let i = 0, q = 0; i < n; i++, q += 4) {
      const r = d[q] * K[0], g = d[q + 1] * K[1], b = d[q + 2] * K[2], mx = Math.max(r, g, b);
      if (mx > 35 && (mx - Math.min(r, g, b)) / mx > .38) m[i] = 1;
    }
    const R = Math.max(2, Math.round(p * .3)), off = [];
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) if (x * x + y * y <= R * R + 1) off.push(y * w + x);
    const lens = new Uint8Array(n);
    for (let y = R; y < h - R; y++) for (let x = R; x < w - R; x++) { const i = y * w + x; if (m[i] && off.every(o => m[i + o])) for (const o of off) lens[i + o] = 1; }
    const NX = v => (v - 31) / 31, NY = v => (v - 9.5) / 10, sc = Math.max(w, h) / 2, use = cells.filter(c => !c.inferred);
    const gp = use.map(c => [NX(c.x), NY(PHYS[c.y])]), ip = use.map(c => [(c.px - w / 2) / sc, (c.py - h / 2) / sc]);
    const H = fitHomography(gp, ip), G = fitHomography(ip, gp); if (!H || !G) return null;
    const ap = (t, a, b) => { const k = t[6] * a + t[7] * b + 1; return [(t[0] * a + t[1] * b + t[2]) / k, (t[3] * a + t[4] * b + t[5]) / k]; };
    const P = (x, y) => { const q = ap(H, NX(x), NY(y)); return [q[0] * sc + w / 2, q[1] * sc + h / 2]; };
    const Q = (x, y) => { const q = ap(G, (x - w / 2) / sc, (y - h / 2) / sc); return [q[0] * 31 + 31, q[1] * 10 + 9.5]; };
    let body = null;
    for (const c of labelComps(lens, w, h, p * p * 2)) {
      const bw = c.maxx - c.minx + 1, bh = c.maxy - c.miny + 1, lo = Math.min(bw, bh), hi = Math.max(bw, bh);
      if (lo < 1.4 * p || hi > 6 * p || hi / lo > 2 || c.area < .5 * bw * bh) continue;         // 저항·전선은 가늘거나 길다
      let x = 0, y = 0; for (const q of c.px) { x += q % w; y += (q / w) | 0; } x /= c.area; y /= c.area;
      const g = Q(x, y); if (g[0] < -3 || g[0] > 65 || g[1] < -7 || g[1] > 26) continue;
      if (!body || c.area > body.area) body = { ...c, x, y, g };
    }
    if (!body) return null;
    const bb = [body.minx - .4 * p, body.maxx + .4 * p, body.miny - .4 * p, body.maxy + .4 * p];
    const ev = legEvidence(cells, p, wires, body.x, body.y, body.px, 10); if (!ev) return null;
    const { cand, gain } = ev;
    const led = { legs: [null, null], body: [body.x, body.y], bbox: bb, px: body.px, unsure: true };
    if (use.length < 780) { led.weak = true; return led; }      // 구멍을 직접 본 수가 적으면(비스듬함·흐림) 열 번호가 밀릴 수 있어 다리를 정하지 않음
    const first = cand.filter(t => t.score >= 55).sort((a, b) => b.dist - a.dist)[0];
    if (!first) return led;
    led.legs[0] = first.c;
    const lx = body.g[0] - first.gx, ly = body.g[1] - first.gy, len = Math.hypot(lx, ly) || 1;      // 첫 다리가 지나가는 길 위의 구멍은 제외
    const rest = cand.filter(t => {
      if (t === first || t.score < 30) return false;
      const ex = t.gx - first.gx, ey = t.gy - first.gy, al = (ex * lx + ey * ly) / len, side = Math.abs(ex * ly - ey * lx) / len;
      return !(al > .2 && side < .9 && t.c.x !== first.c.x - 2 && t.c.x !== first.c.x + 2) && !(t.c.x === first.c.x && !isRail(t.c.y));
    }).map(t => ({ ...t, total: t.score + (t.c.y === first.c.y && Math.abs(t.c.x - first.c.x) <= 5 ? 30 : 0) })).sort((a, b) => b.total - a.total);
    // 렌즈 테두리가 다리처럼 보일 수 있어, 첫 다리와 같은 줄의 구멍을 만 인정한다
    let row = rest.filter(t => t.c.y === first.c.y && Math.abs(t.c.x - first.c.x) <= 5);
    if (row[0] && row[0].score < 40 && row[1] && row[0].score - row[1].score < 8) row = [];      // 약하고 비슷한 후보가 둘이면 고르지 않음
    const pick2 = row;
    if (pick2.length) { led.legs[1] = pick2[0].c; led.unsure = !(row.length && row[0].score >= 60 && (!row[1] || row[0].score - row[1].score >= 20)); }
    if (led.legs[1] && led.legs[0].x > led.legs[1].x) led.legs.reverse();
    led.debug = { p, gain, body: body.g, first: first.score, rest: rest.slice(0, 4).map(t => [t.c.x, t.c.y, Math.round(t.score), Math.round(t.total)]) };
    return led;
  }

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
    const bd = bodies[0];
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

