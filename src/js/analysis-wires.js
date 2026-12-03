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

  /* ---------- 놓친 점퍼선 보충 ----------
     findWires 는 검은 커넥터를 먼저 찾으므로, 선과 커넥터가 모두 검거나 커넥터가 없는 선은 놓친다.
     사진을 격자에 맞춰 편 뒤 구멍보다 굵고 긴 덩어리를 찾아 양 끝의 위치로 구분한다.
       양 끝 모두 보드 안 → 보드 안 점퍼 / 한 끝만 → 밖에서 오는 점퍼 / 양 끝 모두 밖 → 지나가는 선이라 무시
     findWires 가 이미 찾은 선과 겹치면 쓰지 않는다. 끝이 애매한 선은 꽂힌 곳을 정하지 않는다. */
  function findBareWires(cells, p, found, skip) {
    if (cells.length < 830 || !p) return [];
    const U = 24, PAD = 4, ES = 1.5, ET = 1.2, W0 = cv.width, H0 = cv.height, d = imgData.data;
    const xL = -ES - PAD, yL = -ET - PAD, w = Math.round((62 + 2 * (ES + PAD)) * U), h = Math.round((PHYS[13] + 2 * (ET + PAD)) * U), n = w * h;
    const NX = v => (v - 31) / 31, NY = v => (v - 9.5) / 10, sc = Math.max(W0, H0) / 2;
    const use = cells.filter(c => !c.inferred);
    const H = fitHomography(use.map(c => [NX(c.x), NY(PHYS[c.y])]), use.map(c => [(c.px - W0 / 2) / sc, (c.py - H0 / 2) / sc]));
    const G = fitHomography(use.map(c => [(c.px - W0 / 2) / sc, (c.py - H0 / 2) / sc]), use.map(c => [NX(c.x), NY(PHYS[c.y])]));
    if (!H || !G) return [];
    const ap = (m, a, b) => { const t = m[6] * a + m[7] * b + 1; return [(m[0] * a + m[1] * b + m[2]) / t, (m[3] * a + m[4] * b + m[5]) / t]; };
    const toImg = (u, v) => { const q = ap(H, NX(u / U + xL), NY(v / U + yL)); return [q[0] * sc + W0 / 2, q[1] * sc + H0 / 2]; };
    const toWarp = (x, y) => { const q = ap(G, (x - W0 / 2) / sc, (y - H0 / 2) / sc); return [(q[0] * 31 + 31 - xL) * U, (q[1] * 10 + 9.5 - yL) * U]; };
    const x0 = PAD * U, y0 = PAD * U, x1 = w - x0, y1 = h - y0;
    const inside = q => q[0] > x0 && q[0] < x1 && q[1] > y0 && q[1] < y1;
    // ① 펴기 + Lab 색
    const lin = new Float32Array(256); for (let i = 0; i < 256; i++) { const t = i / 255; lin[i] = t <= .04045 ? t / 12.92 : Math.pow((t + .055) / 1.055, 2.4); }
    const fl = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
    const L = new Float32Array(n), A = new Float32Array(n), B = new Float32Array(n), rgb = new Float32Array(n * 3), valid = new Uint8Array(n);
    for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) {
      const [x, y] = toImg(u, v), q = v * w + u; if (!(x >= 0 && y >= 0 && x <= W0 - 1 && y <= H0 - 1)) continue;
      const ix = Math.min(W0 - 2, x | 0), iy = Math.min(H0 - 2, y | 0), a = x - ix, b = y - iy, i = (iy * W0 + ix) * 4, c = [0, 0, 0]; valid[q] = 1;
      for (let k = 0; k < 3; k++) c[k] = rgb[q * 3 + k] = (d[i + k] * (1 - a) + d[i + 4 + k] * a) * (1 - b) + (d[i + W0 * 4 + k] * (1 - a) + d[i + W0 * 4 + 4 + k] * a) * b;
      const r = lin[Math.round(c[0])], g = lin[Math.round(c[1])], z = lin[Math.round(c[2])];
      const X = fl((.4124 * r + .3576 * g + .1805 * z) / .9505), Y = fl(.2126 * r + .7152 * g + .0722 * z), Z = fl((.0193 * r + .1192 * g + .9505 * z) / 1.089);
      L[q] = (116 * Y - 16) * 2.55; A[q] = 500 * (X - Y); B[q] = 200 * (Y - Z);
    }
    const med = on => [L, A, B].map(ch => { const t = []; for (let v = 0; v < h; v += 3) for (let u = 0; u < w; u += 3) { const q = v * w + u; if (valid[q] && inside([u, v]) === on) t.push(ch[q]); } t.sort((a, b) => a - b); return t.length > 60 ? t[t.length >> 1] : null; });
    const bgOn = med(true), o = med(false), bgOff = o[0] == null ? bgOn : o; if (bgOn[0] == null) return [];
    // ② 색깔별로 나누고, 구멍·글자·색선보다 굵은 것만 남김
    const NAMES = [[16, 'red'], [44, 'orange'], [70, 'yellow'], [170, 'green'], [270, 'blue'], [330, 'purple'], [361, 'red']], masks = {};
    for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) {
      const q = v * w + u; if (!valid[q]) continue;
      const bg = inside([u, v]) ? bgOn : bgOff, r = rgb[q * 3], g = rgb[q * 3 + 1], b = rgb[q * 3 + 2], mx = Math.max(r, g, b), df = mx - Math.min(r, g, b);
      let nm = null;
      if (Math.hypot(A[q] - bg[1], B[q] - bg[2]) > 30 && mx > 45 && df / mx > .275) {
        const hu = (mx === r ? (g - b) / df * 60 + 360 : mx === g ? (b - r) / df * 60 + 120 : (r - g) / df * 60 + 240) % 360;
        nm = NAMES.find(t => hu < t[0])[1];
      } else if (bg[0] - L[q] > Math.max(.45 * bg[0], 60)) nm = 'black';
      if (nm) (masks[nm] || (masks[nm] = new Uint8Array(n)))[q] = 1;
    }
    const disc = []; for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) if (dx * dx + dy * dy <= 27) disc.push(dy * w + dx);
    const open = m => {
      const res = new Uint8Array(n);
      for (let q = 5 * w; q < n - 5 * w; q++) { if (!m[q]) continue; let ok = true; for (const k of disc) if (!m[q + k]) { ok = false; break; } if (ok) for (const k of disc) res[q + k] = 1; }
      return res;
    };
    // ③ 덩어리 안에서 가장 먼 두 점과 그 사이 길
    const trace = c => {
      const gw = ((c.maxx - c.minx) >> 1) + 3, gh = ((c.maxy - c.miny) >> 1) + 3, m = new Uint8Array(gw * gh), list = [];
      for (const q of c.px) { const k = (((((q / w) | 0) - c.miny) >> 1) + 1) * gw + (((q % w) - c.minx) >> 1) + 1; if (!m[k]) { m[k] = 1; list.push(k); } }
      const nb = [[1, 5], [-1, 5], [gw, 5], [-gw, 5], [gw + 1, 7], [gw - 1, 7], [-gw + 1, 7], [-gw - 1, 7]];
      const sweep = src => {
        const dist = new Int32Array(m.length).fill(-1), par = new Int32Array(m.length).fill(-1), bk = [[[src, -1]]]; let last = src;
        for (let t = 0; t < bk.length; t++) { for (const [k, f] of bk[t] || []) { if (dist[k] >= 0) continue; dist[k] = t; par[k] = f; last = k; for (const [s, cst] of nb) if (m[k + s] && dist[k + s] < 0) (bk[t + cst] || (bk[t + cst] = [])).push([k + s, k]); } bk[t] = null; }
        return { last, dist, par };
      };
      const a = sweep(list[0]).last, r = sweep(a), path = [];
      for (let k = r.last; k >= 0; k = r.par[k]) path.push([((k % gw) - 1) * 2 + c.minx, (((k / gw) | 0) - 1) * 2 + c.miny]);
      let branch = 0;
      for (const k of list) { const x = ((k % gw) - 1) * 2 + c.minx, y = (((k / gw) | 0) - 1) * 2 + c.miny; let b = 1e9; for (const t of path) { const e = (t[0] - x) ** 2 + (t[1] - y) ** 2; if (e < b) b = e; } if (b > branch) branch = b; }
      return { path, len: r.dist[r.last] * 2 / 5, branch: Math.sqrt(branch) };
    };
    let parts = [];
    for (const color of Object.keys(masks)) for (const c of labelComps(open(masks[color]), w, h, .35 * U * U)) {
      if (Math.max(c.maxx - c.minx, c.maxy - c.miny) < .9 * U) continue;
      let on = 0, near = false;
      for (const q of c.px) { const x = q % w, y = (q / w) | 0; if (x > x0 + 6 && x < x1 - 6 && y > y0 + 6 && y < y1 - 6) on++; if (x > x0 - 12 && x < x1 + 12 && y > y0 - 12 && y < y1 + 12) near = true; }
      const weak = on < .2 * U * U; if (weak && (color === 'black' || !near)) continue;
      parts.push({ color, area: c.area, px: c.px, weak, ...trace(c) });
    }
    // ④ 색 선 + 검은 커넥터, 다른 선에 가려 끊긴 같은 색 선을 이음
    const hyp = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const dir = (path, start) => { const t = start ? path : [...path].reverse(), e = t.find(q => hyp(q, t[0]) > 1.5 * U) || t[t.length - 1], l = hyp(t[0], e) || 1; return [(t[0][0] - e[0]) / l, (t[0][1] - e[1]) / l]; };
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
    for (;;) {
      let best = null;
      for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) for (const ea of [true, false]) for (const eb of [true, false]) {
        const a = parts[i], b = parts[j], pa = a.path[ea ? 0 : a.path.length - 1], pb = b.path[eb ? 0 : b.path.length - 1], gap = hyp(pa, pb) / U;
        if (gap > 2.6) continue;
        const da = dir(a.path, ea), db = dir(b.path, eb), l = hyp(pa, pb) || 1, to = [(pb[0] - pa[0]) / l, (pb[1] - pa[1]) / l], facing = -dot(da, db);
        const same = a.color === b.color, blk = a.color === 'black' ? a : b.color === 'black' ? b : null, plugOk = !same && blk && blk.len / U <= 6.5;
        const aligned = gap < .6 || (dot(da, to) > .8 && -dot(db, to) > .8);
        if (((plugOk && gap < 1.1 && facing > 0) || (facing > .75 && aligned && (same || (plugOk && gap < 1.3)))) && (!best || gap < best.gap)) best = { gap, i, j, ea, eb };
      }
      if (!best) break;
      const a = parts[best.i], b = parts[best.j];
      const t = { color: a.color !== 'black' ? a.color : b.color, area: a.area + b.area, px: a.px.concat(b.px), weak: a.weak && b.weak, len: a.len + b.len + best.gap * U, branch: Math.max(a.branch, b.branch),
        path: (best.ea ? [...a.path].reverse() : a.path).concat(best.eb ? b.path : [...b.path].reverse()) };
      parts = parts.filter((_, k) => k !== best.i && k !== best.j); parts.push(t);
    }
    // ⑤ 양 끝 위치로 구분
    const cw = cells.map(c => toWarp(c.px, c.py)), list = [];
    for (const t of parts) {
      const wd = t.area / Math.max(1, t.len);
      if (t.weak || t.len < 2 * U || wd > 1.7 * U || (t.len < 4 * U && t.len / wd < 3.2)) continue;      // 짧거나 뚱뚱함: 부품·글자
      const ys = t.path.map(q => q[1]), xs = t.path.map(q => q[0]), rg = a => Math.max(...a) - Math.min(...a);
      if (t.color === 'black' && rg(ys) < .7 * U && rg(xs) > 15 * U && wd < .6 * U) continue;             // 보드 틈 그림자
      if (t.color === 'black' && t.len <= 6.5 * U && wd > .85 * U && t.path.every(q => inside(q))) continue;   // 짧고 굵은 검은 조각 = 커넥터만 보인 것. 선이 안 보이면 판정하지 않음
      t.ends = [true, false].map(s => {
        const tip = t.path[s ? 0 : t.path.length - 1], e = dir(t.path, s), ah = [tip[0] + e[0] * .6 * U, tip[1] + e[1] * .6 * U], u = Math.round(ah[0]), v = Math.round(ah[1]);
        if (!inside(tip) || !inside(ah) || u < 0 || v < 0 || u >= w || v >= h || !valid[v * w + u]) return { tip, out: true };
        let bs = 1e9, cell = null;
        cw.forEach((q, k) => { const r = hyp(q, tip) / U; if (r >= 1.8) return; const f = ((q[0] - tip[0]) * e[0] + (q[1] - tip[1]) * e[1]) / U, sco = r + (cells[k].inferred ? 0 : .5) + (f > .4 ? .4 : 0); if (sco < bs) { bs = sco; cell = cells[k]; } });
        return { tip, out: false, cell };
      });
      t.vague = t.branch > 1.5 * U || t.ends.some(e => !e.out && !e.cell);
      list.push(t);
    }
    for (const a of list) for (const b of list) if (a !== b && a.ends.some(e => b.path.some(q => hyp(q, e.tip) < U))) a.vague = b.vague = true;   // 서로 닿은 선은 한 선인지 불확실
    // ⑥ 사진 좌표로 되돌려 화면 표시에 필요한 정보 만들기
    // 사진 밖으로 나가지 않는데 '밖에서 오는 점퍼'로 잡힌 선: 양 끝이 보드 안이라고 확인되면 보드 안 점퍼로 바로잡음
    const leaves = wv => wv.px.some(q => {          // 사진 가장자리에 닿거나 보드 밖으로 나간 선은 건드리지 않음
      const x = q % W0, y = (q / W0) | 0; if (x <= 1 || y <= 1 || x >= W0 - 2 || y >= H0 - 2) return true;
      const [u, v] = toWarp(x, y); return u < x0 || u > x1 || v < y0 || v > y1;
    });
    const onRes = im => skip && im.filter(q => q[0] > skip[0] && q[0] < skip[1] && q[1] > skip[2] && q[1] < skip[3]).length > .3 * im.length;   // 저항
    const seenHole = e => !e.cell.inferred;
    const wrong = new Set();
    for (const t of list) {
      if (t.vague || t.ends.some(e => e.out)) continue;
      if (t.ends.every(seenHole)) continue;                   // 끝 구멍이 둘 다 또렷이 보이면 꽂힌 게 아닐 수 있음
      const on = t.ends.map(e => e.cell), im = t.path.map(q => toImg(q[0], q[1]));
      if (onRes(im)) continue;
      for (const wv of found) {
        if (wv.kind !== 'external' || leaves(wv)) continue;
        let near = 0;                                         // 잡힌 선 대부분이 이 선의 길 위에 있어야 같은 선으로 봄
        for (const q of wv.px) { const x = q % W0, y = (q / W0) | 0; if (im.some(k => (k[0] - x) ** 2 + (k[1] - y) ** 2 < p * p * 1.2)) near++; }
        if (near > .85 * wv.px.length && on.some(k => Math.hypot(k.px - wv.plug.px, k.py - wv.plug.py) < 2.5 * p)) wrong.add(wv);
      }
    }
    if (wrong.size) {
      const at = found.map(wv => wrong.has(wv)), next = []; let k = 0; found.forEach((_, i) => { next[i] = at[i] ? -1 : k++; });
      for (let q = 0; q < wireId.length; q++) if (wireId[q] >= 0) wireId[q] = next[wireId[q]];
      for (let i = found.length - 1; i >= 0; i--) if (at[i]) found.splice(i, 1);
    }
    // 커넥터 중간 구멍을 꽂힌 자리로 본 경우: 선을 끝까지 따라가 닿은 가려진 구멍으로 바로잡음
    for (const t of list) {
      const e = t.ends.filter(q => !q.out); if (t.vague || e.length !== 1 || !e[0].cell || !e[0].cell.inferred) continue;
      const im = t.path.map(q => toImg(q[0], q[1])), tipC = e[0].cell;
      const on = found.filter(wv => wv.kind === 'external' && wv.plug.y === tipC.y && im.some(q => Math.hypot(q[0] - wv.plug.px, q[1] - wv.plug.py) < .8 * p));
      if (on.length === 1 && Math.hypot(on[0].plug.px - tipC.px, on[0].plug.py - tipC.py) > 1.5 * p && !found.some(wv => wv.plug === tipC)) { on[0].plug = tipC; on[0].plugs = [tipC]; }
    }
    const taken = new Uint8Array(W0 * H0); for (const wv of found) for (const q of wv.px) taken[q] = 1;
    const out = [];
    for (const t of list) {
      const im = t.path.map(q => toImg(q[0], q[1])), inIm = im.filter(q => q[0] >= 0 && q[1] >= 0 && q[0] < W0 && q[1] < H0);
      if (inIm.filter(q => taken[(q[1] | 0) * W0 + (q[0] | 0)]).length > .2 * inIm.length) continue;        // 이미 찾은 선
      const on = t.ends.filter(e => !e.out && e.cell).map(e => e.cell), nOut = t.ends.filter(e => e.out).length;
      if (nOut === 2 || (!on.length && !t.vague)) continue;
      if (found.some(wv => wv.plugs.some(c => on.some(k => Math.hypot(c.px - k.px, c.py - k.py) < 2.5 * p)))) continue;
      if (skip && inIm.filter(q => q[0] > skip[0] && q[0] < skip[1] && q[1] > skip[2] && q[1] < skip[3]).length > .3 * inIm.length) continue;   // 저항
      const wm = new Uint8Array(n); let ax = 1e9, ay = 1e9, bx = -1, by = -1;
      for (const q of t.px) { wm[q] = 1; const [x, y] = toImg(q % w, (q / w) | 0); if (x < ax) ax = x; if (x > bx) bx = x; if (y < ay) ay = y; if (y > by) by = y; }
      const px = [];
      for (let y = Math.max(0, ay | 0); y <= Math.min(H0 - 1, by + 1 | 0); y++) for (let x = Math.max(0, ax | 0); x <= Math.min(W0 - 1, bx + 1 | 0); x++) { const [u, v] = toWarp(x, y), a = Math.round(u), b = Math.round(v); if (a >= 0 && b >= 0 && a < w && b < h && wm[b * w + a]) px.push(y * W0 + x); }
      if (!px.length) continue;
      const inL = new Set(px), ring = new Set();
      for (const q of px) { const x = q % W0, y = (q / W0) | 0; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const x2 = x + dx, y2 = y + dy; if (dx * dx + dy * dy <= 9 && x2 >= 0 && y2 >= 0 && x2 < W0 && y2 < H0 && !inL.has(y2 * W0 + x2)) ring.add(y2 * W0 + x2); } }
      let lab = px[0], ld = 1e9; const mid = inIm[inIm.length >> 1] || [px[0] % W0, (px[0] / W0) | 0];
      for (const q of px) { const e = Math.hypot(q % W0 - mid[0], ((q / W0) | 0) - mid[1]); if (e < ld) { ld = e; lab = q; } }
      const plugs = t.vague ? (on.length ? [on[0]] : []) : on; if (!plugs.length) continue;
      out.push({ kind: !t.vague && nOut ? 'external' : 'internal', plugs, plug: plugs[0], px, line: px, outline: Int32Array.from(ring), lx: lab % W0, ly: (lab / W0) | 0, role: null, bare: true });
    }
    if (out.length) {
      if (!wireId) wireId = new Int16Array(W0 * H0).fill(-1);
      out.forEach((wv, k) => { if (wv.kind === 'external') for (const q of wv.px) if (wireId[q] < 0) wireId[q] = found.length + k; });
    }
    return out;
  }

  // 구멍마다 금속 다리가 들어온 흔적(양옆보다 어두운 가는 선)을 잰다. bx, by = 부품 몸통 위치, blockPx = 다리로 세지 않을 곳
  function legEvidence(cells, p, wires, bx, by, blockPx, far) {
    const w = cv.width, h = cv.height, d = imgData.data, n = w * h, gray = new Float32Array(n);
    for (let i = 0, q = 0; i < n; i++, q += 4) gray[i] = .299 * d[q] + .587 * d[q + 1] + .114 * d[q + 2];
    const NX = v => (v - 31) / 31, NY = v => (v - 9.5) / 10, sc = Math.max(w, h) / 2, use = cells.filter(c => !c.inferred);
    const gp = use.map(c => [NX(c.x), NY(PHYS[c.y])]), ip = use.map(c => [(c.px - w / 2) / sc, (c.py - h / 2) / sc]);
    const H = fitHomography(gp, ip), G = fitHomography(ip, gp); if (!H || !G) return null;
    const ap = (t, a, b) => { const k = t[6] * a + t[7] * b + 1; return [(t[0] * a + t[1] * b + t[2]) / k, (t[3] * a + t[4] * b + t[5]) / k]; };
    const P = (x, y) => { const q = ap(H, NX(x), NY(y)); return [q[0] * sc + w / 2, q[1] * sc + h / 2]; };
    const Q = (x, y) => { const q = ap(G, (x - w / 2) / sc, (y - h / 2) / sc); return [q[0] * 31 + 31, q[1] * 10 + 9.5]; };
    // 렌즈와 이미 찾은 선은 다리로 세지 않음
    const no = new Uint8Array(n), dr = Math.max(1, Math.round(p * .1));
    const mark = q => { const x = q % w, y = (q / w) | 0; for (let dy = -dr; dy <= dr; dy++) for (let dx = -dr; dx <= dr; dx++) { const a = x + dx, b = y + dy; if (a >= 0 && b >= 0 && a < w && b < h) no[b * w + a] = 1; } };
    blockPx.forEach(mark); wires.forEach(wv => wv.px.forEach(mark));
    const s = new Float32Array(n), K = [.24, .52, .24];
    const tmp = new Float32Array(n); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let t = 0; for (let k = -1; k <= 1; k++) t += K[k + 1] * gray[y * w + Math.min(w - 1, Math.max(0, x + k))]; tmp[y * w + x] = t; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let t = 0; for (let k = -1; k <= 1; k++) t += K[k + 1] * tmp[Math.min(h - 1, Math.max(0, y + k)) * w + x]; s[y * w + x] = t; }
    const ix = q => Math.min(h - 1, Math.max(0, Math.round(q[1]))) * w + Math.min(w - 1, Math.max(0, Math.round(q[0])));
    const C = Q(bx, by);
    const near = cells.filter(c => Math.hypot(C[0] - c.x, C[1] - PHYS[c.y]) < 12);
    const onHole = q => near.some(c => Math.hypot(c.px - q[0], c.py - q[1]) < .3 * p);
    const lv = use.map(c => s[ix([c.px + p / 2, c.py + p / 2])]).sort((a, b) => a - b), gain = Math.min(1.8, Math.max(.8, 200 / Math.max(60, lv[lv.length >> 1])));   // 어두운 사진 보정
    const cand = [];
    for (const c of near) {
      const gy = PHYS[c.y], dist = Math.hypot(C[0] - c.x, C[1] - gy); if (dist > far) continue;
      if (wires.some(wv => wv.plugs.includes(c)) || no[ix([c.px, c.py])]) continue;
      const [x0, y0] = P(c.x, gy), ox = c.px - x0, oy = c.py - y0, at = (a, b) => { const q = P(a, b); return [q[0] + ox, q[1] + oy]; };
      const th = Math.atan2(C[1] - gy, C[0] - c.x); let best = -1;
      for (const sx of [-.18, 0, .18]) for (const sy of [-.1, .1]) for (let da = -75; da <= 75; da += 5) {
        const t = th + da * Math.PI / 180, ux = Math.cos(t), uy = Math.sin(t), v = [];
        for (let k = 0; k < 8; k++) {
          const r = .36 + .07 * k, a = c.x + sx + ux * r, b = gy + sy + uy * r, X = at(a, b);
          if (X[0] < 0 || X[1] < 0 || X[0] >= w - 1 || X[1] >= h - 1 || no[ix(X)]) break;
          if (onHole(X)) continue;
          let ce = 1e9; for (const o of [-.06, 0, .06]) ce = Math.min(ce, s[ix(at(a - uy * o, b + ux * o))]);
          let sd = 1e9; for (const o of [-.26, .26]) { const W = at(a - uy * o, b + ux * o); if (!onHole(W) && !no[ix(W)]) sd = Math.min(sd, s[ix(W)]); }
          if (sd < 1e9) v.push(sd - ce);
        }
        if (v.length >= 3) { v.sort((a, b) => a - b); best = Math.max(best, v[Math.min(1, v.length - 3)]); }
      }
      if (best > 0) cand.push({ c, gx: c.x, gy, dist, score: best * gain });
    }
    return { cand, s, gain };
  }

