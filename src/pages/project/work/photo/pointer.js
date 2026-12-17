part(() => {
  cv.addEventListener('click', e => {                                              // 터치 화면용: 선을 누르면 선택창 열기
    if (linking) {
      const r = cv.getBoundingClientRect(), k = cv.width / r.width, mx = (e.clientX - r.left) * k, my = (e.clientY - r.top) * k;
      let best = null, bd = (pitch || 12) * 0.6;
      for (const c of cells) { const d = Math.hypot(c.px - mx, c.py - my); if (d < bd) { bd = d; best = c; } }
      if (!best) return;
      const key = best.x + ',' + best.y;
      if (!linkFrom) { linkFrom = key; render(); msg.textContent = `(${best.x}, ${best.y}) 선택. 반대쪽 끝 구멍을 누르세요.`; return; }
      if (key !== linkFrom) { manual.push([linkFrom, key]); onStateChanged(); }
      linkFrom = null; applyRoles(); render(); return;               // 연속으로 여러 개 연결 가능
    }
    const r = cv.getBoundingClientRect(), k = cv.width / r.width, wi = wireAt((e.clientX - r.left) * k, (e.clientY - r.top) * k);
    if (wi >= 0) { tip.style.display = 'none'; hover = wi; render(); showPick(e); } else if (pick.classList.contains('on')) closePick();
  });
  cv.addEventListener('mousemove', e => {
    const r = cv.getBoundingClientRect(), k = cv.width / r.width;
    const mx = (e.clientX - r.left) * k, my = (e.clientY - r.top) * k;
    const wi = linking ? -1 : wireAt(mx, my);
    if (pick.classList.contains('on')) { hideTip(); return; }     // 핀을 고르는 동안에는 고른 선을 그대로 둠
    if (wi >= 0) {                                                                 // 밖에서 오는 점퍼선 위: 테두리만. 눌러야 핀 선택창이 열림
      if (wi !== hover) { hover = wi; render(); }
      cv.style.cursor = 'pointer'; showTip('눌러서 연결 핀 선택', e); return;
    }
    cv.style.cursor = linking ? 'crosshair' : '';
    if (hover !== -1) { hover = -1; render(); }
    if (!cells.length) { hideTip(); return; }
    let best = null, bd = (pitch || 12) * 0.6;
    for (const c of cells) { const d = Math.hypot(c.px - mx, c.py - my); if (d < bd) { bd = d; best = c; } }
    if (!best) { if (tip.style.display === 'block') { placeTip(e); if (!tipOff) tipOff = setTimeout(hideTip, 250); } return; }   // 구멍 사이·가운데 홈을 지날 때는 바로 끄지 않고 따라옴
    const label = `(${best.x}, ${best.y}) ${best.group}${best.covered ? ' · 가려짐(꽂힘)' : best.inferred ? ' · 보충' : ''}${best.net ? ' · 5V' : ''}${best.gnd ? ' · GND' : ''}${best.sig ? ' · ' + best.sig : ''}${best.out ? ' · 저항 뒤' : ''}`;
    showTip(label, e);
  });
  let tipOff = 0, tipW = 0, tipH = 0;   // 크기는 글자가 바뀔 때만 잼
  const placeTip = e => { const x = e.clientX + 14 + tipW > innerWidth ? e.clientX - 14 - tipW : e.clientX + 14, y = e.clientY + 14 + tipH > innerHeight ? e.clientY - 14 - tipH : e.clientY + 14; tip.style.transform = `translate3d(${x}px, ${y}px, 0)`; };   // transform 만: 자리 계산을 다시 안 함
  const showTip = (text, e) => { clearTimeout(tipOff); tipOff = 0; tip.style.display = 'block'; if (tip.textContent !== text || !tipW) { tip.textContent = text; tipW = tip.offsetWidth; tipH = tip.offsetHeight; } placeTip(e); };
  const hideTip = () => { clearTimeout(tipOff); tipOff = 0; tip.style.display = 'none'; };   // 화면이 움직이면 좌표 말풍선을 숨김 (다시 마우스를 움직이면 나옴)
  ['wheel', 'keydown', 'pointerdown'].forEach(t => document.addEventListener(t, hideTip, { capture: true, passive: true }));
  document.querySelector('.workspace').addEventListener('scroll', hideTip, { passive: true });
  cv.addEventListener('mouseleave', () => { hideTip(); if (hover !== -1 && !pick.classList.contains('on')) { hover = -1; render(); } });
  $('gridLines').addEventListener('change', render);
  $('showHoles').addEventListener('change', render);
  $('copy').addEventListener('click', async () => {
    const json = JSON.stringify(cells.map(c => ({ x: c.x, y: c.y, px: Math.round(c.px), py: Math.round(c.py), group: c.group, v5: !!c.net, gnd: !!c.gnd, signal: c.sig || null, afterResistor: !!c.out })));
    try { await navigator.clipboard.writeText(json); copyFeedback(1); }
    catch { toast('복사하지 못했어요. 브라우저에서 복사를 허용해 주세요'); copyFeedback(2); }
  });

});
