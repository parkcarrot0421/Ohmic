part(() => {
  /* ---------- 점퍼선 편집: 선 오려내기 (색 + 투명도), 그림자, 뼈대 ---------- */
  function wlCut(J, rgb, B, core, wide, box, skip) {     // B: 채운 배경(box 크기). 선 투명도 a, 선 색 F, 그림자 sh(어두워진 정도), 다듬은 배경. skip: 다른 선·부품이라 그림자로 보지 않을 곳
    const [bx, by, bw, bh] = box, { w, p } = J, n = bw * bh, im = [0, 1, 2].map(c => { const t = new Float32Array(n); for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) t[y * bw + x] = rgb[c][(by + y) * w + bx + x]; return t; });
    const g = (a, i) => a[0][i] * .299 + a[1][i] * .587 + a[2][i] * .114, df = new Float32Array(n), far = new Uint8Array(n);
    for (let i = 0; i < n; i++) { df[i] = (Math.abs(im[0][i] - B[0][i]) + Math.abs(im[1][i] - B[1][i]) + Math.abs(im[2][i] - B[2][i])) / 3; const a = g(im, i), b = g(B, i); far[i] = a < b - 6 || Math.max(...[0, 1, 2].map(c => Math.abs(im[c][i] - a - B[c][i] + b))) > 16 ? 1 : 0; }
    const tint = new Float32Array(n); for (let i = 0; i < n; i++) { const s = Math.max(.02, g(im, i) / Math.max(8, g(B, i))); tint[i] = Math.max(...[0, 1, 2].map(c => Math.abs(im[c][i] - s * B[c][i]))); }   // 그림자는 어두워질 뿐 색은 배경과 같음
    let tn = 0, tc = 0; for (let i = 0; i < n; i++) if (core[i]) { tn++; if (tint[i] > 32) tc++; } const colored = tc > tn * .15; if (colored) for (let i = 0; i < n; i++) if (tint[i] < 14 && g(im, i) > .42 * g(B, i)) far[i] = 0;   // 색이 있는 선이면 색 없이 어둡기만 한 곳은 선이 아니라 그림자
    const hard = wlShrink(wlClose(core, bw, bh, p * .15 + 1), bw, bh, 1), vals = []; for (let i = 0; i < n; i++) if (hard[i]) vals.push(df[i]); if (vals.length < p * p) return null;
    vals.sort((a, b) => a - b); const th = Math.min(.45 * vals[(vals.length * .75) | 0], colored ? 26 : 255); let sure = new Uint8Array(n); for (let i = 0; i < n; i++) sure[i] = hard[i] && df[i] > th && (far[i] || g(im, i) < 90) ? 1 : 0;
    sure = wlClose(wlBiggest(sure, bw, bh), bw, bh, p * .2 + 1);
    for (let i = 0; i < n; i++) if (sure[i] && !(far[i] || (hard[i] && g(im, i) < 90))) sure[i] = 0;
    sure = wlBiggest(wlOpen(wlClose(sure, bw, bh, p * .12 + 1), bw, bh, Math.max(1, p * .19)), bw, bh);
    const fg = wlShrink(sure, bw, bh, Math.max(1, p * .07)), F = wlSpread(im, fg, bw, bh, 1.4), band = wlGrow(sure, bw, bh, Math.max(2, p * .1)), soft = wlBlur(sure, bw, bh, .9), a = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      if (!band[i]) continue; if (fg[i]) { a[i] = 1; for (let c = 0; c < 3; c++) F[c][i] = im[c][i]; continue; }
      let u = 0, d2 = 0, ad = 0; for (let c = 0; c < 3; c++) { const d = F[c][i] - B[c][i]; u += (im[c][i] - B[c][i]) * d; d2 += d * d; ad += Math.abs(d); }
      a[i] = ad / 3 < 45 ? soft[i] : Math.min(1, Math.max(0, (u / Math.max(400, d2) - .12) / .8));   // 어두운 구멍 위처럼 배경과 색이 비슷한 곳은 모양으로 정함
    }
    const off = wlGrow(sure, bw, bh, Math.max(3, p * .14)), v = new Uint8Array(n); for (let i = 0; i < n; i++) v[i] = wide[i] && !off[i] && !skip[i] ? 1 : 0;
    const bs = Math.max(1, p * .1), bi = im.map(x => wlBlur(x, bw, bh, bs)), bb = B.map(x => wlBlur(x, bw, bh, bs)), sh0 = new Float32Array(n); for (let i = 0; i < n; i++) sh0[i] = 1 - Math.min(1.02, Math.max(.3, g(bi, i) / Math.max(8, g(bb, i))));
    const sh = wlSpread([sh0], v, bw, bh, Math.max(1.5, p * .18))[0], nw = wlBlur(wlGrow(sure, bw, bh, p * .75), bw, bh, p * .25), eg = wlBlur(wlShrink(wide, bw, bh, p * .2), bw, bh, p * .16);
    const gone = wlBlur(skip, bw, bh, Math.max(1, p * .08)); for (let i = 0; i < n; i++) sh[i] = Math.min(.6, Math.max(0, sh[i])) * nw[i] * eg[i] * Math.max(0, 1 - gone[i] * 1.5);
    const n1 = wlBlur(wlGrow(sure, bw, bh, Math.max(3, p * .2)), bw, bh, Math.max(1.2, p * .06)), n2 = wlGrow(sure, bw, bh, Math.max(2, p * .12));
    for (let i = 0; i < n; i++) { if (!wide[i]) continue; const k = n2[i] ? 1 : n1[i], s = Math.max(.35, 1 - sh[i]); for (let c = 0; c < 3; c++) B[c][i] = B[c][i] * k + Math.min(255, im[c][i] / s) * (1 - k); }   // 선에서 떨어진 곳은 원본에서 그림자만 걷어냄
    return { a, F, sh, sure };
  }
  const wlPix = (chs, al, w, h) => { const d = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i++) { const k = al[i]; if (k <= .004) continue; d[i * 4] = chs[0][i] * k; d[i * 4 + 1] = chs[1][i] * k; d[i * 4 + 2] = chs[2][i] * k; d[i * 4 + 3] = 255 * k; } return d; };   // 색에 투명도를 미리 곱해 둠
  /* 뼈대: 머리(검은 플라스틱)와 선을 나누고, 선의 중심을 따라 편 그림을 만듦. 모양이 복잡해 나눌 수 없으면 null */
  function wlRig(J, cut, box, plugs) {
    const [bx, by, bw, bh] = box, { w, h, p } = J, n = bw * bh, { a, F, sh } = cut, M = new Uint8Array(n); for (let i = 0; i < n; i++) M[i] = a[i] > .5 ? 1 : 0;
    const P = plugs.map(q => [q[0] - bx, q[1] - by]), D = wlDist2(M, bw, bh, 0), rr = new Float32Array(n); let rmax = 0;
    for (let i = 0; i < n; i++) if (M[i]) { rr[i] = Math.min(...P.map(q => Math.hypot(i % bw - q[0], (i / bw | 0) - q[1]))); if (rr[i] > rmax) rmax = rr[i]; }
    let lo = rmax > 6.2 * p ? 5.5 * p : rmax > 5 * p ? 4.6 * p : rmax * .6; const hs = [];
    for (; lo < rmax; lo += p * .5) { let m = 0; for (let i = 0; i < n; i++) if (M[i] && rr[i] >= lo && rr[i] < lo + p * .5 && D[i] < 1e11) m = Math.max(m, D[i]); if (m) hs.push(Math.sqrt(m)); }
    if (!hs.length) return null; hs.sort((x, y) => x - y); const hw = hs[(hs.length * .4) | 0]; if (hw < p * .1 || hw > p * .8) return null;
    const tries = [], op = k => tries[k] || (tries[k] = labelComps(wlOpen(M, bw, bh, hw * [1.3, 1.17][k] + .3), bw, bh, p * p * .4)), head = P.map(() => null), inHead = new Uint8Array(n);
    P.forEach((q, k) => { let best = null; for (let t = 0; t < 2 && !best; t++) for (const c of op(t)) { let d = 1e9, far = 0; for (const i of c.px) { const e = Math.hypot(i % bw - q[0], (i / bw | 0) - q[1]); if (e < d) d = e; if (e > far) far = e; } if (d < 1.6 * p && far < 7.5 * p && (!best || d < best.d)) best = { d, c }; }
      if (best) { const m = new Uint8Array(n); for (const i of best.c.px) m[i] = 1; const gr = wlGrow(m, bw, bh, Math.max(2, p * .1)); for (let i = 0; i < n; i++) if (gr[i] && M[i]) inHead[i] = 1; head[k] = m; } });
    const cab = new Uint8Array(n); for (let i = 0; i < n; i++) cab[i] = M[i] && !inHead[i] ? 1 : 0;
    const cable = wlBiggest(cab, bw, bh); let area = 0; for (const v of cable) area += v; if (area < p * p * .5) return null;
    P.forEach((q, k) => { if (!head[k]) return; const m = head[k]; m.fill(0); for (let i = 0; i < n; i++) if (M[i] && !cable[i]) { const d = P.map(t => Math.hypot(i % bw - t[0], (i / bw | 0) - t[1])); if (d[k] === Math.min(...d)) m[i] = 1; } });
    const ends = P.map((q, k) => {                 // 선이 시작하는 자리
      const seed = [], g = head[k] && wlGrow(head[k], bw, bh, 2); let sx = 0, sy = 0;
      for (let i = 0; i < n; i++) if (cable[i] && (g ? g[i] : Math.hypot(i % bw - q[0], (i / bw | 0) - q[1]) < p * .5)) { seed.push(i); sx += i % bw; sy += i / bw | 0; }
      if (!seed.length) { if (head[k]) return null; let b = -1, bd = 1e9; for (let i = 0; i < n; i++) if (cable[i]) { const d = Math.hypot(i % bw - q[0], (i / bw | 0) - q[1]); if (d < bd) { bd = d; b = i; } } if (bd > 1.5 * p) return null; seed.push(b); sx = b % bw; sy = b / bw | 0; }
      return { seed, j: head[k] ? [sx / seed.length, sy / seed.length] : [...q] };
    });
    if (ends.some(e => !e)) return null;
    const dist = new Int32Array(n).fill(-1); let cur = ends[0].seed, t = 0; cur.forEach(i => { dist[i] = 0; });
    while (cur.length) { t++; const nx = [], N8 = t & 1; for (const i of cur) { const x = i % bw, y = i / bw | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if ((N8 && dx && dy) || (!dx && !dy)) continue; const x2 = x + dx, y2 = y + dy; if (x2 < 0 || y2 < 0 || x2 >= bw || y2 >= bh) continue; const j = y2 * bw + x2; if (cable[j] && dist[j] < 0) { dist[j] = t; nx.push(j); } } } cur = nx; }
    const ST = Math.max(2, Math.round(p * .14)), bins = []; for (let i = 0; i < n; i++) if (dist[i] >= 0) { const k = dist[i] / ST | 0; (bins[k] || (bins[k] = [])).push(i); }
    let c = [], wideN = 0; for (const b of bins) { if (!b || b.length < 3) continue; let x = 0, y = 0; for (const i of b) { x += i % bw; y += i / bw | 0; } x /= b.length; y /= b.length; let s = 0; for (const i of b) s = Math.max(s, Math.hypot(i % bw - x, (i / bw | 0) - y)); if (s > 2.4 * hw + ST) wideN++; c.push([x, y]); }
    if (c.length < 5 || wideN > c.length * .2) return null;   // 갈라지거나 뭉친 모양
    c[0] = [c[0][0] * .3 + ends[0].j[0] * .7, c[0][1] * .3 + ends[0].j[1] * .7]; if (ends[1]) c.push([...ends[1].j]);
    c = wlSmooth(c, Math.min(3, c.length / 5)); c[0] = ends[0].j.slice(); c = wlEven(c, 64); const N = 64;
    const last = c[N - 1], wx = last[0] + bx, wy = last[1] + by, out = !ends[1] && (wx < 3 * hw || wy < 3 * hw || wx > w - 3 * hw || wy > h - 3 * hw), len = wlLen(c);
    /* 편 그림 */
    const L = Math.max(16, Math.round(len)), R1 = hw * 1.45, R2 = 1.3 * p, at = (ch, x, y) => { x = Math.min(bw - 1.001, Math.max(0, x)); y = Math.min(bh - 1.001, Math.max(0, y)); const ix = x | 0, iy = y | 0, u = x - ix, v = y - iy, k = iy * bw + ix; return (ch[k] * (1 - u) + ch[k + 1] * u) * (1 - v) + (ch[k + bw] * (1 - u) + ch[k + bw + 1] * u) * v; };
    const strip = (chs, R, k) => { const H = Math.max(4, Math.ceil(2 * R * k)), r = chs.map(() => new Float32Array(L * H)); for (let i = 0; i < L; i++) { const f = i / (L - 1) * (N - 1), a0 = Math.min(N - 2, f | 0), u = f - a0, A = c[a0], Bq = c[a0 + 1], A0 = c[Math.max(0, a0 - 1)], B1 = c[Math.min(N - 1, a0 + 2)], X = A[0] + (Bq[0] - A[0]) * u, Y = A[1] + (Bq[1] - A[1]) * u, tx = B1[0] - A0[0], ty = B1[1] - A0[1], l = Math.hypot(tx, ty) || 1; for (let j = 0; j < H; j++) { const d = -R + (j + .5) / H * 2 * R, x = X - ty / l * d, y = Y + tx / l * d; for (let q = 0; q < chs.length; q++) r[q][j * L + i] = at(chs[q], x, y); } } return { r, H }; };
    const hm = new Uint8Array(n); head.forEach(m => { if (m) for (let i = 0; i < n; i++) if (m[i]) hm[i] = 1; });
    const hs2 = wlBlur(wlGrow(hm, bw, bh, 2), bw, bh, .9), wc = wlBlur(wlGrow(hm, bw, bh, p * .8), bw, bh, p * .35), S1 = strip([...F, a], R1, 1.5), S2 = strip([sh, wc], R2, 1);
    for (let j = 0; j < S1.H; j++) { const d = Math.abs(-R1 + (j + .5) / S1.H * 2 * R1); if (d <= hw * .75) continue; for (let c2 = 0; c2 < 3; c2++) { const r = S1.r[c2], rw = Array.from(r.subarray(j * L, j * L + L)).sort((x, y) => x - y)[L >> 1]; for (let i = 0; i < L; i++) r[j * L + i] = r[j * L + i] * .25 + rw * .75; } const row = Array.from(S1.r[3].subarray(j * L, j * L + L)).sort((x, y) => x - y), md = row[L >> 1]; for (let i = 0; i < L; i++) if (S1.r[3][j * L + i] > md + (d > hw * 1.2 ? 0 : .12)) S1.r[3][j * L + i] = md; }   // 선 옆에 붙은 부스러기 제거
    for (let j = 0; j < S2.H; j++) { const d = Math.abs(-R2 + (j + .5) / S2.H * 2 * R2) / R2; for (let i = 0; i < L; i++) S2.r[0][j * L + i] *= (1 - S2.r[1][j * L + i]) * Math.sqrt(Math.max(0, 1 - d)); }
    const heads = head.map((m, k) => {
      if (!m) return null; let x0 = bw, y0 = bh, x1 = 0, y1 = 0; for (let i = 0; i < n; i++) if (m[i]) { const x = i % bw, y = i / bw | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      const e = Math.ceil(p * 1.6); x0 = Math.max(0, x0 - e); y0 = Math.max(0, y0 - e); x1 = Math.min(bw - 1, x1 + e); y1 = Math.min(bh - 1, y1 + e); const W = x1 - x0 + 1, H = y1 - y0 + 1, own = P.length > 1 ? wlBlur(wlGrow(m, bw, bh, 2), bw, bh, .9) : hs2, f = [0, 1, 2].map(() => new Float32Array(W * H)), al = new Float32Array(W * H), s = new Float32Array(W * H), pts = [];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y0 + y) * bw + x0 + x, j = y * W + x; for (let c2 = 0; c2 < 3; c2++) f[c2][j] = F[c2][i]; al[j] = a[i] * own[i]; s[j] = sh[i] * Math.min(1, wc[i]); if (m[i]) pts.push([x0 + x + bx, y0 + y + by]); }
      return { x: x0 + bx, y: y0 + by, w: W, h: H, pix: wlPix(f, al, W, H), sh: s, hull: wlHull(pts) };
    });
    return { hw, R1, R2, len, out, c: c.map(q => [q[0] + bx, q[1] + by]), ends: ends.map((e, k) => ({ p: plugs[k].slice(0, 2), j: [e.j[0] + bx, e.j[1] + by], head: heads[k] })), cab: { w: L, h: S1.H, pix: wlPix(S1.r, S1.r[3], L, S1.H) }, cabS: { w: L, h: S2.H, sh: S2.r[0] } };
  }
  const wlLen = c => { let s = 0; for (let i = 1; i < c.length; i++) s += Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]); return s; };
  function wlEven(c, n) { const d = [0]; for (let i = 1; i < c.length; i++) d.push(d[i - 1] + Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1])); const T = d[d.length - 1] || 1, o = []; let k = 0; for (let i = 0; i < n; i++) { const t = T * i / (n - 1); while (k < c.length - 2 && d[k + 1] < t) k++; const u = Math.min(1, Math.max(0, (t - d[k]) / ((d[k + 1] - d[k]) || 1))); o.push([c[k][0] + (c[k + 1][0] - c[k][0]) * u, c[k][1] + (c[k + 1][1] - c[k][1]) * u]); } return o; }   // 같은 간격으로 다시 나눔
  function wlSmooth(c, s) { const R = Math.ceil(s * 3), n = c.length, at = i => (i < 0 ? [2 * c[0][0] - c[Math.min(n - 1, -i)][0], 2 * c[0][1] - c[Math.min(n - 1, -i)][1]] : i >= n ? [2 * c[n - 1][0] - c[Math.max(0, 2 * n - 2 - i)][0], 2 * c[n - 1][1] - c[Math.max(0, 2 * n - 2 - i)][1]] : c[i]); return c.map((_, i) => { let x = 0, y = 0, t = 0; for (let j = -R; j <= R; j++) { const k = Math.exp(-.5 * j * j / (s * s)), q = at(i + j); x += q[0] * k; y += q[1] * k; t += k; } return [x / t, y / t]; }); }
  function wlHull(pts) { pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = l => { const r = []; for (const q of l) { while (r.length > 1 && cr(r[r.length - 2], r[r.length - 1], q) <= 0) r.pop(); r.push(q); } r.pop(); return r; }; return [...half(pts), ...half(pts.slice().reverse())]; }
  /* 전체: J = { w, h, p, data, cells, parts(저항·LED 네모), legs(다리 선분), wires: [{ kind, plugs: [[x,y]], px }] }
     돌려주는 것: 선마다 { ok, why, box, patch(선을 지운 배경), rig } */
  function wlSplit(J) {
    const { w, h, p, data } = J, n = w * h, rgb = [0, 1, 2].map(c => { const t = new Float32Array(n); for (let i = 0; i < n; i++) t[i] = data[i * 4 + c]; return t; }), map = wlMap(J.cells, w, h);
    if (!map) return { wires: J.wires.map(() => ({ ok: false, why: 'shape' })), led: { ok: false, why: 'shape' } };
    const own = new Int16Array(n), all = new Uint8Array(n); J.wires.forEach((v, k) => { for (const q of v.px) { own[q] = k + 1; all[q] = 1; } });
    const others = ([bx, by, bw, bh], k, m) => {     // 다른 선과 부품이 있는 자리
      const on = (x, y) => { x = Math.round(x) - bx; y = Math.round(y) - by; if (x >= 0 && y >= 0 && x < bw && y < bh) m[y * bw + x] = 1; };
      for (let i = 0; i < m.length; i++) { const x = bx + i % bw, y = by + (i / bw | 0), o = own[y * w + x]; if ((o && o !== k + 1) || J.parts.some(b => x > b[0] + p * .3 && x < b[1] - p * .3 && y > b[2] + p * .3 && y < b[3] - p * .3)) m[i] = 1; }
      for (const [x0, y0, x1, y1] of J.legs) { const n2 = Math.ceil(Math.hypot(x1 - x0, y1 - y0)) + 1; for (let i = 0; i <= n2; i++) on(x0 + (x1 - x0) * i / n2, y0 + (y1 - y0) * i / n2); }
      return m;
    };
    const busy = wlBusy(J, map, wlGrow(all, w, h, p * .7), rgb), gray = new Float32Array(n); for (let i = 0; i < n; i++) gray[i] = (rgb[0][i] + rgb[1][i] + rgb[2][i]) / 3;
    let lab; const labels = () => (lab === undefined ? lab = wlLabels(map, gray, busy, w, h) : lab);
    const ledOf = () => {                            // LED: LED 자리를 빼고 '놓인 것'을 다시 셈 (LED 둘레에서도 무늬를 가져올 수 있게)
      if (!J.led) return { ok: false, why: 'none' };
      const J2 = { ...J, parts: J.parts.filter(b => b !== J.led.bbox && !(J.led.bbox && b.join() === J.led.bbox.join())), legs: J.legs.filter(l => !J.led.legs.some(t => Math.hypot(l[0] - t[0], l[1] - t[1]) < 1)) };
      let b2 = null; const busyOf = ([bx, by, bw, bh], M) => { if (!b2) { const m = wlGrow(all, w, h, p * .7); for (let i = 0; i < M.length; i++) if (M[i]) m[(by + (i / bw | 0)) * w + bx + i % bw] = 1; b2 = wlBusy(J2, map, m, rgb); } return b2; };
      try { return wlSplitLed(J2, map, rgb, busyOf, labels()); } catch (err) { return { ok: false, why: 'shape' }; }
    };
    const out = J.wires.map((v, k) => {
      if (!v.plugs.length || v.plugs.length > 2 || (v.kind === 'internal' && v.plugs.length !== 2) || (v.kind === 'external' && v.plugs.length !== 1)) return { ok: false, why: 'over' };
      let x0 = w, y0 = h, x1 = 0, y1 = 0, inPart = 0; for (const q of v.px) { const x = q % w, y = q / w | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (J.parts.some(b => x > b[0] && x < b[1] && y > b[2] && y < b[3])) inPart++; }
      if (inPart > v.px.length * .25) return { ok: false, why: 'part' };
      const e = Math.ceil(3.5 * p); x0 = Math.max(0, x0 - e); y0 = Math.max(0, y0 - e); x1 = Math.min(w - 1, x1 + e); y1 = Math.min(h - 1, y1 + e); const bw = x1 - x0 + 1, bh = y1 - y0 + 1, box = [x0, y0, bw, bh], core = new Uint8Array(bw * bh);
      for (const q of v.px) core[((q / w | 0) - y0) * bw + q % w - x0] = 1;
      const tight = wlGrow(core, bw, bh, p * .25); for (let i = 0; i < tight.length; i++) if (tight[i]) { const o = own[(y0 + (i / bw | 0)) * w + x0 + i % bw]; if (o && o !== k + 1) return { ok: false, why: 'over' }; }
      const wide = wlGrow(core, bw, bh, p * .95), skip = new Uint8Array(bw * bh), B = wlFill(J, map, rgb, busy, labels(), box, wide), cut = wlCut(J, rgb, B, core, wide, box, wlGrow(others(box, k, skip), bw, bh, p * .3)), rig = cut && wlRig(J, cut, box, v.plugs);
      if (!rig) return { ok: false, why: 'shape' };
      const patch = new Uint8ClampedArray(bw * bh * 4); for (let i = 0; i < bw * bh; i++) if (wide[i]) { for (let c = 0; c < 3; c++) patch[i * 4 + c] = B[c][i]; patch[i * 4 + 3] = 255; }
      return { ok: true, box, patch, rig };
    });
    return { wires: out, led: ledOf() };
  }
});
