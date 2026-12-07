part(() => {
  /* ---------- 그리기 ---------- */
  /* ---------- 인식 업그레이드: 보드만 잘라 고해상도로 다시 분석 + 보충한 자리 재확인 ---------- */
  const HI_PITCH = 22, HI_MAX = 3200;          // 2차 분석 목표 구멍 간격(px), 잘라낸 영상의 최대 크기
  function orient(res, fit) {                  // 윗줄 숫자는 바로, 아랫줄 숫자는 뒤집혀 인쇄 → 숫자 방향으로 사진이 180° 돌았는지 판단
    let up = 0;
    const pts = fit ? fit.cells.map(c => ({ x: c.px, y: c.py })) : res.pts;
    if (!res.votes || !res.votes.length || !pts.length) return 0;
    const ys = pts.map(q => q.y).sort((a, b) => a - b), yc = ys[ys.length >> 1], near = res.pitch * .6;
    for (const [y, rot, , x] of res.votes) {
      if (fit && pts.some(q => Math.abs(q.x - x) < near && Math.abs(q.y - y) < near)) continue;   // 구멍 자리에 있는 건 글자가 아님 (빛 반사로 찌그러진 구멍이 '4'처럼 보이는 경우)
      up += (rot === 0) === (y < yc) ? 1 : -1;
    }
    return up;
  }
  function recheck(data, w, h, fit, p, tpl) {   // 격자로 보충한 자리를 다시 봄: 이 사진에서 학습한 구멍 모양과 닮았으면 '직접 인식'으로 올림
    const N = 9, L = p * 0.9, n = N * N;
    const g = (x, y) => { x = Math.min(w - 1.001, Math.max(0, x)); y = Math.min(h - 1.001, Math.max(0, y));
      const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, v = (xx, yy) => { const q = (yy * w + xx) * 4; return 0.299 * data[q] + 0.587 * data[q + 1] + 0.114 * data[q + 2]; };
      return v(x0, y0) * (1 - fx) * (1 - fy) + v(x0 + 1, y0) * fx * (1 - fy) + v(x0, y0 + 1) * (1 - fx) * fy + v(x0 + 1, y0 + 1) * fx * fy; };
    let tn = 0; for (const v of tpl) tn += v * v; tn = Math.sqrt(tn / n) || 1;
    const raw = new Float32Array(n);
    const look = (cx, cy) => {                 // ncc: 구멍 모양과 닮은 정도(-1~1), con: 가장자리가 가운데보다 밝은 정도(구멍이 어두운 정도)
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) raw[j * N + i] = g(cx + (i / (N - 1) - .5) * L, cy + (j / (N - 1) - .5) * L);
      let m = 0; for (const v of raw) m += v; m /= n; let sd = 0; for (const v of raw) sd += (v - m) * (v - m); sd = Math.sqrt(sd / n) || 1;
      let d = 0, ctr = 0, cn = 0, edge = 0, en = 0;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const v = raw[j * N + i], k = j * N + i; d += (v - m) / sd * tpl[k] / tn;
        if (Math.abs(i - 4) <= 1 && Math.abs(j - 4) <= 1) { ctr += v; cn++; } else if (i === 0 || j === 0 || i === N - 1 || j === N - 1) { edge += v; en++; } }
      return { ncc: d / n, con: edge / en - ctr / cn };
    };
    const det = fit.cells.filter(c => !c.inferred), step = Math.max(1, Math.ceil(det.length / 200));
    const cons = []; for (let i = 0; i < det.length; i += step) cons.push(look(det[i].px, det[i].py).con);
    cons.sort((a, b) => a - b); const ref = cons[cons.length >> 1] || 0;
    const R = Math.max(2, Math.round(p * .25)), st = Math.max(1, Math.round(p / 12));
    let ok = 0;
    for (const c of fit.cells) {
      if (!c.inferred) continue;
      let best = null;
      for (let dy = -R; dy <= R; dy += st) for (let dx = -R; dx <= R; dx += st) { const s = look(c.px + dx, c.py + dy); if (!best || s.ncc > best.ncc) best = { ...s, dx, dy }; }
      if (best.ncc >= .62 && best.con >= Math.max(4, ref * .3)) { c.px += best.dx; c.py += best.dy; c.inferred = false; c.rechecked = true; ok++; }   // 빛 반사로 흐려도 모양이 같으면 구멍
    }
    fit.detected += ok; fit.inferred -= ok; fit.rechecked = ok;
  }
  function analyzeImage(data, w, h, prefer) {  // 한 장 분석: 구멍 후보 → 격자 맞춤 → 보충 자리 재확인
    let res = detect(data, w, h, SENS, SHAPE, DIGIT_OFF);
    for (const k of [.65, .45]) {               // 구멍이 적게 잡히면(흐리거나 작은 사진: 구멍 대비가 약함) 기준을 낮춰 다시 찾고, 확실히 많이 찾을 때만 씀
      if (res.pts.length >= 300) break;
      const r2 = detect(data, w, h, SENS * k, SHAPE, DIGIT_OFF);
      if (r2.pts.length > Math.max(20, res.pts.length * 1.2)) res = r2;
    }
    // 격자 위치는 '구멍 배열이 가장 잘 맞는 방향'으로, 이름(위/아래)은 '숫자가 선 방향'으로 정함.
    // 830핀 보드는 180° 돌려도 모양이 같아서, 둘이 다르면 이름만 180° 바꾸면 됨 (A0 ↔ J62)
    const fill = FILL_MISSING, q = f => f ? f.detected - 2 * f.dropped : -1e9;
    const lay = pf => {                        // 평소 방식으로 많이 어긋날 때만(10% 넘게) 다른 시작점으로도 맞춰 보고, 확실히 나은 쪽을 씀
      const a = fitLayout(res.pts, res.pitch, w, h, fill, pf); if (a && a.dropped <= res.pts.length * .1) return a;   // 못 맞췄을 때도 다른 시작점으로 다시 맞춰 봄 (보드 일부만 찍혀 줄마다 첫 구멍이 다른 열인 사진)
      let best = a;
      for (const mode of [true, 'chain']) { const b = fitLayout(res.pts, res.pitch, w, h, fill, pf, mode); if (q(b) > q(best) + res.pts.length * .05) best = b; }
      return best;
    };
    const f0 = lay(0), f2 = lay(2);
    const geo = q(f2) > q(f0) ? f2 : f0, clear = Math.abs(q(f2) - q(f0)) > Math.max(15, geo ? geo.cells.length * .02 : 0);
    const up = prefer != null ? prefer : orient(res, geo), pf = up < 0 ? 2 : 0;
    const xs = geo ? geo.cells.filter(c => !c.inferred).map(c => c.x) : [], part = xs.length && Math.max(...xs) - Math.min(...xs) < 45;
    // 보드 일부만 찍힌 사진은 180° 돌려도 구멍 배열이 똑같이 맞아서, 배열로는 방향을 못 정함 → 글자 방향을 따르고 글자도 모르면 바로 세워 찍은 것으로 봄
    let fit = clear && !part ? geo : (pf === 2 ? f2 : f0) || geo;
    if (fit && up !== 0 && (fit.k - pf + 4) % 4 === 2) {
      fit.cells.forEach(c => { c.x = 62 - c.x; c.y = NROWS - 1 - c.y; c.group = groupOf(c.x, c.y); });
      GROUP_NAMES.forEach(g => fit.groups[g] = 0); fit.cells.forEach(c => fit.groups[c.group]++);
    }
    if (fit && res.tpl) recheck(data, w, h, fit, res.pitch, res.tpl);
    return { res, fit, up, scale: 1 };
  }
  function hiRect(A) {                      // 1차 결과로 보드 위치를 알면, 원본 사진에서 보드만 잘라 구멍이 크게 보이도록 키워 다시 분석
    if (!A.fit || !srcImg || !A.res.pitch) return null;
    const sw = srcImg.naturalWidth || srcImg.width, k0 = sw / cv.width;   // 화면 좌표 → 원본 좌표 배율
    const xs = A.fit.cells.map(c => c.px), ys = A.fit.cells.map(c => c.py), m = A.res.pitch * 2.5;
    const x0 = Math.max(0, Math.min(...xs) - m), y0 = Math.max(0, Math.min(...ys) - m), x1 = Math.min(cv.width, Math.max(...xs) + m), y1 = Math.min(cv.height, Math.max(...ys) + m);
    const scale = Math.min(k0, HI_PITCH / A.res.pitch, HI_MAX / Math.max(x1 - x0, y1 - y0));   // 원본보다 더 키우지는 않음 (없는 정보를 만들지 않게)
    if (scale < 1.2) return null;                                          // 이미 충분히 크면 1차 결과 그대로
    return { x0, y0, x1, y1, k0, scale, w: Math.round((x1 - x0) * scale), h: Math.round((y1 - y0) * scale) };
  }
  function hiCrop(src, { x0, y0, x1, y1, k0, w, h }) {   // 원본 사진에서 보드만 잘라 키운 그림
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high'; g.drawImage(src, x0 * k0, y0 * k0, (x1 - x0) * k0, (y1 - y0) * k0, 0, 0, w, h);
    return g.getImageData(0, 0, w, h).data;
  }
  function hiResPass(A, R, data) {
    if (!R) return null;
    const { x0, y0, scale, w, h } = R, B = analyzeImage(data, w, h, A.up);
    if (!B.fit) return null;
    B.fit.cells.forEach(q => { q.px = x0 + q.px / scale; q.py = y0 + q.py / scale; });   // 화면 좌표로 되돌림
    B.res.pts.forEach(q => { q.x = x0 + q.x / scale; q.y = y0 + q.y / scale; });
    B.res.pitch /= scale; B.scale = scale;
    return B;
  }

  function markCovered(cells, p) {             // 보충한 자리 구분: 위에 무언가(커넥터·부품) 덮여 있으면 '가려짐', 아니면 '흐림'
    const w = cv.width, h = cv.height, d = imgData.data;
    const g = (x, y) => { x = Math.min(w - 1, Math.max(0, Math.round(x))); y = Math.min(h - 1, Math.max(0, Math.round(y))); const q = (y * w + x) * 4; return (d[q] + d[q + 1] + d[q + 2]) / 3; };
    const around = c => { let s = 0, n = 0; for (const [dx, dy] of [[0, 0], [.5, .5], [-.5, .5], [.5, -.5], [-.5, -.5], [.25, 0], [-.25, 0], [0, .25], [0, -.25]]) { s += g(c.px + dx * p, c.py + dy * p); n++; } return s / n; };
    const ref = [];                                  // 보드 바닥 밝기: 직접 본 구멍들 사이(대각선 반 칸) 밝기의 중앙값
    for (const c of cells) if (!c.inferred && ref.length < 400) ref.push((g(c.px + p / 2, c.py + p / 2) + g(c.px - p / 2, c.py - p / 2)) / 2);
    ref.sort((a, b) => a - b); const board = ref[ref.length >> 1] || 200;
    let n = 0;
    for (const c of cells) { c.covered = !!c.inferred && around(c) < board * .6; if (c.covered) n++; }   // 구멍 주변까지 통째로 어두우면 덮인 것
    return n;
  }

  const photoFirst = () => { const lit = relight(imgData.data, cv.width, cv.height), A = analyzeImage(lit || imgData.data, cv.width, cv.height, null); return { A, R: hiRect(A), lit }; };   // 1차 분석 + 키워서 다시 볼 자리
  function photoCore(first, hi) {                       // 어두운 사진이면 밝힌 복사본으로 인식하고, 끝나면 원래 사진으로 되돌림
    const t = performance.now(), F = first || photoFirst(), shown = imgData;
    if (F.lit) imgData = { data: F.lit }; relit = !!F.lit;
    try { const out = findParts(F, hi); out.ms = performance.now() - t; return out; } finally { imgData = shown; relit = false; }
  }
  function findParts(F, hi) {                           // 사진 한 장 인식 (화면과 무관한 계산만): cv 크기, imgData, srcImg 를 읽어 구멍·점퍼선·저항·LED를 찾음
    let A = F.A, big = F.R && (hi || hiCrop(srcImg, F.R));
    if (big && F.lit) big = relight(big, F.R.w, F.R.h) || big;
    const B = hiResPass(A, F.R, big);
    const seen = f => f.detected - (f.rechecked || 0);   // 재확인으로 올린 것 빼고, 처음부터 직접 본 구멍 수
    if (B && B.fit && (!A.fit || B.fit.cells.length >= A.fit.cells.length * .98 && seen(B.fit) > seen(A.fit))) A = B;   // 더 많이 직접 본 쪽을 씀
    const res = A.res, fit = A.fit, cells = fit ? fit.cells : [];
    let resistor = null, led = null, wires = [];
    wireId = null;
    if (fit) fit.covered = markCovered(cells, res.pitch);
    if (cells.length) {
      resistor = findResistor(cells, res.pitch);
      wires = findWires(cells, res.pitch, resistor && resistor.bbox);
      const bare = findBareWires(cells, res.pitch, wires, resistor && resistor.bbox);   // wires 를 바로잡을 수 있어 먼저 실행
      wires = wires.concat(bare);
      led = findLed(cells, res.pitch, wires);
      if (led) {                                // LED 렌즈를 선이나 저항 몸통으로 잘못 본 것은 버림
        const inB = (x, y) => x > led.bbox[0] && x < led.bbox[1] && y > led.bbox[2] && y < led.bbox[3];
        if (resistor && inB(resistor.body[0], resistor.body[1])) resistor = null;
        const keepW = wires.map(wv => wv.px.filter(q => inB(q % cv.width, (q / cv.width) | 0)).length < .5 * wv.px.length);
        if (keepW.includes(false)) {
          let k = 0; const nx = keepW.map(v => v ? k++ : -1);
          if (wireId) for (let q = 0; q < wireId.length; q++) if (wireId[q] >= 0) wireId[q] = nx[wireId[q]];
          wires = wires.filter((_, i) => keepW[i]);
          led = findLed(cells, res.pitch, wires);
        }
      }
      if (resistor && cells.length >= 830) {
        const legs2 = traceResistor(cells, res.pitch, wires, resistor, led);
        if (legs2) {
          resistor.legs = legs2;
          if (led) {                            // 저항 다리가 지나간 자리는 LED 다리 흔적으로 착각하기 쉬움: 저항 몸통과 다리를 빼고 LED 다리를 다시 찾음
            const led2 = findLed(cells, res.pitch, wires, resistor.px.concat(resistor.path)); if (led2) led = led2;
          }
        }
        else {                                   // 새 방식으로 못 찾으면 예전 결과를 쓰되, 말이 안 되는 것(같은 구멍, 몸통에서 너무 먼 곳)은 버림
          const [a, b] = resistor.legs, far = t => t && Math.hypot(t.px - resistor.body[0], t.py - resistor.body[1]) > 9 * res.pitch;
          if (a === b || far(a) || far(b)) resistor.legs = [null, null];
        }
      }
    }
    return { pts: res.pts, pitch: res.pitch, digits: res.digits || 0, scale: A.scale, fit, resistor, wires, wireId, led };
  }
  /*ANALYSIS-END*/
});
