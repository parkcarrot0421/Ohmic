part(() => {
  /* ---------- 편집: LED 떼어내기 (계산만) ----------
     렌즈(색이 진한 둥근 덩어리)는 사진 그대로 오려 쓰고, 가는 다리는 화면에서 새로 그림. 렌즈와 다리가 가리던 보드는 다른 칸의 무늬로 채움 */
  function wlSplitLed(J, map, rgb, busyOf, labels) {
    const { w, h, p } = J, L = J.led; if (!L || !L.legs || L.legs.length !== 2 || !L.px || !L.px.length) return { ok: false, why: 'legs' };
    let x0 = w, y0 = h, x1 = 0, y1 = 0, cx = 0, cy = 0; const grow = (x, y) => { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; };
    for (const q of L.px) { const x = q % w, y = q / w | 0; grow(x, y); cx += x; cy += y; } cx /= L.px.length; cy /= L.px.length;
    L.legs.forEach(t => grow(t[0], t[1]));
    const e = Math.ceil(2 * p); x0 = Math.max(0, Math.floor(x0 - e)); y0 = Math.max(0, Math.floor(y0 - e)); x1 = Math.min(w - 1, Math.ceil(x1 + e)); y1 = Math.min(h - 1, Math.ceil(y1 + e));   // 다리 끝은 소수점 좌표라 정수로
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1, n = bw * bh, box = [x0, y0, bw, bh], core = new Uint8Array(n), legs = new Uint8Array(n);
    for (const q of L.px) core[((q / w | 0) - y0) * bw + q % w - x0] = 1;
    const lens = wlClose(core, bw, bh, p * .2), R0 = Math.sqrt(L.px.length / Math.PI);
    L.legs.forEach(t => { const ax = t[0] - x0, ay = t[1] - y0, bx = cx - x0, by = cy - y0, m = Math.ceil(Math.hypot(bx - ax, by - ay)); for (let i = 0; i <= m; i++) { const x = Math.round(ax + (bx - ax) * i / m), y = Math.round(ay + (by - ay) * i / m); if (x >= 0 && y >= 0 && x < bw && y < bh) legs[y * bw + x] = 1; } });
    const legW = wlGrow(legs, bw, bh, p * .32), M = wlGrow(lens, bw, bh, p * .6); for (let i = 0; i < n; i++) if (legW[i]) M[i] = 1;
    const busy = busyOf(box, M), im = [0, 1, 2].map(c => { const t = new Float32Array(n); for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) t[y * bw + x] = rgb[c][(y0 + y) * w + x0 + x]; return t; });
    let B = wlFill(J, map, rgb, busy, labels, box, M);
    {                                                // 다리는 휘어 있으니, 채운 배경과 다르게 남은 가는 줄(렌즈와 이어진 것)을 찾아 한 번 더 채움
      const zone = wlGrow(M, bw, bh, p * 1.4), diff = new Uint8Array(n), nearLeg = wlGrow(legW, bw, bh, p * .9);
      for (let i = 0; i < n; i++) { const g = (y0 + (i / bw | 0)) * w + x0 + i % bw; if (zone[i] && (M[i] || !busy[g] || core[i] || nearLeg[i]) && (Math.abs(im[0][i] - B[0][i]) + Math.abs(im[1][i] - B[1][i]) + Math.abs(im[2][i] - B[2][i])) / 3 > 22) diff[i] = 1; }
      const other = new Uint8Array(n);              // 저항 같은 다른 부품의 몸통과 다리는 LED 다리 흔적으로 보지 않음
      for (const b of J.parts) for (let y = Math.max(0, Math.floor(b[2] - y0)); y <= Math.min(bh - 1, Math.ceil(b[3] - y0)); y++) for (let x = Math.max(0, Math.floor(b[0] - x0)); x <= Math.min(bw - 1, Math.ceil(b[1] - x0)); x++) other[y * bw + x] = 1;
      for (const [ax, ay, bx2, by2] of J.legs) { const m = Math.ceil(Math.hypot(bx2 - ax, by2 - ay)); for (let i = 0; i <= m; i++) { const x = Math.round(ax + (bx2 - ax) * i / m) - x0, y = Math.round(ay + (by2 - ay) * i / m) - y0; if (x >= 0 && y >= 0 && x < bw && y < bh) other[y * bw + x] = 1; } }
      const otherG = wlGrow(other, bw, bh, p * .35); for (let i = 0; i < n; i++) if (otherG[i] && !legW[i]) diff[i] = 0;
      const link = wlGrow(lens, bw, bh, p * .5); let add = 0;
      for (const c of labelComps(wlClose(diff, bw, bh, 1.5), bw, bh, 4)) if (c.px.some(i => link[i] || legW[i])) for (const i of c.px) if (!M[i]) { M[i] = 1; add++; }
      if (add) { const g2 = wlGrow(M, bw, bh, p * .15); for (let i = 0; i < n; i++) if (g2[i]) M[i] = 1; B = wlFill(J, map, rgb, busy, labels, box, M); }
    }
    const df = i => (Math.abs(im[0][i] - B[0][i]) + Math.abs(im[1][i] - B[1][i]) + Math.abs(im[2][i] - B[2][i])) / 3;
    const around = wlGrow(lens, bw, bh, p * .45), keep = new Uint8Array(n); for (let i = 0; i < n; i++) keep[i] = lens[i] || (around[i] && df(i) > 28) ? 1 : 0;   // 렌즈 + 투명한 테두리·빛 반사
    const body = wlBiggest(wlClose(keep, bw, bh, p * .12), bw, bh), soft = wlBlur(body, bw, bh, .8), al = new Float32Array(n), edge = wlGrow(body, bw, bh, 1); for (let i = 0; i < n; i++) al[i] = Math.min(1, soft[i] * 1.6) * edge[i];
    let sx0 = bw, sy0 = bh, sx1 = 0, sy1 = 0; for (let i = 0; i < n; i++) if (al[i] > .01) { const x = i % bw, y = i / bw | 0; if (x < sx0) sx0 = x; if (x > sx1) sx1 = x; if (y < sy0) sy0 = y; if (y > sy1) sy1 = y; }
    if (sx1 < sx0) return { ok: false, why: 'shape' };
    sx0 = Math.max(0, sx0 - 2); sy0 = Math.max(0, sy0 - 2); sx1 = Math.min(bw - 1, sx1 + 2); sy1 = Math.min(bh - 1, sy1 + 2);
    const SW = sx1 - sx0 + 1, SH = sy1 - sy0 + 1, pix = new Uint8ClampedArray(SW * SH * 4);
    for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) { const i = (sy0 + y) * bw + sx0 + x, o = (y * SW + x) * 4; pix[o] = im[0][i]; pix[o + 1] = im[1][i]; pix[o + 2] = im[2][i]; pix[o + 3] = al[i] * 255; }
    const col = [];                                  // 다리 색: 다리가 지나는 자리 중 바탕과 다른 곳
    for (let i = 0; i < n; i++) if (legs[i] && !around[i] && df(i) > 18) col.push(i);
    const med = c => { const v = col.map(i => im[c][i]).sort((a, b) => a - b); return v.length ? v[v.length >> 1] : 150; };
    const patch = new Uint8ClampedArray(n * 4); for (let i = 0; i < n; i++) if (M[i]) { for (let c = 0; c < 3; c++) patch[i * 4 + c] = B[c][i]; patch[i * 4 + 3] = 255; }
    return { ok: true, box, patch, sprite: { x: x0 + sx0, y: y0 + sy0, w: SW, h: SH, pix }, c: [cx, cy], r: R0, legs: L.legs.map(t => [t[0], t[1]]), holes: L.legs.map(t => [t[2], t[3]]), color: [med(0), med(1), med(2)] };
  }
});
