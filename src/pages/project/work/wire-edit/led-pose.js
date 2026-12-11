part(() => {
  /* ---------- 편집: LED 그리기 ----------
     사진은 위에서 찍혀, 세워진 물건은 사진 가운데에서 멀수록 바깥으로 조금 기울어 보임.
       · 렌즈: 사진에서 오린 그림을 늘이거나 비틀지 않고 그대로 옮겨, 놓인 자리에 맞게 조금만 돌림 (가장자리에서 LED_LEAN 도).
               사진 가운데를 넘어가면 좌우를 뒤집은 그림으로 바꿈 (두 그림을 겹치지 않아 흐려지지 않음)
       · 다리: 사진에서 오린 다리를 휜 모양 그대로 새 구멍까지 늘이고 돌림
     R로 돌려도 렌즈는 둥글어서 모습이 그대로이고 다리 방향만 바뀜 */
  const LED_LEAN = 6 * Math.PI / 180;               // 사진 가장자리에서 기우는 각도
  function ledPose(L, A, B, p, W) {                 // A, B: 두 다리가 꽂힌 자리(사진 좌표)
    const [a0p, b0p] = L.legs, base0 = L.base0 || [(a0p[0] + b0p[0]) / 2, (a0p[1] + b0p[1]) / 2], base = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], cx = W / 2;
    const lean = x => LED_LEAN * Math.max(-1, Math.min(1, (x - cx) / (W / 2)));
    const m = (base[0] - cx) * (Math.sign(base0[0] - cx) || 1) < 0 ? 1 : 0;   // 사진 가운데 건너편이면 좌우를 뒤집은 그림
    const t = m ? lean(base[0]) + lean(base0[0]) : lean(base[0]) - lean(base0[0]), c = Math.cos(t), s = Math.sin(t);   // 원래 자리에서는 돌리지 않음
    const map = q => { const x = (q[0] - base0[0]) * (m ? -1 : 1), y = q[1] - base0[1]; return [base[0] + x * c - y * s, base[1] + x * s + y * c]; };   // 원래 사진 좌표 → 새 자리 (모양은 그대로)
    const inv = q => { const x = q[0] - base[0], y = q[1] - base[1]; return [base0[0] + (x * c + y * s) * (m ? -1 : 1), base0[1] - x * s + y * c]; };
    const a0 = [L.c[0] - base0[0], L.c[1] - base0[1]], h0 = Math.hypot(...a0) || 1, n0 = [-a0[1] / h0, a0[0] / h0];
    const axisFlip = q => { const v = [q[0] - base0[0], q[1] - base0[1]], tt = (v[0] * a0[0] + v[1] * a0[1]) / (h0 * h0), ss = v[0] * n0[0] + v[1] * n0[1]; return [base0[0] + tt * a0[0] - ss * n0[0], base0[1] + tt * a0[1] - ss * n0[1]]; };   // 렌즈 축에 대해 좌우 뒤집기
    const th = Math.atan2(B[1] - A[1], B[0] - A[0]) - Math.atan2(b0p[1] - a0p[1], b0p[0] - a0p[0]), cs = Math.cos(th), sn = Math.sin(th);
    const strips = L.legStrips || [], endOf = i => { const g = strips[i]; return g && !g.copy ? g.c[g.c.length - 1] : null; }, ends = [0, 1].map(i => {   // 렌즈에 붙는 자리: 빌려 온 다리는 다른 다리 끝을 렌즈 축에 대해 뒤집은 곳
      const e = endOf(i), o = endOf(1 - i); if (e) return e; if (o) return axisFlip(o);
      const sd = Math.sign((L.legs[i][0] - base0[0]) * n0[0] + (L.legs[i][1] - base0[1]) * n0[1]) || (i ? 1 : -1); return [L.c[0] + n0[0] * sd * L.r * .4, L.c[1] + n0[1] * sd * L.r * .4]; });
    let att = [0, 1].map(i => map(ends[m ? 1 - i : i]));   // 뒤집으면 왼쪽·오른쪽 붙는 자리가 바뀜
    const mid = [(att[0][0] + att[1][0]) / 2, (att[0][1] + att[1][1]) / 2]; att = att.map(q => { const v = [q[0] - mid[0], q[1] - mid[1]]; return [mid[0] + v[0] * cs - v[1] * sn, mid[1] + v[0] * sn + v[1] * cs]; });   // R로 돌리면 다리가 벌어진 방향만 돌아감
    return { A, B, C: map(L.c), att, r: L.r, p, m, map, inv };
  }
  function ledPaint(out, W, H, L, q, clip) {
    const { p } = q, put = (x, y) => (y * W + x) * 4, inClip = (x, y) => x >= clip[0] && y >= clip[1] && x <= clip[2] && y <= clip[3];
    { const sx = q.C[0] + p * .15, sy = q.C[1] + p * .3, R = q.r * 1.25; for (let y = Math.max(clip[1], Math.floor(sy - R)); y <= Math.min(clip[3], Math.ceil(sy + R)); y++) for (let x = Math.max(clip[0], Math.floor(sx - R)); x <= Math.min(clip[2], Math.ceil(sx + R)); x++) { const d = Math.hypot(x - sx, y - sy) / R; if (d >= 1) continue; const k = 1 - .24 * (1 - d * d), o = put(x, y); out[o] *= k; out[o + 1] *= k; out[o + 2] *= k; } }   // 렌즈 그림자
    const drawLeg = (line, g, fl, len) => {           // 다리: 사진에서 뜬 다리 색을 중심선을 따라 덮어 그림 (뒤의 보드가 비치지 않음). 뒤집은 다리는 그림도 뒤집음. 떠 둔 것이 없으면 단면 비율을 곱해 그림
      const { prof } = g, col = g.col, RR = col ? Math.max(Math.abs(g.body[0]), Math.abs(g.body[1])) + 1 : g.RR, NB = prof[0].length, NA = g.NA, TB = g.TB;
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; line.forEach(q => { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); });
      for (let y = Math.max(clip[1], Math.floor(y0 - RR - 1)); y <= Math.min(clip[3], Math.ceil(y1 + RR + 1)); y++) for (let x = Math.max(clip[0], Math.floor(x0 - RR - 1)); x <= Math.min(clip[2], Math.ceil(x1 + RR + 1)); x++) {
        let bd = 1e9, side = 1, at = 0, run = 0; for (let k = 1; k < line.length; k++) { const A = line[k - 1], B = line[k], X = B[0] - A[0], Y = B[1] - A[1], t = Math.max(0, Math.min(1, ((x - A[0]) * X + (y - A[1]) * Y) / (X * X + Y * Y || 1))), dx = x - A[0] - X * t, dy = y - A[1] - Y * t, d = Math.hypot(dx, dy); if (d < bd) { bd = d; side = Math.sign(dx * -Y + dy * X) || 1; at = run + t * Math.hypot(X, Y); } run += Math.hypot(X, Y); }
        if (bd >= RR) continue; const o = put(x, y), d = side * fl * bd;
        if (col) {
          const a = Math.max(0, Math.min(1, Math.min(d - g.body[0], g.body[1] - d) + .5)); if (a <= 0) continue;   // 다리 가장자리만 1px 부드럽게
          const u = Math.max(0, Math.min(TB - 1, (d - g.body[0]) / (g.body[1] - g.body[0]) * TB - .5)), k = Math.min(TB - 2, u | 0), f = u - k, v = Math.max(0, Math.min(NA - 1, Math.min(1, at / (len || 1)) * NA - .5)), r = Math.min(NA - 2, v | 0), h = v - r;
          for (let c = 0; c < 3; c++) { const T = col[c], cv = (T[r * TB + k] * (1 - f) + T[r * TB + k + 1] * f) * (1 - h) + (T[(r + 1) * TB + k] * (1 - f) + T[(r + 1) * TB + k + 1] * f) * h; out[o + c] = out[o + c] * (1 - a) + cv * a; }
          continue;
        }
        const u = Math.max(0, Math.min(NB - 1, (d + RR) / (2 * RR) * NB - .5)), k = Math.min(NB - 2, u | 0), f = u - k;   // 단면 끝은 1(바탕 그대로)이라 테두리 없이 섞임
        for (let c = 0; c < 3; c++) out[o + c] = Math.min(255, out[o + c] * (prof[c][k] * (1 - f) + prof[c][k + 1] * f));
      }
    };
    const dp = [1, .8, .58, .55, .62, .78, .62, .55, .58, .8, 1], DEF = { RR: p * .17, prof: [dp, dp, dp] };   // 다리를 하나도 못 찾았을 때
    const S = L.sprite, sp = (u, v) => { if (u < 0 || v < 0 || u > S.w - 1 || v > S.h - 1) return null; u = Math.min(S.w - 1.001, u); v = Math.min(S.h - 1.001, v); const x = u | 0, y = v | 0, a = u - x, b = v - y, i = (y * S.w + x) * 4, j = i + S.w * 4, k = [(1 - a) * (1 - b), a * (1 - b), (1 - a) * b, a * b]; return [0, 1, 2, 3].map(n => S.pix[i + n] * k[0] + S.pix[i + 4 + n] * k[1] + S.pix[j + n] * k[2] + S.pix[j + 4 + n] * k[3]); };
    const alphaAt = (x, y) => { const r = q.inv([x, y]), c = sp(r[0] - S.x, r[1] - S.y); return c ? c[3] / 255 : 0; };
    /* 다리: 사진 속 다리의 중심선을 새 구멍 → 렌즈 밑으로 옮김 (좌우를 뒤집을 때는 휜 방향도 뒤집음). 끝은 렌즈 그림이 덮는 곳까지만 이어 떠 보이지 않게 */
    [q.A, q.B].forEach((Hh, i) => {
      const g = (L.legStrips || [])[i] || DEF; if (g.hidden) return; const T = q.att[i]; const c = g.c || [Hh, T], P0 = c[0], P1 = c[c.length - 1], v0 = [P1[0] - P0[0], P1[1] - P0[1]], l0 = Math.hypot(...v0) || 1, v1 = [T[0] - Hh[0], T[1] - Hh[1]], l1 = Math.hypot(...v1) || 1, s = l1 / l0, rot = Math.atan2(v1[1], v1[0]) - Math.atan2(v0[1], v0[0]), cs = Math.cos(rot) * s, sn = Math.sin(rot) * s, fl = (q.m > .5 ? -1 : 1) * (g.copy ? -1 : 1);   // 빌려 온 다리는 휜 방향을 뒤집어 대칭으로
      const cc = c.map(pt => { const x = pt[0] - P0[0], y = pt[1] - P0[1], al = (x * v0[0] + y * v0[1]) / l0, pr = (-x * v0[1] + y * v0[0]) / l0 * fl, X = (al * v0[0] - pr * v0[1]) / l0, Y = (al * v0[1] + pr * v0[0]) / l0; return [Hh[0] + X * cs - Y * sn, Hh[1] + X * sn + Y * cs]; });
      const e = cc[cc.length - 1], e0 = cc[Math.max(0, cc.length - 4)], dd = [e[0] - e0[0], e[1] - e0[1]], dl = Math.hypot(...dd) || 1; let k = 0; while (k < p * 1.3 && alphaAt(e[0] + dd[0] / dl * k, e[1] + dd[1] / dl * k) < .97) k++; if (k >= p * 1.3) k = 0; const len = cc.reduce((a, q2, j) => a + (j ? Math.hypot(q2[0] - cc[j - 1][0], q2[1] - cc[j - 1][1]) : 0), 0); if (k) cc.push([e[0] + dd[0] / dl * k, e[1] + dd[1] / dl * k]);   // 다리가 가던 방향 그대로 렌즈 그림이 덮는 곳까지만 이어 (렌즈 가운데로 꺾으면 끝이 V자로 보임. 비치는 렌즈 밑으로 다리가 보이지 않게). 렌즈 옆을 지나는 다리처럼 그 방향에 렌즈가 없으면 잇지 않음
      drawLeg(cc, g, fl, len);
    });
    /* 렌즈: 오린 그림을 그대로 새 자리로 (뒤집기·돌리기만) */
    const cs = [[S.x, S.y], [S.x + S.w, S.y], [S.x + S.w, S.y + S.h], [S.x, S.y + S.h]].map(q.map), xs = cs.map(c => c[0]), ys = cs.map(c => c[1]);
    for (let y = Math.max(clip[1], Math.floor(Math.min(...ys))); y <= Math.min(clip[3], Math.ceil(Math.max(...ys))); y++) for (let x = Math.max(clip[0], Math.floor(Math.min(...xs))); x <= Math.min(clip[2], Math.ceil(Math.max(...xs))); x++) {
      const r = q.inv([x, y]), col = sp(r[0] - S.x, r[1] - S.y); if (!col) continue; const al = col[3] / 255; if (al < .004) continue; const o = put(x, y); for (let n = 0; n < 3; n++) out[o + n] = out[o + n] * (1 - al) + col[n];
    }
  }
  const ledHit = (q, x, y) => { const dl = Math.hypot(x - q.C[0], y - q.C[1]); if (dl < q.r * 1.15) return dl * .5; const seg = (a, b) => { const X = b[0] - a[0], Y = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * X + (y - a[1]) * Y) / (X * X + Y * Y || 1))); return Math.hypot(x - a[0] - X * t, y - a[1] - Y * t); }; const dg = Math.min(seg(q.A, q.att[0]), seg(q.B, q.att[1])); return dg < q.p * .45 ? dg + q.p * .2 : null; };
});
