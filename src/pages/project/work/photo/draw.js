part(() => {
  function render() {
    if (!imgData) return;
    if (showImg.checked) ctx.putImageData(shownImg && shownImg.width === cv.width && shownImg.height === cv.height ? shownImg : imgData, 0, 0);
    else { ctx.fillStyle = '#0b100d'; ctx.fillRect(0, 0, cv.width, cv.height); }
    // 좌표 격자선: 가로·세로로 바로 옆에 있는 좌표끼리 연결
    if (cells.length && $('gridLines').checked) {
      const map = new Map(cells.map(c => [c.x + ',' + c.y, c]));
      ctx.strokeStyle = 'rgba(80,220,255,0.7)'; ctx.lineWidth = 1; ctx.beginPath();
      for (const c of cells) for (const [ax, ay] of [[1, 0], [0, 1]]) {
        const n = map.get((c.x + ax) + ',' + (c.y + ay));
        if (n && (!ay || PHYS[c.y + 1] - PHYS[c.y] < 1.5)) { ctx.moveTo(c.px, c.py); ctx.lineTo(n.px, n.py); }
      }
      ctx.stroke();
    }
    const W0 = cv.width;
    wires.forEach((wv, i) => {                                   // 점퍼선 테두리: 보드 안 점퍼는 옅은 흰색(선택 불가), 밖에서 오는 점퍼는 마우스를 올리거나 역할을 고르면 표시
      let color = null;
      if (wv.kind === 'internal') color = wv.power ? ROLE_COLOR[wv.power] : 'rgba(255,255,255,0.5)';
      else if (wv.role) color = roleColor(wv.role);
      else if (i === hover) color = '#ffb000';
      if (!color) return;
      ctx.fillStyle = color;
      for (const q of wv.outline) ctx.fillRect(q % W0, (q / W0) | 0, 1, 1);
    });
    const rad = Math.max(2, (pitch || 12) * 0.2);
    ctx.fillStyle = '#19e36b';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    for (const p of holes) {
      const net = p.c && p.c.net, gnd = p.c && p.c.gnd, out = p.c && p.c.out, sig = p.c && p.c.sig;
      if (!net && !gnd && !out && !sig && !$('showHoles').checked) continue;   // 회로와 상관없는 구멍 점(초록·주황·회색)은 설정을 켰을 때만 표시
      ctx.fillStyle = net ? ROLE_COLOR['5V'] : gnd ? ROLE_COLOR.GND : sig ? roleColor(sig) : out ? '#b266ff' : p.c && p.c.covered ? '#7d8791' : p.inf ? '#ffa31a' : '#19e36b';   // 회색 = 커넥터 등에 가려진 구멍
      ctx.beginPath(); ctx.arc(p.x, p.y, net || gnd || out || sig ? rad * 1.25 : rad, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    }
    if (resistor) {                                              // 저항 다리가 꽂힌 구멍은 보라색 고리로 강조
      ctx.strokeStyle = '#b266ff'; ctx.lineWidth = 3;
      for (const t of resistor.legs) if (t) { ctx.beginPath(); ctx.arc(t.px, t.py, rad * 2, 0, Math.PI * 2); ctx.stroke(); }
    }
    if (led) {                                                   // LED 다리가 꽂힌 구멍은 하늘색 고리로 강조 (전류가 나가는 쪽은 보라색)
      ctx.lineWidth = 3;
      for (const t of led.legs) if (t) { ctx.strokeStyle = led.to === t ? '#b266ff' : '#00c8ff'; ctx.beginPath(); ctx.arc(t.px, t.py, rad * 2, 0, Math.PI * 2); ctx.stroke(); }
    }
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    for (const wv of wires) if (wv.kind === 'internal' && wv.power)             // 전원 점퍼와 같은 열에 꽂힌 쪽 끝
      for (const t of wv.plugs) if (wires.some(e => e.kind === 'external' && e.role === wv.power && sameNet(e.plug, t))) {
        ctx.beginPath(); ctx.arc(t.px, t.py, rad * 2, 0, Math.PI * 2); ctx.stroke(); }
    for (const wv of shownHand) {                                // 직접 연결한 점퍼: 양 끝 고리 + 점선
      const [a, b] = wv.plugs;
      ctx.strokeStyle = wv.power ? ROLE_COLOR[wv.power] : '#ffffff'; ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]); ctx.beginPath(); ctx.moveTo(a.px, a.py); ctx.lineTo(b.px, b.py); ctx.stroke(); ctx.setLineDash([]);
      for (const t of wv.plugs) { ctx.beginPath(); ctx.arc(t.px, t.py, rad * 2, 0, Math.PI * 2); ctx.stroke(); }
    }
    if (linkFrom) {                                              // 첫 번째로 고른 구멍
      const t = cells.find(c => c.x + ',' + c.y === linkFrom);
      if (t) { ctx.strokeStyle = '#ffb000'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(t.px, t.py, rad * 2.2, 0, Math.PI * 2); ctx.stroke(); }
    }
    ctx.lineWidth = 3;
    for (const wv of wires) if (wv.kind === 'external' && wv.role) {   // 점퍼가 꽂힌 구멍은 흰 고리, 선 위에는 5V / GND 글자만
      ctx.strokeStyle = '#ffffff'; ctx.beginPath(); ctx.arc(wv.plug.px, wv.plug.py, rad * 2, 0, Math.PI * 2); ctx.stroke();
      ctx.font = `bold ${Math.round(Math.max(12, (pitch || 14) * 0.85))}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 4; ctx.strokeStyle = '#000'; ctx.strokeText(wv.role, wv.lx, wv.ly);
      ctx.fillStyle = '#fff'; ctx.fillText(wv.role, wv.lx, wv.ly); ctx.lineWidth = 3;
    }
  }

});
