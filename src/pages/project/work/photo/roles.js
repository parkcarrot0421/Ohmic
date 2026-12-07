part(() => {
  function applyRoles() {
    cells.forEach(c => { c.net = false; c.gnd = false; c.out = false; c.sig = null; });
    wires.forEach(wv => { wv.power = null; });
    warn.classList.remove('on'); warn.textContent = ''; warnLong = '';
    plug = null;
    let txt = '';
    const ext = wires.filter(wv => wv.kind === 'external'), inner = wires.filter(wv => wv.kind === 'internal');
    for (const wv of ext) if (wv.role) {
      const t = wv.plug, pins = cells.filter(c => sameNet(t, c));
      pins.forEach(c => { if (wv.role === '5V') c.net = true; else if (wv.role === 'GND') c.gnd = true; else c.sig = wv.role; });
      if (wv.role === '5V' && !plug) plug = t;
      txt += isPower(wv.role)
        ? ` ${wv.role} 점퍼: (${t.x}, ${t.y})에 꽂힘 → ${wv.role}가 흐르는 핀 ${pins.length}개 ${pinList(pins)}.`
        : ` ${wv.role} 신호선: (${t.x}, ${t.y})에 꽂힘 → 같은 열 핀 ${pins.length}개 ${pinList(pins)}.`;
    }
    // 보드 안 점퍼: 한쪽 끝에 전기가 오면 반대쪽 끝의 열(전원줄)도 연결. 여러 번 이어져도 더 바뀌지 않을 때까지 반복
    const at = key => cells.find(c => c.x + ',' + c.y === key);
    const hand = manual.map(m => ({ plugs: m.map(at), manual: true, power: null })).filter(wv => wv.plugs[0] && wv.plugs[1]);
    const links = inner.filter(wv => wv.plugs.length === 2).concat(hand);     // 끝이 3개 이상이면 선이 겹친 것이라 연결을 알 수 없어 제외
    const has = (t, key) => cells.some(c => c[key] && c.x === t.x && c.y === t.y);
    const spread = (key, block) => {
      for (let changed = true; changed;) {
        changed = false;
        for (const wv of links) {
          const [a, b] = wv.plugs, ha = has(a, key), hb = has(b, key);
          if (ha === hb) continue;
          const to = ha ? b : a;
          if (block && has(to, block)) continue;
          cells.forEach(c => { if (sameNet(to, c)) c[key] = true; });
          changed = true;
        }
      }
    };
    spread('net'); spread('gnd');
    for (const wv of links) wv.power = has(wv.plugs[0], 'net') ? '5V' : has(wv.plugs[0], 'gnd') ? 'GND' : null;
    for (const wv of links) if (wv.power) {
      const [a, b] = wv.plugs;
      txt += ` ${wv.manual ? '직접 연결한' : '보드 안'} 점퍼 (${a.x}, ${a.y}) ↔ (${b.x}, ${b.y}): ${wv.power} 연결.`;
    }
    const shorted = cells.some(c => c.net && c.gnd);
    if (ext.length && !ext.some(wv => wv.role)) txt += ` 밖에서 오는 점퍼선 ${ext.length}개: 선에 마우스를 올려 연결 핀을 고르세요.`;
    if (inner.length) txt += ` 보드 안 점퍼 ${inner.length}개(선택 불가).`;
    shownHand = hand;
    const skipped = inner.filter(wv => wv.plugs.length !== 2).length;
    if (skipped) txt += ` 선이 겹친 ${skipped}곳은 연결을 판단하지 못해 제외했어요.`;
    if (!wires.length && cells.length) txt += ' 점퍼선을 찾지 못했어요.';
    // LED: 전류가 오는 쪽 다리 → 반대쪽 다리 열로 이어짐 (저항과 같은 방식). 극성은 사진으로 알 수 없어 방향은 '전류가 오는 쪽'으로만 정함
    const ledOK = led && led.legs[0] && led.legs[1] && !sameNet(led.legs[0], led.legs[1]);
    const live = t => cells.some(c => sameNet(t, c) && (c.net || c.out || c.sig));
    const ledFlow = () => {
      if (!ledOK) return;
      const [a, b] = led.legs, la = live(a), lb = live(b); if (la === lb) return;
      const to = la ? b : a; led.from = la ? a : b; led.to = to;
      if (cells.some(c => sameNet(to, c) && c.gnd)) { led.closed = true; return; }
      cells.forEach(c => { if (sameNet(to, c)) c.out = true; });
      spread('out', 'net');
    };
    if (led) { led.from = led.to = null; led.closed = false; }
    ledFlow();
    // 저항: 5V 열에 꽂히지 않은 쪽 다리의 열 = 저항을 거친 전류가 흐르는 핀
    if (resistor && resistor.legs[0] && resistor.legs[1] && resistor.legs[0] !== resistor.legs[1]) {
      const [la, lb] = resistor.legs;
      const inNet = t => cells.some(c => (c.net || (c.out && led && led.to)) && c.x === t.x && c.y === t.y);   // LED를 거쳐 온 전류도 포함
      const outs = [la, lb].filter(t => !inNet(t));
      const fed = plug || (led && led.to);               // 5V가 직접, 또는 LED를 거쳐 들어옴
      resistor.closed = !!fed && outs.length === 1 && cells.some(c => c.gnd && sameNet(outs[0], c));
      if (fed && !resistor.closed && !(outs.length === 2 && (ledSeries() || !plug))) outs.forEach(t => cells.forEach(c => { if (sameNet(t, c)) c.out = true; }));
      spread('out', 'net');
      if (outs.length === 1 && led && !led.to) ledFlow();       // 저항을 먼저 거치고 LED로 가는 경우
      const pins = cells.filter(c => c.out);
      if (plug && outs.length) {                                       // 저항 다리가 5V 열에 하나도 없거나(0개 연결) 둘 다 5V 열(단락)이면 안내
        const col = cells.filter(c => c.net && sameNet(plug, c)).sort((a, b) => a.y - b.y);
        const where = isRail(plug.y) ? `${plug.group} 줄 (y=${plug.y})` : `x=${plug.x} 열 (${col[0].x}, ${col[0].y})~(${col[col.length - 1].x}, ${col[col.length - 1].y})`;
        if (outs.length === 2 && !ledSeries()) {
          warnLong = `저항이 잘못 꽂혀 있어요. 저항 다리 (${la.x}, ${la.y}), (${lb.x}, ${lb.y})가 5V 빨간 핀에 닿지 않아서 전류가 흐르지 않아요. 한쪽 다리를 5V 열 ${where}의 초록 핀에 꽂아 주세요.`;
          warn.textContent = '저항이 5V에 닿지 않아요 · 한쪽 다리를 ' + (isRail(plug.y) ? '5V 줄' : '5V 열(x=' + plug.x + ')') + '에 꽂아 주세요';
        }
      }
      if (plug && outs.length === 0) {
        warnLong = `저항이 잘못 꽂혀 있어요. 저항 두 다리 (${la.x}, ${la.y}), (${lb.x}, ${lb.y})가 모두 5V 핀에 꽂혀 있어서 저항이 단락돼요. 한쪽 다리를 5V가 아닌 열로 옮겨 주세요.`;
        warn.textContent = '저항 두 다리가 모두 5V 열이에요 · 한쪽을 다른 열로 옮겨 주세요';
      }
      warn.classList.toggle('on', !!warn.textContent);
      txt += ` 저항 다리: (${la.x}, ${la.y}) · (${lb.x}, ${lb.y})` + (resistor.closed ? ' → GND까지 이어졌어요.' : fed
        ? (outs.length === 1 ? ` → 저항을 거친 전류가 흐르는 핀 ${pins.length}개 ${pinList(pins)}(보라색).`
          : outs.length === 2 ? ' → 두 다리 모두 5V 열이 아니에요(보라색으로 표시).' : ' → 두 다리가 모두 5V 열이라 저항이 단락돼 있어요.')
        : '.');
    } else if (resistor) txt += ' 저항 몸통은 찾았지만 다리 끝 구멍을 찾지 못했어요.';
    if (led) {
      const [a, b] = led.legs;
      txt += a && b ? ` LED 다리: (${a.x}, ${a.y}) · (${b.x}, ${b.y})` + (led.unsure && !ledFits() ? '(한쪽은 추정)' : '') + (led.closed ? ' → GND까지 이어졌어요.' : led.to ? ` → (${led.to.x}, ${led.to.y}) 열로 전류가 흘러요(보라색).` : '.') : ' LED는 찾았지만 다리 끝 구멍을 모두 찾지 못했어요.';
    }
    if (shorted) {                                                 // 5V와 GND가 이어지면 가장 먼저 경고
      warnLong = '5V와 GND가 직접 연결됐어요(단락). 실제 회로라면 전원을 끄고 점퍼 위치를 확인해 주세요.';
      warn.textContent = '5V와 GND가 이어졌어요 · 점퍼 위치를 확인해 주세요';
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
