part(() => {
  /* ---------- 어두운 사진 밝히기 ----------
     구멍·선·부품을 찾는 기준값은 밝은 사진에 맞춰져 있음 → 어두운 사진은 분석용 복사본만 밝게 만들어 같은 기준으로 봄.
     화면에 보이는 사진은 그대로 두고, 밝은 사진은 전혀 건드리지 않음 */
  let relit = false;                             // 지금 분석 중인 사진을 밝혀서 보고 있는지 (밝히면 검은 커넥터도 회색이 되어 다른 기준이 필요함)
  const DARK = 135, LIT = 190, GAIN_MAX = 10;    // 이보다 어두우면 보정, 맞출 밝기, 가장 많이 밝히는 배율
  const lum = (d, q) => .299 * d[q] + .587 * d[q + 1] + .114 * d[q + 2];
  const topOf = (hist, n, part) => { let s = 0, v = 255; for (; v > 0; v--) { s += hist[v]; if (s >= n * part) break; } return v; };   // 밝은 쪽에서 part 만큼 내려온 밝기
  function relight(data, w, h) {                 // 어두우면 밝힌 새 픽셀, 밝으면 null
    const hist = new Uint32Array(256);
    for (let q = 0; q < data.length; q += 4) hist[lum(data, q) | 0]++;
    const all = topOf(hist, w * h, .25);
    if (all >= DARK) return null;
    // 칸마다 밝은 쪽 밝기를 재서 빛이 어떻게 비추는지 알아냄 (한쪽만 어두운 사진도 고르게)
    const B = Math.max(16, Math.round(Math.max(w, h) / 24)), gw = Math.ceil(w / B), gh = Math.ceil(h / B);
    let lit = new Float32Array(gw * gh);
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
      const t = new Uint32Array(256), x1 = Math.min(w, (i + 1) * B), y1 = Math.min(h, (j + 1) * B); let n = 0;
      for (let y = j * B; y < y1; y++) for (let x = i * B; x < x1; x++) { t[lum(data, (y * w + x) * 4) | 0]++; n++; }
      lit[j * gw + i] = Math.max(topOf(t, n, .25), all * .4);   // 검은 물건이 놓인 칸을 지나치게 밝히지 않음
    }
    for (let it = 0; it < 2; it++) lit = lit.map((_, k) => {     // 옆 칸과 섞어 부드럽게
      const i = k % gw, j = (k / gw) | 0; let s = 0, n = 0;
      for (let y = Math.max(0, j - 1); y <= Math.min(gh - 1, j + 1); y++) for (let x = Math.max(0, i - 1); x <= Math.min(gw - 1, i + 1); x++) { s += lit[y * gw + x]; n++; }
      return s / n;
    });
    const out = new Uint8ClampedArray(data.length);
    for (let y = 0; y < h; y++) {
      const fy = Math.min(gh - 1, Math.max(0, (y + .5) / B - .5)), j0 = fy | 0, j1 = Math.min(gh - 1, j0 + 1), ty = fy - j0;
      for (let x = 0; x < w; x++) {
        const fx = Math.min(gw - 1, Math.max(0, (x + .5) / B - .5)), i0 = fx | 0, i1 = Math.min(gw - 1, i0 + 1), tx = fx - i0;
        const v = (lit[j0 * gw + i0] * (1 - tx) + lit[j0 * gw + i1] * tx) * (1 - ty) + (lit[j1 * gw + i0] * (1 - tx) + lit[j1 * gw + i1] * tx) * ty;
        const k = Math.min(GAIN_MAX, Math.max(1, LIT / Math.max(1, v))), q = (y * w + x) * 4;
        out[q] = data[q] * k; out[q + 1] = data[q + 1] * k; out[q + 2] = data[q + 2] * k; out[q + 3] = 255;
      }
    }
    return out;
  }
});
