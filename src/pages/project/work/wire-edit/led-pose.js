part(() => {
  /* ---------- 편집: LED 그리기 ----------
     사진은 위에서 찍혀, 세워진 물건은 사진 가운데에서 멀수록 바깥으로 기울어 보임 (가운데에서는 똑바로).
       · 렌즈: 크기는 그대로 두고, 놓인 자리에 맞는 기울기로 세움. 사진 가운데를 넘어가면 좌우가 뒤집힌 모습으로 서서히 바뀜 (왼쪽·오른쪽이 대칭)
       · 다리: 사진에서 오린 다리를 휜 모양 그대로 새 구멍까지 늘이고 돌림
     R로 돌려도 렌즈는 둥글어서 모습이 그대로이고 다리 방향만 바뀜 */
  const LED_K = .035, LED_MIX = .035;               // 기울기: 가운데에서 1px 멀어질 때 기우는 정도, 좌우가 바뀌는 폭 (사진 폭에 대한 비율)
  function ledPose(L, A, B, p, W, H) {              // A, B: 두 다리가 꽂힌 자리(사진 좌표)
    const [a0p, b0p] = L.legs, base0 = L.base0 || [(a0p[0] + b0p[0]) / 2, (a0p[1] + b0p[1]) / 2], base = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], cx = W / 2, cy = H / 2;
    const a0 = [L.c[0] - base0[0], L.c[1] - base0[1]], h0 = Math.hypot(...a0) || 1, n0 = [-a0[1] / h0, a0[0] / h0], up = Math.sign(a0[1]) || -1;
    const r0 = [a0[0] - LED_K * (base0[0] - cx), a0[1] - up * h0 - LED_K * (base0[1] - cy)], fade = Math.exp(-Math.hypot(base[0] - base0[0], base[1] - base0[1]) / (3 * p));   // 사진 속 LED가 원래 조금 기운 만큼: 제자리 근처에서는 남기고 멀리 옮길수록 없앰 (처음 옮길 때 튀지 않게)
    const a = [LED_K * (base[0] - cx) + r0[0] * fade, up * h0 + LED_K * (base[1] - cy) + r0[1] * fade], ha = Math.hypot(...a) || 1, na = [-a[1] / ha, a[0] / ha];   // 새 자리의 렌즈 방향: 똑바로 선 방향 + 사진 가운데에서 바깥으로
    const side = Math.sign(base0[0] - cx) || 1, m0 = Math.max(0, Math.min(1, .5 - .5 * side * (base[0] - cx) / (W * LED_MIX)));   // 좌우를 뒤집어 섞는 정도 (가운데에서 반반)
    const m = m0 * (1 - Math.exp(-Math.hypot(base[0] - base0[0], base[1] - base0[1]) / (3 * p)));   // 제자리에서는 사진 그대로
    const tsOf = q => { const v = [q[0] - base0[0], q[1] - base0[1]]; return [(v[0] * a0[0] + v[1] * a0[1]) / (h0 * h0), v[0] * n0[0] + v[1] * n0[1]]; };
    const map = q => { const [t, s] = tsOf(q); return [base[0] + t * a[0] + s * na[0], base[1] + t * a[1] + s * na[1]]; };
    const flip = q => { const [t, s] = tsOf(q); return [base0[0] + t * a0[0] - s * n0[0], base0[1] + t * a0[1] - s * n0[1]]; };   // 렌즈 축에 대해 좌우 뒤집기 (원래 사진 좌표)
    const th = Math.atan2(B[1] - A[1], B[0] - A[0]) - Math.atan2(b0p[1] - a0p[1], b0p[0] - a0p[0]), cs = Math.cos(th), sn = Math.sin(th);
    const strips = L.legStrips || [], endOf = i => { const g = strips[i]; return g && !g.copy ? g.c[g.c.length - 1] : null; }, ends = [0, 1].map(i => {   // 렌즈에 붙는 자리: 빌려 온 다리는 다른 다리 끝을 렌즈 축에 대해 뒤집은 곳
      const e = endOf(i), o = endOf(1 - i); if (e) return e; if (o) return flip(o);
      const sd = Math.sign((L.legs[i][0] - base0[0]) * n0[0] + (L.legs[i][1] - base0[1]) * n0[1]) || (i ? 1 : -1); return [L.c[0] + n0[0] * sd * L.r * .4, L.c[1] + n0[1] * sd * L.r * .4]; });
    let att = [0, 1].map(i => { const p1 = map(ends[i]), p2 = map(flip(ends[1 - i])); return [p1[0] * (1 - m) + p2[0] * m, p1[1] * (1 - m) + p2[1] * m]; });
    const mid = [(att[0][0] + att[1][0]) / 2, (att[0][1] + att[1][1]) / 2]; att = att.map(q => { const v = [q[0] - mid[0], q[1] - mid[1]]; return [mid[0] + v[0] * cs - v[1] * sn, mid[1] + v[0] * sn + v[1] * cs]; });   // R로 돌리면 다리가 벌어진 방향만 돌아감
    return { A, B, C: map(L.c), att, r: L.r, p, m, map, flip, base0, a0, h0, n0, a, na, ha, base };
  }
  function ledPaint(out, W, H, L, q, clip) {
    const { p } = q, put = (x, y) => (y * W + x) * 4, inClip = (x, y) => x >= clip[0] && y >= clip[1] && x <= clip[2] && y <= clip[3];
    { const sx = q.C[0] + p * .15, sy = q.C[1] + p * .3, R = q.r * 1.25; for (let y = Math.max(clip[1], Math.floor(sy - R)); y <= Math.min(clip[3], Math.ceil(sy + R)); y++) for (let x = Math.max(clip[0], Math.floor(sx - R)); x <= Math.min(clip[2], Math.ceil(sx + R)); x++) { const d = Math.hypot(x - sx, y - sy) / R; if (d >= 1) continue; const k = 1 - .24 * (1 - d * d), o = put(x, y); out[o] *= k; out[o + 1] *= k; out[o + 2] *= k; } }   // 렌즈 그림자
    const drawLeg = (line, RR, prof) => {            // 다리: 중심선을 따라, 잰 단면 색(바탕에 대한 비율)을 곱해 그림 → 바탕 밝기에 자연스럽게 맞음
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; line.forEach(q => { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); });
      const NB = prof[0].length;
      for (let y = Math.max(clip[1], Math.floor(y0 - RR - 1)); y <= Math.min(clip[3], Math.ceil(y1 + RR + 1)); y++) for (let x = Math.max(clip[0], Math.floor(x0 - RR - 1)); x <= Math.min(clip[2], Math.ceil(x1 + RR + 1)); x++) {
        let bd = 1e9, side = 1; for (let k = 1; k < line.length; k++) { const A = line[k - 1], B = line[k], X = B[0] - A[0], Y = B[1] - A[1], t = Math.max(0, Math.min(1, ((x - A[0]) * X + (y - A[1]) * Y) / (X * X + Y * Y || 1))), dx = x - A[0] - X * t, dy = y - A[1] - Y * t, d = Math.hypot(dx, dy); if (d < bd) { bd = d; side = Math.sign(dx * -Y + dy * X) || 1; } }
        if (bd >= RR) continue; const u = Math.max(0, Math.min(NB - 1, (side * bd + RR) / (2 * RR) * NB - .5)), k = Math.min(NB - 2, u | 0), f = u - k, o = put(x, y);   // 단면 끝은 1(바탕 그대로)이라 테두리 없이 섞임
        for (let c = 0; c < 3; c++) out[o + c] = Math.min(255, out[o + c] * (prof[c][k] * (1 - f) + prof[c][k + 1] * f));
      }
    };
    const dp = [1, .8, .58, .55, .62, .78, .62, .55, .58, .8, 1], DEF = { RR: p * .17, prof: [dp, dp, dp] };   // 다리를 하나도 못 찾았을 때
    /* 다리: 사진 속 다리의 중심선을 새 구멍 → 렌즈 밑으로 옮김 (좌우를 뒤집을 때는 휜 방향도 뒤집음). 끝은 렌즈 속까지 조금 더 그어 떠 보이지 않게 */
    [q.A, q.B].forEach((Hh, i) => {
      const g = (L.legStrips || [])[i] || DEF, T = q.att[i], c = g.c || [Hh, T], P0 = c[0], P1 = c[c.length - 1], v0 = [P1[0] - P0[0], P1[1] - P0[1]], l0 = Math.hypot(...v0) || 1, v1 = [T[0] - Hh[0], T[1] - Hh[1]], l1 = Math.hypot(...v1) || 1, s = l1 / l0, rot = Math.atan2(v1[1], v1[0]) - Math.atan2(v0[1], v0[0]), cs = Math.cos(rot) * s, sn = Math.sin(rot) * s, fl = (q.m > .5 ? -1 : 1) * (g.copy ? -1 : 1);   // 빌려 온 다리는 휜 방향을 뒤집어 대칭으로
      const cc = c.map(pt => { const x = pt[0] - P0[0], y = pt[1] - P0[1], al = (x * v0[0] + y * v0[1]) / l0, pr = (-x * v0[1] + y * v0[0]) / l0 * fl, X = (al * v0[0] - pr * v0[1]) / l0, Y = (al * v0[1] + pr * v0[0]) / l0; return [Hh[0] + X * cs - Y * sn, Hh[1] + X * sn + Y * cs]; });
      const e = cc[cc.length - 1], dd = [q.C[0] - e[0], q.C[1] - e[1]], dl = Math.hypot(...dd) || 1; cc.push([e[0] + dd[0] / dl * Math.min(dl, p * .7), e[1] + dd[1] / dl * Math.min(dl, p * .7)]);
      drawLeg(cc, g.RR, g.prof);
    });
    /* 렌즈: 원래 그림과 좌우를 뒤집은 그림을 m 만큼 섞어 새 방향으로 세움 */
    const S = L.sprite, sp = (u, v) => { if (u < 0 || v < 0 || u > S.w - 1 || v > S.h - 1) return null; u = Math.min(S.w - 1.001, u); v = Math.min(S.h - 1.001, v); const x = u | 0, y = v | 0, a = u - x, b = v - y, i = (y * S.w + x) * 4, j = i + S.w * 4, k = [(1 - a) * (1 - b), a * (1 - b), (1 - a) * b, a * b]; return [0, 1, 2, 3].map(n => S.pix[i + n] * k[0] + S.pix[i + 4 + n] * k[1] + S.pix[j + n] * k[2] + S.pix[j + 4 + n] * k[3]); };
    const corners = [[S.x, S.y], [S.x + S.w - 1, S.y], [S.x + S.w - 1, S.y + S.h - 1], [S.x, S.y + S.h - 1]], all = q.m > .001 ? [...corners, ...corners.map(q.flip)] : corners;
    const xs = all.map(c => c[0]), ys = all.map(c => c[1]), R0 = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], quad = [[R0[0], R0[1]], [R0[2], R0[1]], [R0[2], R0[3]], [R0[0], R0[3]]].map(c => [...q.map(c), c[0] - S.x, c[1] - S.y]);
    const lens = (o, u, v) => { const a = q.m < .999 ? sp(u, v) : null, f = q.m > .001 ? (() => { const r = q.flip([u + S.x, v + S.y]); return sp(r[0] - S.x, r[1] - S.y); })() : null, w0 = 1 - q.m, col = [0, 0, 0, 0]; for (let n = 0; n < 4; n++) col[n] = (a ? a[n] * w0 : 0) + (f ? f[n] * q.m : 0); const al = col[3] / 255; if (al < .004) return; const oo = o * 4; for (let n = 0; n < 3; n++) out[oo + n] = out[oo + n] * (1 - al) + col[n]; };
    wrTri([...quad[0], ...quad[1], ...quad[2]], clip, W, lens); wrTri([...quad[0], ...quad[2], ...quad[3]], clip, W, lens);
  }
  const ledHit = (q, x, y) => { const dl = Math.hypot(x - q.C[0], y - q.C[1]); if (dl < q.r * 1.15) return dl * .5; const seg = (a, b) => { const X = b[0] - a[0], Y = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * X + (y - a[1]) * Y) / (X * X + Y * Y || 1))); return Math.hypot(x - a[0] - X * t, y - a[1] - Y * t); }; const dg = Math.min(seg(q.A, q.att[0]), seg(q.B, q.att[1])); return dg < q.p * .45 ? dg + q.p * .2 : null; };
});
