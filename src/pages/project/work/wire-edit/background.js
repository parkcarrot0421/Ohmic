part(() => {
  /* ---------- 점퍼선 편집: 가려졌던 배경 채우기 ----------
     브레드보드는 같은 무늬가 되풀이되므로, 가려지지 않은 다른 칸의 무늬를 가져와 주변 밝기에 맞춤.
     글자 줄은 보드 반대쪽의 같은 글자를 가져옴 (180도 돌려 인쇄된 보드 / 같은 방향으로 인쇄된 보드를 사진에서 직접 재서 구분) */
  const WL_LX = 62, WL_LY = 18.8;                  // 보드 좌표의 오른쪽 끝 열, 맨 위 줄
  const wlInY = gy => gy > -.95 && gy < WL_LY + .95, wlRail = gy => gy < 2.2 || gy > WL_LY - 2.2;
  function wlBusy(J, map, mask, rgb) {             // 무늬를 가져오면 안 되는 곳: 점퍼선, 저항, LED, 그 밖에 보드 위에 놓인 것
    const { w, h, p } = J, S = Math.max(2, Math.round(p / 8)), gw = Math.ceil(w / S), gh = Math.ceil(h / S), o = new Uint8Array(gw * gh), q = [0, 0], G = [0, 0], busy = new Uint8Array(w * h);
    const sm = rgb.map(a => wlBlur(a, w, h, Math.max(1, p * .1))), v = [[], [], []];
    for (let ty = 0; ty < gh; ty++) for (let tx = 0; tx < gw; tx++) {
      const x = Math.min(w - 1, tx * S), y = Math.min(h - 1, ty * S); map.toGrid(x, y, G);
      if (G[0] < -.5 || G[0] > WL_LX + .5 || !wlInY(G[1])) continue;
      v.forEach(a => { a.length = 0; });
      for (const n of [-18, -15, -12, -9, -6, -3, 3, 6, 9, 12, 15, 18]) {
        const gx = G[0] + (wlRail(G[1]) ? Math.sign(n) * 6 * Math.ceil(Math.abs(n) / 3) : n); if (gx < -.5 || gx > WL_LX + .5) continue;
        map.toImg(gx, G[1], q); const a = Math.round(q[0]), b = Math.round(q[1]); if (a < 0 || b < 0 || a >= w || b >= h) continue;
        for (let c = 0; c < 3; c++) v[c].push(sm[c][b * w + a]);
      }
      if (v[0].length < 4) continue;
      for (let c = 0; c < 3; c++) { v[c].sort((a, b) => a - b); if (Math.abs(sm[c][y * w + x] - v[c][v[c].length >> 1]) > 38) { o[ty * gw + tx] = 1; break; } }
    }
    const op = wlOpen(o, gw, gh, 1), big = new Uint8Array(gw * gh); for (const c of labelComps(op, gw, gh, (p / S) ** 2 * .8)) for (const k of c.px) big[k] = 1;
    const gr = wlGrow(big, gw, gh, Math.max(1, p * .3 / S));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x] || gr[Math.min(gh - 1, (y / S) | 0) * gw + Math.min(gw - 1, (x / S) | 0)]) busy[y * w + x] = 1;
    for (const bb of J.parts) for (let y = Math.max(0, (bb[2] - p) | 0); y <= Math.min(h - 1, bb[3] + p); y++) for (let x = Math.max(0, (bb[0] - p) | 0); x <= Math.min(w - 1, bb[1] + p); x++) busy[y * w + x] = 1;
    for (const [x0, y0, x1, y1] of J.legs) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)) + 1, R = Math.ceil(p * .5); for (let i = 0; i <= n; i++) { const cx = Math.round(x0 + (x1 - x0) * i / n), cy = Math.round(y0 + (y1 - y0) * i / n); for (let y = Math.max(0, cy - R); y <= Math.min(h - 1, cy + R); y++) for (let x = Math.max(0, cx - R); x <= Math.min(w - 1, cx + R); x++) busy[y * w + x] = 1; } }
    return busy;
  }
  function wlLabels(map, gray, busy, w, h) {        // 왼쪽 글자 줄이 오른쪽 어디와 같은지: [방식, 어긋남]. 못 찾으면 null
    const A = [], q = [0, 0], at = (gx, gy) => { map.toImg(gx, gy, q); const x = Math.round(q[0]), y = Math.round(q[1]); return x < 1 || y < 1 || x >= w - 1 || y >= h - 1 || busy[y * w + x] ? -1 : gray[y * w + x]; };
    for (let gy = 3.2; gy < 15.6; gy += .07) for (let gx = -1.6; gx < -.72; gx += .07) { const v = at(gx, gy); if (v >= 0) A.push([gx, gy, v]); }
    if (A.length < 400) return null;
    const score = f => { let n = 0, sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0; for (const [gx, gy, a] of A) { const t = f(gx, gy), b = at(t[0], t[1]); if (b < 0) continue; n++; sa += a; sb += b; saa += a * a; sbb += b * b; sab += a * b; } if (n < 400) return -1; const x = saa - sa * sa / n, y = sbb - sb * sb / n; return x > 0 && y > 0 ? (sab - sa * sb / n) / Math.sqrt(x * y) : -1; };
    let best = [.34, null, 0, 0]; const t = [0, 0];
    for (let s = 63.2; s <= 65.8; s += .06) { const v = score((x, y) => { t[0] = x + s; t[1] = y; return t; }); if (v > best[0]) best = [v, 'move', s, 0]; }
    for (let ox = -.6; ox <= .6; ox += .08) for (let oy = -.32; oy <= .33; oy += .08) { const v = score((x, y) => { t[0] = WL_LX + ox - x; t[1] = WL_LY + oy - y; return t; }); if (v > best[0] + .02) best = [v, 'turn', ox, oy]; }
    return best[1] ? best.slice(1) : null;
  }
  function wlDigits(J, map, rgb) {                 // 숫자 줄에서 숫자가 찍힌 자리 (5칸마다 되풀이): 가장 어두운 위치
    if (J._digits != null) return J._digits;
    const { w, h } = J, q = [0, 0]; let best = 1.5, bv = -1;
    for (let ph = 0; ph < 5; ph += .125) { const v = []; for (let gx = ph; gx < WL_LX; gx += 5) for (const gy of [2.95, WL_LY - 2.95]) { let d = 0; for (const o of [-.1, 0, .1]) for (const t of [-.2, 0, .2]) { map.toImg(gx + o, gy + t, q); const x = Math.round(q[0]), y = Math.round(q[1]); if (x >= 0 && y >= 0 && x < w && y < h) { const i = y * w + x; d = Math.max(d, 255 - (rgb[0][i] + rgb[1][i] + rgb[2][i]) / 3); } } v.push(d); } v.sort((a, b) => a - b); const m = v[v.length >> 1] || 0; if (m > bv) { bv = m; best = ph; } }   // 가운데값: 전선 같은 큰 어두운 것에 끌려가지 않게
    return (J._digits = best);
  }
  function wlFill(J, map, rgb, busy, lab, box, M) {   // box 안에서 M(1)인 곳을 채운 색 [r,g,b] (box 크기)
    const [bx, by, bw, bh] = box, { w, h, p } = J, n = bw * bh, G = [0, 0], q = [0, 0], out = [0, 1, 2].map(() => new Float32Array(n));
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) for (let c = 0; c < 3; c++) out[c][y * bw + x] = rgb[c][(by + y) * w + bx + x];
    const near = wlGrow(M, bw, bh, p * 1.2), zones = {}, left = M.slice(), LT = lab && lab[0] === 'move' ? lab[1] : 64;
    const zoneOf = (gx, gy) => {
      if (!wlInY(gy)) return gx > -2.4 && gx < WL_LX + 2.4 ? 'in' : 'out';
      const edge = gx < -.62 || gx > WL_LX + .62;
      if (wlRail(gy)) return gx < 1.45 || gx > 60.55 ? (gx > -1.7 && gx < WL_LX + 1.7 ? 'railEnd' : 'out') : 'in';
      if (edge) return gx > -1.7 && gx < WL_LX + 1.7 ? 'label' : 'out';
      return gy < 3.6 || gy > WL_LY - 3.6 ? 'number' : 'in';
    };
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      const i = y * bw + x, m = M[i]; if (!m && (!near[i] || busy[(by + y) * w + bx + x])) continue;
      map.toGrid(bx + x, by + y, G); const z = zones[zoneOf(G[0], G[1])] || (zones[zoneOf(G[0], G[1])] = { m: [], r: [] }); (m ? z.m : z.r).push([i, G[0], G[1]]);
    }
    const turn = lab && lab[0] === 'turn' ? (gx, gy) => [WL_LX + lab[1] - gx, WL_LY + lab[2] - gy] : null, swap = gx => (gx < 31 ? LT : -LT);
    const side = k => Array.from({ length: k }, (_, i) => [i + 1, -i - 1]).flat();
    const ph = wlDigits(J, map, rgb), blank = gx => { const c = ph + 5 * Math.round((gx - ph) / 5), d = gx - c, a = Math.abs(d); return a >= 2 ? gx : c + (d < 0 ? -1 : 1) * (1.2 + a * .4); };   // 숫자 한가운데서 두 칸 안쪽은 숫자 옆 빈 바탕으로 좁혀 가져옴
    const inner = side(24).map(s => ({ f: (gx, gy) => [gx + (wlRail(gy) && wlInY(gy) ? s * 6 : s), gy], cost: Math.abs(s) * .02, x: true }));
    const vert = [...side(6), ...side(5).map(s => s + Math.sign(s) * .5)].map(s => ({ f: (gx, gy) => [gx, gy + s], cost: Math.abs(s) * .05 }));
    const cands = {
      in: inner, out: [...(turn ? [{ f: turn, cost: -25 }] : []), ...vert],
      number: [...[0, ...side(6)].map(k => ({ f: (gx, gy) => [blank(gx) + 5 * k, gy], cost: Math.abs(k) * .5, x: true }))],   // 숫자 줄: 5칸씩 옮겨 같은 무늬를, 숫자 자리는 옆의 빈 바탕으로 (다른 숫자를 옮겨 오면 틀린 숫자가 생김)
      label: [...(turn ? [{ f: turn, cost: -40 }] : lab ? [{ f: (gx, gy) => [gx + swap(gx), gy], cost: -40 }] : []), ...vert],
      railEnd: [...(lab && lab[0] === 'move' ? [LT] : []), ...Array.from({ length: 13 }, (_, k) => 63.2 + k * .15), 60.8, 61.2, 61.6].map(s => ({ f: (gx, gy) => [gx + (gx < 31 ? s : -s), gy], cost: s < 63 ? 4 : 0, lim: true })),
    };
    const px = (c, x, y) => {                      // 네 칸 곡선 보간 (흐려지지 않게)
      const ix = Math.floor(x), iy = Math.floor(y), a = x - ix, b = y - iy, wx = wlCub(a), wy = wlCub(b); let s = 0;
      for (let j = 0; j < 4; j++) { const yy = Math.min(h - 1, Math.max(0, iy + j - 1)) * w; let t = 0; for (let i = 0; i < 4; i++) t += wx[i] * rgb[c][yy + Math.min(w - 1, Math.max(0, ix + i - 1))]; s += wy[j] * t; }
      return s;
    };
    const U = (() => { const a = [0, 0], b = [0, 0]; map.toGrid(bx + bw / 2, by + bh / 2, G); map.toImg(G[0], G[1], a); map.toImg(G[0], G[1] + .1, b); const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; })();   // 사진에서 보드 세로 방향 (1px)
    const T = Math.max(3, Math.round(p / 3)), tw = Math.ceil(bw / T) + 1, th = Math.ceil(bh / T) + 1;
    for (const name in zones) {
      const z = zones[name]; if (!z.m.length) continue;
      const ring = z.r.length >= 24 ? z.r : Object.values(zones).flatMap(q2 => q2.r), step = Math.max(1, (ring.length / 1500) | 0), list = [];
      const src = (f, e, o) => { const t = f.f(e[1], e[2]); if (f.lim && (t[0] < -1.55 || t[0] > WL_LX + 1.55)) return false; if (f.x && (t[0] < -.55 || t[0] > WL_LX + .55) && wlInY(e[2])) return false; map.toImg(t[0], t[1], o); if (f.oy) { o[0] += U[0] * f.oy; o[1] += U[1] * f.oy; } if (o[0] < 2 || o[1] < 2 || o[0] > w - 3 || o[1] > h - 3) return false; return !busy[Math.round(o[1]) * w + Math.round(o[0])]; };
      let todo = z.m.length;
      if (name === 'number') {                       // 숫자 줄(전원 줄과 본판 사이 홈): 가로로 같은 무늬 → 같은 높이의 왼쪽·오른쪽 가장 가까운 맨 바탕을 이어 채움 (숫자 자리는 건너뜀)
        const at = (gx, gy) => { if ((gx < -.55 || gx > WL_LX + .55)) return null; const dd = gx - ph - 5 * Math.round((gx - ph) / 5); if (Math.abs(dd) < 1.1) return null; map.toImg(gx, gy, q); const x = Math.round(q[0]), y = Math.round(q[1]); if (x < 2 || y < 2 || x > w - 3 || y > h - 3) return null; for (let yy = y - 1; yy <= y + 1; yy++) for (let xx = x - 1; xx <= x + 1; xx++) if (busy[yy * w + xx]) return null; const lx = x - bx, ly = y - by; if (lx >= 0 && ly >= 0 && lx < bw && ly < bh && M[ly * bw + lx]) return null; return [0, 1, 2].map(c => px(c, q[0], q[1])); };
        for (const e of z.m) {
          const i = e[0]; if (!left[i]) continue; let A = null, B = null, ta = 0, tb = 0;
          for (let t = .1; t < 12 && !A; t += .1) { A = at(e[1] - t, e[2]); ta = t; }
          for (let t = .1; t < 12 && !B; t += .1) { B = at(e[1] + t, e[2]); tb = t; }
          if (!A && !B) continue; const u = A && B ? ta / (ta + tb) : A ? 0 : 1;
          for (let c = 0; c < 3; c++) out[c][i] = (A ? A[c] : B[c]) * (1 - u) + (B ? B[c] : A[c]) * u;
          left[i] = 0; todo--;
        }
      }
      if (!todo) continue;
      const score = f => { const d = []; let mean = [0, 0, 0];
        for (let i = 0; i < ring.length; i += step) { if (!src(f, ring[i], q)) continue; const x = Math.round(q[0]), y = Math.round(q[1]), e = [0, 1, 2].map(c => out[c][ring[i][0]] - rgb[c][y * w + x]); d.push(e); mean = mean.map((v, c) => v + e[c]); }
        if (d.length < 12) return 500 + f.cost;
        mean = mean.map(v => v / d.length); const er = d.map(e => (Math.abs(e[0] - mean[0]) + Math.abs(e[1] - mean[1]) + Math.abs(e[2] - mean[2])) / 3).sort((a, b) => a - b);
        return er[er.length >> 1] + .35 * er[(er.length * .9) | 0] + f.cost + Math.abs(f.oy || 0) * .6; };
      for (const f of cands[name] || vert) {
        let use = 0; for (let i = 0; i < z.m.length; i += 7) if (left[z.m[i][0]] && src(f, z.m[i], q)) use++;
        if (use) list.push({ f, e: score(f) });
      }
      list.sort((a, b) => a.e - b.e);
      for (const it of list.slice(0, 3)) for (const oy of [-1, 1, -2, 2, -3, 3]) { const f = { ...it.f, oy }, e = score(f); if (e < it.e) { it.e = e; it.f = f; } }   // 보드 좌표가 조금 어긋난 곳(전원 줄 등)에서도 가로줄이 이어지게 위아래로 맞춤 (좋은 후보만)
      list.sort((a, b) => a.e - b.e);
      for (const { f } of list) {
        if (!todo) break;
        const ok = new Float32Array(tw * th), D = [0, 1, 2].map(() => new Float32Array(tw * th));   // 밝기 차이를 굵은 칸마다 모아 부드럽게 퍼뜨림
        for (const e of ring) { if (!src(f, e, q)) continue; const k = ((e[0] / bw | 0) / T | 0) * tw + ((e[0] % bw) / T | 0); ok[k]++; for (let c = 0; c < 3; c++) D[c][k] += out[c][e[0]] - rgb[c][Math.round(q[1]) * w + Math.round(q[0])]; }
        let any = false; for (let k = 0; k < ok.length; k++) if (ok[k]) { any = true; for (let c = 0; c < 3; c++) D[c][k] /= ok[k]; ok[k] = Math.min(1, ok[k] / (T * T * .3)); }
        const C = any ? wlSpread(D, ok, tw, th, Math.max(.8, p * .9 / T)) : D;
        for (const e of z.m) {
          const i = e[0]; if (!left[i] || !src(f, e, q)) continue;
          const fx = Math.max(0, (i % bw) / T - .5), fy = Math.max(0, (i / bw | 0) / T - .5), ix = fx | 0, iy = fy | 0, a = fx - ix, b = fy - iy, k = iy * tw + ix;
          for (let c = 0; c < 3; c++) out[c][i] = Math.min(255, Math.max(0, px(c, q[0], q[1]) + C[c][k] * (1 - a) * (1 - b) + C[c][k + 1] * a * (1 - b) + C[c][k + tw] * (1 - a) * b + C[c][k + tw + 1] * a * b));
          left[i] = 0; todo--;
        }
      }
    }
    if (left.some(v => v)) { const ok = new Uint8Array(n); for (let i = 0; i < n; i++) ok[i] = !M[i] && !busy[(by + (i / bw | 0)) * w + bx + i % bw] || (M[i] && !left[i]) ? 1 : 0; const s = wlSpread(out, ok, bw, bh, 2); for (let i = 0; i < n; i++) if (left[i]) for (let c = 0; c < 3; c++) out[c][i] = s[c][i]; }
    return out;
  }
  const wlCub = t => { const a = -.5, t2 = t * t, t3 = t2 * t; return [a * (t3 - 2 * t2 + t), (a + 2) * t3 - (a + 3) * t2 + 1, -(a + 2) * t3 + (2 * a + 3) * t2 - a * t, a * (t2 - t3)]; };
});
