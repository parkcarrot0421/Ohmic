part(() => {
  /* ---------- 숫자 0~9 템플릿 ---------- */
  const GLYPHS = '0123456789ABCDEFGHIJ';   // 학습해서 버릴 글자
  const DIGIT_MATCH = 0.62, DW = 12, DH = 16;
  let DIGITS = null, DIGROT = [], DIGCH = [];   // DIGCH: 템플릿마다 어떤 글자인지                // DIGROT: 각 템플릿이 몇 번(×90°) 돌린 것인지

  function areaResample(src, sw, sh) {           // 평균 리샘플링 → DW x DH
    const out = new Float32Array(DW * DH);
    for (let j = 0; j < DH; j++) {
      const y0 = Math.floor(j * sh / DH), y1 = Math.max(y0 + 1, Math.ceil((j + 1) * sh / DH));
      for (let i = 0; i < DW; i++) {
        const x0 = Math.floor(i * sw / DW), x1 = Math.max(x0 + 1, Math.ceil((i + 1) * sw / DW));
        let sum = 0, cnt = 0;
        for (let y = y0; y < y1 && y < sh; y++) for (let x = x0; x < x1 && x < sw; x++) { sum += src[y * sw + x]; cnt++; }
        out[j * DW + i] = cnt ? sum / cnt : 0;
      }
    }
    return out;
  }
  function unit(v) {                              // 평균 0, 길이 1로 정규화
    let m = 0; for (const x of v) m += x; m /= v.length;
    let n = 0; const o = new Float32Array(v.length);
    for (let i = 0; i < v.length; i++) { o[i] = v[i] - m; n += o[i] * o[i]; }
    n = Math.sqrt(n);
    if (n < 1e-6) return null;
    for (let i = 0; i < o.length; i++) o[i] /= n;
    return o;
  }
  function digitTemplates() {
    if (DIGITS) return DIGITS;
    DIGITS = []; DIGROT = []; DIGCH = [];
    const fonts = ['Arial', 'Helvetica', 'Verdana', 'Tahoma', 'Courier New', 'Georgia', 'sans-serif', 'monospace'];
    const S = 96, c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d', { willReadFrequently: true });
    for (const d of GLYPHS) for (const f of fonts) for (const wt of ['normal', 'bold']) {
      g.fillStyle = '#fff'; g.fillRect(0, 0, S, S);
      g.fillStyle = '#000'; g.font = `${wt} 64px ${f}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(d, S / 2, S / 2);
      const px = g.getImageData(0, 0, S, S).data;
      let minx = S, maxx = -1, miny = S, maxy = -1;
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++)
        if (px[(y * S + x) * 4] < 128) { if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y; }
      if (maxx < 0) continue;
      let sw = maxx - minx + 1, sh = maxy - miny + 1;
      let bm = new Float32Array(sw * sh);
      for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) bm[y * sw + x] = px[((miny + y) * S + minx + x) * 4] < 128 ? 1 : 0;
      for (let rot = 0; rot < 4; rot++) {         // 보드가 돌아간 사진도 대비
        const u = unit(areaResample(bm, sw, sh));
        if (u) { DIGITS.push(u); DIGROT.push(rot); DIGCH.push(d); }
        const nb = new Float32Array(sw * sh);     // 90도 회전
        for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) nb[x * sh + (sh - 1 - y)] = bm[y * sw + x];
        bm = nb; [sw, sh] = [sh, sw];
      }
    }
    return DIGITS;
  }
  function digitScore(crop, bw, bh, T) {         // 최고 점수 + 어느 방향(0/90/180/270°) 글자와 가장 닮았는지
    const u = unit(areaResample(crop, bw, bh));
    if (!u) return { best: 0, rot: 0, margin: 0, ch: '' };
    const br = [-1, -1, -1, -1], bc = ['', '', '', ''];
    for (let i = 0; i < T.length; i++) {
      const t = T[i]; let d = 0; for (let k = 0; k < u.length; k++) d += u[k] * t[k];
      if (d > br[DIGROT[i]]) { br[DIGROT[i]] = d; bc[DIGROT[i]] = DIGCH[i]; }
    }
    let rot = 0; for (let r = 1; r < 4; r++) if (br[r] > br[rot]) rot = r;
    return { best: br[rot], rot, margin: br[rot] - br[(rot + 2) & 3], ch: bc[rot] };
  }

  function detect(data, w, h, offset, zlim, digitOn) {
    const n = w * h;
    const gray = new Float32Array(n);
    for (let i = 0, p = 0; i < n; i++, p += 4)
      gray[i] = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];

    // 지역 평균(적분 영상) 기반 어두운 점 마스크
    const W = w + 1;
    const integ = new Float64Array(W * (h + 1));
    for (let y = 0; y < h; y++) {
      let row = 0;
      for (let x = 0; x < w; x++) {
        row += gray[y * w + x];
        integ[(y + 1) * W + x + 1] = integ[y * W + x + 1] + row;
      }
    }
    const r = Math.max(8, Math.round(Math.max(w, h) / 90));
    const mask = new Uint8Array(n);
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
      for (let x = 0; x < w; x++) {
        const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
        const sum = integ[y1 * W + x1] - integ[y0 * W + x1] - integ[y1 * W + x0] + integ[y0 * W + x0];
        if (gray[y * w + x] < sum / ((x1 - x0) * (y1 - y0)) - offset) mask[y * w + x] = 1;
      }
    }

    // 연결 요소 라벨링 (느슨한 조건으로 후보를 넉넉히 수집)
    const seen = new Uint8Array(n), cand = [], stack = [];
    for (let s0 = 0; s0 < n; s0++) {
      if (!mask[s0] || seen[s0]) continue;
      let area = 0, sx = 0, sy = 0, minx = w, maxx = 0, miny = h, maxy = 0;
      stack.push(s0); seen[s0] = 1;
      while (stack.length) {
        const p = stack.pop(), x = p % w, y = (p / w) | 0;
        area++; sx += x; sy += y;
        if (x < minx) minx = x; if (x > maxx) maxx = x;
        if (y < miny) miny = y; if (y > maxy) maxy = y;
        if (x > 0 && mask[p - 1] && !seen[p - 1]) { seen[p - 1] = 1; stack.push(p - 1); }
        if (x < w - 1 && mask[p + 1] && !seen[p + 1]) { seen[p + 1] = 1; stack.push(p + 1); }
        if (y > 0 && mask[p - w] && !seen[p - w]) { seen[p - w] = 1; stack.push(p - w); }
        if (y < h - 1 && mask[p + w] && !seen[p + w]) { seen[p + w] = 1; stack.push(p + w); }
      }
      const bw = maxx - minx + 1, bh = maxy - miny + 1, fill = area / (bw * bh), aspect = bw / bh;
      if (area >= 4 && bw <= r * 1.6 && bh <= r * 1.6 && aspect > 0.45 && aspect < 2.2 && fill > 0.35)
        cand.push({ x: sx / area, y: sy / area, area, fill, aspect, minx, miny, bw, bh });
    }
    // 숫자(0~9) 모양이면 버림
    let digits = 0; const votes = [];              // votes: 글자 위치 y와 글자가 서 있는 방향 → 사진이 뒤집혔는지 판단
    if (digitOn) {
      const T = digitTemplates();
      for (let i = cand.length - 1; i >= 0; i--) {
        const b = cand[i];
        if (b.fill >= 0.75 && b.aspect >= 0.75 && b.aspect <= 1.35) continue; // 꽉 찬 정사각형 = 구멍
        const crop = new Float32Array(b.bw * b.bh);
        for (let y = 0; y < b.bh; y++) for (let x = 0; x < b.bw; x++)
          crop[y * b.bw + x] = mask[(b.miny + y) * w + b.minx + x];
        const ds = digitScore(crop, b.bw, b.bh, T);
        if (ds.best >= DIGIT_MATCH) { cand.splice(i, 1); digits++; if ((ds.rot === 0 || ds.rot === 2) && ds.margin > 0.08 && '23457'.includes(ds.ch)) votes.push([b.y, ds.rot, ds.ch, b.x]); }   // 방향 투표는 숫자 중 뒤집으면 모양이 달라지는 2·3·4·5·7만 (알파벳은 보드마다 인쇄 방향이 제각각, 0·1·8은 뒤집어도 같고 6↔9는 서로 바뀜)
      }
    }
    if (cand.length < 8) return { pts: [], pitch: 0, tpl: null, seeds: 0, digits, votes };

    /* 1단계: 확실한 구멍(씨앗) 고르기 — 모양이 깔끔하고 격자를 이루는 점 */
    const strict = cand.filter(b => b.fill > 0.68 && b.aspect > 0.65 && b.aspect < 1.55);
    const seed = seedPick(strict);
    if (seed.pts.length < 8) return { pts: seed.pts, pitch: seed.pitch, tpl: null, seeds: seed.pts.length, digits, votes };
    const pitch = seed.pitch;

    /* 2단계: 후보마다 "생김새" 특징 추출 (패치 + 모양 + 색) */
    const N = 9, L = pitch * 0.9;
    const bil = (x, y) => {
      x = Math.min(w - 1.001, Math.max(0, x)); y = Math.min(h - 1.001, Math.max(0, y));
      const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, i = y0 * w + x0;
      return gray[i] * (1 - fx) * (1 - fy) + gray[i + 1] * fx * (1 - fy) + gray[i + w] * (1 - fx) * fy + gray[i + w + 1] * fx * fy;
    };
    const medArea = seed.pts.map(b => b.area).sort((a, b) => a - b)[seed.pts.length >> 1];
    for (const b of cand) {
      const raw = new Float32Array(N * N);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++)
        raw[j * N + i] = bil(b.x + (i / (N - 1) - 0.5) * L, b.y + (j / (N - 1) - 0.5) * L);
      let m = 0; for (const v of raw) m += v; m /= raw.length;
      let sd = 0; for (const v of raw) sd += (v - m) * (v - m); sd = Math.sqrt(sd / raw.length) || 1;
      b.patch = raw.map(v => (v - m) / sd);
      const c = (N * N) >> 1; let ctr = 0, cn = 0, edge = 0, en = 0;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const v = raw[j * N + i];
        if (Math.abs(i - 4) <= 1 && Math.abs(j - 4) <= 1) { ctr += v; cn++; }
        else if (i === 0 || j === 0 || i === N - 1 || j === N - 1) { edge += v; en++; }
      }
      const cx = Math.round(b.x), cy = Math.round(b.y), q = (cy * w + cx) * 4;
      b.f = [Math.log(b.area / medArea), b.fill, Math.log(b.aspect), edge / en - ctr / cn,
             data[q], data[q + 1], data[q + 2]];
    }
    const FLOOR = [0.18, 0.07, 0.12, 8, 10, 10, 10];

    /* 3단계: 씨앗에서 구멍 모양을 학습 → 비슷한 후보만 채택 → 다시 학습 (반복) */
    let train = seed.pts.map(p => cand.find(b => b.x === p.x && b.y === p.y)).filter(Boolean);
    let tpl = null, acc = train;
    for (let it = 0; it < 3; it++) {
      tpl = new Float32Array(N * N);
      for (const b of train) for (let k = 0; k < tpl.length; k++) tpl[k] += b.patch[k] / train.length;
      let tn = 0; for (const v of tpl) tn += v * v; tn = Math.sqrt(tn / tpl.length) || 1;
      const T = tpl.map(v => v / tn);
      const ncc = b => { let d = 0; for (let k = 0; k < T.length; k++) d += b.patch[k] * T[k]; return d / T.length; };
      const mu = FLOOR.map((_, k) => train.reduce((a, b) => a + b.f[k], 0) / train.length);
      const sg = FLOOR.map((fl, k) => Math.max(fl, Math.sqrt(train.reduce((a, b) => a + (b.f[k] - mu[k]) ** 2, 0) / train.length)));
      const nv = train.map(ncc), nm = nv.reduce((a, b) => a + b, 0) / nv.length;
      const ns = Math.max(0.05, Math.sqrt(nv.reduce((a, v) => a + (v - nm) ** 2, 0) / nv.length));
      acc = cand.filter(b => {
        if (ncc(b) < Math.max(0.3, nm - zlim * ns)) return false;
        for (let k = 0; k < mu.length; k++) if (Math.abs(b.f[k] - mu[k]) / sg[k] > zlim) return false;
        return true;
      });
      if (acc.length < 8) { acc = train; break; }
      train = acc;
    }

    /* 4단계: 학습된 점 중 고립된 것 제거 */
    const keep = acc.filter((a, i) => {
      for (let j = 0; j < acc.length; j++) {
        if (i === j) continue;
        const d = Math.hypot(a.x - acc[j].x, a.y - acc[j].y);
        if (d > pitch * 0.7 && d < pitch * 1.4) return true;
      }
      return false;
    });
    return { pts: keep, pitch, tpl, seeds: seed.pts.length, digits, votes };
  }

  // 씨앗 선택: 간격이 맞고 가로·세로 이웃이 모두 있는 점만
  function seedPick(blobs) {
    if (blobs.length < 4) return { pts: [], pitch: 0 };
    const areas = blobs.map(b => b.area).sort((a, b) => a - b);
    let bestCnt = 0, center = areas[0];
    for (let i = 0; i < areas.length; i++) {
      let j = i; while (j < areas.length && areas[j] <= areas[i] * 1.5) j++;
      if (j - i > bestCnt) { bestCnt = j - i; center = areas[(i + j) >> 1]; }
    }
    let pts = blobs.filter(b => b.area > center * 0.6 && b.area < center * 1.7);
    if (pts.length < 4) return { pts: [], pitch: 0 };
    const nn = pts.map((a, i) => {
      let best = Infinity;
      for (let j = 0; j < pts.length; j++) if (i !== j) best = Math.min(best, Math.hypot(a.x - pts[j].x, a.y - pts[j].y));
      return best;
    }).sort((a, b) => a - b);
    const pitch = nn[nn.length >> 1];
    const neigh = list => list.map((a, i) => {
      const out = [];
      for (let j = 0; j < list.length; j++) {
        if (i === j) continue;
        const dx = list[j].x - a.x, dy = list[j].y - a.y, d = Math.hypot(dx, dy);
        if (d > pitch * 0.7 && d < pitch * 1.4) out.push({ j, dx, dy, d });
      }
      return out;
    });
    const corner = ns => {
      for (let i = 0; i < ns.length; i++) for (let k = i + 1; k < ns.length; k++)
        if (Math.abs(ns[i].dx * ns[k].dy - ns[i].dy * ns[k].dx) / (ns[i].d * ns[k].d) > 0.75) return true;
      return false;
    };
    for (let it = 0; it < 3; it++) {
      const ns = neigh(pts), next = pts.filter((_, i) => corner(ns[i]));
      if (next.length === pts.length) break;
      pts = next; if (pts.length < 4) return { pts: [], pitch };
    }
    return { pts, pitch };
  }

  function labelComps(mask, w, h, minArea) {                               // 4방향 연결 요소: 픽셀 목록, bbox, 면적
    const n = w * h, seen = new Uint8Array(n), out = [], st = [];
    for (let s = 0; s < n; s++) {
      if (!mask[s] || seen[s]) continue;
      const px = []; let minx = w, maxx = 0, miny = h, maxy = 0; st.push(s); seen[s] = 1;
      while (st.length) {
        const q = st.pop(), x = q % w, y = (q / w) | 0; px.push(q);
        if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y;
        if (x > 0 && mask[q - 1] && !seen[q - 1]) { seen[q - 1] = 1; st.push(q - 1); }
        if (x < w - 1 && mask[q + 1] && !seen[q + 1]) { seen[q + 1] = 1; st.push(q + 1); }
        if (y > 0 && mask[q - w] && !seen[q - w]) { seen[q - w] = 1; st.push(q - w); }
        if (y < h - 1 && mask[q + w] && !seen[q + w]) { seen[q + w] = 1; st.push(q + w); }
      }
      if (px.length >= minArea) out.push({ px, minx, maxx, miny, maxy, area: px.length });
    }
    return out;
  }

  const GRAY_WIRE = 0.8;   // 바탕 밝기의 이 비율보다 어두우면 회색 선 후보

  // 가로(또는 세로)로 len 픽셀 이상 곧게 이어진 부분만 남기기
  function openLine(m, w, h, len, horizontal) {
    const res = new Uint8Array(w * h), outer = horizontal ? h : w, inner = horizontal ? w : h;
    const step = horizontal ? 1 : w, stride = horizontal ? w : 1;
    for (let a = 0; a < outer; a++)
      for (let b = 0, run = 0; b <= inner; b++) {
        if (b < inner && m[a * stride + b * step]) { run++; continue; }
        if (run >= len) for (let k = b - run; k < b; k++) res[a * stride + k * step] = 1;
        run = 0;
      }
    return res;
  }

});
