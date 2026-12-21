part(() => {
  /* ---------- 그리기 ---------- */
  /* ---------- 인식 업그레이드: 보드만 잘라 고해상도로 다시 분석 + 보충한 자리 재확인 ---------- */
  const HI_PITCH = 22, HI_MAX = 3200;          // 2차 분석 목표 구멍 간격(px), 잘라낸 영상의 최대 크기
  function labelVote(fit, data, w, h, out) {          // 격자에 맞춰 숫자 줄(전원줄↔단자 사이 두 틈)을 펴서 읽음: 위 틈은 바로, 아래 틈은 뒤집어 인쇄됨
    const use = fit ? fit.cells.filter(c => !c.inferred) : []; if (use.length < 30) return 0;   // → 바로 찍은 사진이면 +, 180° 돌려 찍었으면 -
    const sc = Math.max(w, h) / 2, H = fitHomography(use.map(c => [(c.x - 31) / 31, (PHYS[c.y] - 9.5) / 10]), use.map(c => [(c.px - w / 2) / sc, (c.py - h / 2) / sc])); if (!H) return 0;
    const at = (gx, gy) => { const a = (gx - 31) / 31, b = (gy - 9.5) / 10, k = H[6] * a + H[7] * b + 1; return [(H[0] * a + H[1] * b + H[2]) / k * sc + w / 2, (H[3] * a + H[4] * b + H[5]) / k * sc + h / 2]; };
    const xs = use.map(c => c.x), gx0 = Math.max(-1, Math.min(...xs) - 1), gx1 = Math.min(63, Math.max(...xs) + 1), U = 24;
    const T = digitTemplates(); let vote = 0;
    const gm = (gx0 + gx1) / 2, yTop = at(gm, PHYS[11] + .9)[1], yBot = at(gm, PHYS[2] - .9)[1];
    for (const [g0, g1, upper] of [[PHYS[11] + .25, PHYS[11] + 1.6, yTop < yBot], [PHYS[2] - 1.6, PHYS[2] - .25, yBot < yTop]]) {   // 숫자는 단자 줄 바로 바깥에 붙어 인쇄됨
      const gc = (g0 + g1) / 2, flip = !(at(gm, gc + 1)[1] < at(gm, gc)[1]);     // 사진에서 위가 위로 오게 펴서 읽음 (격자 이름의 위/아래와 상관없이)
      const W = Math.round((gx1 - gx0) * U), Hh = Math.round((g1 - g0) * U); if (W < U * 2 || Hh < 8) continue;
      const g = new Float32Array(W * Hh), col = new Uint8Array(W * Hh); let ok = 0;
      for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) {
        const gx = flip ? gx1 - i / U : gx0 + i / U, gy = flip ? g0 + j / U : g1 - j / U, [x, y] = at(gx, gy), q = j * W + i;
        if (x < 0 || y < 0 || x > w - 1 || y > h - 1) { g[q] = -1; continue; }
        const k = ((y | 0) * w + (x | 0)) * 4, r = data[k], gg = data[k + 1], b = data[k + 2];
        g[q] = .299 * r + .587 * gg + .114 * b; col[q] = Math.max(r, gg, b) - Math.min(r, gg, b) > 45 ? 1 : 0; ok++;
      }
      if (ok < W * Hh * .5) continue;
      const v = Array.from(g).filter(t => t >= 0).sort((a, b) => a - b), bright = v[Math.floor(v.length * .8)];
      const m = new Uint8Array(W * Hh); for (let q = 0; q < m.length; q++) m[q] = g[q] >= 0 && !col[q] && g[q] < bright * .72 ? 1 : 0;
      for (const c of labelComps(m, W, Hh, 8)) {
        const bw = c.maxx - c.minx + 1, bh = c.maxy - c.miny + 1;
        if (bh < U * .25 || bh > U * .9 || bw > U * 1.6 || bw < 2 || c.miny === 0 || c.maxy === Hh - 1) continue;
        const ink = new Uint8Array(bw * bh); for (const q of c.px) ink[(((q / W) | 0) - c.miny) * bw + (q % W) - c.minx] = 1;
        let cuts = [0, bw];                                                      // 붙어 찍힌 두 자리 숫자(10, 25…)는 가운데 잉크가 가장 적은 세로줄에서 나눔
        if (bw > bh * .95) { let bx = -1, bv = 1e9; for (let x = Math.round(bw * .3); x <= Math.round(bw * .7); x++) { let t = 0; for (let y = 0; y < bh; y++) t += ink[y * bw + x]; if (t < bv) { bv = t; bx = x; } } cuts = [0, bx, bx + 1, bw]; }
        for (let k = 0; k + 1 < cuts.length; k += 2) {
          let x0 = cuts[k], x1 = cuts[k + 1], y0 = bh, y1 = -1;
          for (let y = 0; y < bh; y++) for (let x = x0; x < x1; x++) if (ink[y * bw + x]) { if (y < y0) y0 = y; if (y > y1) y1 = y; }
          if (y1 < 0) continue; while (x0 < x1 && ![...Array(bh).keys()].some(y => ink[y * bw + x0])) x0++; while (x1 > x0 && ![...Array(bh).keys()].some(y => ink[y * bw + x1 - 1])) x1--;
          const cw = x1 - x0, ch = y1 - y0 + 1; if (cw < 2 || ch < U * .25 || cw > U * .75) continue;
          const crop = new Float32Array(cw * ch); for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) crop[y * cw + x] = ink[(y0 + y) * bw + x0 + x];
          const ds = digitScore(crop, cw, ch, T);
          if (ds.best < DIGIT_MATCH - .1 || (ds.rot !== 0 && ds.rot !== 2)) continue;
          // 뒤집으면 모양이 바뀌는 숫자만: 2·3·4·5·7 은 선 방향 그대로, 6↔9 는 보드에 9가 없으므로 9로 읽히면 뒤집힌 6
          const sgn = '23457'.includes(ds.ch) ? 1 : ds.ch === '6' ? 1 : ds.ch === '9' ? -1 : 0;
          if (out) { const cx = (c.minx + (x0 + x1) / 2) / U; out.push([ds.ch, ds.rot, upper, flip ? gx1 - cx : gx0 + cx]); }
          if (sgn) vote += sgn * (ds.rot === 0 ? 1 : -1) * (upper ? 1 : -1) * Math.min(.3, ds.margin);   // 사진 위쪽 줄 숫자가 바로 서 있으면 바로 찍은 사진
        }
      }
    }
    return vote;
  }
  function orient(res, fit) {                  // 윗줄 숫자는 바로, 아랫줄 숫자는 뒤집혀 인쇄 → 숫자 방향으로 사진이 180° 돌았는지 판단
    let up = 0;
    const pts = fit ? fit.cells.filter(c => !c.inferred).map(c => ({ x: c.px, y: c.py })) : res.pts;   // 직접 본 구멍만 (격자가 어긋나면 보충한 자리가 사진 밖까지 퍼져 가운데가 틀어짐)
    if (!res.votes || !res.votes.length || !pts.length) return 0;
    const ys = pts.map(q => q.y).sort((a, b) => a - b), yc = ys[ys.length >> 1], near = res.pitch * .6;
    for (const [y, rot, , x] of res.votes) {
      if (fit && pts.some(q => Math.abs(q.x - x) < near && Math.abs(q.y - y) < near)) continue;   // 구멍 자리에 있는 건 글자가 아님 (빛 반사로 찌그러진 구멍이 '4'처럼 보이는 경우)
      up += (rot === 0) === (y < yc) ? 1 : -1;
    }
    return Math.abs(up) >= 2 ? up : 0;   // 한 글자만으로는 정하지 않음 (구멍·기호를 숫자로 잘못 읽는 일이 있음)
  }
  function holeLook(data, w, h, p, tpl) {      // 이 사진에서 학습한 구멍 모양(tpl)과 한 자리를 비교하는 도구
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
    const R = Math.max(2, Math.round(p * .25)), st = Math.max(1, Math.round(p / 12));
    let minCon = 4;
    const find = (x, y) => {                   // 자리 근처(1/4칸)에서 구멍 모양과 가장 닮은 곳. 충분히 닮았으면 그 자리, 아니면 null
      if (x < 0 || y < 0 || x >= w || y >= h) return null;
      let best = null;
      for (let dy = -R; dy <= R; dy += st) for (let dx = -R; dx <= R; dx += st) { const s = look(x + dx, y + dy); if (!best || s.ncc > best.ncc) best = { ...s, dx, dy }; }
      return best.ncc >= .62 && best.con >= minCon ? best : null;   // 빛 반사로 흐려도 모양이 같으면 구멍
    };
    const learn = cells => {                   // 어두운 정도 기준: 직접 본 구멍들의 중앙값의 30%
      const det = cells.filter(c => !c.inferred), step = Math.max(1, Math.ceil(det.length / 200));
      const cons = []; for (let i = 0; i < det.length; i += step) cons.push(look(det[i].px, det[i].py).con);
      cons.sort((a, b) => a - b); minCon = Math.max(4, (cons[cons.length >> 1] || 0) * .3);
    };
    return { find, learn };
  }
  function recheck(data, w, h, fit, p, tpl) {   // 격자로 보충한 자리를 다시 봄: 이 사진에서 학습한 구멍 모양과 닮았으면 '직접 인식'으로 올림
    const H = holeLook(data, w, h, p, tpl); H.learn(fit.cells);
    let ok = 0;
    for (const c of fit.cells) {
      if (!c.inferred) continue;
      const b = H.find(c.px, c.py);
      if (b) { c.px += b.dx; c.py += b.dy; c.inferred = false; c.rechecked = true; ok++; }
    }
    fit.detected += ok; fit.inferred -= ok; fit.rechecked = ok;
  }
  function edgeShift(data, w, h, fit, p, tpl) {   // 보드 한쪽 끝 열들이 흐려(빛 반사·비스듬함) 통째로 안 잡히면 열 번호가 6칸(전원줄 묶음 하나) 밀려도 전원줄 무늬로는 모름
    // → 격자를 보드 끝 너머로 6칸 늘려 그 자리에 흐린 구멍이 줄줄이 보이면 그쪽으로 6칸 옮김
    const det = fit.cells.filter(c => !c.inferred);
    if (fit.cells.length < 800 || det.length < 200) return;
    const W = Math.max(w, h) / 2, nx = v => (v - 31) / 31, ny = v => (v - 9.5) / 10;
    const Hi = fitHomography(det.map(c => [nx(c.x), ny(PHYS[c.y])]), det.map(c => [(c.px - w / 2) / W, (c.py - h / 2) / W]));
    if (!Hi) return;
    const pred = (x, y) => { const a = nx(x), b = ny(PHYS[y]), d = Hi[6] * a + Hi[7] * b + 1; return [((Hi[0] * a + Hi[1] * b + Hi[2]) / d) * W + w / 2, ((Hi[3] * a + Hi[4] * b + Hi[5]) / d) * W + h / 2]; };
    const L = holeLook(data, w, h, p, tpl); L.learn(fit.cells);
    const S = 6;
    for (const dir of [1, -1]) {               // 1: 62번 열 너머(63~68)에 구멍이 있으면 모든 열 -6, -1: 0번 열 앞(-1~-6)에 있으면 +6
      let cols = 0, all = 0;                   // 바로 옆 한 칸(k=1)은 줄 글자(A~J) 자리라 구멍처럼 보일 수 있어 뺌
      for (let k = 2; k <= S; k++) { let n = 0; for (let y = 2; y <= 11; y++) if (L.find(...pred(dir > 0 ? 62 + k : -k, y))) n++; if (n >= 2) cols++; all += n; }
      if (cols < 3 || all < 12) continue;
      const lost = det.filter(c => dir > 0 ? c.x < S : c.x > 62 - S).length;   // 옮기면 반대쪽 끝 밖으로 나가는 직접 본 구멍: 거의 없어야 함 (그쪽은 원래 보드 밖)
      if (lost > 20) continue;
      const sh = -dir * S, cells = [];
      for (const c of fit.cells) { const x = c.x + sh, g = groupOf(x, c.y); if (g) cells.push({ ...c, x, group: g }); }
      const have = new Set(cells.map(c => c.x + ',' + c.y));
      for (let y = 0; y < NROWS; y++) { const r = rowRange(y); for (let x = r.x0; x <= r.x1; x++) { const g = groupOf(x, y);
        if (!g || have.has(x + ',' + y)) continue; const [px, py] = pred(x - sh, y); cells.push({ x, y, px, py, err: 0, group: g, inferred: true }); } }
      fit.cells = cells; fit.detected = cells.filter(c => !c.inferred).length; fit.inferred = cells.length - fit.detected;
      GROUP_NAMES.forEach(g => fit.groups[g] = 0); cells.forEach(c => fit.groups[c.group]++);
      return;
    }
  }
  function labelShift(data, w, h, fit) {       // 보드에 인쇄된 열 숫자(5, 10, 15 …)로 열 번호가 통째로 밀렸는지 확인해 바로잡음
    // 숫자 '위치'는 늘 열 번호를 5로 나눈 나머지 ≈0.6 자리에 찍힘 → 나머지가 어긋나면 그만큼 옮김.
    // 5칸 단위 밀림은 위쪽 숫자 줄의 글자(십의 자리 · 0/5)가 가장 많이 맞는 쪽으로 정함 (숫자 하나하나는 잘못 읽을 때가 많아 다수결)
    const L = []; labelVote(fit, data, w, h, L); if (L.length < 10) return;
    let sc = 0, ss = 0; for (const d of L) { const a = 2 * Math.PI * d[3] / 5; sc += Math.cos(a); ss += Math.sin(a); }
    if (Math.hypot(sc, ss) / L.length < .9) return;            // 위치가 고르지 않으면(글자가 아닌 것이 섞임) 건드리지 않음
    const ph = ((Math.atan2(ss, sc) * 5 / 2 / Math.PI) % 5 + 5) % 5, d0 = ((Math.round(.62 - ph) + 2) % 5 + 5) % 5 - 2;
    if (!d0) return;
    const hit = d => { let n = 0; for (const [ch, rot, upper, pos] of L) { if (!upper || rot !== 0) continue;
      const p = pos + d, sl = Math.round((p - .6) / 5), v = 5 * sl, left = p - .6 - 5 * sl < 0; if (v < 5 || v > 60) continue;
      if (ch === (v < 10 ? '5' : left ? String(v / 10 | 0) : String(v % 10))) n++; } return n; };
    const cand = [-3, -2, -1, 0, 1, 2, 3].map(j => d0 + 5 * j).map(d => [d, hit(d)]).sort((a, b) => b[1] - a[1]);
    if (!(cand[0][1] >= 3 && cand[0][1] > cand[1][1])) return;   // 글자로 확인되지 않으면 옮기지 않음 (나머지만으로는 잘못 옮길 수 있음)
    const sh = cand[0][0], det = fit.cells.filter(c => !c.inferred);
    if (Math.abs(sh) < 5) return;                               // 1~2칸 어긋남은 전원줄 무늬 보정이 맡음. 여기서는 보드 일부만 찍혀 크게 밀린 경우만
    const W = Math.max(w, h) / 2, nx = v => (v - 31) / 31, ny = v => (v - 9.5) / 10;
    const Hi = fitHomography(det.map(c => [nx(c.x + sh), ny(PHYS[c.y])]), det.map(c => [(c.px - w / 2) / W, (c.py - h / 2) / W])); if (!Hi) return;
    const pred = (x, y) => { const a = nx(x), b = ny(PHYS[y]), d = Hi[6] * a + Hi[7] * b + 1; return [((Hi[0] * a + Hi[1] * b + Hi[2]) / d) * W + w / 2, ((Hi[3] * a + Hi[4] * b + Hi[5]) / d) * W + h / 2]; };
    const cells = []; for (const c of fit.cells) { const x = c.x + sh, g = groupOf(x, c.y); if (g) cells.push({ ...c, x, group: g }); }
    const have = new Set(cells.map(c => c.x + ',' + c.y));     // 옮겨서 빈 보드 끝자리는 원근 모델로 다시 채움 (edgeShift 와 같은 방식)
    for (let y = 0; y < NROWS; y++) { const r = rowRange(y); for (let x = r.x0; x <= r.x1; x++) { const g = groupOf(x, y);
      if (!g || have.has(x + ',' + y)) continue; const [px, py] = pred(x, y); cells.push({ x, y, px, py, err: 0, group: g, inferred: true }); } }
    fit.cells = cells; fit.detected = cells.filter(c => !c.inferred).length; fit.inferred = cells.length - fit.detected;
    GROUP_NAMES.forEach(g => fit.groups[g] = 0); cells.forEach(c => fit.groups[c.group]++);
  }
  function flip180(fit) {
    fit.cells.forEach(c => { c.x = 62 - c.x; c.y = NROWS - 1 - c.y; c.group = groupOf(c.x, c.y); });
    GROUP_NAMES.forEach(g => fit.groups[g] = 0); fit.cells.forEach(c => fit.groups[c.group]++);
  }
  function stripeVote(fit, data, w, strict = false) {          // 전원줄 두 줄 바깥쪽 색 줄: 바로 놓인 보드는 위(y 큰 쪽)가 파랑, 아래가 빨강. +1 = 바로, -1 = 거꾸로
    const at = new Map(fit.cells.map(c => [c.x + ',' + c.y, c])), h = data.length / 4 / w;
    const col = (x, y) => { let b = 0, n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) { const X = Math.round(x) + dx, Y = Math.round(y) + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const i = (Y * w + X) * 4; b += data[i + 2] - data[i]; n++; } return n ? b / n : 0; };
    let up = 0, dn = 0;
    const sides = [0,0];
    for (const [hi, lo] of [[13, 12], [1, 0]]) for (let x = 2; x <= 60; x++) {
      const a = at.get(x + ',' + hi), b = at.get(x + ',' + lo); if (!a || !b) continue;
      const vx = a.px - b.px, vy = a.py - b.py;
      const first = col(a.px + vx*.9, a.py + vy*.9), second = col(b.px - vx*.9, b.py - vy*.9);
      if (strict && !(Math.abs(first)>22 && Math.abs(second)>22 && first*second<0)) continue;
      const d = first-second;
      if (strict) sides[hi===13 ? 0 : 1] += Math.sign(d);
      if (d > 25) up++; else if (d < -25) dn++;
    }
    if (strict && (sides[0]*sides[1]<=0 || Math.min(...sides.map(Math.abs))<22)) return 0;
    return up + dn < 20 ? 0 : (up - dn) / (up + dn);
  }
  function analyzeImage(data, w, h, prefer, lab) {  // 한 장 분석: 구멍 후보 → 격자 맞춤 → 보충 자리 재확인
    let res = detect(data, w, h, SENS, SHAPE, DIGIT_OFF);
    for (const k of [.65, .45]) {               // 구멍이 적게 잡히면(흐리거나 작은 사진: 구멍 대비가 약함) 기준을 낮춰 다시 찾고, 확실히 많이 찾을 때만 씀
      const few = res.seeds < 150;               // 확실한 구멍(씨앗)이 적으면 간격을 잘못 잡았을 수 있음 (비스듬히 찍어 구멍이 납작한 사진)
      if (res.pts.length >= 300 && !few) break;
      const r2 = detect(data, w, h, SENS * k, SHAPE, DIGIT_OFF);
      if (r2.pts.length > Math.max(20, res.pts.length * 1.2) || (few && r2.seeds > res.seeds * 2 && r2.pts.length > res.pts.length * .8)) res = r2;
    }
    // 격자 위치는 '구멍 배열이 가장 잘 맞는 방향'으로, 이름(위/아래)은 '숫자가 선 방향'으로 정함.
    // 830핀 보드는 180° 돌려도 모양이 같아서, 둘이 다르면 이름만 180° 바꾸면 됨 (A0 ↔ J62)
    const fill = FILL_MISSING, q = f => f ? f.detected - 2 * f.dropped : -1e9;
    const lay = pf => {                        // 평소 방식과 다른 시작점 방식으로 모두 맞춰 보고, 확실히 나은 쪽을 씀
      // (보드 일부만 찍혀 줄마다 첫 구멍이 다른 열인 사진, 비스듬히 찍어 몇 줄만 끝 구멍들이 흐려 그 줄들의 열 번호가 통째로 밀리는 사진)
      let best = fitLayout(res.pts, res.pitch, w, h, fill, pf);
      for (const mode of [true, 'chain']) { const b = fitLayout(res.pts, res.pitch, w, h, fill, pf, mode); if (q(b) > q(best) + res.pts.length * .05) best = b; }
      return best;
    };
    let f0 = lay(0), f2 = lay(2);
    const bestCount = Math.max(f0?.detected || 0, f2?.detected || 0);
    if (bestCount < res.pts.length * .85) {
      const rail = railLayout(res.pts, res.pitch, fill);
      if (rail && rail.detected > bestCount + Math.max(20, res.pts.length * .06)) f0 = f2 = rail;
    }
    const geo = q(f2) > q(f0) ? f2 : f0, clear = Math.abs(q(f2) - q(f0)) > Math.max(15, geo ? geo.cells.length * .02 : 0);
    let up = prefer;
    if (up == null) { const lv = labelVote(geo, data, w, h); lab = Math.abs(lv) >= .25; up = Math.abs(lv) >= .25 ? Math.sign(lv) * Math.round(1 + lv * lv * 10) : orient(res, geo); }   // 펴서 읽은 숫자 방향이 뚜렷하면 그것을, 아니면 예전 투표 (+ = 바로 찍은 사진)
    const pf = up < 0 ? 2 : 0;
    const xs = geo ? geo.cells.filter(c => !c.inferred).map(c => c.x) : [], part = xs.length && Math.max(...xs) - Math.min(...xs) < 45;
    // 보드 일부만 찍힌 사진은 180° 돌려도 구멍 배열이 똑같이 맞아서, 배열로는 방향을 못 정함 → 글자 방향을 따르고 글자도 모르면 바로 세워 찍은 것으로 봄
    let fit = clear && !part ? geo : (pf === 2 ? f2 : f0) || geo;
    if (fit && up !== 0 && (fit.k - pf + 4) % 4 === 2) {
      fit.cells.forEach(c => { c.x = 62 - c.x; c.y = NROWS - 1 - c.y; c.group = groupOf(c.x, c.y); });
      GROUP_NAMES.forEach(g => fit.groups[g] = 0); fit.cells.forEach(c => fit.groups[c.group]++);
    }
    // 글자가 흐릴 때는 양쪽 모두에서 파랑/빨강 쌍이 반복되는 경우에만 방향을 정한다.
    if (fit && (lab || !up)) {
      const vote = stripeVote(fit,data,w,!lab);
      if (vote < (lab ? -.4 : -.85)) flip180(fit);
      if (!lab && Math.abs(vote) > .85) fit.stripeOrientation = true;
    }
    if (fit) labelShift(data, w, h, fit);
    if (fit && res.tpl) { edgeShift(data, w, h, fit, res.pitch, res.tpl); recheck(data, w, h, fit, res.pitch, res.tpl); }
    return { res, fit, up, lab, scale: 1 };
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
    const { x0, y0, scale, w, h } = R, B = analyzeImage(data, w, h, A.up, A.lab);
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
  function photoCore(first, hi, gridOnly) {                       // 어두운 사진이면 밝힌 복사본으로 인식하고, 끝나면 원래 사진으로 되돌림
    const t = performance.now(), F = first || photoFirst(), shown = imgData;
    if (F.lit) imgData = { data: F.lit }; relit = !!F.lit;
    try { const out = findParts(F, hi, gridOnly); out.ms = performance.now() - t; return out; } finally { imgData = shown; relit = false; }
  }
  // 잘린 커넥터를 양 끝 열에서 찾는다. 화면의 좌우 대신 실제 구멍 줄을 따라 사진 경계까지 검사한다.
  function addClippedWires(cells, p, wires) {
    if (cells.length < 830 || !(p >= 5)) return;
    const w = cv.width, h = cv.height, data = imgData.data;
    const at = new Map(cells.map(c => [63*c.y+c.x, c]));
    const taken = new Set(wires.flatMap(w => w.plugs).filter(Boolean));
    const band = (x, y) => {
      const pin = at.get(63*y+x), inner = at.get(63*y+(x ? 60 : 2));
      if (!pin || !inner || pin.px < 0 || pin.py < 0 || pin.px >= w || pin.py >= h) return null;
      const dx = pin.px - inner.px, dy = pin.py - inner.py, L = Math.hypot(dx,dy);
      if (!(L > p && L < 3*p)) return null;
      const ux = dx/L, uy = dy/L;
      const edge = (a, u, n) => Math.abs(u) < 1e-6 ? Infinity : ((u > 0 ? n-1 : 0) - a)/u;
      const len = Math.min(edge(pin.px,ux,w), edge(pin.py,uy,h));
      if (len < 1.15*p || len > 4.6*p) return null;
      const px = new Set(), values = [], radius = Math.max(1,Math.round(p*.13));
      for (let t = .36*p; t <= len; t++) {
        let sum = 0, count = 0;
        for (let a = -radius; a <= radius; a++) {
          const X = Math.round(pin.px + t*ux - a*uy), Y = Math.round(pin.py + t*uy + a*ux);
          if (X < 0 || X >= w || Y < 0 || Y >= h) continue;
          const q = Y*w+X, k = q*4;
          px.add(q); sum += .299*data[k]+.587*data[k+1]+.114*data[k+2]; count++;
        }
        if (count) values.push(sum/count);
      }
      if (values.length < 4) return null;
      return {pin, values, px: [...px], mean: values.reduce((a,b)=>a+b,0)/values.length};
    };
    for (const x of [0,62]) {
      const bands = Array.from({length:10}, (_,i) => band(x,i+2));
      bands.forEach((b,i) => {
        if (!b || taken.has(b.pin)) return;
        const neighbors = [i-1,i+1].filter(j => Math.floor(i/5) === Math.floor(j/5)).map(j=>bands[j]).filter(Boolean);
        if (!neighbors.length) return;
        const bg = Math.min(...neighbors.map(t=>t.mean));
        // 짧은 글자·구멍·그림자와 구별하고 이미 찾은 선이 끝까지 이어진 경우를 제외.
        if (bg < 40 || b.mean >= .65*bg || b.values.filter(v=>v < .73*bg).length < b.values.length*.65) return;
        if (wires.some(wv => wv.plugs.some(t => t && t.y === b.pin.y && Math.abs(t.x-x)<5))) return;
        if (wireId && b.px.some(q=>wireId[q]>=0)) return;
        if (!wireId) wireId = new Int16Array(w*h).fill(-1);
        for (const q of b.px) wireId[q] = wires.length;
        const c = b.pin, mid = b.px[b.px.length>>1];
        wires.push({kind:'external', plugs:[c], plug:c, px:b.px, heads:[], cut:true,
          outline:new Int32Array(0), lx:mid%w, ly:Math.floor(mid/w), role:null});
        taken.add(c);
      });
    }
  }

  // 정밀 추적이 실패한 경우에도 사진 밖이나 이미 사용된 구멍으로 다리를 배정하지 않는다.
  function checkPartPins(cells, wires, resistor, led) {
    const key = c => c.y*63+c.x, occupied = new Set(wires.flatMap(w=>w.plugs).filter(Boolean).map(key));
    const valid = new Map(cells.map(c=>[key(c),c]));
    for (const part of [resistor,led]) {
      if (!part) continue;
      part.legs = part.legs.map(pin=>{
        const c = pin && valid.get(key(pin));
        if (!c || occupied.has(key(c)) || !(c.px>=0 && c.py>=0 && c.px<cv.width && c.py<cv.height)) {
          part.unsure = true; return null;
        }
        occupied.add(key(c));
        return c;
      });
    }
  }

  function findParts(F, hi, gridOnly) {                           // 사진 한 장 인식 (화면과 무관한 계산만): cv 크기, imgData, srcImg 를 읽어 구멍·점퍼선·저항·LED를 찾음
    let A = F.A, big = F.R && (hi || hiCrop(srcImg, F.R));
    if (big && F.lit) big = relight(big, F.R.w, F.R.h) || big;
    const B = hiResPass(A, F.R, big);
    const seen = f => f.detected - (f.rechecked || 0);   // 재확인으로 올린 것 빼고, 처음부터 직접 본 구멍 수
    if (B && B.fit && (!A.fit || B.fit.cells.length >= A.fit.cells.length * .98 && seen(B.fit) > seen(A.fit))) A = B;   // 더 많이 직접 본 쪽을 씀
    const res = A.res, fit = A.fit, cells = fit ? fit.cells : [];
    if (gridOnly) return { fit, pitch: res.pitch };
    let resistor = null, led = null, wires = [];
    wireId = null;
    if (fit) fit.covered = markCovered(cells, res.pitch);
    if (cells.length) {
      resistor = findResistor(cells, res.pitch);
      wires = findWires(cells, res.pitch, resistor && resistor.bbox, resistor);
      const bare = findBareWires(cells, res.pitch, wires, resistor && resistor.bbox);   // wires 를 바로잡을 수 있어 먼저 실행
      wires = wires.concat(bare);
      {   // 사진 끝을 따라 납작하게 붙은 어두운 띠(보드 밖 그림자·반사로 어두워진 테두리)는 선이 아님: 한쪽 끝에만 닿고, 끝을 따라 긴 길이가 깊이의 3배 넘고 깊이가 2.2칸 이하
        const W = cv.width, H = cv.height, P = res.pitch;
        const keepE = wires.map(wv => {
          if (wv.kind !== 'external' || !wv.outline || !wv.outline.length) return true;
          let x0 = W, x1 = 0, y0 = H, y1 = 0; for (const q of wv.outline) { const x = q % W, y = (q / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
          const e = [x0 <= 1, x1 >= W - 2, y0 <= 1, y1 >= H - 2]; if (e.filter(Boolean).length !== 1) return true;
          const depth = e[0] || e[1] ? x1 - x0 : y1 - y0, along = e[0] || e[1] ? y1 - y0 : x1 - x0;
          return !(depth <= 2.2 * P && along >= 3 * depth);
        });
        if (keepE.includes(false)) {
          let k = 0; const nx = keepE.map(v => v ? k++ : -1);
          if (wireId) for (let q = 0; q < wireId.length; q++) if (wireId[q] >= 0) wireId[q] = nx[wireId[q]];
          wires = wires.filter((_, i) => keepE[i]);
        }
      }
      addClippedWires(cells, res.pitch, wires);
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
        // 저항 다리를 먼저 정함: LED 는 렌즈 자리만 막고 다리는 아직 모르는 걸로 넘김 (LED 가 멀리 있는 저항 다리 구멍을 제 다리로 먼저 가져가면 저항이 그 구멍을 못 씀)
        const legs2 = traceResistor(cells, res.pitch, wires, resistor, led && { ...led, legs: [null, null] });
        if (legs2) {
          resistor.legs = legs2;
          if (led) {                            // 저항 다리가 지나간 자리는 LED 다리 흔적으로 착각하기 쉬움: 저항 몸통과 다리를 빼고 LED 다리를 다시 찾음
            const led2 = findLed(cells, res.pitch, wires, resistor.px.concat(resistor.path), legs2); if (led2) led = led2;
            if (led.legs.some(l => l && legs2.includes(l))) { led.legs = led.legs.map(l => l && legs2.includes(l) ? null : l); led.unsure = true; }   // 저항 다리 구멍은 LED 다리일 수 없음
          }
        }
        else {                                   // 새 방식으로 못 찾으면 예전 결과를 쓰되, 말이 안 되는 것(같은 구멍, 몸통에서 너무 먼 곳)은 버림
          const [a, b] = resistor.legs, far = t => t && Math.hypot(t.px - resistor.body[0], t.py - resistor.body[1]) > 9 * res.pitch;
          if (a === b || far(a) || far(b)) resistor.legs = [null, null];
        }
      }
    }
    checkPartPins(cells, wires, resistor, led);
    return { pts: res.pts, pitch: res.pitch, digits: res.digits || 0, scale: A.scale, fit, resistor, wires, wireId, led };
  }
  /*ANALYSIS-END*/
});
