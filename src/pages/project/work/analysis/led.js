part(() => {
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

});
