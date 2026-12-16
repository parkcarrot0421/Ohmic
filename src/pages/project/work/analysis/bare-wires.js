part(() => {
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
    const disc2 = disc.filter(k => { const dy = Math.round(k / w), dx = k - dy * w; return dx * dx + dy * dy <= 5; });   // 얇은 단선용 작은 원
    const open = (m, thin) => {
      const res = new Uint8Array(n), dk = thin ? disc2 : disc;
      for (let q = 5 * w; q < n - 5 * w; q++) { if (!m[q]) continue; let ok = true; for (const k of dk) if (!m[q + k]) { ok = false; break; } if (ok) for (const k of dk) res[q + k] = 1; }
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
    const comps = [];
    for (const color of Object.keys(masks)) {
      const thick = open(masks[color]), cs = labelComps(thick, w, h, .35 * U * U);
      if (color === 'black') { for (const c of cs) comps.push([color, c]); continue; }
      // 얇은 단선(아두이노 등 보드 밖에서 오는 선, 커넥터 없음)은 큰 원 열기에 지워짐: 작은 원으로 다시 열어 보드 가장자리까지 닿는 것만 씀
      // (전원줄 인쇄 줄처럼 가로로 길고 납작한 것은 뺌). 얇은 결과에 대부분 덮이는 굵은 조각은 얇은 쪽으로 대신함
      const thin = labelComps(open(masks[color], true), w, h, .35 * U * U).filter(c => !(c.maxy - c.miny < .7 * U && c.maxx - c.minx > 4 * U)).filter(c => c.px.some(q => { const x = q % w, y = (q / w) | 0; return !inside([x, y]) || x < x0 + .6 * U || x > x1 - .6 * U || y < y0 + .6 * U || y > y1 - .6 * U; }) && c.px.filter(q => thick[q]).length < .5 * c.px.length);
      const lab = new Int32Array(n).fill(-1); thin.forEach((c, k) => { for (const q of c.px) lab[q] = k; });
      for (const c of cs) if (c.px.filter(q => lab[q] >= 0).length < .5 * c.px.length) comps.push([color, c]);
      for (const c of thin) comps.push([color, c]);
    }
    for (const [color, c] of comps) {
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
      if (t.color === 'black') {                                                                            // 사진 테두리를 따라 길게 붙은 검은 띠 = 보드 너머 바탕(책상·사진 밖)이 보인 것
        let hug = 0; for (const q of t.path) { const [x, y] = toImg(q[0], q[1]); if (Math.min(x, y, W0 - 1 - x, H0 - 1 - y) < 1.3 * p) hug++; }
        if (hug > .7 * t.path.length) continue;
      }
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
    for (const a of list) for (const b of list) if (a !== b && a.ends.some(e => b.path.some(q => hyp(q, e.tip) < .6 * U))) a.vague = b.vague = true;   // 서로 닿은 선은 한 선인지 불확실 (나란히 한 칸 떨어진 선은 닿은 게 아님)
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

});
