part(() => {
  /* ---------- 편집: LED 떼어내기 (계산만) ----------
     · 렌즈: 사진에서 오린 그림 (저항 다리 같은 다른 부품은 빼고)
     · LED 다리: 사진 속 다리를 선처럼 오려 둠 → 옮기면 휜 모양 그대로 새 구멍까지 늘이고 돌려 그림
     · 저항 다리: LED에 가려져 안 보이던 부분은 보이는 다리의 굵기·색·방향을 이어 구멍까지 그려 둠 (LED를 옮기면 드러남) */
  function wlBgOf(im, bw, bh, p) {                  // 칸마다 바탕(보드) 밝기와 색: 밝은 쪽
    const S = Math.max(4, Math.round(p * .45)), tw = Math.ceil(bw / S), th = Math.ceil(bh / S), T = [0, 1, 2].map(() => new Float32Array(tw * th)), ok = new Float32Array(tw * th);
    for (let ty = 0; ty < th; ty++) for (let tx = 0; tx < tw; tx++) { const v = []; for (let y = ty * S; y < Math.min(bh, ty * S + S); y++) for (let x = tx * S; x < Math.min(bw, tx * S + S); x++) v.push(y * bw + x); const g = i => im[0][i] + im[1][i] + im[2][i]; v.sort((a, b) => g(a) - g(b)); const top = v.slice((v.length * .55) | 0, (v.length * .9) | 0); if (!top.length) continue; const k = ty * tw + tx; ok[k] = 1; for (let c = 0; c < 3; c++) T[c][k] = top.reduce((s, i) => s + im[c][i], 0) / top.length; }
    const B = wlSpread(T, ok, tw, th, 1.5), out = [0, 1, 2].map(() => new Float32Array(bw * bh));
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const fx = Math.min(tw - 1.001, Math.max(0, x / S - .5)), fy = Math.min(th - 1.001, Math.max(0, y / S - .5)), ix = fx | 0, iy = fy | 0, a = fx - ix, b = fy - iy, k = iy * tw + ix, k1 = Math.min(k + 1, tw * th - 1), k2 = Math.min(k + tw, tw * th - 1), k3 = Math.min(k + tw + 1, tw * th - 1); for (let c = 0; c < 3; c++) out[c][y * bw + x] = (B[c][k] * (1 - a) + B[c][k1] * a) * (1 - b) + (B[c][k2] * (1 - a) + B[c][k3] * a) * b; }
    return out;
  }
  const wlSeg = (m, bw, bh, a, b, r) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])) + 1, R = Math.ceil(r); for (let i = 0; i <= n; i++) { const cx = a[0] + (b[0] - a[0]) * i / n, cy = a[1] + (b[1] - a[1]) * i / n; for (let y = Math.max(0, Math.floor(cy - R)); y <= Math.min(bh - 1, Math.ceil(cy + R)); y++) for (let x = Math.max(0, Math.floor(cx - R)); x <= Math.min(bw - 1, Math.ceil(cx + R)); x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) m[y * bw + x] = 1; } };
  function wlGrowFrom(seed, allow, bw, bh) {        // seed 에서 allow 를 따라 이어진 곳 (8방향)
    const out = new Uint8Array(bw * bh), st = []; for (let i = 0; i < seed.length; i++) if (seed[i] && allow[i]) { out[i] = 1; st.push(i); }
    while (st.length) { const i = st.pop(), x = i % bw, y = i / bw | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= bw || Y >= bh) continue; const j = Y * bw + X; if (allow[j] && !out[j]) { out[j] = 1; st.push(j); } } }
    return out;
  }
  function wlPath(mask, bw, bh, from, n, stop) {     // mask 안에서 from 부터 stop 에 처음 닿는 곳까지 가는 중심선 (n 점)
    const dist = new Int32Array(bw * bh).fill(-1); let cur = []; for (let i = 0; i < mask.length; i++) if (mask[i] && Math.hypot(i % bw - from[0], (i / bw | 0) - from[1]) < 2.5) { dist[i] = 0; cur.push(i); }
    if (!cur.length) { let b = -1, bd = 1e9; for (let i = 0; i < mask.length; i++) if (mask[i]) { const d = Math.hypot(i % bw - from[0], (i / bw | 0) - from[1]); if (d < bd) { bd = d; b = i; } } if (b < 0) return null; dist[b] = 0; cur = [b]; }
    let t = 0, end = -1; const nb = [-1, 1, -bw, bw, -bw - 1, -bw + 1, bw - 1, bw + 1];
    while (cur.length && end < 0) { t++; const nx = []; for (const i of cur) { const x = i % bw; for (const o of nb) { const j = i + o, X = j % bw; if (j < 0 || j >= mask.length || Math.abs(X - x) > 1 || !mask[j] || dist[j] >= 0) continue; dist[j] = t; nx.push(j); if (stop[j] && end < 0) end = j; } } cur = nx; }
    if (end < 0) return null;
    const pts = []; for (let i = end; ;) { pts.push([i % bw, i / bw | 0]); if (!dist[i]) break; let nxt = -1; const x = i % bw; for (const o of nb) { const j = i + o; if (j >= 0 && j < mask.length && Math.abs(j % bw - x) <= 1 && dist[j] === dist[i] - 1) { nxt = j; break; } } if (nxt < 0) break; i = nxt; }   // 거슬러 올라가며 길을 남김
    pts.push(from.slice()); pts.reverse(); if (pts.length < 4) return null;
    return wlEven(wlSmooth(pts, 2), n);
  }
  function wlSplitLed(J, map, rgb, busyOf, labels) {
    const { w, h, p } = J, L = J.led; if (!L || !L.legs || L.legs.length !== 2 || !L.px || !L.px.length) return { ok: false, why: 'legs' };
    let x0 = w, y0 = h, x1 = 0, y1 = 0, cx = 0, cy = 0; const grow = (x, y) => { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; };
    for (const q of L.px) { const x = q % w, y = q / w | 0; grow(x, y); cx += x; cy += y; } cx /= L.px.length; cy /= L.px.length;
    L.legs.forEach(t => grow(t[0], t[1])); if (J.res) J.res.legs.forEach(t => grow(t[0], t[1]));
    const e = Math.ceil(2 * p); x0 = Math.max(0, Math.floor(x0 - e)); y0 = Math.max(0, Math.floor(y0 - e)); x1 = Math.min(w - 1, Math.ceil(x1 + e)); y1 = Math.min(h - 1, Math.ceil(y1 + e));   // 다리 끝은 소수점 좌표라 정수로
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1, n = bw * bh, box = [x0, y0, bw, bh], loc = q => [q[0] - x0, q[1] - y0];
    const im = [0, 1, 2].map(c => { const t = new Float32Array(n); for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) t[y * bw + x] = rgb[c][(y0 + y) * w + x0 + x]; return t; });
    const core = new Uint8Array(n); for (const q of L.px) core[((q / w | 0) - y0) * bw + q % w - x0] = 1;
    const lens = wlClose(core, bw, bh, p * .2), R0 = Math.sqrt(L.px.length / Math.PI), C0 = loc([cx, cy]);
    /* 다리처럼 보이는 곳: 바탕보다 조금 어둡고 색이 없는 가는 금속. 보이는 구멍 자리는 뺌 */
    const bg = wlBgOf(im, bw, bh, p), legLike = new Uint8Array(n), hole = new Uint8Array(n), hh = Math.round(p * .27);
    for (const c of J.cells) { const X = Math.round(c.px) - x0, Y = Math.round(c.py) - y0; if (X < -hh || Y < -hh || X >= bw + hh || Y >= bh + hh) continue; for (let y = Math.max(0, Y - hh); y <= Math.min(bh - 1, Y + hh); y++) for (let x = Math.max(0, X - hh); x <= Math.min(bw - 1, X + hh); x++) hole[y * bw + x] = 1; }
    for (let i = 0; i < n; i++) { const g = (im[0][i] + im[1][i] + im[2][i]) / 3, b = (bg[0][i] + bg[1][i] + bg[2][i]) / 3, r = g / Math.max(8, b), ch = Math.max(Math.abs(im[0][i] - im[1][i]), Math.abs(im[1][i] - im[2][i]), Math.abs(im[0][i] - im[2][i])) - Math.max(Math.abs(bg[0][i] - bg[1][i]), Math.abs(bg[1][i] - bg[2][i]), Math.abs(bg[0][i] - bg[2][i])); const gm = im[1][i] >= im[0][i] && im[1][i] >= im[2][i]; legLike[i] = r < .93 && r > .2 && (!hole[i] || r > .5) ? (ch < 32 ? 1 : gm && ch < 85 ? 2 : 0) : 0; }   // 1: 색 없는 금속, 2: 옆 LED의 초록 빛이 비친 금속 (보드의 빨강·파랑 줄은 아님)
    const legOK = wlClose(legLike.map(v => (v === 1 ? 1 : 0)), bw, bh, 1.5), legTint = wlClose(legLike.map(v => (v ? 1 : 0)), bw, bh, 1.5);
    /* 저항 다리: 저항 몸통에서 구멍 쪽으로 이어진 다리 */
    let resM = new Uint8Array(n), resBody = null; const resLegs = [];
    if (J.res) {
      const b = J.res.bbox, tan = new Uint8Array(n);       // 저항 몸통: 상자 안의 황토색 (인식한 상자는 넉넉해서 그대로 쓰지 않음)
      for (let y = Math.max(0, Math.floor(b[2] - y0)); y <= Math.min(bh - 1, Math.ceil(b[3] - y0)); y++) for (let x = Math.max(0, Math.floor(b[0] - x0)); x <= Math.min(bw - 1, Math.ceil(b[1] - x0)); x++) { const i = y * bw + x, R = im[0][i], G = im[1][i], Bc = im[2][i]; if (R > 70 && R - Bc > 38 && R >= G && !core[i]) tan[i] = 1; }
      const body = wlBiggest(wlClose(tan, bw, bh, p * .25), bw, bh); resBody = body; let bx = 0, by = 0, bn = 0; for (let i = 0; i < n; i++) if (body[i]) { bx += i % bw; by += i / bw | 0; bn++; }
      if (bn > p * p * .3) {
        const Bc = [bx / bn, by / bn], cor = new Uint8Array(n), lensCore = wlGrow(core, bw, bh, p * .08);
        J.res.legs.forEach(t => wlSeg(cor, bw, bh, loc(t), Bc, p * 1.4));
        const allow = new Uint8Array(n); for (let i = 0; i < n; i++) allow[i] = (legTint[i] && cor[i] && !lensCore[i]) || body[i] ? 1 : 0;
        resM = wlGrowFrom(wlGrow(body, bw, bh, 2), allow, bw, bh); for (let i = 0; i < n; i++) if (body[i]) resM[i] = 0;
        const bodyStop = wlGrow(body, bw, bh, 2);
        J.res.legs.forEach(t => { const H = loc(t); if (H[0] < 0 || H[1] < 0 || H[0] >= bw || H[1] >= bh) return; let b2 = -1, bd = 1e9; for (let i = 0; i < n; i++) if (resM[i]) { const d = Math.hypot(i % bw - H[0], (i / bw | 0) - H[1]); if (d < bd) { bd = d; b2 = i; } } if (b2 < 0 || bd > Math.hypot(H[0] - Bc[0], H[1] - Bc[1])) return;
          const end = [b2 % bw, b2 / bw | 0], vis = wlPath(resM, bw, bh, end, 40, bodyStop); if (vis) resLegs.push({ H, end, vis, hidden: bd > p * .55 }); });   // 구멍부터 몸통까지 저항 다리의 중심선. 구멍까지 이어지지 않으면 가려진 다리
      }
    }
    const resG = wlGrow(resM, bw, bh, 1.5);
    /* LED 다리 */
    const legs = L.legs.map(t => {
      const H = loc(t), cor = new Uint8Array(n); wlSeg(cor, bw, bh, H, C0, p * 2.2);   // 다리는 렌즈 가운데로 곧게 가지 않고 옆으로 휘어 나오기도 해서 넉넉히
      const allow = new Uint8Array(n); for (let i = 0; i < n; i++) allow[i] = legOK[i] && cor[i] && !resG[i] && !lens[i] ? 1 : 0;
      const seed = new Uint8Array(n); wlSeg(seed, bw, bh, H, H, p * .5); const m = wlGrowFrom(seed, allow, bw, bh), touch = wlGrow(lens, bw, bh, p * .75);
      let reach = false, cnt = 0; for (let i = 0; i < n; i++) if (m[i]) { cnt++; if (touch[i]) reach = true; }
      return { H, m: reach && cnt > p * 1.5 ? m : null };
    });
    /* 메울 자리: 렌즈 둘레 + LED 다리 (저항 다리도 메운 뒤 다시 그림) */
    const legW = new Uint8Array(n); legs.forEach(g => { if (g.m) { const gg = wlGrow(g.m, bw, bh, p * .22); for (let i = 0; i < n; i++) if (gg[i]) legW[i] = 1; } else wlSeg(legW, bw, bh, g.H, C0, p * .3); });
    const M = wlGrow(lens, bw, bh, p * .6); for (let i = 0; i < n; i++) if (legW[i]) M[i] = 1;   // 저항 다리도 메운 뒤 아래에서 다시 그림
    { const lit = new Uint8Array(n), gl = wlGrow(lens, bw, bh, p * 1.1); for (let i = 0; i < n; i++) if (resM[i] && gl[i]) lit[i] = 1; const lg = wlGrow(lit, bw, bh, 2); for (let i = 0; i < n; i++) if (lg[i]) M[i] = 1; }   // LED 빛이 비친 저항 다리도 다시 그림
    const busy = busyOf(box, M), objs = wlGrow(legTint, bw, bh, 2), glow0 = wlGrow(lens, bw, bh, p * 1.1), rb = resBody ? wlGrow(resBody, bw, bh, p * .3) : null;
    for (let i = 0; i < n; i++) {                      // 상자 안의 맨 보드 자리는 무늬·밝기 기준으로 씀 (저항·다리 둘레를 통째로 빼면 그 옆이 밝게 뜸)
      if (M[i] || objs[i] || glow0[i] || (rb && rb[i])) continue;
      const g = (im[0][i] + im[1][i] + im[2][i]) / 3, b = (bg[0][i] + bg[1][i] + bg[2][i]) / 3, ch = Math.max(Math.abs(im[0][i] - im[1][i]), Math.abs(im[1][i] - im[2][i]), Math.abs(im[0][i] - im[2][i])) - Math.max(Math.abs(bg[0][i] - bg[1][i]), Math.abs(bg[1][i] - bg[2][i]), Math.abs(bg[0][i] - bg[2][i]));
      if (g > b * .9 && g < b * 1.12 && Math.abs(ch) < 22) busy[(y0 + (i / bw | 0)) * w + x0 + i % bw] = 0;
    }
    const B = wlFill(J, map, rgb, busy, labels, box, M);
    const df = i => (Math.abs(im[0][i] - B[0][i]) + Math.abs(im[1][i] - B[1][i]) + Math.abs(im[2][i] - B[2][i])) / 3;
    /* 렌즈 그림: 렌즈 + 투명한 테두리·빛 반사 (다른 부품과 다리는 빼고) */
    const lc = [0, 0, 0]; let ln = 0; for (let i = 0; i < n; i++) if (core[i]) { for (let c = 0; c < 3; c++) lc[c] += im[c][i]; ln++; } const lm = (lc[0] + lc[1] + lc[2]) / 3 / Math.max(1, ln), lv = lc.map(v => v / Math.max(1, ln) - lm), ll = Math.hypot(...lv) || 1;   // 렌즈 색의 방향
    const offHue = i => { const g = (im[0][i] + im[1][i] + im[2][i]) / 3, v = [im[0][i] - g, im[1][i] - g, im[2][i] - g], l = Math.hypot(...v); return l > 10 && (v[0] * lv[0] + v[1] * lv[1] + v[2] * lv[2]) / (l * ll) < .5; };   // 렌즈와 다른 색 (보드의 빨강·파랑 줄)
    const legsC = loc([(L.legs[0][0] + L.legs[1][0]) / 2, (L.legs[0][1] + L.legs[1][1]) / 2]), dn = [legsC[0] - C0[0], legsC[1] - C0[1]], aroundTop = wlGrow(lens, bw, bh, p * .3), around = wlGrow(lens, bw, bh, p * .45).map((v, i) => v && ((i % bw - C0[0]) * dn[0] + ((i / bw | 0) - C0[1]) * dn[1] > 0 || aroundTop[i]) ? 1 : 0), lensE = wlGrow(lens, bw, bh, p * .35), keep = new Uint8Array(n); for (let i = 0; i < n; i++) keep[i] = (lens[i] || (around[i] && df(i) > 28 && !offHue(i) && !(legOK[i] && !lensE[i]))) && !resG[i] && !(legW[i] && !lensE[i]) ? 1 : 0;   // 렌즈 밑(다리 쪽)의 투명한 테두리(그 속에 비친 다리 포함)는 렌즈 그림에 넣고, 더 바깥의 다리와 렌즈 위쪽의 보드 조각은 뺌
    const body = wlBiggest(wlClose(keep, bw, bh, p * .12), bw, bh), soft = wlBlur(body, bw, bh, .8), edge = wlGrow(body, bw, bh, 1), al = new Float32Array(n); for (let i = 0; i < n; i++) al[i] = Math.min(1, soft[i] * 1.6) * edge[i];
    let sx0 = bw, sy0 = bh, sx1 = 0, sy1 = 0; for (let i = 0; i < n; i++) if (al[i] > .01) { const x = i % bw, y = i / bw | 0; if (x < sx0) sx0 = x; if (x > sx1) sx1 = x; if (y < sy0) sy0 = y; if (y > sy1) sy1 = y; }
    if (sx1 < sx0) return { ok: false, why: 'shape' };
    sx0 = Math.max(0, sx0 - 2); sy0 = Math.max(0, sy0 - 2); sx1 = Math.min(bw - 1, sx1 + 2); sy1 = Math.min(bh - 1, sy1 + 2);
    const SW = sx1 - sx0 + 1, SH = sy1 - sy0 + 1, pix = new Uint8ClampedArray(SW * SH * 4);
    for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) { const i = (sy0 + y) * bw + sx0 + x, o = (y * SW + x) * 4, a = al[i]; pix[o] = im[0][i] * a; pix[o + 1] = im[1][i] * a; pix[o + 2] = im[2][i] * a; pix[o + 3] = a * 255; }
    /* LED 다리 그림: 구멍 → 렌즈 */
    const lensStop = wlGrow(lens, bw, bh, p * .55);
    const nearOn = (line, x, y) => { let bd = 1e9, side = 1, cap = false; for (let k = 1; k < line.length; k++) { const A = line[k - 1], Bq = line[k], X = Bq[0] - A[0], Y = Bq[1] - A[1], t0 = ((x - A[0]) * X + (y - A[1]) * Y) / (X * X + Y * Y || 1), tt = Math.max(0, Math.min(1, t0)), dx = x - A[0] - X * tt, dy = y - A[1] - Y * tt, d = Math.hypot(dx, dy); if (d < bd) { bd = d; side = Math.sign(dx * -Y + dy * X) || 1; cap = (k === 1 && t0 < 0) || (k === line.length - 1 && t0 > 1); } } return [bd, side, cap]; };
    const crossOf = (line, skip) => {                 // 다리 단면: 중심선 둘레 화소의 바탕 대비 밝기를 거리별 가운데값으로 → 굵기·빛·가장자리가 사진 그대로
      const Wd = Math.max(3, p * .3), NB = 15, bins = Array.from({ length: NB }, () => [[], [], []]);
      let lx0 = 1e9, ly0 = 1e9, lx1 = -1e9, ly1 = -1e9; line.forEach(q => { lx0 = Math.min(lx0, q[0]); ly0 = Math.min(ly0, q[1]); lx1 = Math.max(lx1, q[0]); ly1 = Math.max(ly1, q[1]); });
      for (let y = Math.max(0, Math.floor(ly0 - Wd)); y <= Math.min(bh - 1, Math.ceil(ly1 + Wd)); y++) for (let x = Math.max(0, Math.floor(lx0 - Wd)); x <= Math.min(bw - 1, Math.ceil(lx1 + Wd)); x++) {
        const i = y * bw + x; if (skip[i]) continue; const [d, sd, cap] = nearOn(line, x, y); if (cap || d >= Wd) continue;
        const b = Math.min(NB - 1, ((sd * d + Wd) / (2 * Wd) * NB) | 0); for (let c = 0; c < 3; c++) bins[b][c].push(im[c][i] / Math.max(8, bg[c][i]));
      }
      const med = v => { if (v.length < 3) return null; const t = v.slice().sort((a, b) => a - b); return t[t.length >> 1]; };
      const prof = [0, 1, 2].map(c => bins.map(b => med(b[c])));
      if (prof[0].filter(v => v != null).length < NB * .6) return null;
      for (let c = 0; c < 3; c++) { const out = prof[c].filter((v, k) => v != null && Math.abs(k - (NB - 1) / 2) > NB * .32), base = out.length ? out.reduce((a, b) => a + b, 0) / out.length : 1; for (let k = 0; k < NB; k++) prof[c][k] = prof[c][k] == null ? 1 : prof[c][k] / Math.max(.2, base); }   // 바깥(보드) = 1
      const lum = k => (prof[0][k] + prof[1][k] + prof[2][k]) / 3, mid = (NB - 1) / 2; let lo = -1, hi = -1;
      for (let k = 0; k < NB; k++) if (lum(k) < .9 && Math.abs(k - mid) < NB * .3) { if (lo < 0) lo = k; hi = k; }
      if (lo < 0) return null;
      for (let k = 0; k < NB; k++) if (k < lo - 1 || k > hi + 1) for (let c = 0; c < 3; c++) prof[c][k] = 1;   // 다리 몸 바깥은 건드리지 않음 (옆 구멍 같은 것이 따라오지 않게)
      for (let c = 0; c < 3; c++) for (let k = 0; k < NB; k++) prof[c][k] = Math.min(1.25, prof[c][k]);
      return { RR: Wd, prof };
    };
    const skipLed = new Uint8Array(n), lensBig = wlGrow(lens, bw, bh, p * .45); for (let i = 0; i < n; i++) skipLed[i] = lensBig[i] || resG[i] || hole[i] ? 1 : 0;
    const texOf = (line, pf) => {                       // 다리 그림: 중심선을 따라 사진 속 다리의 색을 그대로 떠 둠 → 옮겨도 빛·색이 사진과 같고, 뒤가 비치지 않게 덮어 그림
      const NB = pf.prof[0].length, lum = k => (pf.prof[0][k] + pf.prof[1][k] + pf.prof[2][k]) / 3, mid = (NB - 1) / 2; let lo = -1, hi = -1;
      for (let k = 0; k < NB; k++) if (lum(k) < .95 && Math.abs(k - mid) < NB * .35) { if (lo < 0) lo = k; hi = k; }
      const dOf = k => ((k + .5) / NB * 2 - 1) * pf.RR, body = [dOf(lo) - pf.RR / NB * 2, dOf(hi) + pf.RR / NB * 2];   // 밝은 가장자리까지 넣음   // 다리 몸의 폭 (중심선에서의 거리)
      const NA = 48, TB = 9, col = [0, 1, 2].map(() => new Float32Array(NA * TB)), ok = new Uint8Array(NA * TB), seg = [0];
      for (let k = 1; k < line.length; k++) seg.push(seg[k - 1] + Math.hypot(line[k][0] - line[k - 1][0], line[k][1] - line[k - 1][1]));
      const tot = seg[seg.length - 1] || 1, at = s0 => { let k = 1; while (k < line.length - 1 && seg[k] < s0) k++; const A = line[k - 1], Bq = line[k], L0 = seg[k] - seg[k - 1] || 1, f = Math.max(0, Math.min(1, (s0 - seg[k - 1]) / L0)); return [A[0] + (Bq[0] - A[0]) * f, A[1] + (Bq[1] - A[1]) * f, -(Bq[1] - A[1]) / L0, (Bq[0] - A[0]) / L0]; };
      const smp = (ch, x, y) => { const X = Math.max(0, Math.min(bw - 1.001, x)), Y = Math.max(0, Math.min(bh - 1.001, y)), ix = X | 0, iy = Y | 0, a = X - ix, b = Y - iy, i = iy * bw + ix; return (ch[i] * (1 - a) + ch[i + 1] * a) * (1 - b) + (ch[i + bw] * (1 - a) + ch[i + bw + 1] * a) * b; };
      for (let a = 0; a < NA; a++) { const [px, py, nx, ny] = at((a + .5) / NA * tot); for (let b = 0; b < TB; b++) {
        const d = body[0] + (b + .5) / TB * (body[1] - body[0]), x = px + nx * d, y = py + ny * d, i = Math.round(Math.max(0, Math.min(bh - 1, y))) * bw + Math.round(Math.max(0, Math.min(bw - 1, x)));
        if (resG[i] || al[i] > .05 || hole[i] && !legOK[i]) continue;   // 저항 다리, 렌즈 그림이 덮는 곳, 다리가 아닌 구멍은 빼고 옆에서 채움
        for (let c = 0; c < 3; c++) col[c][a * TB + b] = smp(im[c], x, y); ok[a * TB + b] = 1;
      } }
      const all = [0, 0, 0]; let na = 0; for (let j = 0; j < NA * TB; j++) if (ok[j]) { for (let c = 0; c < 3; c++) all[c] += col[c][j]; na++; }
      if (!na) return {};
      for (let b = 0; b < TB; b++) for (let a = 0; a < NA; a++) { const j = a * TB + b; if (ok[j]) continue; let best = -1, bd = 1e9; for (let a2 = 0; a2 < NA; a2++) if (ok[a2 * TB + b] && Math.abs(a2 - a) < bd) { bd = Math.abs(a2 - a); best = a2; } for (let c = 0; c < 3; c++) col[c][j] = best < 0 ? all[c] / na : col[c][best * TB + b]; }   // 빈 칸은 같은 줄의 가까운 칸으로
      return { col, NA, TB, body };
    };
    const lensRim = wlGrow(lens, bw, bh, p * .3);
    const wlTrace = (m, H) => {                         // 구멍에서 다리 방향을 따라 걸어감: 다리가 끝나거나, 렌즈에 닿거나, 크게 꺾이는 곳(렌즈 둘레의 투명한 테두리로 새는 곳)에서 멈춤
      const on = (x, y) => { const X = Math.round(x), Y = Math.round(y); return X >= 0 && Y >= 0 && X < bw && Y < bh ? m[Y * bw + X] : 0; }, inLens = (x, y) => { const X = Math.round(x), Y = Math.round(y); return X >= 0 && Y >= 0 && X < bw && Y < bh && lensRim[Y * bw + X]; };
      const toC = Math.atan2(C0[1] - H[1], C0[0] - H[0]); let hd = null, top = 0;   // 처음 방향: 렌즈 쪽 반원에서 구멍 밖(.35칸~1.3칸)으로 다리가 가장 길게 이어지는 쪽
      for (let da = -88; da <= 88; da += 4) { const t = toC + da * Math.PI / 180, u = [Math.cos(t), Math.sin(t)]; let sc = 0, nn = 0; for (let d = p * .35; d <= p * 1.3; d += 1) { nn++; if (on(H[0] + u[0] * d, H[1] + u[1] * d)) sc++; } sc /= nn; if (sc > top) { top = sc; hd = u; } }
      if (!hd || top < .5) return null;
      const st = Math.max(1, p * .12), probe = p * .45, pts = [H.slice()]; let P = H.slice(), len = 0, miss = 0, dMin = 1e9, kMin = 1;
      for (let it = 0; it < 400; it++) {
        let best = null; for (let da = -36; da <= 36; da += 4) {
          const t = Math.atan2(hd[1], hd[0]) + da * Math.PI / 180, u = [Math.cos(t), Math.sin(t)]; let sc = 0, nn = 0;
          for (let d = st; d <= probe; d += 1) { nn++; if (on(P[0] + u[0] * d, P[1] + u[1] * d)) sc++; }
          sc = sc / nn - Math.abs(da) / 400; if (!best || sc > best.sc) best = { sc, u };
        }
        const N = [P[0] + best.u[0] * st, P[1] + best.u[1] * st];
        if (inLens(N[0], N[1])) { pts.push(N); break; }
        if (best.sc < .55 || !on(N[0], N[1])) { if (len < p * .45 && ++miss < 6) { P = N; len += st; continue; } break; }   // 구멍 자리는 다리가 안 보여도 건너감
        const turn = best.u[0] * hd[0] + best.u[1] * hd[1]; hd = [hd[0] * .6 + best.u[0] * .4, hd[1] * .6 + best.u[1] * .4]; const hl = Math.hypot(...hd); hd = [hd[0] / hl, hd[1] / hl];
        const dc = Math.hypot(N[0] - C0[0], N[1] - C0[1]); if (dc < dMin) { dMin = dc; kMin = pts.length + 1; }
        if (turn < Math.cos(30 * Math.PI / 180) || dc > dMin + p * .15) break;   // 다리는 렌즈로 다가감: 렌즈에서 멀어지기 시작하면 다리가 아닌 것(렌즈 테두리·그림자)을 따라가는 것
        P = N; len += st; pts.push(N);
      }
      pts.length = Math.min(pts.length, Math.max(kMin, 2)); if (wlLen(pts) < p * .7 || pts.length < 4) return null;
      return wlEven(wlSmooth(pts, 1.5), 20);
    };
    const lensNear = wlGrow(lens, bw, bh, p * .8);
    const legOut = legs.map(g => {                     // LED 다리: 구멍 → 렌즈 의 중심선(휜 모양)과 굵기·단면 색
      if (!g.m) return null; const c = wlTrace(g.m, g.H) || wlPath(g.m, bw, bh, g.H, 20, lensStop) || wlPath(g.m, bw, bh, g.H, 20, lensNear); if (!c) return null;   // 다리를 따라 끝까지. 못 따라가면 렌즈 바로 밑까지, 그래도 못 가면 조금 떨어진 곳까지
      const pf = crossOf(c, skipLed); if (!pf) return null;
      return { c: c.map(q => [q[0] + x0, q[1] + y0]), ...pf, ...texOf(c, pf) };
    });
    const nearLens = wlGrow(lens, bw, bh, p * .9), underLens = H => { const x = Math.round(H[0]), y = Math.round(H[1]); return x >= 0 && y >= 0 && x < bw && y < bh && (al[y * bw + x] > .3 || nearLens[y * bw + x]); };   // 렌즈 바로 옆 구멍에 꽂혀 다리가 안 보이던 것
    [0, 1].forEach(i => { if (!legOut[i] && legOut[1 - i]) legOut[i] = { ...legOut[1 - i], copy: true, hidden: underLens(legs[i].H) }; });   // 한쪽 다리를 못 찾으면 다른 쪽 다리 모양을 씀. 렌즈 밑에 가려 안 보이던 다리는 옮겨도 그리지 않음
    /* 가려졌던 저항 다리: 보이는 끝의 방향으로 나와 구멍으로 들어가게 이어 그림 */
    const patch = new Uint8ClampedArray(n * 4); for (let i = 0; i < n; i++) if (M[i]) { for (let c = 0; c < 3; c++) patch[i * 4 + c] = B[c][i]; patch[i * 4 + 3] = 255; }
    const glow = wlGrow(lens, bw, bh, p * 1.1), bodyG = resBody ? wlGrow(resBody, bw, bh, p * .25) : new Uint8Array(n), skipRes = new Uint8Array(n); for (let i = 0; i < n; i++) skipRes[i] = glow[i] || bodyG[i] || hole[i] || legW[i] ? 1 : 0;
    const painted = new Uint8Array(n), skipRes2 = new Uint8Array(n), dr = [1, .85, .6, .52, .58, .75, .6, .52, .6, .85, 1], DEFR = { RR: p * .17, prof: [dr, dr, dr] };
    for (let i = 0; i < n; i++) skipRes2[i] = lens[i] || bodyG[i] || hole[i] || legW[i] ? 1 : 0;
    const paintLeg = (dst, line, pf, inside, base, mark) => {   // 단면 색을 바탕에 곱해 그림 (칸 사이는 이어서)
      const { RR, prof } = pf, NB = prof[0].length; let lx0 = 1e9, ly0 = 1e9, lx1 = -1e9, ly1 = -1e9; line.forEach(q => { lx0 = Math.min(lx0, q[0]); ly0 = Math.min(ly0, q[1]); lx1 = Math.max(lx1, q[0]); ly1 = Math.max(ly1, q[1]); });
      for (let y = Math.max(0, Math.floor(ly0 - RR)); y <= Math.min(bh - 1, Math.ceil(ly1 + RR)); y++) for (let x = Math.max(0, Math.floor(lx0 - RR)); x <= Math.min(bw - 1, Math.ceil(lx1 + RR)); x++) {
        const i = y * bw + x; if (!inside(i)) continue; const [bd, side] = nearOn(line, x, y); if (bd >= RR) continue; if (mark) mark[i] = 1;
        const u = Math.max(0, Math.min(NB - 1, (side * bd + RR) / (2 * RR) * NB - .5)), k = Math.min(NB - 2, u | 0), f = u - k, b0 = base(i);
        for (let c = 0; c < 3; c++) dst[i * 4 + c] = Math.min(255, b0[c] * (prof[c][k] * (1 - f) + prof[c][k + 1] * f));
      }
    };
    for (const rl of resLegs) {                          // 저항 다리: 메운 자리 안에서는 보이는 다리의 굵기·색으로 다시 그림 (LED 빛이 비친 곳, 가려졌던 곳 모두)
      const vis = rl.vis, E0 = rl.end, H = rl.H, A1 = vis[Math.min(vis.length - 1, 4)];
      let t0 = [E0[0] - A1[0], E0[1] - A1[1]]; const tl = Math.hypot(...t0) || 1; t0 = [t0[0] / tl, t0[1] / tl];
      const curve = [];
      if (rl.hidden) { const D = Math.hypot(H[0] - E0[0], H[1] - E0[1]), t1 = [(H[0] - E0[0]) / D, (H[1] - E0[1]) / D]; for (let k = 0; k <= 30; k++) { const u = k / 30, h00 = 2 * u ** 3 - 3 * u * u + 1, h10 = u ** 3 - 2 * u * u + u, h01 = -2 * u ** 3 + 3 * u * u, h11 = u ** 3 - u * u; curve.push([h00 * E0[0] + h10 * t0[0] * D * .8 + h01 * H[0] + h11 * t1[0] * D * .5, h00 * E0[1] + h10 * t0[1] * D * .8 + h01 * H[1] + h11 * t1[1] * D * .5]); } curve.reverse(); }   // 보이는 끝의 방향으로 나와 구멍으로 들어감
      const line = [...curve, ...vis], pf = crossOf(vis, skipRes) || crossOf(vis, skipRes2) || DEFR;   // 잴 수 없으면 LED 빛 쪽도 써서 재고, 그래도 안 되면 보통 다리 단면
      paintLeg(patch, line, pf, i => M[i], i => B.map(ch => ch[i]), painted);
    }
    if (J.res && resLegs.length < J.res.legs.length) { const nearL = wlGrow(lens, bw, bh, p * .3); for (let i = 0; i < n; i++) if (M[i] && resM[i] && legOK[i] && !nearL[i] && !painted[i]) for (let c = 0; c < 3; c++) patch[i * 4 + c] = im[c][i]; }   // 길을 못 찾은 저항 다리는 보이던 금속 부분을 사진 그대로 둠 (끊기지 않게)
    const legsXY = L.legs.map(t => [t[0], t[1]]), base0 = [(legsXY[0][0] + legsXY[1][0]) / 2, (legsXY[0][1] + legsXY[1][1]) / 2];
    return { ok: true, box, patch, sprite: { x: x0 + sx0, y: y0 + sy0, w: SW, h: SH, pix }, c: [cx, cy], r: R0, legs: legsXY, holes: L.legs.map(t => [t[2], t[3]]), base0, legStrips: legOut, color: [150, 150, 150] };
  }
});
