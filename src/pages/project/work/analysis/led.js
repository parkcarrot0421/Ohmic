part(() => {
  /* ---------- LED 찾기 ----------
     색이 진하고 둥글고 굵은 덩어리(렌즈)를 찾고, 주변 구멍마다 금속 다리가 들어온 흔적(양옆보다 어두운 가는 선)을 잰다.
     가장 먼 뚜렷한 구멍 = 첫 다리, 첫 다리와 같은 줄에서 고른 구멍 = 둘째 다리(렌즈에 가려지기 쉬워 unsure 로 표시할 수 있음). */
  function lensBase(px, w, p) {          // 옆으로 누운 LED: 둥근 머리 쪽은 좁고, 다리가 나오는 바닥 쪽은 테두리 때문에 넓음 → 넓은 쪽 끝 (둥글게 보이면 null)
    let mx = 0, my = 0; for (const q of px) { mx += q % w; my += (q / w) | 0; } mx /= px.length; my /= px.length;
    let a = 0, b = 0, e = 0; for (const q of px) { const x = (q % w) - mx, y = ((q / w) | 0) - my; a += x * x; b += y * y; e += x * y; }
    const ang = .5 * Math.atan2(2 * e, a - b), ux = Math.cos(ang), uy = Math.sin(ang), T = [], S = [];
    for (const q of px) { const x = (q % w) - mx, y = ((q / w) | 0) - my; T.push(x * ux + y * uy); S.push(-x * uy + y * ux); }
    const lo = Math.min(...T), hi = Math.max(...T), L = hi - lo, spread = f => { let s0 = 1e9, s1 = -1e9; T.forEach((t, i) => { if (f(t)) { s0 = Math.min(s0, S[i]); s1 = Math.max(s1, S[i]); } }); return s1 - s0; };
    const wLo = spread(t => t < lo + .25 * L), wHi = spread(t => t > hi - .25 * L), wMid = spread(t => Math.abs(t - (lo + hi) / 2) < .15 * L);
    if (L < 1.25 * wMid || Math.abs(wHi - wLo) < .1 * Math.max(wHi, wLo) || Math.max(wHi, wLo) < p) return null;
    const t = wHi > wLo ? hi : lo; return [mx + ux * t, my + uy * t];
  }
  function cutBase(body, w, h) {          // 사진 끝에 잘린 렌즈: 잘린 쪽의 반대편 끝이 다리가 나오는 바닥 (잘려서 둥근지 길쭉한지 알 수 없음)
    const cut = [body.minx <= 2, body.maxx >= w - 3, body.miny <= 2, body.maxy >= h - 3], k = cut.indexOf(true);
    if (k < 0 || cut.filter(Boolean).length > 1) return null;
    const bw = body.maxx - body.minx + 1, bh = body.maxy - body.miny + 1;
    let sx = 0, sy = 0, cnt = 0;
    for (const q of body.px) {
      const x = q % w, y = (q / w) | 0;
      if (k === 0 ? x > body.maxx - .25 * bw : k === 1 ? x < body.minx + .25 * bw : k === 2 ? y > body.maxy - .25 * bh : y < body.miny + .25 * bh) { sx += x; sy += y; cnt++; }
    }
    if (!cnt) return null;
    return k === 0 ? [body.maxx, sy / cnt] : k === 1 ? [body.minx, sy / cnt] : k === 2 ? [sx / cnt, body.maxy] : [sx / cnt, body.miny];
  }
  function lensMask(cells, p) {             // LED 렌즈처럼 색이 진하고 둥글고 굵은 덩어리 자리 (점퍼선 찾기에서 선으로 보지 않게). 없으면 null
    if (cells.length < 830 || !p) return null;
    const w = cv.width, h = cv.height, d = imgData.data, n = w * h, m = new Uint8Array(n), K = boardGain(cells, p);
    for (let i = 0, q = 0; i < n; i++, q += 4) {
      const r = d[q] * K[0], g = d[q + 1] * K[1], b = d[q + 2] * K[2], mx = Math.max(r, g, b);
      if (mx > 35 && (mx - Math.min(r, g, b)) / mx > .38) m[i] = 1;
    }
    const out = new Uint8Array(n); let any = false;
    for (const c of labelComps(m, w, h, p * p * 2)) {
      const bw = c.maxx - c.minx + 1, bh = c.maxy - c.miny + 1, lo = Math.min(bw, bh), hi = Math.max(bw, bh);
      if (lo < 1.4 * p || hi > 6 * p || hi / lo > 2.2 || c.area < .45 * bw * bh) continue;   // 전선은 가늘고 길어서 빠짐
      for (const q of c.px) out[q] = 1; any = true;
    }
    return any ? out : null;
  }
  // 구멍 앞의 짧은 흔적만으로 결정하지 않고, 렌즈까지 이어지는 두 금속선을 함께 확인한다.
  function ledTracePair(cand, body, p, ev) {
    const w = cv.width, h = cv.height;
    const intensity = (x,y) => ev.s[Math.round(y)*w + Math.round(x)];
    const candidates = [];
    for (const t of cand) {
      if (t.score < 25 || t.dist > 8 || isRail(t.c.y)) continue;
      const {px,py} = t.c, dx = body.x-px, dy = body.y-py, len = Math.hypot(dx,dy);
      if (len < 1.55*p) continue;
      const ux = dx/len, uy = dy/len;
      let best = 0;
      // 렌즈 중심이 아니라 옆으로 휘어 들어가는 다리도 검사.
      for (const offset of [0,.25,-.25,.5,-.5]) {
        let good = 0, seen = 0, gap = 0, longest = 0;
        for (let r=.35*p; r<len-.8*p; r+=Math.max(1,p*.09)) {
          const side = offset*p*r/len;
          const x = px+ux*r-uy*side, y = py+uy*r+ux*side;
          if (x<p*.35 || y<p*.35 || x>=w-p*.35-1 || y>=h-p*.35-1) break;
          if (ev.blocked[Math.round(y)*w+Math.round(x)]) break;
          if (ev.onHole([x,y])) continue;
          const at = d => intensity(x-uy*d*p,y+ux*d*p);
          const left = at(-.28), right = at(.28), center = at(0);
          const contrast = Math.max(Math.min(left,right)-center,center-Math.max(left,right))*ev.gain;
          seen++;
          if (contrast>=20) { good++; gap=0; }
          else longest=Math.max(longest,++gap);
        }
        if (seen>=4 && longest<=Math.ceil(.25*seen) && good>=.68*seen) best=Math.max(best,good/seen);
      }
      if (best) candidates.push({t,score:best*70+Math.min(90,t.score)*.45});
    }
    const pairs=[];
    for (let i=0;i<candidates.length;i++) for (let j=0;j<i;j++) {
      const a=candidates[i], b=candidates[j], dx=a.t.gx-b.t.gx, dy=a.t.gy-b.t.gy;
      const span=Math.hypot(dx,dy);
      if (span<.9 || span>4.1) continue;
      // 한 선이 여러 구멍을 지나갈 때에는 같은 흔적을 두 다리로 세지 않는다.
      const sep=Math.abs(dx*(body.g[1]-a.t.gy)-dy*(body.g[0]-a.t.gx))/Math.max(a.t.dist,b.t.dist);
      if (sep<.65) continue;
      const score=a.score+b.score-3*span-5*Math.abs(a.t.dist-b.t.dist);
      pairs.push({score,legs:[a.t.c,b.t.c].sort((u,v)=>u.x-v.x||u.y-v.y)});
    }
    pairs.sort((a,b)=>b.score-a.score);
    if (!pairs.length || (pairs[1] && pairs[0].score-pairs[1].score<12)) return null;
    return pairs[0].legs;
  }

  function findLed(cells, p, wires, avoid, reserved = []) {   // avoid: 다리로 세지 않을 자리(먼저 찾은 저항의 몸통과 다리)
    if (cells.length < 830 || !p) return null;
    const w = cv.width, h = cv.height, d = imgData.data, n = w * h, m = new Uint8Array(n), K = boardGain(cells, p);
    for (let i = 0, q = 0; i < n; i++, q += 4) {
      const r = d[q] * K[0], g = d[q + 1] * K[1], b = d[q + 2] * K[2], mx = Math.max(r, g, b);
      if (mx > 35 && (mx - Math.min(r, g, b)) / mx > .38) m[i] = 1;
    }
    const R = Math.max(2, Math.round(p * .3)), off = [];
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) if (x * x + y * y <= R * R + 1) off.push(y * w + x);
    const lens = new Uint8Array(n);
    for (let y = R; y < h - R; y++) for (let x = R; x < w - R; x++) { const i = y * w + x; if (m[i] && off.every(o => m[i + o])) for (const o of off) lens[i + o] = 1; }
    const NX = v => (v - 31) / 31, NY = v => (v - 9.5) / 10, sc = Math.max(w, h) / 2, use = cells.filter(c => !c.inferred);
    const gp = use.map(c => [NX(c.x), NY(PHYS[c.y])]), ip = use.map(c => [(c.px - w / 2) / sc, (c.py - h / 2) / sc]);
    const H = fitHomography(gp, ip), G = fitHomography(ip, gp); if (!H || !G) return null;
    const ap = (t, a, b) => { const k = t[6] * a + t[7] * b + 1; return [(t[0] * a + t[1] * b + t[2]) / k, (t[3] * a + t[4] * b + t[5]) / k]; };
    const P = (x, y) => { const q = ap(H, NX(x), NY(y)); return [q[0] * sc + w / 2, q[1] * sc + h / 2]; };
    const Q = (x, y) => { const q = ap(G, (x - w / 2) / sc, (y - h / 2) / sc); return [q[0] * 31 + 31, q[1] * 10 + 9.5]; };
    let body = null;
    for (const c of labelComps(lens, w, h, p * p * 2)) {
      const bw = c.maxx - c.minx + 1, bh = c.maxy - c.miny + 1, lo = Math.min(bw, bh), hi = Math.max(bw, bh);
      if (lo < 1.4 * p || hi > 6 * p || hi / lo > 2 || c.area < .5 * bw * bh) continue;         // 저항·전선은 가늘거나 길다
      let x = 0, y = 0; for (const q of c.px) { x += q % w; y += (q / w) | 0; } x /= c.area; y /= c.area;
      const g = Q(x, y); if (g[0] < -3 || g[0] > 65 || g[1] < -7 || g[1] > 26) continue;
      if (!body || c.area > body.area) body = { ...c, x, y, g };
    }
    if (!body) return null;
    const bb = [body.minx - .4 * p, body.maxx + .4 * p, body.miny - .4 * p, body.maxy + .4 * p];
    const block = avoid ? body.px.concat(avoid) : body.px;
    const ev = legEvidence(cells, p, wires, body.x, body.y, block, 10, false, true); if (!ev) return null;
    let { cand, gain } = ev;
    if (!cand.some(t => t.score >= 55 && !isRail(t.c.y))) {   // 단자 줄에 뚜렷한 어두운 다리가 없으면: 어두운 사진에서 다리가 보드보다 밝게 반짝이는 경우라 밝은 선도 다리 흔적으로 봄
      const lit = legEvidence(cells, p, wires, body.x, body.y, block, 10, true, true);
      if (lit) { const by = new Map(cand.map(t => [t.c, t])); for (const t of lit.cand) { const o = by.get(t.c); if (!o) cand.push(t); else if (t.score > o.score) o.score = t.score; } }
    }
    const led = { legs: [null, null], body: [body.x, body.y], bbox: bb, px: body.px, unsure: true };
    const inPhoto = cells.filter(c => c.px >= 0 && c.py >= 0 && c.px < w && c.py < h).length;   // 사진 안에 들어온 구멍 수 (보드 일부만 찍힌 사진은 830보다 훨씬 적음)
    const loc = cells.filter(c => !isRail(c.y) && Math.abs(c.x - body.g[0]) < 6), locSeen = loc.filter(c => !c.inferred).length / (loc.length || 1);   // LED 둘레 구멍이 잘 보이면 격자를 믿음 (손 등이 보드 먼 쪽만 가린 사진)
    if (inPhoto >= 780 ? use.length < 780 && locSeen < .75 : use.length < Math.max(24, .3 * inPhoto)) { led.weak = true; return led; }      // 보드 일부만 찍힌 사진은 흐린 구멍이 많아도 격자는 줄 간격으로 맞춤
    {   // 옆으로 누운 LED(렌즈가 한 방향으로 길쭉함)는 다리가 길쭉한 방향으로 나옴: 렌즈 옆줄을 크게 벗어난 구멍은 다른 부품(저항 다리 등)의 흔적
      const bw = body.maxx - body.minx + 1, bh = body.maxy - body.miny + 1, m = .8 * p;
      const keep = bw > 1.3 * bh ? t => t.c.py > body.miny - m && t.c.py < body.maxy + m : bh > 1.3 * bw ? t => t.c.px > body.minx - m && t.c.px < body.maxx + m : null;
      if (keep && cand.some(t => t.score >= 15 && keep(t))) cand = cand.filter(keep);
    }
    const taken = new Set([...reserved,...wires.flatMap(w=>w.plugs)].filter(Boolean));
    const free = c => !taken.has(c) && c.px>=0 && c.py>=0 && c.px<w && c.py<h;
    cand = cand.filter(t=>free(t.c));
    const traced = ledTracePair(cand,body,p,ev);
    if (traced) {
      led.legs = traced;
      led.unsure = traced.some(c=>cand.find(t=>t.c===c).score<45);
      return led;
    }
    const first = cand.filter(t => t.score >= 55).sort((a, b) => b.dist - a.dist)[0];
    if (!first) {                         // 뚜렷한 다리 흔적이 없음(다리가 렌즈에 가려졌거나 흐림): 다리가 나오는 렌즈 바닥 쪽 바로 옆, 같은 줄 나란한 두 구멍 중 흔적이 큰 쌍
      // 누운 LED(렌즈가 길쭉함)인데 바닥 쪽을 못 찾을 때 쓰는 마지막 추측: 은색 다리가 밝아 흔적 점수가 낮은 사진. 렌즈 축 방향, 렌즈 바로 옆에서 흔적이 가장 뚜렷한 구멍 = 첫 다리, 그 옆(렌즈 쪽) 구멍 = 렌즈에 가려진 둘째 다리
      let axisLegs = null;
      {
        let mx = 0, my = 0, a = 0, b = 0, e = 0; for (const q of body.px) { mx += q % w; my += (q / w) | 0; } mx /= body.area; my /= body.area;
        for (const q of body.px) { const x = (q % w) - mx, y = ((q / w) | 0) - my; a += x * x; b += y * y; e += x * y; }
        const tr = (a + b) / 2, rr = Math.sqrt(((a - b) / 2) ** 2 + e * e), ratio = Math.sqrt((tr + rr) / Math.max(1e-6, tr - rr)), ang = .5 * Math.atan2(2 * e, a - b), ux = Math.cos(ang), uy = Math.sin(ang);
        if (ratio >= 1.12) {
          const lensD = c => { let m = 1e18; for (let k = 0; k < body.px.length; k += 2) { const q = body.px[k], dd = ((q % w) - c.px) ** 2 + (((q / w) | 0) - c.py) ** 2; if (dd < m) m = dd; } return Math.sqrt(m); };
          const sc2 = cand.filter(t => !isRail(t.c.y) && t.score >= 12 && lensD(t.c) < 1.4 * p).map(t => {
            const vx = t.c.px - body.x, vy = t.c.py - body.y, cs = Math.abs(vx * ux + vy * uy) / (Math.hypot(vx, vy) || 1); return { t, v: t.score * (.3 + .7 * cs) };
          }).sort((m, k) => k.v - m.v);
          if (sc2[0] && sc2[0].t.score >= 15 && (!sc2[1] || sc2[0].v >= 1.2 * sc2[1].v)) {   // 추측이라 확인 필요(unsure)로 남김: 둘째 후보보다 조금만 뚜렷해도 씀 (비스듬한 사진은 차이가 줄어듦)
            const f = sc2[0].t.c, pair = cells.filter(o => free(o) && o.y === f.y && Math.abs(o.x - f.x) === 1).sort((m, k) => Math.hypot(m.px - body.x, m.py - body.y) - Math.hypot(k.px - body.x, k.py - body.y))[0];
            axisLegs = pair ? (f.x < pair.x ? [f, pair] : [pair, f]) : [f, null];
          }
        }
      }
      const base = lensBase(body.px, w, p) || cutBase(body, w, h); if (!base) { if (axisLegs) { led.legs = axisLegs; led.guess = true; } return led; }
      // 누운 LED 다리는 렌즈 축을 따라 바닥에서 곧장 나와 같은 줄에 꽂힘: 바닥 바로 앞(또는 바닥에 살짝 가려진) 구멍 + 축 방향 다음 구멍
      const ul = Math.hypot(base[0] - body.x, base[1] - body.y) || 1, ux = (base[0] - body.x) / ul, uy = (base[1] - body.y) / ul;
      const fwd = c => (c.px - base[0]) * ux + (c.py - base[1]) * uy, side = c => Math.abs((c.px - base[0]) * uy - (c.py - base[1]) * ux);
      const sc = new Map(cand.map(t => [t.c, t.score])), near = cells.filter(c => free(c) && !isRail(c.y) && Math.hypot(c.px - base[0], c.py - base[1]) < 1.6 * p);
      let best = null;
      for (const a of near) {
        const b = cells.find(o => free(o) && o.y === a.y && Math.abs(o.x - a.x) === 1 && fwd(o) > fwd(a)); if (!b || side(a) > p || fwd(a) < -.5 * p) continue;   // 렌즈 축에서 한 칸 넘게 벗어난 구멍은 다른 부품(저항 다리 등)의 흔적, 바닥 뒤(렌즈 밑) 구멍은 다리가 갈 수 없음
        const ev2 = (sc.get(a) || 0) + (sc.get(b) || 0), v = ev2 - 10 * Math.abs(fwd(a)) / p - 10 * (side(a) + side(b)) / p;   // 흔적 점수 10 안팎은 잡음 수준이라 자리(바닥 바로 앞, 두 구멍 다 축 가까이)를 크게 봄
        if (!best || v > best.v) best = { v, ev2, fit: Math.abs(fwd(a)) < .5 * p && side(a) < .35 * p, legs: a.x < b.x ? [a, b] : [b, a] };
      }
      if (best && (best.ev2 >= 8 || best.fit)) { led.legs = best.legs; led.guess = true; } else if (axisLegs) { led.legs = axisLegs; led.guess = true; }   // 추측이라 unsure(확인 필요) 그대로
      return led;
    }
    led.legs[0] = first.c;
    const lx = body.g[0] - first.gx, ly = body.g[1] - first.gy, len = Math.hypot(lx, ly) || 1;      // 첫 다리가 지나가는 길 위의 구멍은 제외
    const rest = cand.filter(t => {
      if (t === first || t.score < 30) return false;
      const ex = t.gx - first.gx, ey = t.gy - first.gy, al = (ex * lx + ey * ly) / len, side = Math.abs(ex * ly - ey * lx) / len;
      return !(al > .2 && side < .9 && t.c.x !== first.c.x - 2 && t.c.x !== first.c.x + 2) && !(t.c.x === first.c.x && !isRail(t.c.y));
    }).map(t => ({ ...t, total: t.score + (t.c.y === first.c.y && Math.abs(t.c.x - first.c.x) <= 5 ? 30 : 0) })).sort((a, b) => b.total - a.total);
    // 렌즈 테두리가 다리처럼 보일 수 있어, 첫 다리와 같은 줄의 구멍을 만 인정한다
    let row = rest.filter(t => t.c.y === first.c.y && Math.abs(t.c.x - first.c.x) <= 5);
    if (row[0] && row[0].score < 40 && row[1] && row[0].score - row[1].score < 8) row = [];      // 약하고 비슷한 후보가 둘이면 고르지 않음
    const pick2 = row;
    if (pick2.length) { led.legs[1] = pick2[0].c; led.unsure = !(row.length && row[0].score >= 60 && (!row[1] || row[0].score - row[1].score >= 20)); }
    else if (!isRail(first.c.y)) {               // 둘째 다리가 렌즈에 가려 안 보이면: LED 다리는 같은 줄 바로 옆 구멍 → 첫 다리 옆 두 구멍 중 렌즈 쪽 (추측이라 unsure 그대로)
      const pair = cells.filter(o => free(o) && o.y === first.c.y && Math.abs(o.x - first.c.x) === 1).sort((m, k) => Math.hypot(m.px - body.x, m.py - body.y) - Math.hypot(k.px - body.x, k.py - body.y));
      if (pair[0]) { led.legs[1] = pair[0]; led.guess = true; }
    }
    if (led.legs[1] && led.legs[0].x > led.legs[1].x) led.legs.reverse();
    led.debug = { p, gain, body: body.g, first: first.score, rest: rest.slice(0, 4).map(t => [t.c.x, t.c.y, Math.round(t.score), Math.round(t.total)]) };
    return led;
  }

});
