part(() => {
  function applyRoles() {
    cells.forEach(c => { c.net = false; c.gnd = false; c.out = false; c.sig = null; });
    wires.forEach(wv => { wv.power = null; });
    warn.classList.remove('on'); warn.textContent = ''; warnLong = '';
    plug = null;
    let txt = '';
    const ext = wires.filter(wv => wv.kind === 'external'), inner = wires.filter(wv => wv.kind === 'internal');
    const at = key => cells.find(c => c.x + ',' + c.y === key);
    const hand = manual.map(m => ({ plugs: m.map(at), manual: true, power: null })).filter(wv => wv.plugs[0] && wv.plugs[1]);
    const links = inner.filter(wv => wv.plugs.length === 2).concat(hand);     // 끝이 3개 이상이면 선이 겹친 것이라 연결을 알 수 없어 제외
    indexJumperNets(cells,links);
    for (const wv of ext) if (wv.role) {
      const t = wv.plug, pins = cells.filter(c => wiredTogether(t, c));
      pins.forEach(c => { if (wv.role === '5V') c.net = true; else if (wv.role === 'GND') c.gnd = true; else c.sig = wv.role; });
      if (wv.role === '5V' && !plug) plug = t;
      txt += isPower(wv.role)
        ? ` ${wv.role} 점퍼: (${t.x}, ${t.y})에 꽂힘 → ${wv.role}에 연결된 핀 ${pins.length}개 ${pinList(pins)}.`
        : ` ${wv.role} 신호선: (${t.x}, ${t.y})에 꽂힘 → 연결된 핀 ${pins.length}개 ${pinList(pins)}.`;
    }
    for (const wv of links) wv.power = wv.plugs[0].net ? '5V' : wv.plugs[0].gnd ? 'GND' : null;
    for (const wv of links) if (wv.power) {
      const [a, b] = wv.plugs;
      txt += ` ${wv.manual ? '직접 연결한' : '보드 안'} 점퍼 (${a.x}, ${a.y}) ↔ (${b.x}, ${b.y}): ${wv.power} 연결.`;
    }
    const shorted = cells.some(c => c.net && c.gnd);
    if (ext.length && !ext.some(wv => wv.role)) txt += ` 밖에서 오는 점퍼선 ${ext.length}개: 선에 마우스를 올려 연결 핀 선택.`;
    if (inner.length) txt += ` 보드 안 점퍼 ${inner.length}개(선택 불가).`;
    shownHand = hand;
    const skipped = inner.filter(wv => wv.plugs.length !== 2).length;
    if (skipped) txt += ` 선이 겹친 ${skipped}곳은 판단 불가로 제외.`;
    if (!wires.length && cells.length) txt += ' 점퍼선 못 찾음.';
    // 전원 또는 신호가 닿은 쪽에서만 경로를 연장한다. LED 극성이나 실제 전류는 사진으로 알 수 없다.
    for (const part of [led,resistor]) if (part) {
      part.from = part.to = null;
      part.closed = false;
    }
    const active = c=>c.net || c.out || !!c.sig;
    const trace = part => {
      if (!part || part.to || !part.legs.every(Boolean)) return;
      const [a,b] = part.legs;
      if (wiredTogether(a,b) || active(a)===active(b)) return;
      const from = active(a) ? a : b, to = from===a ? b : a;
      if (from.gnd) return;
      part.from=from; part.to=to;
      if (to.gnd) part.closed=true;
      else for (const c of cells) if (wiredTogether(to,c)) c.out=true;
    };
    // 저항 → LED, LED → 저항 양쪽 순서를 모두 검사한다.
    trace(led); trace(resistor); trace(led);
    for (const [name,part] of [['저항',resistor],['LED',led]]) {
      if (!part) continue;
      const pins = part.legs.map(t=>t ? '('+t.x+', '+t.y+')' : '미확인');
      txt += ' '+name+' 다리 '+pins.join(' · ')+(part.unsure ? ' (추정)' : '');
      if (part.closed) txt += ' → GND 연결';
      else if (part.to) txt += ' → ('+part.to.x+', '+part.to.y+') 쪽으로 연결 경로 추정';
      txt += '.';
    }
    if (shorted) {                                                 // 5V와 GND가 이어지면 가장 먼저 경고
      warnLong = '5V·GND 직접 연결(단락). 실제 회로라면 전원을 끄고 점퍼 위치 확인.';
      warn.textContent = '5V·GND 연결됨 · 점퍼 위치 확인';
      warn.classList.add('on');
    }
    if (quiet) return;
    circuitIssues = collectIssues();
    window.OhmicGrid = cells;
    window.OhmicNet = {
      wires: wires.map(wv => ({ kind: wv.kind, role: wv.role, plugs: wv.plugs.map(c => [c.x, c.y]), at: [Math.round(wv.lx), Math.round(wv.ly)] })),
      plug: plug && { x: plug.x, y: plug.y }, pins: cells.filter(c => c.net).map(c => [c.x, c.y]), gndPins: cells.filter(c => c.gnd).map(c => [c.x, c.y]),
      ledLegs: led && led.legs.map(t => t && [t.x, t.y]), ledTo: led && led.to && [led.to.x, led.to.y], ledUnsure: !!(led && led.unsure), ledDebug: led && led.debug,
      resistorClosed: !!(resistor && resistor.closed), resistorDebug: resistor && resistor.debug, resistorLegs: resistor && resistor.legs.map(t => t && [t.x, t.y]), resistorPins: cells.filter(c => c.out).map(c => [c.x, c.y]) };
    detailText = (cells.length ? baseMsg + txt : baseMsg) + circuitIssues.map(i => (i.lv === 'err' ? ' ⚠ ' : ' △ ') + i.long).join('');
    msg.textContent = shortStatus();
    renderCircuit();
  }

});
