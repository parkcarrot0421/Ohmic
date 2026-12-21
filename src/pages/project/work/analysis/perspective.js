part(() => {
  // 830핀 보드의 바깥 전원 두 줄을 독립적으로 찾는다. 원근이 크면 두 줄은 평행하지 않다.
  function projectBoard(H, x, y) {
    const d = H[6] * x + H[7] * y + 1;
    return [(H[0] * x + H[1] * y + H[2]) / d, (H[3] * x + H[4] * y + H[5]) / d];
  }

  function railLayout(pts, pitch, fill) {
    if (pts.length < 180 || pts.length > 1500 || !(pitch >= 4)) return null;
    // 주성분을 긴 축으로 잡아 세로 사진도 같은 방법으로 처리한다. 좌표 단위는 구멍 간격.
    const mx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
    const my = pts.reduce((s, p) => s + p.y, 0) / pts.length;
    let xy = 0, diff = 0;
    for (const p of pts) {
      const x = p.x - mx, y = p.y - my;
      xy += 2 * x * y; diff += x * x - y * y;
    }
    const angle = Math.atan2(xy, diff) / 2, c = Math.cos(angle), s = Math.sin(angle);
    const cloud = pts.map(({x, y}) => ({
      u: ((x - mx) * c + (y - my) * s) / pitch,
      v: ((x - mx) * s - (y - my) * c) / pitch, x, y
    })).sort((a, b) => a.u - b.u);

    // 직선마다 지지하는 구멍을 세고, 양 끝까지 이어지는 가장 바깥쪽 줄을 선정.
    const lines = [];
    for (let n = -48; n <= 48; n++) {
      const slope = n / 200, bins = new Map();
      for (const p of cloud) {
        const b = Math.round((p.v - p.u * slope) * 3);
        if (Math.abs(b) < 13 || Math.abs(b) > 55) continue;
        if (!bins.has(b)) bins.set(b, []);
        bins.get(b).push(p);
      }
      for (const [b, row] of bins) {
        if (row.length < 22 || row.at(-1).u - row[0].u < 39) continue;
        const near = cloud.filter(p => Math.abs(p.v - slope * p.u - b / 3) < .26);
        const mean = key => near.reduce((sum, p) => sum + p[key], 0) / near.length;
        const u = mean('u'), v = mean('v');
        const a = near.reduce((t, p) => t + (p.u-u)*(p.v-v), 0) / near.reduce((t, p) => t + (p.u-u)**2, 0);
        const offset = v - a * u;
        const inliers = cloud.filter(p => Math.abs(p.v - a * p.u - offset) < .18);
        if (inliers.length >= 26) lines.push({offset, inliers});
      }
    }
    const outer = sign => lines.filter(l => l.offset * sign > 0)
      .sort((a, b) => sign * (b.offset - a.offset))[0]?.inliers;
    const bottom = outer(-1), top = outer(1);
    if (!bottom || !top) return null;
    // 각 레일은 2~60열. 끝점 네 개로 시작해, 모든 실제 구멍의 오차를 줄이도록 반복 추정.
    const uv = p => [p.u, p.v], end = PHYS[NROWS - 1];
    let from = [bottom[0], bottom.at(-1), top[0], top.at(-1)].map(uv);
    let to = [[2, 0], [60, 0], [2, end], [60, end]], hits;
    for (const tol of [.42, .32, .24, .22]) {
      const H = fitHomography(from, to);
      if (!H) return null;
      const byKey = new Map();
      for (const p of cloud) {
        const [gx, gy] = projectBoard(H, p.u, p.v);
        const x = Math.round(gx), y = nearestRow(gy), err = Math.hypot(gx - x, gy - PHYS[y]);
        const key = y * 63 + x, group = groupOf(x, y);
        if (!group || !(err < tol) || byKey.get(key)?.err <= err) continue;
        byKey.set(key, {x, y, err, group, px: p.x, py: p.y, uv: uv(p)});
      }
      hits = [...byKey.values()];
      if (hits.length < Math.max(165, pts.length * .55)) return null;
      from = hits.map(p => p.uv);
      to = hits.map(p => [p.x, PHYS[p.y]]);
    }
    const groups = Object.fromEntries(GROUP_NAMES.map(g => [g, 0]));
    for (const p of hits) { groups[p.group]++; delete p.uv; }
    if (Object.values(groups).some(n => n < 25) || new Set(hits.map(p => p.y)).size < 11) return null;
    const detected = hits.length;
    if (fill) {
      const H = fitHomography(to, hits.map(p => [p.px, p.py]));
      if (!H) return null;
      const used = new Set(hits.map(p => p.y * 63 + p.x));
      for (let y = 0; y < NROWS; y++) for (let x = 0; x <= 62; x++) {
        const group = groupOf(x, y);
        if (!group || used.has(y * 63 + x)) continue;
        const [px, py] = projectBoard(H, x, PHYS[y]);
        if (!Number.isFinite(px + py)) return null;
        hits.push({x, y, px, py, err: 0, group, inferred: true}); groups[group]++;
      }
    }
    return {cells: hits, detected, inferred: hits.length - detected, dropped: pts.length - detected, groups, k: 0};
  }
});
