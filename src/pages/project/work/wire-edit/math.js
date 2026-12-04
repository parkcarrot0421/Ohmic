part(() => {
  /* ---------- 점퍼선 편집: 그림 계산 도구 (이름 앞의 wl = 층 나누기) ----------
     ANALYSIS 구간에 들어 있어 워커에서도 그대로 씀 */
  function wlDist2(m, w, h, val) {                 // 칸마다 m 이 val 인 가장 가까운 칸까지 거리의 제곱
    const INF = 1e12, f = new Float64Array(w * h), N = Math.max(w, h), v = new Int32Array(N), z = new Float64Array(N + 1), g = new Float64Array(N);
    for (let i = 0; i < f.length; i++) f[i] = m[i] === val ? 0 : INF;
    const pass = (s, st, n) => {
      let k = 0; for (let i = 0; i < n; i++) g[i] = f[s + i * st];
      v[0] = 0; z[0] = -INF; z[1] = INF;
      for (let q = 1; q < n; q++) {
        let t; do { const r = v[k]; t = (g[q] + q * q - g[r] - r * r) / (2 * (q - r)); } while (t <= z[k] && --k > -1);
        k++; v[k] = q; z[k] = t; z[k + 1] = INF;
      }
      k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; f[s + q * st] = (q - v[k]) * (q - v[k]) + g[v[k]]; }
    };
    for (let x = 0; x < w; x++) pass(x, w, h);
    for (let y = 0; y < h; y++) pass(y * w, 1, w);
    return f;
  }
  const wlGrow = (m, w, h, r) => { const d = wlDist2(m, w, h, 1), o = new Uint8Array(m.length), R = r * r + .01; for (let i = 0; i < o.length; i++) o[i] = d[i] <= R ? 1 : 0; return o; };
  const wlShrink = (m, w, h, r) => { const d = wlDist2(m, w, h, 0), o = new Uint8Array(m.length), R = r * r + .01; for (let i = 0; i < o.length; i++) o[i] = d[i] > R ? 1 : 0; return o; };   // 사진 밖은 같은 것이 이어진다고 봄
  const wlOpen = (m, w, h, r) => wlGrow(wlShrink(m, w, h, r), w, h, r), wlClose = (m, w, h, r) => wlShrink(wlGrow(m, w, h, r), w, h, r);
  function wlBlur(a, w, h, s) {                    // 흐리게 (가장자리는 끝 칸을 이어 씀)
    let src = Float32Array.from(a), dst = new Float32Array(a.length);
    if (s < 3) {
      const R = Math.max(1, Math.ceil(s * 3)), k = []; let sum = 0; for (let i = -R; i <= R; i++) { const v = Math.exp(-.5 * i * i / (s * s)); k.push(v); sum += v; }
      for (let i = 0; i < k.length; i++) k[i] /= sum;
      const pass = (n, st, m, st2) => { for (let l = 0; l < m; l++) { const b = l * st2; for (let i = 0; i < n; i++) { let t = 0; for (let j = -R; j <= R; j++) { const q = i + j; t += k[j + R] * src[b + (q < 0 ? 0 : q >= n ? n - 1 : q) * st]; } dst[b + i * st] = t; } } [src, dst] = [dst, src]; };
      pass(w, 1, h, w); pass(h, w, w, 1); return src;
    }
    let wi = Math.sqrt(4 * s * s + 1) | 0; if (!(wi & 1)) wi--; const m = Math.round((12 * s * s - 3 * wi * wi - 12 * wi - 9) / (-4 * wi - 4));
    for (let t = 0; t < 3; t++) {
      const R = ((t < m ? wi : wi + 2) - 1) / 2, iv = 1 / (2 * R + 1);
      const pass = (n, st, c, st2) => { for (let l = 0; l < c; l++) { const b = l * st2; let sum = 0; for (let j = -R; j <= R; j++) sum += src[b + Math.min(n - 1, Math.max(0, j)) * st]; for (let i = 0; i < n; i++) { dst[b + i * st] = sum * iv; sum += src[b + Math.min(n - 1, i + R + 1) * st] - src[b + Math.max(0, i - R) * st]; } } [src, dst] = [dst, src]; };
      pass(w, 1, h, w); pass(h, w, w, 1);
    }
    return src;
  }
  function wlSpread(list, ok, w, h, s) {           // ok 인 곳의 값들(list: 같은 크기 배열 여러 장)을 빈 곳까지 부드럽게 퍼뜨림
    const n = w * h, out = list.map(() => new Float32Array(n)), W = new Float32Array(n), v = Float32Array.from(ok);
    for (const q of [1, 2, 4, 8, 20]) {
      const nn = wlBlur(v, w, h, s * q), bl = list.map(a => { const t = new Float32Array(n); for (let i = 0; i < n; i++) t[i] = v[i] ? a[i] * v[i] : 0; return wlBlur(t, w, h, s * q); });
      for (let i = 0; i < n; i++) { const t = Math.min(1, nn[i] * 8) * (1 - W[i]); if (t <= 0 || nn[i] < 1e-6) continue; for (let c = 0; c < out.length; c++) out[c][i] += bl[c][i] / nn[i] * t; W[i] += t; }
    }
    for (let i = 0; i < n; i++) if (W[i] > 1e-6) for (let c = 0; c < out.length; c++) out[c][i] /= W[i];
    return out;
  }
  function wlBiggest(m, w, h) { const c = labelComps(m, w, h, 1), o = new Uint8Array(m.length); let b = null; for (const q of c) if (!b || q.area > b.area) b = q; if (b) for (const q of b.px) o[q] = 1; return o; }
  /* 보드 좌표(구멍 간격 단위) ↔ 사진 좌표. 원근은 호모그래피로, 렌즈 때문에 휜 만큼은 구멍들이 어긋난 양을 부드럽게 이어서 더함 */
  function wlMap(cells, w, h) {
    const use = cells.filter(c => !c.inferred), NX = v => (v - 31) / 31, NY = v => (v - 9.5) / 10, sc = Math.max(w, h) / 2;
    const gp = use.map(c => [NX(c.x), NY(PHYS[c.y])]), ip = use.map(c => [(c.px - w / 2) / sc, (c.py - h / 2) / sc]), H = fitHomography(gp, ip), V = fitHomography(ip, gp);
    if (!H || !V) return null;
    const X0 = -12, Y0 = -14, ST = 2, NXG = 45, NYG = 25, D = new Float32Array(NXG * NYG * 2);
    const flat = (gx, gy, o) => { const a = (gx - 31) / 31, b = (gy - 9.5) / 10, t = H[6] * a + H[7] * b + 1; o[0] = (H[0] * a + H[1] * b + H[2]) / t * sc + w / 2; o[1] = (H[3] * a + H[4] * b + H[5]) / t * sc + h / 2; return o; };
    const o = [0, 0], off = use.map(c => { flat(c.x, PHYS[c.y], o); return [c.x, PHYS[c.y], c.px - o[0], c.py - o[1]]; });
    for (let j = 0; j < NYG; j++) for (let i = 0; i < NXG; i++) {
      let s = 1e-9, a = 0, b = 0; const x = X0 + i * ST, y = Y0 + j * ST;
      for (const q of off) { const d = (q[0] - x) ** 2 + (q[1] - y) ** 2; if (d > 90) continue; const t = Math.exp(-d / 18); s += t; a += q[2] * t; b += q[3] * t; }
      const f = Math.min(1, s / 3) / s; D[(j * NXG + i) * 2] = a * f; D[(j * NXG + i) * 2 + 1] = b * f;
    }
    const toImg = (gx, gy, out) => {
      flat(gx, gy, out);
      const fx = (gx - X0) / ST, fy = (gy - Y0) / ST; if (fx < 0 || fy < 0 || fx >= NXG - 1 || fy >= NYG - 1) return out;
      const ix = fx | 0, iy = fy | 0, a = fx - ix, b = fy - iy, k = (iy * NXG + ix) * 2, k2 = k + NXG * 2, p = (1 - a) * (1 - b), q = a * (1 - b), r = (1 - a) * b, s = a * b;
      out[0] += D[k] * p + D[k + 2] * q + D[k2] * r + D[k2 + 2] * s; out[1] += D[k + 1] * p + D[k + 3] * q + D[k2 + 1] * r + D[k2 + 3] * s; return out;
    };
    const inv = (x, y, out) => { const a = (x - w / 2) / sc, b = (y - h / 2) / sc, t = V[6] * a + V[7] * b + 1; out[0] = (V[0] * a + V[1] * b + V[2]) / t * 31 + 31; out[1] = (V[3] * a + V[4] * b + V[5]) / t * 10 + 9.5; return out; };
    const t1 = [0, 0], t2 = [0, 0], t3 = [0, 0];
    const toGrid = (x, y, out) => { inv(x, y, out); for (let k = 0; k < 2; k++) { toImg(out[0], out[1], t1); inv(t1[0], t1[1], t2); inv(x, y, t3); out[0] += t3[0] - t2[0]; out[1] += t3[1] - t2[1]; } return out; };
    return { toImg, toGrid };
  }
});
