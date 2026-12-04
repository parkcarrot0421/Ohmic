part(() => {
  /* ---------- 점퍼선 편집: 모양 계산과 그리기 ----------
     선의 상태 s = { e: [끝마다 { dx, dy, ang, tx, ty }], bx, by }
       dx·dy 꽂힌 자리가 옮겨진 거리, ang 각도, tx·ty 기울기(왼쪽·오른쪽 / 뒤·앞), bx 휘어짐 왼쪽·오른쪽, by 휘는 자리 뒤·앞 */
  const WR_REAL = 5.4;                              // 머리의 실제 길이 (구멍 간격 단위). 사진에 짧게 보일수록 똑바로 선 것
  const wrEnd = () => ({ dx: 0, dy: 0, ang: 0, tx: 0, ty: 0 }), wrZero = rig => ({ e: rig.ends.map(wrEnd), bx: 0, by: 0 });
  const wrSame = s => !s.bx && !s.by && s.e.every(e => !e.dx && !e.dy && !e.ang && !e.tx && !e.ty);
  function wrPose(rig, s, p) {
    const N = rig.c.length, two = rig.ends.length > 1, at = k => [rig.ends[k].p[0] + s.e[k].dx, rig.ends[k].p[1] + s.e[k].dy], dir = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
    const spin = two ? dir(at(0), at(1)) - dir(rig.ends[0].p, rig.ends[1].p) : 0, cs = Math.cos(spin), sn = Math.sin(spin), P0 = rig.ends[0].p, Q0 = two ? at(0) : P0;   // 양 끝이 꽂힌 선은 두 구멍을 잇는 방향을 따라 통째로 돌아감
    const c0 = two ? rig.c.map(q => [Q0[0] + (q[0] - P0[0]) * cs - (q[1] - P0[1]) * sn, Q0[1] + (q[0] - P0[0]) * sn + (q[1] - P0[1]) * cs]) : rig.c;
    const ends = rig.ends.map((E, k) => {
      const st = s.e[k], P = [E.p[0] + st.dx, E.p[1] + st.dy]; let ax = E.j[0] - E.p[0], ay = E.j[1] - E.p[1]; const bare = !E.head || Math.hypot(ax, ay) < p * .5;
      if (bare) { const q = k ? rig.c[N - 6] : rig.c[5]; const l = Math.hypot(q[0] - E.p[0], q[1] - E.p[1]) || 1; ax = (q[0] - E.p[0]) / l * p * 3; ay = (q[1] - E.p[1]) / l * p * 3; }
      const l0 = Math.hypot(ax, ay), R = WR_REAL * p, r = st.ang * Math.PI / 180 + spin, e0 = [ax / l0, ay / l0], d = [e0[0] * Math.cos(r) - e0[1] * Math.sin(r), e0[0] * Math.sin(r) + e0[1] * Math.cos(r)];
      const b = Math.min(.92, l0 / R), tx = st.tx / 100, ty = st.ty / 100, al = Math.min(.94, Math.max(Math.min(b, .42), b + tx * d[0] + ty * d[1])), room = Math.sqrt(Math.max(0, .95 * .95 - al * al)), ac = Math.min(room, Math.max(-room, -tx * d[1] + ty * d[0]));   // 기울기: 머리가 뒤집히거나 납작해지기 전까지만
      const v = [(d[0] * al - d[1] * ac) * R, (d[1] * al + d[0] * ac) * R], l = Math.hypot(...v), e = [v[0] / l, v[1] / l], f = l / l0;
      const map = (x, y) => { const X = x - E.p[0], Y = y - E.p[1], u = (X * e0[0] + Y * e0[1]) * f, q = -X * e0[1] + Y * e0[0]; return [P[0] + e[0] * u - e[1] * q, P[1] + e[1] * u + e[0] * q]; };
      let rot = Math.atan2(e[1], e[0]) - Math.atan2(e0[1], e0[0]); rot = Math.atan2(Math.sin(rot), Math.cos(rot));
      return { P, e, map, rot, J: bare ? P : map(...E.j), j: bare ? E.p : E.j, bare };
    });
    const D = ends.map((q, k) => { const o = two ? c0[k ? N - 1 : 0] : q.j; return [q.J[0] - o[0], q.J[1] - o[1]]; }), tan = (i, k) => [(c0[i + k][0] - c0[i][0]) / k * (N - 1), (c0[i + k][1] - c0[i][1]) / k * (N - 1)], turnOf = k => Math.atan2(Math.sin(ends[k].rot - spin), Math.cos(ends[k].rot - spin));
    const far = ends[1] ? ends[1].J : rig.c[N - 1], room = Math.hypot(far[0] - ends[0].J[0], far[1] - ends[0].J[1]);
    const turn = (t, r) => { const l = Math.hypot(...t) || 1, k = 1 + (Math.max(l, room, 9 * p) / l - 1) * Math.min(1, Math.abs(r) / 1.4) - (ends[1] && room < l ? 1 - Math.max(.3, room / l) : 0), x = t[0] * k, y = t[1] * k; return [x * Math.cos(r) - y * Math.sin(r) - t[0], x * Math.sin(r) + y * Math.cos(r) - t[1]]; }, d0 = turn(tan(0, 4), turnOf(0)), d1 = two ? turn(tan(N - 5, 4), turnOf(1)) : [0, 0];
    const base = c0.map((q, i) => { const u = i / (N - 1), g = u * u * u * (u * (6 * u - 15) + 10), h0 = u * (1 - u) * (1 - u), h1 = -u * u * (1 - u), e1 = D[1] || [0, 0]; return [0, 1].map(k => q[k] + D[0][k] * (1 - g) + e1[k] * g + d0[k] * h0 + d1[k] * h1); });
    const A = base[0], Z = base[N - 1], cl = Math.hypot(Z[0] - A[0], Z[1] - A[1]) || 1, nx = -(Z[1] - A[1]) / cl, ny = (Z[0] - A[0]) / cl;
    const bend = (bx, by, wide = 0) => base.map((q, i) => { const u = i / (N - 1), s1 = Math.sin(Math.PI * u) ** 2, b2 = 1.6 * s1 * Math.cos(Math.PI * u), k = p * .06 * (bx * s1 + by * b2), t = -p * .06 * wide * b2; return [q[0] + nx * k + ny * t, q[1] + ny * k - nx * t]; });
    let C = bend(s.bx, s.by);
    if (ends[1]) {                                  // 양 끝이 꽂힌 선: 가까워지면 남는 길이만큼 휘어 길이를 지킴
      const want = Math.min(rig.len, wlLen(rig.c)) * .97;
      if (wlLen(C) < want) { let mid = 0; for (const q of c0) mid += (q[0] - c0[0][0]) * nx + (q[1] - c0[0][1]) * ny; const sg = Math.sign(s.bx || mid) || 1; let lo = 0, hi = 400; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (wlLen(bend(s.bx + sg * m, s.by, m * .75)) < want) lo = m; else hi = m; } C = bend(s.bx + sg * hi, s.by, hi * .75); }
    }
    if (!wrSame(s)) C = wrRound(wlEven(C, N), p * 1.25, ends);
    return { C, ends, n: [nx, ny] };
  }
  function wrRound(C, R, ends) {                    // 급하게 꺾인 곳을 둥글게 (양 끝과 끝의 방향은 그대로)
    const n = C.length, step = wlLen(C) / (n - 1), k = Math.min(8, Math.max(2, Math.round(R * .7 / (step || 1)))), lim = 2 * Math.sin(Math.min(1.5, k * step / R) / 2);   // 이 각도보다 더 꺾이면 안 됨
    C = C.map(q => q.slice());
    for (let it = 0; it < 60; it++) {
      let bad = false; const nx = C.map(q => q.slice());
      for (let i = 2; i < n - 2; i++) {
        const a = C[Math.max(0, i - k)], b = C[Math.min(n - 1, i + k)], q = C[i]; let ux = q[0] - a[0], uy = q[1] - a[1], vx = b[0] - q[0], vy = b[1] - q[1]; const l1 = Math.hypot(ux, uy) || 1, l2 = Math.hypot(vx, vy) || 1; ux /= l1; uy /= l1; vx /= l2; vy /= l2;
        if (Math.hypot(vx - ux, vy - uy) <= lim) continue; bad = true;
        for (let j = -k; j <= k; j++) { const m = i + j; if (m < 2 || m > n - 3) continue; const f = .18 * (1 - Math.abs(j) / (k + 1)); nx[m][0] += f * ((a[0] + b[0]) / 2 - q[0]) * .5; nx[m][1] += f * ((a[1] + b[1]) / 2 - q[1]) * .5; }
      }
      C = nx; if (!bad) break;
    }
    return wlEven(wlSmooth(C, 1.2).map((q, i) => (i === 0 || i === n - 1 ? C[i] : q)), n);
  }
  function wrRibbon(C, R, back, fwd) {              // 중심선 → 띠 [왼쪽 점, 오른쪽 점, 길이 비율]
    const n = C.length, pts = C.map((q, i) => [q[0], q[1], i / (n - 1)]), ext = (a, b, d, u) => { const l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [a[0] + (a[0] - b[0]) / l * d, a[1] + (a[1] - b[1]) / l * d, u]; };
    if (back) pts.unshift(ext(C[0], C[2], back, 0)); if (fwd) pts.push(ext(C[n - 1], C[n - 3], fwd, 1));
    return pts.map((q, i) => { const f = pts[Math.max(0, i - 1)], g = pts[Math.min(pts.length - 1, i + 1)], x = g[0] - f[0], y = g[1] - f[1], l = Math.hypot(x, y) || 1; return [q[0] + y / l * R, q[1] - x / l * R, q[0] - y / l * R, q[1] + x / l * R, q[2]]; });
  }
  /* 삼각형 하나를 그림. put(픽셀 번호, 그림 x, 그림 y) */
  function wrTri(v, clip, w, put) {
    const [x0, y0, u0, t0, x1, y1, u1, t1, x2, y2, u2, t2] = v, det = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (Math.abs(det) < 1e-6) return;
    const ax = Math.max(clip[0], Math.ceil(Math.min(x0, x1, x2))), bx = Math.min(clip[2], Math.floor(Math.max(x0, x1, x2))), ay = Math.max(clip[1], Math.ceil(Math.min(y0, y1, y2))), by = Math.min(clip[3], Math.floor(Math.max(y0, y1, y2))), k = 1 / det;
    for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) {
      const b = ((x - x0) * (y2 - y0) - (x2 - x0) * (y - y0)) * k, c = ((x1 - x0) * (y - y0) - (x - x0) * (y1 - y0)) * k, a = 1 - b - c; if (a < -1e-6 || b < -1e-6 || c < -1e-6) continue;
      put(y * w + x, a * u0 + b * u1 + c * u2, a * t0 + b * t1 + c * t2);
    }
  }
  const wrMesh = (rb, W, H, fn) => { for (let i = 1; i < rb.length; i++) { const a = rb[i - 1], b = rb[i], ua = a[4] * (W - 1), ub = b[4] * (W - 1), e = H - 1; fn([a[0], a[1], ua, 0, b[0], b[1], ub, 0, b[2], b[3], ub, e]); fn([a[0], a[1], ua, 0, b[2], b[3], ub, e, a[2], a[3], ua, e]); } };
  const wrQuad = (h, map, fn) => { const W = h.w - 1, H = h.h - 1, q = [map(h.x, h.y), map(h.x + W, h.y), map(h.x + W, h.y + H), map(h.x, h.y + H)]; fn([...q[0], 0, 0, ...q[1], W, 0, ...q[2], W, H]); fn([...q[0], 0, 0, ...q[2], W, H, ...q[3], 0, H]); };
  function wrBox(rig, pose, p) {                    // 선과 그림자가 닿는 네모
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const add = (x, y, m) => { x0 = Math.min(x0, x - m); y0 = Math.min(y0, y - m); x1 = Math.max(x1, x + m); y1 = Math.max(y1, y + m); };
    pose.C.forEach(q => add(q[0], q[1], rig.R2 + (rig.out ? p * 4 : 2)));
    rig.ends.forEach((E, k) => { if (E.head) [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([a, b]) => add(...pose.ends[k].map(E.head.x + a * E.head.w, E.head.y + b * E.head.h), 2)); });
    return [x0, y0, x1, y1];
  }
  /* 사진(base)에서 moved 선들을 지우고 새 모양으로 그림. box 안만 다시 그림 */
  function wrPaint(out, base, w, h, list, p, box, shade) {
    const c = box ? [Math.max(0, Math.floor(box[0])), Math.max(0, Math.floor(box[1])), Math.min(w - 1, Math.ceil(box[2])), Math.min(h - 1, Math.ceil(box[3]))] : [0, 0, w - 1, h - 1]; if (c[2] < c[0] || c[3] < c[1]) return null;
    for (let y = c[1]; y <= c[3]; y++) { const a = (y * w + c[0]) * 4; out.set(base.subarray(a, a + (c[2] - c[0] + 1) * 4), a); shade.fill(0, y * w + c[0], y * w + c[2] + 1); }
    for (const { L } of list) { const [bx, by, bw, bh] = L.box; for (let y = Math.max(by, c[1]); y <= Math.min(by + bh - 1, c[3]); y++) for (let x = Math.max(bx, c[0]); x <= Math.min(bx + bw - 1, c[2]); x++) { const i = ((y - by) * bw + x - bx) * 4; if (!L.patch[i + 3]) continue; const o = (y * w + x) * 4; out[o] = L.patch[i]; out[o + 1] = L.patch[i + 1]; out[o + 2] = L.patch[i + 2]; } }
    const lin = (d, W, H, u, v) => { u = Math.min(W - 1.001, Math.max(0, u)); v = Math.min(H - 1.001, Math.max(0, v)); const x = u | 0, y = v | 0, a = u - x, b = v - y, i = y * W + x; return (d[i] * (1 - a) + d[i + 1] * a) * (1 - b) + (d[i + W] * (1 - a) + d[i + W + 1] * a) * b; };
    const dark = t => (q, u, v) => { const s = lin(t.sh, t.w, t.h, u, v); if (s > shade[q]) shade[q] = s; };
    const over = t => (q, u, v) => {
      const W = t.w, H = t.h, d = t.pix; u = Math.min(W - 1.001, Math.max(0, u)); v = Math.min(H - 1.001, Math.max(0, v)); const x = u | 0, y = v | 0, a = u - x, b = v - y, i = (y * W + x) * 4, j = i + W * 4, k0 = (1 - a) * (1 - b), k1 = a * (1 - b), k2 = (1 - a) * b, k3 = a * b, al = (d[i + 3] * k0 + d[i + 7] * k1 + d[j + 3] * k2 + d[j + 7] * k3) / 255; if (al < .004) return;
      const o = q * 4; for (let n = 0; n < 3; n++) out[o + n] = out[o + n] * (1 - al) + d[i + n] * k0 + d[i + 4 + n] * k1 + d[j + n] * k2 + d[j + 4 + n] * k3;
    };
    for (const { L, pose } of list) { const r = L.rig; wrMesh(wrRibbon(pose.C, r.R2, 0, r.out ? p * 4 : 0), r.cabS.w, r.cabS.h, v => wrTri(v, c, w, dark(r.cabS))); r.ends.forEach((E, k) => { if (E.head) wrQuad(E.head, pose.ends[k].map, v => wrTri(v, c, w, dark({ sh: E.head.sh, w: E.head.w, h: E.head.h }))); }); }
    for (let y = c[1]; y <= c[3]; y++) for (let x = c[0]; x <= c[2]; x++) { const s = shade[y * w + x]; if (s > .004) { const o = (y * w + x) * 4; out[o] *= 1 - s; out[o + 1] *= 1 - s; out[o + 2] *= 1 - s; } }
    for (const { L, pose } of list) { const r = L.rig; wrMesh(wrRibbon(pose.C, r.R1, r.ends[0].head ? p * .35 : 0, r.out ? p * 4 : r.ends[1] && r.ends[1].head ? p * .35 : 0), r.cab.w, r.cab.h, v => wrTri(v, c, w, over(r.cab))); r.ends.forEach((E, k) => { if (E.head) wrQuad(E.head, pose.ends[k].map, v => wrTri(v, c, w, over(E.head))); }); }
    return c;
  }
  const wrShape = (rig, pose) => ({ c: pose.C.map(q => q.map(v => Math.round(v * 10) / 10)), hw: Math.round(rig.hw * 100) / 100, head: rig.ends.map((E, k) => (E.head ? E.head.hull.map(q => pose.ends[k].map(...q).map(v => Math.round(v * 10) / 10)) : null)) });   // 저장해 두면 층을 다시 나누지 않아도 선의 자리를 앎
});
