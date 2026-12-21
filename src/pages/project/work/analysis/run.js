part(() => {
  function shrink(src) {                       // 분석용 크기로 줄인 사진
    const w0 = src.naturalWidth || src.width, h0 = src.naturalHeight || src.height, k = Math.min(1, MAX / Math.max(w0, h0)), c = document.createElement('canvas');
    c.width = Math.round(w0 * k); c.height = Math.round(h0 * k);
    const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, c.width, c.height);
    return { w: c.width, h: c.height, id: g.getImageData(0, 0, c.width, c.height) };
  }
  function brightenPhoto(d) {                  // 화면에 보일 사진을 밝게: 어두운 사진일수록 많이 (중간 밝기를 0.58쯤으로). 흰 곳은 그대로 255 라 날아가지 않음
    const hist = new Uint32Array(256); let n = 0;
    for (let i = 0; i < d.length; i += 16) { hist[(d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8]++; n++; }
    let k = 0, med = 0; for (; med < 255 && k + hist[med] < n / 2; med++) k += hist[med];
    const m = Math.max(.04, med / 255), gamma = Math.min(1, Math.max(.55, Math.log(.58) / Math.log(m)));
    if (gamma > .97) return;                    // 이미 밝은 사진
    const lut = new Uint8ClampedArray(256); for (let v = 0; v < 256; v++) lut[v] = Math.round(255 * Math.pow(v / 255, gamma));
    for (let i = 0; i < d.length; i += 4) { d[i] = lut[d[i]]; d[i + 1] = lut[d[i + 1]]; d[i + 2] = lut[d[i + 2]]; }
  }
  // 인식은 원래 사진으로 끝낸 뒤, 보여 줄 사진만 밝힘 (워커를 못 써 화면 쪽에서 인식해야 하면 원래대로 둠)
  const coreHere = () => {                      // 워커를 못 쓸 때 화면 쪽에서 분석. 설정 › 인식 › 어두운 사진 밝히기를 끄면 그동안만 밝히지 않음
    if (recogGet('relight') !== 'off') return photoCore();
    const keep = relight; relight = () => null;
    try { return photoCore(); } finally { relight = keep; }
  };
  const preAnalyze = async src => { const m = shrink(src), pre = await analyzeAsync(src, m.w, m.h, m.id); if (pre) brightenPhoto(m.id.data); return { ...m, pre }; };

  let quiet = false;                           // true면 화면 글자·회로 카드는 건드리지 않고 분석만
  function withPhoto(src, rec, fn, m) {          // 지금 사진을 잠깐 치워 두고 다른 사진(rec)을 분석해 fn을 실행한 뒤, 지금 사진으로 그대로 되돌림 (한 번에 끝나서 화면에는 안 보임)
    const keep = [imgData, srcImg, holes, cells, pitch, plug, resistor, led, wires, wireId, hover, manual, linking, linkFrom, warnLong, shownHand, analysis, moves, shownImg, wireId0];
    const keepRoles = [...roles], size = [cv.width, cv.height], warnText = warn.textContent, warnCls = warn.className, gl = $('gridLines'), boxes = [showImg.checked, gl.checked];
    quiet = true;
    try {
      m = m || shrink(src);
      cv.width = m.w; cv.height = m.h; imgData = m.id; srcImg = src;
      roles.clear(); (rec.roles || []).forEach(([k, v]) => roles.set(k, v));
      manual = (rec.manual || []).map(m => m.slice()); linking = false; linkFrom = null; moves = rec.moves || []; shownImg = m.shown || null; wireId0 = null;
      showImg.checked = gl.checked = true;
      run(m.pre);
      return cells.length ? fn() : null;
    } finally {
      quiet = false;
      [imgData, srcImg, holes, cells, pitch, plug, resistor, led, wires, wireId, hover, manual, linking, linkFrom, warnLong, shownHand, analysis, moves, shownImg, wireId0] = keep;
      roles.clear(); keepRoles.forEach(([k, v]) => roles.set(k, v));
      [cv.width, cv.height] = size; warn.textContent = warnText; warn.className = warnCls; [showImg.checked, gl.checked] = boxes;
      render();
    }
  }

  function run(pre) {                          // pre: 뒤에서(워커) 미리 계산한 결과. 없으면 여기서 바로 계산
    if (!imgData) return;
    const P = pre || coreHere(), t = performance.now() - P.ms;
    const res = P;
    holes = P.pts; pitch = P.pitch;
    cells = []; let extra = '';
    const fit = P.fit;
    if (fit) {
      cells = fit.cells; holes = cells.map(c => ({ x: c.px, y: c.py, inf: c.inferred, c }));
      extra = ` 좌표 격자: 직접 인식 ${fit.detected}개` + (fit.inferred ? ` + 격자로 보충 ${fit.inferred}개(주황색${fit.covered ? `, 그중 커넥터 등에 가려진 ${fit.covered}개는 회색` : ''})` : '') + ` = ${fit.cells.length}개.` +
              (P.scale > 1 ? ` 보드만 ${P.scale.toFixed(1)}배로 키워 다시 분석.` : '') + (fit.rechecked ? ` 흐린 구멍 ${fit.rechecked}개 재확인.` : '') +
              ` [${GROUP_NAMES.map(g => `${g} ${fit.groups[g]}`).join(' / ')}]` +
              (fit.dropped ? ` 격자 밖이라 버린 점 ${fit.dropped}개(글자 등).` : '');
    } else if (res.pts.length) {
      extra = ' 좌표 격자 맞추기 실패로 점만 표시(보드 전체가 보이게 촬영).';
    }
    plug = null; ({ resistor, wires, wireId, led } = P); hover = -1; wireId0 = null; if (!quiet) pick.classList.remove('on');
    if (cells.length) {
      const roleAt = wv => {                   // 저장된 5V/GND 선택 찾기. 꽂힌 칸 판정이 한 칸 옮겨졌으면 바로 옆 칸에 저장된 것을 이어받음
        const k = wv.plug.x + ',' + wv.plug.y; if (roles.has(k)) return roles.get(k);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
          const k2 = (wv.plug.x + dx) + ',' + (wv.plug.y + dy);
          if (roles.has(k2) && !wires.some(o => o !== wv && o.kind === 'external' && o.plug.x + ',' + o.plug.y === k2)) { const v = roles.get(k2); roles.delete(k2); roles.set(k, v); return v; }
        }
        return null;
      };
      wires.forEach(wv => { wv.role = wv.kind === 'external' ? roleAt(wv) : null; });
      applyMoves();                            // 편집에서 옮긴 점퍼선 반영
    }
    if (quiet) { analysis = { stripeOrientation: !!fit?.stripeOrientation, detected: fit ? fit.detected : null, inferred: fit ? fit.inferred : 0, covered: fit ? fit.covered || 0 : 0, dropped: fit ? fit.dropped : 0, groups: fit ? fit.groups : null, digits: res.digits || 0, ms: 0 }; applyRoles(); return; }
    baseMsg = holes.length
      ? `분석 완료 (${Math.round(performance.now() - t)}ms).${res.digits ? ` 숫자·알파벳 모양 ${res.digits}개 제외.` : ''}${extra}`
      : '구멍 찾기 실패 · 브레드보드가 크게 나오게 정면에서 밝게 촬영';
    analysis = { stripeOrientation: !!fit?.stripeOrientation, detected: fit ? fit.detected : null, inferred: fit ? fit.inferred : 0, covered: fit ? fit.covered || 0 : 0, dropped: fit ? fit.dropped : 0, groups: fit ? fit.groups : null, digits: res.digits || 0, ms: Math.round(performance.now() - t) };
    num.textContent = holes.length;
    applyRoles();
    render();
    window.OhmicAnalysis = { ...analysis, total: cells.length, outsideWires: wires.filter(wv => wv.kind === 'external').length, insideWires: wires.filter(wv => wv.kind === 'internal').length,
      parts: { wires: wires.filter(wv => wv.kind === 'external').map(wv => [wv.plug.x, wv.plug.y]), led: led ? led.legs.map(c => c && [c.x, c.y]) : null, resistor: resistor ? resistor.legs.map(c => c && [c.x, c.y]) : null }, at: Date.now() };   // 인식 성능 측정(tests/bench.html)용 요약
    if (location.search === '?bench') window.OhmicAnalysis.dbg = { w: cv.width, h: cv.height, pitch, cells: cells.map(c => [c.x, c.y, Math.round(c.px), Math.round(c.py), c.inferred ? 1 : 0]), wires: wires.map(wv => ({ kind: wv.kind, plugs: wv.plugs.map(c => c && [c.x, c.y, Math.round(c.px), Math.round(c.py)]), outline: Array.from(wv.outline || []) })), led: led && { legs: led.legs.map(c => c && [c.x, c.y, Math.round(c.px), Math.round(c.py)]), bbox: led.bbox.map(Math.round) }, resistor: resistor && { legs: resistor.legs.map(c => c && [c.x, c.y, Math.round(c.px), Math.round(c.py)]), bbox: resistor.bbox && resistor.bbox.map(Math.round) } };
  }

  let shownHand = [];
});
