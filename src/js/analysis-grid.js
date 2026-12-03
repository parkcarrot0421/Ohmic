  /* ---------- 좌표 격자 규칙: 830핀 브레드보드 ----------
     단자 63열 x 10줄 + 전원 50핀 x 4줄 = 830개. x: 가로, y: 아래→위 (0~13)
       y 0~1   하단 전원  x = 2~6, 8~12, ... , 56~60 (5개씩 묶음, 사이 1칸 비움)
       y 2~6   아래 단자  x = 0~62
       y 7~11  위 단자    x = 0~62
       y 12~13 상단 전원  (하단 전원과 같음)                                   */
  /*ANALYSIS-BEGIN*/
  const GAPS = [2.9, 3.0, 2.9];          // 줄 묶음 사이 간격(구멍 간격 단위): 전원↔단자, 가운데 홈, 단자↔전원
  const NROWS = 14;
  const PHYS = (() => {                  // 줄마다 실제 세로 위치(구멍 간격 단위)
    const p = [0, 1]; let y = 1;
    const add = (n, gap) => { y += gap; for (let i = 0; i < n; i++) { p.push(y); y += 1; } y -= 1; };
    add(5, GAPS[0]); add(5, GAPS[1]); add(2, GAPS[2]);
    return p;
  })();
  const isRail = y => y <= 1 || y >= 12;
  const railOK = x => x >= 2 && x <= 60 && (x - 2) % 6 < 5;
  const groupOf = (x, y) => {
    if (y < 0 || y >= NROWS) return null;
    if (isRail(y)) return railOK(x) ? (y <= 1 ? '하단 전원' : '상단 전원') : null;
    return x >= 0 && x <= 62 ? (y <= 6 ? '아래 단자' : '위 단자') : null;
  };
  const rowRange = y => (y < 0 || y >= NROWS) ? null : isRail(y) ? { x0: 2, x1: 60 } : { x0: 0, x1: 62 };
  const GROUP_NAMES = ['하단 전원', '아래 단자', '위 단자', '상단 전원'];
  const nearestRow = gy => { let b = 0, bd = 1e9; for (let i = 0; i < PHYS.length; i++) { const d = Math.abs(gy - PHYS[i]); if (d < bd) { bd = d; b = i; } } return b; };

  function cluster1D(vals, tol) {                  // 1차원 값을 간격 기준으로 묶기
    const idx = vals.map((_, i) => i).sort((a, b) => vals[a] - vals[b]);
    const cl = new Int32Array(vals.length); let c = 0;
    for (let k = 0; k < idx.length; k++) {
      if (k && vals[idx[k]] - vals[idx[k - 1]] > tol) c++;
      cl[idx[k]] = c;
    }
    return { cl, n: c + 1 };
  }
  function solveLinear(A, b) {                     // 가우스 소거법
    const n = b.length;
    for (let i = 0; i < n; i++) {
      let m = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[m][i])) m = r;
      if (Math.abs(A[m][i]) < 1e-12) return null;
      [A[i], A[m]] = [A[m], A[i]]; [b[i], b[m]] = [b[m], b[i]];
      for (let r = i + 1; r < n; r++) {
        const f = A[r][i] / A[i][i];
        for (let c = i; c < n; c++) A[r][c] -= f * A[i][c];
        b[r] -= f * b[i];
      }
    }
    const x = new Array(n);
    for (let i = n - 1; i >= 0; i--) {
      let sum = b[i]; for (let c = i + 1; c < n; c++) sum -= A[i][c] * x[c];
      x[i] = sum / A[i][i];
    }
    return x;
  }
  function fitHomography(src, dst) {               // 이미지(nx,ny) → 격자(gx,gy)
    const AtA = Array.from({ length: 8 }, () => new Array(8).fill(0)), Atb = new Array(8).fill(0);
    const add = (row, rhs) => { for (let i = 0; i < 8; i++) { Atb[i] += row[i] * rhs; for (let j = 0; j < 8; j++) AtA[i][j] += row[i] * row[j]; } };
    for (let i = 0; i < src.length; i++) {
      const [x, y] = src[i], [gx, gy] = dst[i];
      add([x, y, 1, 0, 0, 0, -x * gx, -y * gx], gx);
      add([0, 0, 0, x, y, 1, -x * gy, -y * gy], gy);
    }
    return solveLinear(AtA, Atb);
  }

  // 인식된 점들을 (x, y) 격자 좌표에 맞추고, 격자 밖 점은 버리고, 빠진 자리는 (선택) 채움
  function fitLayout(pts, pitch, W, Hh, fillMissing, prefer) {
    if (pts.length < 20 || !pitch) return null;
    const median = a => { const b = [...a].sort((x, y) => x - y); return b[b.length >> 1]; };

    // ① 격자 기울기: 이웃 방향으로 대략 추정 → 줄이 가장 또렷하게 정렬되는 각도로 미세 조정
    let sc = 0, ss = 0;
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
      const dx = pts[j].x - pts[i].x, dy = pts[j].y - pts[i].y, d = Math.hypot(dx, dy);
      if (d > pitch * 0.7 && d < pitch * 1.4) { const a = Math.atan2(dy, dx); sc += Math.cos(4 * a); ss += Math.sin(4 * a); }
    }
    const th0 = Math.atan2(ss, sc) / 4, bin = pitch * 0.3;
    const sharp = th => {
      const c = Math.cos(th), s2 = Math.sin(th), hu = new Map(), hv = new Map();
      for (const p of pts) {
        const u = Math.floor((p.x * c + p.y * s2) / bin), v = Math.floor((-p.x * s2 + p.y * c) / bin);
        hu.set(u, (hu.get(u) || 0) + 1); hv.set(v, (hv.get(v) || 0) + 1);
      }
      let t = 0; for (const n of hu.values()) t += n * n; for (const n of hv.values()) t += n * n;
      return t;
    };
    let th = th0, bs = -1;
    for (let d = -4; d <= 4.001; d += 0.25) { const t = th0 + d * Math.PI / 180, v = sharp(t); if (v > bs) { bs = v; th = t; } }
    const ct = Math.cos(th), st = Math.sin(th);

    // ② 사진이 0/90/180/270° 돌아가 있을 수 있어 4방향을 모두 시도 → 규칙에 가장 잘 맞는 방향 선택
    let best = null;
    for (let k = 0; k < 4; k++) {
      const X = new Float32Array(pts.length), Y = new Float32Array(pts.length);
      pts.forEach((p, i) => {
        const a = p.x * ct + p.y * st, b = -(-p.x * st + p.y * ct);
        [X[i], Y[i]] = [[a, b], [-b, a], [-a, -b], [b, -a]][k];
      });
      const { cl, n } = cluster1D(Array.from(Y), pitch * 0.5);
      const members = Array.from({ length: n }, () => []); cl.forEach((c, i) => members[c].push(i));
      const rows = members.filter(m => m.length >= 8);            // 줄: 점이 충분한 묶음만
      if (rows.length < 3) continue;
      const rowInfo = rows.map(m => {
        const xs = m.map(i => X[i]).sort((a, b) => a - b), df = [];
        for (let i = 1; i < xs.length; i++) { const d = xs[i] - xs[i - 1]; if (d > pitch * 0.8 && d < pitch * 1.25) df.push(d); }
        return { idx: m, min: xs[0], max: xs[xs.length - 1], pr: df.length ? median(df) : pitch };
      });
      const pBar = median(rowInfo.map(r => r.pr));
      // 줄 번호를 '찾은 순서'가 아니라 실제 세로 위치로 정함: 전원줄·단자·가운데 홈 사이 간격(PHYS)에 맞춰 배정.
      // 글자 줄·점퍼선 때문에 줄 하나가 더 잡히거나 빠져도 나머지 줄 번호가 밀리지 않음. 원근 때문에 세로 간격이 다를 수 있어 배율 s 도 같이 찾음
      const yc = rows.map(m => m.reduce((a, i) => a + Y[i], 0) / m.length);
      let fy = null;
      for (let s = 0.85; s <= 1.151; s += 0.01) for (let a = 0; a < yc.length; a++) for (let j = 0; j < NROWS; j++) {
        const unit = pBar * s, y0 = yc[a] - PHYS[j] * unit, as = []; let e = 0;
        for (const v of yc) { const u = (v - y0) / unit, r = nearestRow(u), d = Math.abs(u - PHYS[r]); as.push(d < 0.35 ? r : -1); e += Math.min(d, 0.5); }
        const used = new Set(); for (const r of as) if (r >= 0) { if (used.has(r)) e += 0.5; used.add(r); }
        if (!fy || e < fy.e) fy = { e, as };
      }
      const termRows = rowInfo.filter((_, ri) => fy.as[ri] >= 2 && fy.as[ri] <= 11);
      const X0 = median((termRows.length ? termRows : rowInfo).map(r => r.min));
      {
        let score = (k === (prefer || 0) ? 40 : 0) - fy.e * 4;     // 구멍 배열만으로는 180° 뒤집힘을 구분하기 어려워, 글자(A~J, 0~60)가 선 방향으로 정한 방향을 강하게 우선
        rowInfo.forEach((r, ri) => {
          const g = fy.as[ri] >= 0 ? rowRange(fy.as[ri]) : null;
          if (!g) { score -= 20; return; }
          score -= Math.abs((r.min - X0) / pBar - g.x0) + 0.5 * Math.abs((r.max - r.min) / pBar - (g.x1 - g.x0));
        });
        if (!best || score > best.score) best = { score, k, as: fy.as, X, rowInfo, X0, pBar };
      }
    }
    if (!best) return null;

    // ③ 줄마다 초기 좌표 배정 (왼쪽 끝 구멍이 있다고 가정 → 아래에서 원근 모델로 바로잡음)
    const { X, rowInfo, as } = best;
    let grid = pts.map(() => null);
    rowInfo.forEach((r, ri) => {
      const y = as[ri], g = y >= 0 ? rowRange(y) : null; if (!g) return;
      for (const i of r.idx) { const x = g.x0 + Math.round((X[i] - r.min) / r.pr); if (groupOf(x, y)) grid[i] = [x, y]; }
    });

    // ④ 호모그래피(원근) 보정: 맞춘 뒤 오차 큰 점은 빼고 다시 맞추기를 반복
    const sc0 = Math.max(W, Hh) / 2, norm = p => [(p.x - W / 2) / sc0, (p.y - Hh / 2) / sc0];
    const tgt = g => [g[0], PHYS[g[1]]];
    const mapAll = H => pts.map(q => {
      const [nx, ny] = norm(q), den = H[6] * nx + H[7] * ny + 1;
      return [(H[0] * nx + H[1] * ny + H[2]) / den, (H[3] * nx + H[4] * ny + H[5]) / den];
    });
    let last = null;
    for (let it = 0; it < 8; it++) {
      let ids = []; grid.forEach((g, i) => { if (g) ids.push(i); });
      if (ids.length < 12) break;
      let H = fitHomography(ids.map(i => norm(pts[i])), ids.map(i => tgt(grid[i]))); if (!H) break;
      let m = mapAll(H);
      const errs = ids.map(i => Math.hypot(m[i][0] - grid[i][0], m[i][1] - PHYS[grid[i][1]]));
      const thr = Math.max(0.25, 2.5 * median(errs));
      const keep = ids.filter((_, j) => errs[j] < thr);
      if (keep.length >= 12 && keep.length < ids.length) {
        const H2 = fitHomography(keep.map(i => norm(pts[i])), keep.map(i => tgt(grid[i]))); if (H2) { H = H2; m = mapAll(H); }
      }
      // 줄 전체가 한 칸 어긋난 경우(왼쪽 끝 구멍이 가려진 줄 등)를 모델 기준으로 바로잡기
      let shifted = false;
      for (const r of rowInfo) {
        const ds = []; for (const i of r.idx) if (grid[i]) ds.push(m[i][0] - grid[i][0]);
        if (ds.length < 5) continue;
        const sft = Math.round(median(ds));
        if (sft) { shifted = true; for (const i of r.idx) if (grid[i]) { grid[i] = [grid[i][0] + sft, grid[i][1]]; if (!groupOf(grid[i][0], grid[i][1])) grid[i] = null; } }
      }
      if (shifted) continue;
      last = m;
      grid = m.map(([gx, gy]) => {
        const rx = Math.round(gx), ry = nearestRow(gy), e = Math.hypot(gx - rx, gy - PHYS[ry]);
        return e < 0.3 && groupOf(rx, ry) ? [rx, ry, e] : null;
      });
    }
    // 끝 열이 흐려서 통째로 빠지면 모든 열이 한 칸씩 밀린다. 전원줄의 '5칸마다 빈칸' 위치로 확인해 바로잡음
    if (last) {
      const put = dx => last.map(([gx, gy]) => { const rx = Math.round(gx), ry = nearestRow(gy), e = Math.hypot(gx - rx, gy - PHYS[ry]); return e < 0.3 && groupOf(rx + dx, ry) ? [rx + dx, ry, e] : null; });
      const rails = g => new Set(g.filter(q => q && isRail(q[1])).map(q => q[0] + ',' + q[1])).size, base = rails(grid);
      let bd = 0, bn = base + 11;                          // 전원줄 구멍이 확실히(12개 이상) 더 맞을 때만 옮김
      for (const dx of [-2, -1, 1, 2]) { const c = rails(put(dx)); if (c > bn) { bn = c; bd = dx; } }
      if (bd) grid = put(bd);
    }
    // ⑤ 같은 좌표에 겹친 점은 오차가 작은 쪽만 남기고, 격자 밖 점(글자 등)은 버림
    const byKey = new Map();
    grid.forEach((g, i) => {
      if (!g) return;
      const key = g[0] + ',' + g[1], old = byKey.get(key);
      if (!old || (g[2] || 0) < old.err) byKey.set(key, { x: g[0], y: g[1], px: pts[i].x, py: pts[i].y, err: g[2] || 0, group: groupOf(g[0], g[1]), inferred: false });
    });
    const cells = [...byKey.values()];
    if (cells.length < 12) return null;
    const detected = cells.length;

    // ⑥ 빠진 자리(가려졌거나 놓친 구멍): 격자 모델로 위치를 계산해 채움 (주황색으로 구분)
    let inferred = 0;
    if (fillMissing) {
      const NX = v => (v - 31) / 31, NY = v => (v - 9.5) / 10;
      const Hi = fitHomography(cells.map(c => [NX(c.x), NY(PHYS[c.y])]), cells.map(c => norm({ x: c.px, y: c.py })));
      if (Hi) {
        const pred = (x, y) => {
          const a = NX(x), b = NY(PHYS[y]), den = Hi[6] * a + Hi[7] * b + 1;
          return { x: ((Hi[0] * a + Hi[1] * b + Hi[2]) / den) * sc0 + W / 2, y: ((Hi[3] * a + Hi[4] * b + Hi[5]) / den) * sc0 + Hh / 2 };
        };
        const res = cells.map(c => { const q = pred(c.x, c.y); return Math.hypot(q.x - c.px, q.y - c.py); });
        if (median(res) < pitch * 0.15) {                         // 모델이 실제 구멍들과 잘 맞을 때만 채움
          for (let y = 0; y < NROWS; y++) { const g = rowRange(y);
            for (let x = g.x0; x <= g.x1; x++) {
              if (!groupOf(x, y) || byKey.has(x + ',' + y)) continue;
              const q = pred(x, y); cells.push({ x, y, px: q.x, py: q.y, err: 0, group: groupOf(x, y), inferred: true }); inferred++;
            } }
        }
      }
    }
    const groups = {}; GROUP_NAMES.forEach(g => groups[g] = 0); cells.forEach(c => groups[c.group]++);
    return { cells, detected, inferred, dropped: pts.length - detected, groups, k: best.k };
  }

