part(() => {
  /* ---------- 점퍼선 편집: 옮긴 내용을 사진 인식에 적용 ----------
     원본 사진과 인식 결과는 그대로 두고, 옮긴 내용(moves)만 따로 저장함.
       moves = [{ from: 처음 꽂힌 구멍들, to: 지금 구멍들, s: 모양, shape: 선이 지나는 자리 }], shownImg = 옮긴 모습의 사진 */
  let moves = [], shownImg = null, wireId0 = null;
  const wireKey = wv => { const t = (wv.from || wv.plugs)[0]; return t ? t.x + ',' + t.y : ''; };   // 고른 핀(roles)은 처음 꽂힌 자리 이름으로 기억 → 옮겨도 그대로 따라감
  const cellAt = t => cells.find(c => c.x === t[0] && c.y === t[1]);
  function wireInk(shape) {                        // 저장된 모양이 덮는 픽셀
    const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const g = c.getContext('2d', { willReadFrequently: true }), line = (pts, close) => { g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); if (close) g.closePath(); };
    g.lineCap = g.lineJoin = 'round'; g.lineWidth = Math.max(2, shape.hw * 2); line(shape.c); g.stroke(); shape.head.forEach(h => { if (h && h.length > 2) { line(h, true); g.fill(); } });
    const d = g.getImageData(0, 0, c.width, c.height).data, px = []; for (let i = 3, q = 0; i < d.length; i += 4, q++) if (d[i] > 127) px.push(q);
    return px;
  }
  function ringOf(px, w, h) { const on = new Uint8Array(w * h), ring = new Set(), R = 3; for (const q of px) on[q] = 1; for (const q of px) { const x = q % w, y = q / w | 0; if (x > 0 && y > 0 && x < w - 1 && y < h - 1 && on[q - 1] && on[q + 1] && on[q - w] && on[q + w]) continue; for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const a = x + dx, b = y + dy; if (dx * dx + dy * dy <= R * R && a >= 0 && b >= 0 && a < w && b < h && !on[b * w + a]) ring.add(b * w + a); } } return Int32Array.from(ring); }
  function ledLegsOf(L) {                         // LED 다리 두 구멍. 인식에서 못 정한 다리는 렌즈 자리로 짐작 (편집에서 LED를 옮길 수 있게)
    if (!L || !L.px || !L.body || !cells.length) return null; const g = L.was || L.legs; if (g[0] && g[1]) return g;
    const used = new Set([...(resistor ? resistor.legs : []), ...wires.flatMap(wv => (wv.was || wv).plugs)].filter(Boolean).map(t => t.x + ',' + t.y));
    const at = (x, y) => cells.find(c => c.x === x && c.y === y && !used.has(x + ',' + y)), [bx, by] = L.body;
    const near = (X, Y, ok = () => true) => { let b = null, bd = 1e9; for (const c of cells) { if (used.has(c.x + ',' + c.y) || !ok(c)) continue; const d = Math.hypot(c.px - X, c.py - Y); if (d < bd) { bd = d; b = c; } } return b; };
    const pair = (a, sx) => { for (const k of [2, 1, 3]) { const b = at(a.x + sx * k, a.y) || at(a.x - sx * k, a.y); if (b) return [a, b].sort((u, v) => u.x - v.x); } return null; };
    const one = g[0] || g[1];
    if (one) { const mid = near(bx, one.py, c => c.y === one.y), sx = mid ? Math.sign(mid.x - one.x) || (bx > one.px ? 1 : -1) : (bx > one.px ? 1 : -1); return pair(one, sx); }   // 한쪽만: 렌즈 쪽으로 두 칸 옆 (같은 줄)
    const c0 = near(bx, (L.bbox ? L.bbox[3] : by + pitch) + pitch * .6); if (!c0) return null;   // 둘 다 못 정함: 렌즈 아래 끝 바로 밑 구멍 양옆
    return (at(c0.x - 1, c0.y) && at(c0.x + 1, c0.y)) ? [at(c0.x - 1, c0.y), at(c0.x + 1, c0.y)] : pair(c0, 1);
  }
  function undoMoves() {                           // 처음 인식한 상태로
    wires.forEach(wv => { if (!wv.from) return; Object.assign(wv, wv.was); delete wv.from; delete wv.was; });
    cells.forEach(c => { if (c.wasCovered) { c.covered = true; delete c.wasCovered; } });
    if (wireId0) { wireId = wireId0; wireId0 = null; }
    if (led && led.was) { led.legs = led.was; delete led.was; }
  }
  function applyMoves() {
    if (!moves.length || !cells.length) return;
    const near = (t, f) => Math.abs(t.x - f[0]) <= 1 && Math.abs(t.y - f[1]) <= 1, same = (t, f) => t.x === f[0] && t.y === f[1], w = cv.width;
    const lm = moves.find(m => m.kind === 'led');            // LED: 다리 두 구멍만 바꿈
    const lg = lm && led && !led.was ? ledLegsOf(led) : null;
    if (lg) { const to = lm.to.map(cellAt), ok = lg.every((t, i) => Math.abs(t.x - lm.from[i][0]) <= 1 && Math.abs(t.y - lm.from[i][1]) <= 1); if (ok && to.every(Boolean)) { led.was = led.legs; led.legs = to; } }
    const todo = new Set(moves.filter(m => !m.kind));                           // 꼭 맞는 선부터 짝지은 뒤, 남은 것만 한 칸 다른 선과 (다시 분석해 한 칸 다르게 보여도 같은 선으로 봄)
    for (const test of [same, near]) [...todo].forEach(mv => {
      const wv = wires.find(q => !q.from && q.plugs.length === mv.from.length && q.plugs.every((t, i) => test(t, mv.from[i]))), to = mv.to.map(cellAt);
      if (!wv || to.some(t => !t)) return; todo.delete(mv);
      wv.was = { plugs: wv.plugs, plug: wv.plug, px: wv.px, line: wv.line, outline: wv.outline, lx: wv.lx, ly: wv.ly, ring: wv.ring, tightPx: wv.tightPx }; wv.from = wv.plugs; wv.plugs = to; wv.plug = to[0];
      if (!mv.shape) return;
      const px = wireInk(mv.shape); if (!px.length) return;
      const r2 = (pitch * .5) ** 2, old = new Set(wv.px), now = new Set(px);
      cells.forEach(c => { if (!c.covered) return; const x = Math.round(c.px), y = Math.round(c.py); let hit = false; for (let dy = -2; dy <= 2 && !hit; dy++) for (let dx = -2; dx <= 2; dx++) { const q = (y + dy) * w + x + dx; if (old.has(q) && !now.has(q)) { hit = true; break; } } if (hit) { c.covered = false; c.wasCovered = true; } });   // 선이 비켜난 구멍은 더는 가려지지 않음
      const mid = mv.shape.c[(mv.shape.c.length * .37) | 0]; let lab = px[0], ld = 1e9; for (const q of px) { const d = (q % w - mid[0]) ** 2 + ((q / w | 0) - mid[1]) ** 2; if (d < ld) { ld = d; lab = q; } if (d < r2 * .01) break; }
      wv.px = wv.line = wv.tightPx = px; wv.ring = undefined; wv.outline = ringOf(px, w, cv.height);   // 옮긴 선은 저장된 모양이 곧 점퍼선 자리 wv.lx = lab % w; wv.ly = lab / w | 0;
    });
    if (!wireId || !wires.some(wv => wv.from)) return;
    wireId0 = wireId; wireId = wireId.slice(); wires.forEach((wv, i) => { if (!wv.from || wv.px === wv.was.px) return; for (let q = 0; q < wireId.length; q++) if (wireId[q] === i) wireId[q] = -1; if (wv.kind === 'external') for (const q of wv.px) wireId[q] = i; });
  }
  function setMoves(list, shown) {                 // 지금 사진에 새로 적용 (끌어 놓을 때마다)
    undoMoves(); moves = list; shownImg = list.length ? shown : null; applyMoves(); applyRoles(); render(); onStateChanged();
  }
  let movedCache = [null, ''];
  function movedUrl() {                            // 옮긴 모습을 사진 기록에 넣을 그림으로
    if (!shownImg) return ''; if (movedCache[0] === shownImg) return movedCache[1];
    const c = document.createElement('canvas'); c.width = shownImg.width; c.height = shownImg.height; c.getContext('2d').putImageData(shownImg, 0, 0);
    let u = ''; try { u = c.toDataURL('image/jpeg', .92); } catch {} movedCache = [shownImg, u]; return u;
  }
  async function movedImage(rec, w, h) {           // 사진 기록에 저장된 옮긴 모습. 없으면 null
    if (!rec || !(rec.moves || []).length || !rec.movedImg) return null;
    const im = await new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = rec.movedImg; }); if (!im || im.naturalWidth !== w || im.naturalHeight !== h) return null;
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); return g.getImageData(0, 0, w, h);
  }
});
