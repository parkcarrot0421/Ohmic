part(() => {
  /* ---------- 점퍼선 선택선: 그림자를 빼고 점퍼선(선 + 머리)에만 딱 맞는 테두리 ----------
     인식이 찾은 자리(wv.px)는 그림자와 커넥터 둘레까지 넉넉하게 잡혀 있음. 그 안에서 점퍼선 색만 골라 테두리를 그림.
       그림자: 바탕보다 어둡지만 색은 바탕과 같음 / 점퍼선: 아주 어둡거나(검은 선·머리) 바탕과 색이 다름 */
  function wireMask(wv) {                          // 점퍼선만 남긴 모양 { x, y, w, h, m }. 알아보기 어려우면 null
    const W = cv.width, H = cv.height, d = imgData && imgData.data, px = wv.px, p = pitch || 14; if (!d || !px || !px.length) return null;
    let x0 = W, y0 = H, x1 = 0, y1 = 0; for (const q of px) { const x = q % W, y = q / W | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const e = Math.ceil(p * 1.2); x0 = Math.max(0, x0 - e); y0 = Math.max(0, y0 - e); x1 = Math.min(W - 1, x1 + e); y1 = Math.min(H - 1, y1 + e);
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1, n = bw * bh, inW = new Uint8Array(n), g = new Float32Array(n), cr = new Float32Array(n), cb = new Float32Array(n);
    for (const q of px) inW[((q / W | 0) - y0) * bw + q % W - x0] = 1;
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const i = y * bw + x, k = ((y0 + y) * W + x0 + x) * 4; g[i] = (d[k] + d[k + 1] + d[k + 2]) / 3; cr[i] = d[k] - d[k + 1]; cb[i] = d[k + 2] - d[k + 1]; }
    const near = wlGrow(inW, bw, bh, p * .35), S = Math.max(4, Math.round(p * .4)), tw = Math.ceil(bw / S), th = Math.ceil(bh / S), T = [0, 1, 2].map(() => new Float32Array(tw * th)), ok = new Float32Array(tw * th);   // 바탕: 점퍼선 둘레를 뺀 곳의 밝은 쪽
    for (let ty = 0; ty < th; ty++) for (let tx = 0; tx < tw; tx++) {
      const v = []; for (let y = ty * S; y < Math.min(bh, ty * S + S); y++) for (let x = tx * S; x < Math.min(bw, tx * S + S); x++) { const i = y * bw + x; if (!near[i]) v.push(i); }
      if (v.length < S) continue; v.sort((a, b) => g[a] - g[b]); const k = ty * tw + tx, top = v.slice((v.length * .5) | 0); ok[k] = 1;
      T[0][k] = g[v[(v.length * .72) | 0]]; T[1][k] = top.reduce((s, i) => s + cr[i], 0) / top.length; T[2][k] = top.reduce((s, i) => s + cb[i], 0) / top.length;
    }
    if (!ok.some(v => v)) return null;
    const B = wlSpread(T, ok, tw, th, 1.2), at = (c, x, y) => { const fx = Math.min(tw - 1.001, Math.max(0, x / S - .5)), fy = Math.min(th - 1.001, Math.max(0, y / S - .5)), ix = fx | 0, iy = fy | 0, a = fx - ix, b = fy - iy, k = iy * tw + ix, t = B[c]; return (t[k] * (1 - a) + t[k + 1 < tw * th ? k + 1 : k] * a) * (1 - b) + (t[k + tw < tw * th ? k + tw : k] * (1 - a) + t[k + tw + 1 < tw * th ? k + tw + 1 : k] * a) * b; };
    const r = new Float32Array(n), tint = new Float32Array(n);
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const i = y * bw + x; r[i] = g[i] / Math.max(8, at(0, x, y)); tint[i] = Math.hypot(cr[i] - at(1, x, y), cb[i] - at(2, x, y)); }
    const core = []; for (let i = 0; i < n; i++) if (inW[i]) core.push(i); core.sort((a, b) => r[a] - r[b]);
    const dk = core.slice(0, Math.max(1, (core.length * .4) | 0)), rw = r[core[(core.length * .25) | 0]], tw0 = dk.map(i => tint[i]).sort((a, b) => a - b)[dk.length >> 1], colored = tw0 > 30;
    const thr = colored ? Math.min(.88, rw + .55 * (1 - rw)) : Math.min(.6, rw + .3 * (1 - rw)), zone = wlGrow(inW, bw, bh, p * .15);
    const hole = new Uint8Array(n), hh = Math.round(p * .3);   // 보이는 구멍 자리: 점퍼선만큼 어둡지 않으면 점퍼선이 아님 (검은 머리 옆 구멍이 붙지 않게)
    for (const c of cells) { if (c.covered) continue; const cx = Math.round(c.px) - x0, cy = Math.round(c.py) - y0; if (cx < -hh || cy < -hh || cx >= bw + hh || cy >= bh + hh) continue; for (let y = Math.max(0, cy - hh); y <= Math.min(bh - 1, cy + hh); y++) for (let x = Math.max(0, cx - hh); x <= Math.min(bw - 1, cx + hh); x++) hole[y * bw + x] = 1; }
    let m = new Uint8Array(n); for (let i = 0; i < n; i++) if (zone[i] && r[i] < (hole[i] ? Math.min(thr, rw + .08) : thr) && (!colored || tint[i] > .45 * tw0 || r[i] < .42)) m[i] = 1;
    m = wlOpen(wlClose(m, bw, bh, Math.max(1.5, p * .08)), bw, bh, 1);
    const big = Math.max(p * p * .3, core.length * .03), out = new Uint8Array(n); let area = 0; for (const c of labelComps(m, bw, bh, big)) for (const i of c.px) { out[i] = 1; area++; }
    return area < core.length * .2 ? null : { x: x0, y: y0, w: bw, h: bh, m: out };
  }
  function wireRing(wv) {                          // 테두리 그림 (투명도). 한 번 만들면 선에 붙여 둠
    if (wv.ring !== undefined) return wv.ring;
    let k = wv.tightPx ? (() => { const W = cv.width; let x0 = W, y0 = cv.height, x1 = 0, y1 = 0; for (const q of wv.tightPx) { const x = q % W, y = q / W | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } x0 = Math.max(0, x0 - 4); y0 = Math.max(0, y0 - 4); x1 = Math.min(W - 1, x1 + 4); y1 = Math.min(cv.height - 1, y1 + 4); const w = x1 - x0 + 1, h = y1 - y0 + 1, m = new Uint8Array(w * h); for (const q of wv.tightPx) m[((q / W | 0) - y0) * w + q % W - x0] = 1; return { x: x0, y: y0, w, h, m }; })() : null;
    try { k = k || wireMask(wv); } catch { k = null; }
    if (!k) return (wv.ring = null);
    const pad = 4, w = k.w + pad * 2, h = k.h + pad * 2, m = new Uint8Array(w * h); for (let y = 0; y < k.h; y++) for (let x = 0; x < k.w; x++) m[(y + pad) * w + x + pad] = k.m[y * k.w + x];
    const dOut = wlDist2(m, w, h, 1), dIn = wlDist2(m, w, h, 0), a = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) { const t = m[i] ? .5 - Math.sqrt(dIn[i]) : Math.sqrt(dOut[i]) - .5; a[i] = Math.max(0, Math.min(1, 1.25 - Math.abs(t - 1.1) / 1.1)); }   // 점퍼선 바로 바깥 2px 정도, 가장자리는 부드럽게
    return (wv.ring = { x: k.x - pad, y: k.y - pad, w, h, a, c: null, color: '' });
  }
  let swatch = null;
  const rgbaOf = color => { const g2 = swatch || (swatch = (() => { const c = document.createElement('canvas'); c.width = c.height = 1; return c.getContext('2d', { willReadFrequently: true }); })()); g2.clearRect(0, 0, 1, 1); g2.fillStyle = color; g2.fillRect(0, 0, 1, 1); return g2.getImageData(0, 0, 1, 1).data; };   // 색 이름 → 숫자
  function drawRing(wv, color) {
    const R = wireRing(wv); if (!R) { ctx.fillStyle = color; const W0 = cv.width; for (const q of wv.outline) ctx.fillRect(q % W0, (q / W0) | 0, 1, 1); return; }   // 알아보지 못하면 예전 테두리
    if (R.color !== color) {
      const c = R.c || (R.c = document.createElement('canvas')); c.width = R.w; c.height = R.h; const g2 = c.getContext('2d'); const [cr, cg, cb, ca] = rgbaOf(color), im = g2.createImageData(R.w, R.h); for (let i = 0; i < R.a.length; i++) { const t = R.a[i]; if (!t) continue; im.data[i * 4] = cr; im.data[i * 4 + 1] = cg; im.data[i * 4 + 2] = cb; im.data[i * 4 + 3] = t * ca; }
      g2.putImageData(im, 0, 0); R.color = color;
    }
    ctx.drawImage(R.c, R.x, R.y);
  }
});
