part(() => {
  /* ---------- 점퍼선 찾기 ----------
     점퍼선 끝의 검은 커넥터(플라스틱 머리)를 먼저 찾고, 거기 이어진 선(보드보다 어둡거나 색이 있는 굵은 선)을 묶는다.
     커넥터가 덮은 구멍 중 선에서 가장 먼 구멍을 꽂힌 자리로 본다.
     · 선이 사진 밖/보드 밖으로 나가면: 커넥터마다 따로 "밖에서 오는 점퍼"(5V/GND 선택 가능)
     · 선이 보드 안에서 커넥터 둘을 잇고 있으면: "보드 안 점퍼"(선택 불가) */
  function findWires(cells, p, skip) {
    wireId = null;
    if (!cells.length || !p) return [];
    const w = cv.width, h = cv.height, d = imgData.data, n = w * h;
    const gray = new Float32Array(n);
    for (let i = 0; i < n; i++) gray[i] = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3;
    // 위치별 바탕(종이·보드) 밝기와 색감: 주변에서 밝은 쪽 픽셀 기준이라 조명·사진 밝기가 달라도 비교할 수 있음
    const S = 8, gw = Math.ceil(w / S), gh = Math.ceil(h / S), R = Math.max(4, Math.round(p * 3.5 / S)), tile = [];
    for (let ty = 0; ty < gh; ty++) for (let tx = 0; tx < gw; tx++) {
      const q = Math.min(h - 1, ty * S + (S >> 1)) * w + Math.min(w - 1, tx * S + (S >> 1)), i = q * 4;
      tile.push([gray[q], d[i] - d[i + 1], d[i + 2] - d[i + 1]]);
    }
    const bg = tile.map((_, k) => {
      const tx = k % gw, ty = (k / gw) | 0, v = [];
      for (let y = Math.max(0, ty - R); y <= Math.min(gh - 1, ty + R); y++)
        for (let x = Math.max(0, tx - R); x <= Math.min(gw - 1, tx + R); x++) v.push(tile[y * gw + x]);
      v.sort((a, b) => a[0] - b[0]);
      const top = v.slice(Math.floor(v.length * 0.6), Math.ceil(v.length * 0.95));
      return [0, 1, 2].map(c => top.reduce((sum, t) => sum + t[c], 0) / top.length);
    });
    const ratio = new Float32Array(n), tintOf = new Float32Array(n), wireM = new Uint8Array(n), headM = new Uint8Array(n), dark = new Uint8Array(n);
    for (let q = 0; q < n; q++) {
      const i = q * 4, r = d[i], g = d[i + 1], b = d[i + 2], ref = bg[((q / w / S) | 0) * gw + (((q % w) / S) | 0)];
      ratio[q] = gray[q] / Math.max(1, ref[0]);
      tintOf[q] = Math.hypot(r - g - ref[1], b - g - ref[2]);
      // 선: 아주 어둡거나, 어느 정도 어두우면서 바탕과 색감이 다름 (홈 그림자는 색감이 보드와 같아서 빠짐)
      if (ratio[q] < 0.48 || (ratio[q] < 0.76 && tintOf[q] > 14)) wireM[q] = 1;
      if (ratio[q] < 0.64) headM[q] = 1;
      if (gray[q] < 72 && Math.max(r, g, b) - Math.min(r, g, b) <= 11) dark[q] = 1;      // 검은 커넥터
    }
    const morph = (m, r, grow) => {                                          // 정사각형 팽창(grow)·침식: 적분 영상 사용
      const W = w + 1, sum = new Int32Array(W * (h + 1)), res = new Uint8Array(n);
      for (let y = 0; y < h; y++) for (let x = 0, row = 0; x < w; x++) { row += m[y * w + x]; sum[(y + 1) * W + x + 1] = sum[y * W + x + 1] + row; }
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const ax = Math.max(0, x - r), bx = Math.min(w, x + r + 1), ay = Math.max(0, y - r), by = Math.min(h, y + r + 1);
        const v = sum[by * W + bx] - sum[ay * W + bx] - sum[by * W + ax] + sum[ay * W + ax];
        res[y * w + x] = grow ? (v > 0 ? 1 : 0) : (v === (bx - ax) * (by - ay) ? 1 : 0);
      }
      return res;
    };
    // 회색 선: 바탕과 색감이 같아 위 조건에서 빠지는 중간 밝기. 넓은 면(책상)과 길고 곧은 띠(홈·보드 옆면 그림자)는 빼고 추가
    const soft = new Uint8Array(n);
    for (let q = 0; q < n; q++) soft[q] = ratio[q] < GRAY_WIRE ? 1 : 0;
    const broadR = Math.max(4, Math.round(p * 0.9));
    const broad = morph(morph(morph(soft, broadR, false), broadR, true), 2, true);
    const longLen = Math.max(8, Math.round(p * 15));
    const flatX = openLine(soft, w, h, longLen, true), flatY = openLine(soft, w, h, longLen, false);
    for (let q = 0; q < n; q++) if (soft[q] && !broad[q] && !flatX[q] && !flatY[q]) wireM[q] = 1;
    const er = Math.max(2, Math.round(p * 0.12));
    const closed = (m, r) => morph(morph(m, r, true), r, false);             // 반사광으로 생긴 좁은 틈 메우기
    const full = morph(morph(closed(wireM, 2), er, false), er, true);                          // 가는 글자·보드 옆면 그림자 줄은 제거
    const sized = c => { const bw = c.maxx - c.minx + 1, bh = c.maxy - c.miny + 1; return Math.min(bw, bh) >= p * 0.6 && Math.max(bw, bh) <= p * 6; };
    const heads = labelComps(dark, w, h, p * p * 1.5).filter(sized);
    // 선에 일부 가려진 커넥터: 선보다 두꺼운 어두운 회색 덩어리로 추가 검출
    const tr = Math.max(3, Math.round(p * 0.4));
    for (const c of labelComps(morph(morph(closed(headM, er + 1), tr, false), tr, true), w, h, p * p * 1.5)) {
      if (!sized(c) || Math.min(c.maxx - c.minx, c.maxy - c.miny) < p) continue;
      if (heads.some(o => c.minx <= o.maxx + p && c.maxx >= o.minx - p && c.miny <= o.maxy + p && c.maxy >= o.miny - p)) continue;
      const mean = a => c.px.reduce((sum, q) => sum + a[q], 0) / c.area;
      if (mean(tintOf) < 14 && mean(ratio) < 0.58 && c.area > 0.55 * (c.maxx - c.minx + 1) * (c.maxy - c.miny + 1)) heads.push(c);
    }
    // 회색 커넥터: 선보다 두껍고 네모난 회색 덩어리
    for (const c of labelComps(morph(morph(closed(soft, 2), tr, false), tr, true), w, h, p * p * 1.5)) {
      const bw = c.maxx - c.minx + 1, bh = c.maxy - c.miny + 1;
      if (!sized(c) || Math.min(bw, bh) < p || c.area < 0.7 * bw * bh) continue;
      if (heads.some(o => c.minx <= o.maxx + p && c.maxx >= o.minx - p && c.miny <= o.maxy + p && c.maxy >= o.miny - p)) continue;
      if (c.px.reduce((sum, q) => sum + tintOf[q], 0) / c.area < 14) heads.push(c);
    }
    if (!heads.length) return [];
    const union = full.slice(), link = Math.max(2, Math.round(p * 0.35));     // 커넥터 둘레를 넓혀, 끝이 밝게 반사된 선도 이어 줌
    for (const c of heads) for (const q of c.px) {
      const x = q % w, y = (q / w) | 0;
      for (let dy = -link; dy <= link; dy++) for (let dx = -link; dx <= link; dx++) {
        const x2 = x + dx, y2 = y + dy; if (x2 >= 0 && y2 >= 0 && x2 < w && y2 < h) union[y2 * w + x2] = 1;
      }
    }
    const comps = labelComps(union, w, h, p * p * 1.5), compOf = new Int32Array(n).fill(-1);
    comps.forEach((c, i) => { for (const q of c.px) compOf[q] = i; });
    const headZone = new Uint8Array(n), hz = er + 1;                          // 커넥터와 그 가장자리: 테두리·마우스 인식에서 제외
    for (const c of heads) for (const q of c.px) {
      const x = q % w, y = (q / w) | 0;
      for (let dy = -hz; dy <= hz; dy++) for (let dx = -hz; dx <= hz; dx++) {
        const x2 = x + dx, y2 = y + dy; if (x2 >= 0 && y2 >= 0 && x2 < w && y2 < h) headZone[y2 * w + x2] = 1;
      }
    }
    const byComp = new Map(), fullGrid = cells.length >= 830;
    for (const hd of heads) {
      const ci = compOf[hd.px[0]]; if (ci < 0) continue;
      const comp = comps[ci], hx = (hd.minx + hd.maxx) / 2, hy = (hd.miny + hd.maxy) / 2;
      if (skip && hx > skip[0] && hx < skip[1] && hy > skip[2] && hy < skip[3]) continue;     // 저항 몸통 위의 것은 제외
      let wx = 0, wy = 0, wn = 0;                                                             // 커넥터 근처 선의 무게중심 = 선이 들어오는 쪽
      for (const q of comp.px) { if (!full[q] || headZone[q]) continue; const x = q % w, y = (q / w) | 0;
        if (x > hd.minx - 4 * p && x < hd.maxx + 4 * p && y > hd.miny - 4 * p && y < hd.maxy + 4 * p) { wx += x; wy += y; wn++; } }
      if (!wn) { wx = (comp.minx + comp.maxx) / 2; wy = (comp.miny + comp.maxy) / 2; } else { wx /= wn; wy /= wn; }
      let plugC = null, pd = -1;
      const under = cells.filter(c => c.px >= hd.minx - 0.3 * p && c.px <= hd.maxx + 0.3 * p && c.py >= hd.miny - 0.3 * p && c.py <= hd.maxy + 0.3 * p);
      const core = under.filter(c => c.px >= hd.minx && c.px <= hd.maxx && c.py >= hd.miny && c.py <= hd.maxy);
      const hidden = core.filter(c => c.inferred), seen = core.filter(c => !c.inferred);
      if (fullGrid && !hidden.length && (seen.length >= 2 || !under.some(c => c.inferred))) continue;   // 격자가 830칸 다 채워졌을 때만 판단 (보충을 끄면 가려진 구멍이 아예 없어서 판단할 수 없음)   // 어두운 덩어리 밑 구멍이 다 또렷이 보이면 커넥터가 아님 (작게 찍혀 붙어 보이는 구멍 줄, 반사 그림자 등)
      for (const c of (hidden.length ? hidden : under)) {                                    // 꽂힌 자리 = 가려진 구멍 중 선에서 가장 먼 곳. 커넥터가 덮은 구멍이 없으면 보드에 꽂힌 게 아님
        const dd = Math.hypot(c.px - wx, c.py - wy); if (dd > pd) { pd = dd; plugC = c; }
      }
      if (!plugC) continue;
      const list = byComp.get(ci) || []; byComp.set(ci, list);
      const dup = list.find(o => Math.hypot(o.plug.px - plugC.px, o.plug.py - plugC.py) < 2.5 * p &&
        o.heads.some(c => Math.hypot(Math.max(0, c.minx - hd.maxx, hd.minx - c.maxx), Math.max(0, c.miny - hd.maxy, hd.miny - c.maxy)) < 0.35 * p));   // 같은 커넥터가 둘로 갈라진 경우는 하나로
      if (dup) dup.heads.push(hd); else list.push({ plug: plugC, heads: [hd] });
    }
    const out = [], wid = new Int16Array(n).fill(-1), own = new Int16Array(n).fill(-1);
    const finish = wv => {                                                              // 테두리(바깥 3px)와 글자 위치 계산
      const ring = new Set(), R = 3; let cx = 0, cy = 0;
      const raw = wv.px.filter(q => full[q] && !headZone[q]);
      const mask = new Uint8Array(n); for (const q of raw) mask[q] = 1;
      const parts = labelComps(mask, w, h, 1), big = parts.filter(c => c.area >= p * p * 1.5);   // 글자 같은 작은 조각 제외
      let line = big.length ? big.flatMap(c => c.px) : raw;                                    // 선 부분만
      // 검은 선은 선까지 커넥터로 보여 선 조각이 거의 안 남는다 → 선과 커넥터 전체를 쓴다 (누를 자리가 그림자 조각에 잡히지 않게)
      const all = line.length < .4 * wv.px.length; if (all) line = wv.px;
      const inLine = new Set(line);
      wv.line = line;
      for (const q of wv.px) { cx += q % w; cy += (q / w) | 0; }
      for (const q of line) { const x = q % w, y = (q / w) | 0;
        for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
          const x2 = x + dx, y2 = y + dy; if (dx * dx + dy * dy > R * R || x2 < 0 || y2 < 0 || x2 >= w || y2 >= h) continue;
          const j = y2 * w + x2; if (!inLine.has(j) && (all || !headZone[j])) ring.add(j);
        } }
      cx /= wv.px.length; cy /= wv.px.length;
      let lab = line.length ? line[0] : wv.px[0], ld = 1e9;                                                            // 글자 표시 위치: 선 위에서 중심에 가장 가까운 점
      for (const q of line) { const dd = Math.hypot((q % w) - cx, ((q / w) | 0) - cy); if (dd < ld) { ld = dd; lab = q; } }
      wv.outline = Int32Array.from(ring); wv.lx = lab % w; wv.ly = (lab / w) | 0; wv.role = null;
    };
    for (const [ci, list] of byComp) {
      const comp = comps[ci];
      const outside = comp.minx <= 1 || comp.miny <= 1 || comp.maxx >= w - 2 || comp.maxy >= h - 2;   // 선이 사진 가장자리까지 나감
      if (list.length >= 2 && !outside) {                                      // 보드 밖으로 휘어 돌아와도, 양 끝이 꽂혀 있으면 보드 안 점퍼
        const idx = out.length; for (const q of comp.px) own[q] = idx;
        const wv = { kind: 'internal', plugs: list.map(o => o.plug), plug: list[0].plug, px: comp.px };
        finish(wv); out.push(wv); continue;
      }
      const base = out.length, qu = [];                                                        // 밖에서 오는 점퍼: 커넥터마다 하나, 선은 가까운 커넥터 쪽으로 나눔
      list.forEach((o, k) => { for (const hd of o.heads) for (const q of hd.px) if (own[q] < 0) { own[q] = base + k; qu.push(q); } });
      for (let k = 0; k < qu.length; k++) {
        const q = qu[k], x = q % w, y = (q / w) | 0;
        for (const j of [x > 0 ? q - 1 : -1, x < w - 1 ? q + 1 : -1, y > 0 ? q - w : -1, y < h - 1 ? q + w : -1])
          if (j >= 0 && compOf[j] === ci && own[j] < 0) { own[j] = own[q]; qu.push(j); }
      }
      list.forEach((o, k) => {
        const px = comp.px.filter(q => own[q] === base + k);
        const wv = { kind: 'external', plugs: [o.plug], plug: o.plug, px };
        finish(wv); for (const q of wv.line) wid[q] = base + k; out.push(wv);
      });
    }
    wireId = wid;
    return out;
  }

});
