part(() => {
  /* ---------- 점퍼선 찾기 ----------
     점퍼선 끝의 검은 커넥터(플라스틱 머리)를 먼저 찾고, 거기 이어진 선(보드보다 어둡거나 색이 있는 굵은 선)을 묶는다.
     커넥터가 덮은 구멍 중 선에서 가장 먼 구멍을 꽂힌 자리로 본다.
     · 선이 사진 밖/보드 밖으로 나가면: 커넥터마다 따로 "밖에서 오는 점퍼"(5V/GND 선택 가능)
     · 선이 보드 안에서 커넥터 둘을 잇고 있으면: "보드 안 점퍼"(선택 불가) */
  function findWires(cells, p, skip, rz) {                  // rz: 먼저 찾은 저항 (몸통은 선이 아님)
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
    const ratio = new Float32Array(n), tintOf = new Float32Array(n), wireM = new Uint8Array(n), headM = new Uint8Array(n), dark = new Uint8Array(n), pale = new Uint8Array(n);   // pale: 흐려서 회색으로 찍힌 커넥터 후보
    let relK = 1;                                                            // 밝혀서 본 사진: 구멍 가운데 밝기 비율(보통 0.4 안팎)로 대비를 잼
    if (relit) { const v = []; for (const c of cells) if (!c.inferred) { const x = Math.round(c.px), y = Math.round(c.py); if (x >= 0 && y >= 0 && x < w && y < h) { const ref = bg[((y / S) | 0) * gw + ((x / S) | 0)]; v.push(gray[y * w + x] / Math.max(1, ref[0])); } }
      v.sort((a, b) => a - b); if (v.length > 20) relK = Math.min(1.35, Math.max(1, v[v.length >> 1] / .42)); }
    for (let q = 0; q < n; q++) {
      const i = q * 4, r = d[i], g = d[i + 1], b = d[i + 2], ref = bg[((q / w / S) | 0) * gw + (((q % w) / S) | 0)];
      ratio[q] = gray[q] / Math.max(1, ref[0]);
      tintOf[q] = Math.hypot(r - g - ref[1], b - g - ref[2]);
      // 선: 아주 어둡거나, 어느 정도 어두우면서 바탕과 색감이 다름 (홈 그림자는 색감이 보드와 같아서 빠짐)
      if (ratio[q] < 0.48 || (ratio[q] < 0.76 && tintOf[q] > 14)) wireM[q] = 1;
      if (ratio[q] < 0.64) headM[q] = 1;
      if (gray[q] < 72 && (Math.max(r, g, b) - Math.min(r, g, b) <= 11 ||                 // 검은 커넥터
          Math.hypot(r - g - ref[1] * ratio[q], b - g - ref[2] * ratio[q]) <= 9)) dark[q] = 1;  // 사진 전체가 푸르거나 누렇게 찍혀도: 보드(흰색)와 같은 색 기운만 있는 어두운 색이면 검은색
      else if (ratio[q] < .5 && tintOf[q] <= (relit ? 9 : 12)) { if (relit) dark[q] = 1; else pale[q] = 1; }
      else if (relit && relK > 1.1 && ratio[q] < .5 * relK && Math.hypot(r - g - ref[1] * ratio[q], b - g - ref[2] * ratio[q]) <= 9) dark[q] = 1;   // 대비가 약한(뿌연) 사진은 구멍까지 덜 어두워 보임 → 그만큼 기준을 올림              // 밝혀서 본 사진이나 흐린 사진: 커넥터가 회색으로 찍힘 → 주변 보드 밝기의 절반보다 어둡고 색 기운이 보드와 같으면 검은색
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
    const cm = closed(wireM, 2), hr = Math.round(p * .3);                    // 보이는 구멍(검은 네모)은 선이 아님: 금속 다리가 구멍 둘을 이으면 굵은 덩어리로 남아 선에 붙음
    for (const c of cells) if (!c.inferred) { const X = Math.round(c.px), Y = Math.round(c.py); for (let y = Math.max(0, Y - hr); y <= Math.min(h - 1, Y + hr); y++) for (let x = Math.max(0, X - hr); x <= Math.min(w - 1, X + hr); x++) cm[y * w + x] = 0; }
    const full = morph(morph(cm, er, false), er, true);                          // 가는 글자·보드 옆면 그림자 줄은 제거
    // LED 렌즈·저항 몸통은 선이 아님: 선 덩어리에서 빼야 선과 커넥터 테두리가 부품까지 번져 하나로 붙지 않음
    const lensM = lensMask(cells, p), partM = new Uint8Array(n);
    if (lensM) for (let q = 0; q < n; q++) if (lensM[q]) partM[q] = 1;
    if (rz) for (const q of rz.px) partM[q] = 1;
    { const pg = morph(partM, 2, true); for (let q = 0; q < n; q++) if (pg[q]) full[q] = 0; }
    // 사진 → 보드 격자 좌표 (보드 위인지, 보드 밖 책상·틀인지 가르는 데 씀)
    const seen0 = cells.filter(c => !c.inferred), sc0 = Math.max(w, h) / 2;
    const GB = seen0.length >= 12 ? fitHomography(seen0.map(c => [(c.px - w / 2) / sc0, (c.py - h / 2) / sc0]), seen0.map(c => [(c.x - 31) / 31, (PHYS[c.y] - 9.5) / 10])) : null;
    const gridAt = q => { const a = ((q % w) - w / 2) / sc0, b = (((q / w) | 0) - h / 2) / sc0, k = GB[6] * a + GB[7] * b + 1; return [(GB[0] * a + GB[1] * b + GB[2]) / k * 31 + 31, (GB[3] * a + GB[4] * b + GB[5]) / k * 10 + 9.5]; };
    const region = GB ? new Uint8Array(n) : null;                             // 보드 판 위(구멍에서 판 끝까지 약 1.3칸): 선 테두리는 여기까지만 그림 (책상 같은 어두운 바탕까지 번지지 않게)
    if (GB) for (let q = 0; q < n; q++) { const [gx, gy] = gridAt(q); if (gx > -1.4 && gx < 63.4 && gy > PHYS[0] - 1.25 && gy < PHYS[NROWS - 1] + 1.25) region[q] = 1; }
    const sides = (c, offB, reach = .6) => {                                  // 덩어리 네 변(왼·오른·위·아래)마다 바깥 reach 칸 안에 offB 가 얼마나 붙어 있는지 (0~1)
      const bw = c.maxx - c.minx + 1, bh = c.maxy - c.miny + 1, r = Math.round(p * reach), cnt = [0, 0, 0, 0];
      for (let y = c.miny; y <= c.maxy; y++) for (let k = 1; k <= r; k++) { if (c.minx - k >= 0 && offB[y * w + c.minx - k]) cnt[0]++; if (c.maxx + k < w && offB[y * w + c.maxx + k]) cnt[1]++; }
      for (let x = c.minx; x <= c.maxx; x++) for (let k = 1; k <= r; k++) { if (c.miny - k >= 0 && offB[(c.miny - k) * w + x]) cnt[2]++; if (c.maxy + k < h && offB[(c.maxy + k) * w + x]) cnt[3]++; }
      return cnt.map((v, k) => v / (r * (k < 2 ? bh : bw)));
    };
    const sized = c => { const bw = c.maxx - c.minx + 1, bh = c.maxy - c.miny + 1; return Math.min(bw, bh) >= p * 0.6 && Math.max(bw, bh) <= p * 6; };
    const darkComps = labelComps(dark, w, h, p * p * 1.5), heads = darkComps.filter(sized);
    // 보드 가장자리에 걸친 커넥터는 사진 밖 검은 배경(책상·보드 틀)과 붙어 너무 큰 덩어리가 됨 → 보드 안쪽만 잘라 네모난 조각이면 커넥터로 봄
    for (let q = 0; q < n; q++) pale[q] |= dark[q];                                              // 보드 끝에 걸친 커넥터는 흐린 회색까지 넣어서 봄 (사진 끝 커넥터는 빛을 덜 받아 회색으로 찍힘)
    const huge = labelComps(pale, w, h, p * p * 1.5).filter(c => Math.max(c.maxx - c.minx + 1, c.maxy - c.miny + 1) > p * 6);
    const use = huge.length ? cells.filter(c => !c.inferred) : [];
    if (use.length >= 12) {
      const sc = Math.max(w, h) / 2, G = fitHomography(use.map(c => [(c.px - w / 2) / sc, (c.py - h / 2) / sc]), use.map(c => [(c.x - 31) / 31, (PHYS[c.y] - 9.5) / 10]));
      if (G) {
        const top = PHYS[NROWS - 1] + .7, bot = PHYS[0] - .7, onBoard = new Uint8Array(n);
        for (const c of huge) for (const q of c.px) {
          const a = ((q % w) - w / 2) / sc, b = (((q / w) | 0) - h / 2) / sc, k = G[6] * a + G[7] * b + 1;
          const gx = (G[0] * a + G[1] * b + G[2]) / k * 31 + 31, gy = (G[3] * a + G[4] * b + G[5]) / k * 10 + 9.5;
          if (gx > -.8 && gx < 62.8 && gy > bot && gy < top) onBoard[q] = 1;
        }
        const offB = new Uint8Array(n); for (const c of huge) for (const q of c.px) if (!onBoard[q]) offB[q] = 1;
        {                                                                     // 사진 끝 검은 띠(얇음)가 커넥터에 붙어 너무 길어진 조각: 얇은 부분으로 나눈 뒤, 남은 굵은 조각 둘레의 원래 모양만 되살림
          const r = Math.max(2, Math.round(p * .22)), op = morph(morph(onBoard, r, false), r, true), keep = new Uint8Array(n);
          for (const c of labelComps(onBoard, w, h, 1)) {
            if (Math.max(c.maxx - c.minx + 1, c.maxy - c.miny + 1) <= p * 6) continue;
            const sub = new Uint8Array(n); for (const q of c.px) if (op[q]) sub[q] = 1;
            const boxes = labelComps(sub, w, h, p * p * .5).map(o => [o.minx - r - 2, o.miny - r - 2, o.maxx + r + 2, o.maxy + r + 2]);
            for (const q of c.px) { const x = q % w, y = (q / w) | 0; keep[q] = boxes.some(b => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]) ? 1 : 0; onBoard[q] = 2; }
          }
          for (let q = 0; q < n; q++) if (onBoard[q] === 2) onBoard[q] = keep[q];
        }
        for (const c of labelComps(onBoard, w, h, p * p)) {                 // 잘린 조각은 작고 비스듬할 수 있어(커넥터가 기울어 꽂힘) 기준을 조금 낮춤
          const bw = c.maxx - c.minx + 1, bh = c.maxy - c.miny + 1;
          if (Math.max(bw, bh) > p * 6 || c.area <= .5 * bw * bh) continue;
          // 잘려 나간 쪽(보드 밖 검은 덩어리와 이어진 변) = 선이 들어오는 쪽. 커넥터가 사진 끝에 잘려 있어도 방향을 알 수 있음
          const r = Math.round(p * .6), cnt = [0, 0, 0, 0];
          for (let y = c.miny; y <= c.maxy; y++) for (let k = 1; k <= r; k++) { if (c.minx - k >= 0 && offB[y * w + c.minx - k]) cnt[0]++; if (c.maxx + k < w && offB[y * w + c.maxx + k]) cnt[1]++; }
          for (let x = c.minx; x <= c.maxx; x++) for (let k = 1; k <= r; k++) { if (c.miny - k >= 0 && offB[(c.miny - k) * w + x]) cnt[2]++; if (c.maxy + k < h && offB[(c.maxy + k) * w + x]) cnt[3]++; }
          const side = cnt.map((v, k) => v / (r * (k < 2 ? bh : bw)));
          const ends = bw > 1.4 * bh ? [0, 1] : bh > 1.4 * bw ? [2, 3] : [0, 1, 2, 3];   // 길쭉한 커넥터는 짧은 쪽 끝에서만 선이 나옴 (긴 변이 사진 끝 검은 띠에 닿아도 그쪽이 아님)
          const best = ends.reduce((m, k) => side[k] > side[m] ? k : m, ends[0]);
          if (side[best] > .5) c.from = best;
          else { const s2 = sides(c, offB, 1.6), b2 = ends.reduce((m, k) => s2[k] > s2[m] ? k : m, ends[0]); if (s2[b2] > .5 && side[b2] > .25) { c.from = b2; c.wide = true; } }   // 보드 끝 가장자리가 밝게 찍혀 바깥 검은 것과 조금 떨어져 보임 → 1.6칸까지 보고 방향만 정함
          const anySide = Math.max(...side); if (Math.min(bw, bh) < (anySide > .4 ? .5 : .6) * p) continue;            // 잘린 쪽이 있으면 원래는 더 긴 커넥터라 짧아도 받아 줌 (방향은 반쯤 넘게 잘렸을 때만 잘린 쪽으로, 아니면 이어진 선으로 판단)
          c.clip = true; c.half = !c.wide && side[best] > .4 && side[best] <= .5; heads.push(c);
        }
      }
    }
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
    // LED 렌즈에 대부분 가려진 커넥터: 렌즈 옆으로 얇은 검은 띠만 보이고, 보드 밖 어두운 쪽(선이 오는 쪽)과 이어짐
    if (lensM && GB) {
      const lensG = morph(lensM, 3, true), onB = new Uint8Array(n), offD = new Uint8Array(n);
      for (let q = 0; q < n; q++) if (pale[q]) { const [gx, gy] = gridAt(q); if (gx > -.8 && gx < 62.8 && gy > PHYS[0] - .7 && gy < PHYS[NROWS - 1] + .7) onB[q] = 1; else offD[q] = 1; }
      for (const c of labelComps(onB, w, h, p * p * .25)) {
        const bw = c.maxx - c.minx + 1, bh = c.maxy - c.miny + 1;
        if (Math.max(bw, bh) < .8 * p || Math.max(bw, bh) > 6 * p) continue;
        if (heads.some(o => c.minx <= o.maxx && c.maxx >= o.minx && c.miny <= o.maxy && c.maxy >= o.miny)) continue;
        let touch = 0; for (const q of c.px) if (lensG[q]) touch++; if (touch < .5 * p) continue;
        const sd = sides(c, offD, 2), best = sd.indexOf(Math.max(...sd)); if (sd[best] < .25) continue;   // 밝혀서 본 사진은 보드 끝 가장자리가 밝아져 띠와 바깥 사이가 조금 떨어져 보임 → 2칸까지 봄
        c.from = best; c.clip = true; c.occl = true; heads.push(c);
      }
    }
    for (let i = heads.length - 1; i >= 0; i--) {                            // 사진 끝을 따라 길고 가는 검은 띠 = 보드 끝 너머 바탕(책상·그림자)이 살짝 보인 것, 커넥터 아님
      const c = heads[i], bw = c.maxx - c.minx + 1, bh = c.maxy - c.miny + 1, ed = 2;
      const alongV = (c.minx <= ed || c.maxx >= w - 1 - ed) && bh > 4.5 * p && bh > 3.5 * bw, alongH = (c.miny <= ed || c.maxy >= h - 1 - ed) && bw > 4.5 * p && bw > 3.5 * bh;
      if ((alongV || alongH) && !cells.some(o => o.px >= c.minx && o.px <= c.maxx && o.py >= c.miny && o.py <= c.maxy)) {   // 구멍을 덮고 있으면 커넥터일 수 있음
        heads.splice(i, 1); }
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
      const atEdge = hd.from != null || hd.clip || Math.min(hd.minx, hd.miny, w - 1 - hd.maxx, h - 1 - hd.maxy) <= 2;   // 사진 끝·보드 밖에 걸친 것은 저항 색 띠일 수 없음
      (self.DBG = self.DBG || {}, self.DBG.hd = self.DBG.hd || []).push([Math.round(hd.minx), Math.round(hd.miny), Math.round(hd.maxx), Math.round(hd.maxy), atEdge, skip && skip.map(Math.round), hd.px.length]);   // TEMP-DEBUG
      if (skip && !atEdge && hx > skip[0] + p && hx < skip[1] - p && hy > skip[2] + p && hy < skip[3] - p) continue;     // 저항 몸통 위의 것(색 띠)은 제외. skip 은 몸통보다 한 칸씩 넓어 바로 옆 커넥터까지 빠지지 않게 줄여서 봄
      let wx = 0, wy = 0, wn = 0, bx = 0, by = 0, bn = 0;                                     // 커넥터 근처 선의 무게중심 = 선이 들어오는 쪽
      for (const q of comp.px) { if (!full[q] || headZone[q]) continue; const x = q % w, y = (q / w) | 0;
        if (x > hd.minx - 4 * p && x < hd.maxx + 4 * p && y > hd.miny - 4 * p && y < hd.maxy + 4 * p) { wx += x; wy += y; wn++; if (region && region[q]) { bx += x; by += y; bn++; } } }
      if (bn >= p * p) [wx, wy, wn] = [bx, by, bn];                                           // 보드 위 선만으로 셈: 밝은 사진은 보드 밖 책상(어두운 바탕)까지 선 덩어리에 붙어 무게중심이 엉뚱한 쪽으로 감
      if (!wn) { wx = (comp.minx + comp.maxx) / 2; wy = (comp.miny + comp.maxy) / 2; } else { wx /= wn; wy /= wn; }
      let cut = hd.from != null;                                                                // 사진 끝·보드 밖 검은 것에 잘린 커넥터: 꽂힌 구멍이 커넥터 끝에 살짝 보이기도 함
      if (cut) [wx, wy] = [[hd.minx - p, hy], [hd.maxx + p, hy], [hx, hd.miny - p], [hx, hd.maxy + p]][hd.from];
      else {                                                                                 // 커넥터가 사진 가장자리에 붙었거나 선 무게중심이 커넥터 안쪽이면: 선은 가장 가까운 사진 가장자리에서 들어옴
        const ed = [hd.minx, w - 1 - hd.maxx, hd.miny, h - 1 - hd.maxy], k = ed.indexOf(Math.min(...ed));
        const inHead = wx > hd.minx && wx < hd.maxx && wy > hd.miny && wy < hd.maxy;
        const ext = [0, 0, 0, 0], bw = hd.maxx - hd.minx, bh = hd.maxy - hd.miny, reach = 3 * p;   // 커넥터 띠(머리 폭 안)에서 머리 양 끝 밖 3칸 안에 붙은 선 덩어리의 양 (굵은 선 쪽이 많고, 옆을 지나는 가는 다리 쪽은 적음)
        for (const q of comp.px) { const x = q % w, y = (q / w) | 0;          // (사진 끝 검은 띠가 다른 커넥터까지 이어 덩어리가 커져도 이 커넥터 띠만 봄)
          if (y >= hd.miny && y <= hd.maxy) { if (x < hd.minx && x >= hd.minx - reach) ext[0]++; else if (x > hd.maxx && x <= hd.maxx + reach) ext[1]++; }
          if (x >= hd.minx && x <= hd.maxx) { if (y < hd.miny && y >= hd.miny - reach) ext[2]++; else if (y > hd.maxy && y <= hd.maxy + reach) ext[3]++; } }
        const ax = bw > 1.4 * bh ? 0 : bh > 1.4 * bw ? 2 : -1, e2 = ax < 0 ? -1 : ext[ax] > ext[ax + 1] ? ax : ax + 1;   // 길쭉한 커넥터: 선은 긴 쪽 끝으로 나감
        const longEnd = e2 >= 0 && ext[e2] > .5 * p * p && ext[e2] > 1.5 * ext[e2 ^ 1];
        const outAt = [[hd.minx - p, hy], [hd.maxx + p, hy], [hx, hd.miny - p], [hx, hd.maxy + p]];
        const against = longEnd && ((ax === 0 ? wx - hx : wy - hy) * (e2 % 2 ? 1 : -1) < 0);   // 무게중심이 선이 뻗은 끝의 반대쪽: 커넥터 옆을 지나는 저항 다리 등이 선 덩어리에 붙어 끌어당긴 것
        if (hd.miny < 20) self.DBG.dir = { ext, e2, longEnd, against, ed, k, inHead, W: [wx, wy], hx, hy };   // TEMP-DEBUG
        if (ed[k] <= Math.max(2, .25 * p)) [wx, wy] = outAt[k];
        else if (inHead && ed[k] < 2 * p || against) [wx, wy] = outAt[longEnd ? e2 : k];   // 무게중심이 커넥터 안이거나 반대쪽이면 선이 뻗은 끝, 그것도 모르면 가까운 사진 가장자리
        cut = ed[k] <= 2 || !!hd.clip;                                       // 보드 밖 검은 것에서 잘라 낸 조각도 잘린 커넥터
      }
      let plugC = null, pd = -1;
      const m1 = .45 * p, under = cells.filter(c => c.px >= hd.minx - m1 && c.px <= hd.maxx + m1 && c.py >= hd.miny - m1 && c.py <= hd.maxy + m1);   // 커넥터 끝이 다른 부품에 가려 짧게 보여도 꽂힌 구멍이 들어오게
      const m0 = .35 * p, core = under.filter(c => c.px >= hd.minx - m0 && c.px <= hd.maxx + m0 && c.py >= hd.miny - m0 && c.py <= hd.maxy + m0);   // 꽂힌 구멍이 커넥터 끝 바로 바깥에 보이기도 함
      let hidden = core.filter(c => c.inferred); const seen = core.filter(c => !c.inferred);
      if (!hidden.length) {                                                                   // 커넥터 끝이 다른 부품(저항 몸통 등)에 가려 짧게 보임: 선 반대쪽 끝에서 0.75칸 더 나가 가려진 구멍을 찾음
        const vx = hx - wx, vy = hy - wy, vl = Math.hypot(vx, vy) || 1, ex = vx / vl, ey = vy / vl;
        const along = [[hd.minx, hd.miny], [hd.maxx, hd.miny], [hd.minx, hd.maxy], [hd.maxx, hd.maxy]].map(([x, y]) => (x - hx) * ex + (y - hy) * ey);
        const half = Math.max(...[[hd.minx, hd.miny], [hd.maxx, hd.miny], [hd.minx, hd.maxy], [hd.maxx, hd.maxy]].map(([x, y]) => Math.abs(-(x - hx) * ey + (y - hy) * ex)));
        hidden = cells.filter(c => { if (!c.inferred) return false; const a = (c.px - hx) * ex + (c.py - hy) * ey, b = Math.abs(-(c.px - hx) * ey + (c.py - hy) * ex); return a > 0 && a <= Math.max(...along) + .75 * p && b <= half + .35 * p; });
        if (hidden.length) under.push(...hidden.filter(c => !under.includes(c)));
      }
      const ux = hx - wx, uy = hy - wy, ul = Math.hypot(ux, uy) || 1;
      let tip = -1e9; for (const q of hd.px) tip = Math.max(tip, ((q % w) - hx) * ux / ul + (((q / w) | 0) - hy) * uy / ul);
      let rx = 0, ry = 0, rn = 0;                                                             // 기준선: 선 반대쪽 끝부분(0.8칸)의 커넥터 픽셀 가운데 (커넥터가 사진 밖 검은 테두리와 붙어 ㄱ자로 커져도 끝은 커넥터)
      for (const q of hd.px) { const x = q % w, y = (q / w) | 0; if ((x - hx) * ux / ul + (y - hy) * uy / ul > tip - .8 * p) { rx += x; ry += y; rn++; } }
      const ox = rn ? rx / rn : hx, oy = rn ? ry / rn : hy;
      // 커넥터가 다른 검은 것(사진 밖 테두리 등)과 붙어 ㄱ자로 커지면 네모 범위 안에 엉뚱한 구멍이 들어옴 → 끝부분 기준 가운데 줄 가까이(0.75칸)만 후보로. 없으면 끝 바로 앞뒤의 가려진 구멍
      const perp = c => Math.abs((c.px - ox) * uy - (c.py - oy) * ux) / ul, fwd = c => ((c.px - ox) * ux + (c.py - oy) * uy) / ul;
      let byTip = false;                                                                        // 커넥터 끝 근처 구멍에서 고름: 끝에서 가장 가까운 구멍 (끝을 지나 다음 구멍까지 가지 않게)
      const tipOff = tip - ((ox - hx) * ux + (oy - hy) * uy) / ul;
      const atTip = cells.filter(c => perp(c) <= (hd.clip ? .8 : .6) * p && fwd(c) > -1.5 * p && fwd(c) < 1.5 * p);   // 잘라 낸 조각은 커넥터 일부만 보여 가운데 줄이 조금 비껴 있음
      const halfCut = !!hd.half;                                              // 보드 밖 검은 것에 반쯤만 잘린 조각: 방향을 믿기 어려워 조각에 가장 가까운 구멍(반 칸 안)을 꽂힌 자리로 봄
      const rd = c => Math.hypot(Math.max(hd.minx - c.px, 0, c.px - hd.maxx), Math.max(hd.miny - c.py, 0, c.py - hd.maxy));
      if (halfCut) { hidden = cells.filter(c => rd(c) <= .5 * p).sort((a, b) => rd(a) - rd(b)).slice(0, 1); if (!hidden.length) continue; byTip = true; }
      if (hd.miny < 20) self.DBG.pre = { comp: [comp.minx, comp.miny, comp.maxx, comp.maxy, comp.px.length], box: [hd.minx, hd.miny, hd.maxx, hd.maxy], cut, under: under.map(c => [c.x, c.y, c.inferred ? 1 : 0, Math.round(c.px), Math.round(c.py)]), hidden: hidden.map(c => [c.x, c.y]), seen: seen.map(c => [c.x, c.y]), atTip: atTip.map(c => [c.x, c.y]), W: [Math.round(wx), Math.round(wy)], o: [Math.round(ox), Math.round(oy)] };   // TEMP-DEBUG
      else if (fullGrid && !hidden.length && (seen.length >= 2 || !under.some(c => c.inferred))) { if (!cut || !atTip.length) continue; hidden = atTip; byTip = true; }   // 격자가 830칸 다 채워졌을 때만 판단 (보충을 끄면 가려진 구멍이 아예 없어서 판단할 수 없음)   // 어두운 덩어리 밑 구멍이 다 또렷이 보이면 커넥터가 아님 (작게 찍혀 붙어 보이는 구멍 줄, 반사 그림자 등)
      self.DBG.pk = self.DBG.pk || []; self.DBG.pk.push({ box: [hd.minx, hd.miny, hd.maxx, hd.maxy], cut, clip: !!hd.clip, from: hd.from, half: !!hd.half, under: under.map(c => [c.x, c.y, c.inferred ? 1 : 0]), hidden: hidden.map(c => [c.x, c.y]), seen: seen.map(c => [c.x, c.y]), atTip: atTip.map(c => [c.x, c.y]), W: [Math.round(wx), Math.round(wy)] });   // TEMP-DEBUG
      let cand = halfCut ? hidden : (hidden.length ? hidden : under).filter(c => perp(c) <= .75 * p);
      if (!cand.length) cand = cells.filter(c => c.inferred && perp(c) <= .6 * p && fwd(c) > -1.5 * p && fwd(c) < 1.5 * p);
      if (!cand.length) cand = hidden.length ? hidden : under;
      for (const c of cand) {                                    // 꽂힌 자리 = 가려진 구멍 중 선이 들어오는 방향의 맨 끝, 커넥터 가운데 줄에 가까운 곳. 커넥터가 덮은 구멍이 없으면 보드에 꽂힌 게 아님
        const ax = c.px - ox, ay = c.py - oy, dd = halfCut ? -rd(c) : byTip ? -Math.abs(fwd(c) - tipOff) - perp(c) : (ax * ux + ay * uy) / ul - Math.abs(ax * uy - ay * ux) / ul;
        if (plugC === null || dd > pd) { pd = dd; plugC = c; }
      }
      if (!plugC) continue;
      const list = byComp.get(ci) || []; byComp.set(ci, list);
      const dup = list.find(o => Math.hypot(o.plug.px - plugC.px, o.plug.py - plugC.py) < 2.5 * p &&
        o.heads.some(c => Math.hypot(Math.max(0, c.minx - hd.maxx, hd.minx - c.maxx), Math.max(0, c.miny - hd.maxy, hd.miny - c.maxy)) < 0.35 * p));   // 같은 커넥터가 둘로 갈라진 경우는 하나로
      if (dup) dup.heads.push(hd); else list.push({ plug: plugC, heads: [hd] });
    }
    const headBox = (hd, plugs) => {                                            // 커넥터 머리를 기운 직사각형으로 봄. 직사각형 모양이 아니면 null (테두리 없음)
      const pl = (plugs || []).find(Boolean), m = .35 * p;
      // 방향: 꽂힌 구멍 둘레(1.8칸)의 머리 픽셀로만 잼 → 머리가 사진 끝 검은 것과 붙어 커져도 방향이 틀어지지 않음
      const near = pl ? hd.px.filter(q => Math.hypot(q % w - pl.px, ((q / w) | 0) - pl.py) < 1.8 * p) : [];
      const src = near.length > p * p * .4 ? near : hd.px;
      let mx = 0, my = 0; for (const q of src) { mx += q % w; my += (q / w) | 0; } mx /= src.length; my /= src.length;
      let sxx = 0, syy = 0, sxy = 0; for (const q of src) { const dx = q % w - mx, dy = ((q / w) | 0) - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
      const th = .5 * Math.atan2(2 * sxy, sxx - syy), ex = Math.cos(th), ey = Math.sin(th);
      const pc = (v, t) => v[Math.min(v.length - 1, Math.max(0, Math.round(t * (v.length - 1))))];
      const Ball = hd.px.map(q => (((q / w) | 0) - my) * ex - (q % w - mx) * ey).sort((a, b) => a - b);
      const W = pc(Ball, .98) - pc(Ball, .02) + 1;
      const bc = pl ? (pl.py - my) * ex - (pl.px - mx) * ey : (pc(Ball, .02) + pc(Ball, .98)) / 2;   // 가운데 줄은 꽂힌 구멍을 지남
      const hw = Math.min(Math.max(W, .9 * p) / 2, .65 * p) + m;                // 폭은 실제 커넥터 크기(약 1.3칸)를 넘지 않음
      const band = hd.px.filter(q => Math.abs((((q / w) | 0) - my) * ex - (q % w - mx) * ey - bc) <= hw); if (!band.length) return null;
      const A = band.map(q => (q % w - mx) * ex + (((q / w) | 0) - my) * ey).sort((a, b) => a - b);
      const a0 = pc(A, .02), a1 = pc(A, .98), L = a1 - a0 + 1;
      // 모양 검사: 꽂힌 구멍에서 선 쪽으로 커넥터 크기(폭 0.9칸 × 길이 2.2칸) 직사각형을 놓고, 그 안이 머리로 얼마나 채워졌는지
      const hs = new Set(hd.px); let tot = 0, hit = 0, dir = 1;
      if (pl) { const sp = (pl.px - mx) * ex + (pl.py - my) * ey; dir = sp > (a0 + a1) / 2 ? -1 : 1; }   // 구멍 → 선 쪽 방향
      const ox = pl ? pl.px : mx + ((a0 + a1) / 2) * ex - bc * ey, oy = pl ? pl.py : my + ((a0 + a1) / 2) * ey + bc * ex;
      for (let t = 0; t <= 2.2 * p; t += 1) for (let u = -.45 * p; u <= .45 * p; u += 1) {
        const x = Math.round(ox + dir * t * ex - u * ey), y = Math.round(oy + dir * t * ey + u * ex); if (x < 0 || y < 0 || x >= w || y >= h) continue;
        tot++; if (hs.has(y * w + x)) hit++; }
      const fill = tot ? hit / tot : 0;
      const part = !!(hd.clip || hd.occl || hd.from != null) || Math.min(hd.minx, hd.miny, w - 1 - hd.maxx, h - 1 - hd.maxy) <= 2;   // 가려지거나 사진 끝에 잘린 머리는 모양 검사를 하지 않음
      if (!part && fill < .35) return null;                                      // 커넥터 직사각형이 아님: 테두리 없음
      let lo = a0 - m, hi = Math.min(a1, a0 + 4.5 * p) + m;                     // 길이도 커넥터 크기(약 4칸)까지
      if (pl) { const sp = (pl.px - mx) * ex + (pl.py - my) * ey; if (sp > (a0 + a1) / 2) { lo = Math.max(a0, a1 - 4.5 * p) - m - 1.5 * p; hi = a1 + m; } else hi += 1.5 * p; }   // 꽂힌 구멍 반대쪽 끝 = 선이 나가는 쪽: 1.5칸 더
      return { cx: mx - bc * ey, cy: my + bc * ex, ex, ey, hw, lo, hi };
    };
    const out = [], wid = new Int16Array(n).fill(-1), own = new Int16Array(n).fill(-1);
    const finish = wv => {                                                              // 테두리(바깥 3px)와 글자 위치 계산
      const ring = new Set(), R = 3; let cx = 0, cy = 0;
      const raw = wv.px.filter(q => full[q] && !headZone[q] && (!region || region[q]));
      const mask = new Uint8Array(n); for (const q of raw) mask[q] = 1;
      const parts = labelComps(mask, w, h, 1), big = parts.filter(c => c.area >= p * p * 1.5);   // 글자 같은 작은 조각 제외
      let line = big.length ? big.flatMap(c => c.px) : raw;                                    // 선 부분만
      // 검은 선은 선까지 커넥터로 보여 선 조각이 거의 안 남는다 → 선과 커넥터 전체를 쓴다 (누를 자리가 그림자 조각에 잡히지 않게)
      const all = line.length < .4 * wv.px.length;
      if (all) {                                                                               // 보드 끝에서 잘려 남은 작은 조각(띠)은 테두리에 넣지 않음
        line = region ? wv.px.filter(q => region[q]) : wv.px;
        const m2 = new Uint8Array(n); for (const q of line) m2[q] = 1;
        const keep = labelComps(m2, w, h, 1).filter(c => c.area >= p * p * 1.5); if (keep.length) line = keep.flatMap(c => c.px);
      }
      wv.line = line;
      // 커넥터 머리 = 기운 직사각형. 머리가 직사각형 모양이 아니면 테두리를 그리지 않고,
      // 맞으면 테두리는 직사각형(+0.35칸)과 선이 나가는 쪽 1.5칸까지만 (그 밖으로 번진 덩어리는 잘라 냄)
      const boxes = (wv.heads || []).map(hd => headBox(hd, wv.plugs)).filter(Boolean);
      if (!boxes.length) { wv.outline = new Int32Array(0); wv.lx = wv.plug ? Math.round(wv.plug.px) : 0; wv.ly = wv.plug ? Math.round(wv.plug.py) : 0; wv.role = null; return; }
      const inBox = q => { const x = q % w, y = (q / w) | 0; return boxes.some(b => { const a = (x - b.cx) * b.ex + (y - b.cy) * b.ey, c = (y - b.cy) * b.ex - (x - b.cx) * b.ey;
        return Math.abs(c) <= b.hw && a >= b.lo && a <= b.hi; }); };
      wv.boxes = boxes;                                                                         // 다리 찾기에서 씀: 커넥터 머리 직사각형 밖으로 번진 덩어리(저항 다리·그림자)는 다리 흔적을 가리지 않게
      const heads = new Set(); for (const hd of wv.heads) for (const q of hd.px) heads.add(q);
      line = [...new Set([...line, ...heads])].filter(inBox);
      const inLine = new Set(line);
      for (const q of wv.px) { cx += q % w; cy += (q / w) | 0; }
      for (const q of line) { const x = q % w, y = (q / w) | 0;
        for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
          const x2 = x + dx, y2 = y + dy; if (dx * dx + dy * dy > R * R || x2 < 0 || y2 < 0 || x2 >= w || y2 >= h) continue;
          const j = y2 * w + x2; if (!inLine.has(j)) ring.add(j);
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
        const wv = { kind: 'internal', plugs: list.map(o => o.plug), plug: list[0].plug, px: comp.px, heads: list.flatMap(o => o.heads) };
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
        const wv = { kind: 'external', plugs: [o.plug], plug: o.plug, px, heads: o.heads };
        finish(wv); for (const q of wv.line) wid[q] = base + k; for (const hd of o.heads) for (const q of hd.px) if (own[q] === base + k) wid[q] = base + k; out.push(wv);   // 커넥터를 눌러도 이 점퍼가 골라지게 (선이 사진 밖이라 거의 안 보여도)
      });
    }
    wireId = wid;
    return out;
  }

});
