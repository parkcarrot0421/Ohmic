  /* 선택한 점퍼 역할(5V/GND)에 따라 핀 색·저항 안내를 다시 계산 */
  const sameNet = (t, c) => c.group === t.group && (isRail(t.y) ? c.y === t.y : c.x === t.x);   // 같은 열 5개 / 전원줄은 같은 줄
  const pinList = list => list.sort((a, b) => a.y - b.y || a.x - b.x).map(c => `(${c.x},${c.y})`).join(' ');
  // 사진만 보고 알 수 있는 문제 모으기. 확실한 것은 빨강('err'), 판단이 애매한 것은 주황('amb')
  function collectIssues() {
    const out = [];
    if (!imgData) return out;
    const add = (lv, text, long) => out.push({ lv, text, long: long || text });
    if (!holes.length) { add('amb', '구멍을 못 찾았어요 · 밝게 정면에서 다시 찍어 보세요'); return out; }
    if (!cells.length) { add('amb', '격자를 못 맞췄어요 · 보드 전체가 보이게 찍어 주세요'); return out; }
    const ext = wires.filter(w => w.kind === 'external'), inner = wires.filter(w => w.kind === 'internal');
    const sigW = ext.filter(w => w.role && !isPower(w.role));
    const at = key => cells.find(c => c.x + ',' + c.y === key);
    const has5 = ext.some(w => w.role === '5V' || w.role === '3V3'), hasG = ext.some(w => w.role === 'GND') || cells.some(c => c.gnd);
    // ----- 빨강: 확실한 문제 -----
    if (cells.some(c => c.net && c.gnd)) add('err', '5V와 GND가 이어졌어요', '5V와 GND가 직접 연결됐어요(단락). 실제 회로라면 전원을 끄고 점퍼 위치를 확인해 주세요.');
    const legs = resistor && resistor.legs;
    if (legs && legs[0] && legs[1]) {
      if (legs[0] === legs[1] || sameNet(legs[0], legs[1])) add('err', '저항 두 다리가 같은 열이에요');
      else if (plug) {
        const inNet = t => cells.some(c => c.net && c.x === t.x && c.y === t.y), outs = legs.filter(t => !inNet(t));
        if (outs.length === 2 && !ledSeries()) add('err', '저항이 5V에 닿지 않아요 · 한쪽 다리를 ' + (isRail(plug.y) ? '5V 줄' : '5V 열(x=' + plug.x + ')') + '에 꽂아 주세요');
        else if (outs.length === 0) add('err', '저항 두 다리가 모두 5V 열이에요 · 한쪽을 다른 열로 옮겨 주세요');
      }
    }
    if (led && led.legs[0] && led.legs[1] && sameNet(led.legs[0], led.legs[1])) add('err', 'LED 두 다리가 같은 열이에요');
    if (led && !(led.legs[0] && led.legs[1])) add('amb', led.weak ? '사진이 비스듬하거나 흐려서 LED 다리를 정하지 못했어요 · 위에서 다시 찍어 주세요' : 'LED 다리 끝을 찾지 못했어요');
    else if (led && led.unsure) add('amb', 'LED 다리 한쪽은 추정이에요 · 꽂힌 구멍을 확인해 주세요');
    if (resistor && resistor.unsure) add('amb', '저항 다리 위치가 확실하지 않아요 · 꽂힌 구멍을 확인해 주세요');
    if (has5 && !hasG) add('err', 'GND 점퍼선이 없어요');
    const dup = {}; sigW.forEach(w => { dup[w.role] = (dup[w.role] || 0) + 1; });
    Object.keys(dup).filter(r => dup[r] > 1).forEach(r => add('err', r + '가 두 선에 지정돼 있어요'));
    sigW.forEach(w => {
      const col = cells.filter(c => sameNet(w.plug, c)), pw = col.some(c => c.net) ? '5V' : col.some(c => c.gnd) ? 'GND' : null;
      if (pw) add('err', `${w.role} 선이 ${pw} 열에 꽂혀 있어요`);
    });
    for (let i = 0; i < sigW.length; i++) for (let j = i + 1; j < sigW.length; j++)
      if (sigW[i].role !== sigW[j].role && sameNet(sigW[i].plug, sigW[j].plug)) add('err', `${sigW[i].role}와 ${sigW[j].role}가 같은 열이에요`);
    // ----- 주황: 애매한 문제 (사진 인식이나 보이지 않는 부품 때문에 확신할 수 없음) -----
    if (!has5 && !hasG && sigW.length) add('amb', 'GND 점퍼선이 안 보여요');
    const loops = inner.filter(w => w.plugs.length === 2 && sameNet(w.plugs[0], w.plugs[1])).length
      + manual.filter(m => { const a = at(m[0]), b = at(m[1]); return a && b && sameNet(a, b); }).length;
    if (loops) add('amb', `같은 열을 잇는 점퍼선 ${loops}개`);
    const skipped = inner.filter(w => w.plugs.length !== 2).length;
    if (skipped) add('amb', `겹친 점퍼선 ${skipped}곳은 판단 못 했어요`);
    const EXP = { '하단 전원': 100, '아래 단자': 315, '위 단자': 315, '상단 전원': 100 }, g = analysis && analysis.groups;
    if (g && Object.keys(EXP).some(k => (g[k] || 0) < EXP[k] * .75)) add('amb', '보드가 일부만 보이는 것 같아요');
    if (analysis && cells.length && analysis.inferred / cells.length > .35) add('amb', '인식이 불안정해요 · 사진을 다시 찍어 보세요');
    const stale = [...roles.keys()].filter(k => !ext.some(w => w.plug.x + ',' + w.plug.y === k)).length;
    if (stale) add('amb', `예전에 고른 핀 ${stale}개가 선과 안 맞아요`);
    return out;
  }

  const ledSeries = () => !!(led && resistor && led.legs.some(a => a && resistor.legs.some(b => b && sameNet(a, b))));   // LED와 저항이 같은 열에서 이어짐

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
      txt += a && b ? ` LED 다리: (${a.x}, ${a.y}) · (${b.x}, ${b.y})` + (led.unsure ? '(한쪽은 추정)' : '') + (led.closed ? ' → GND까지 이어졌어요.' : led.to ? ` → (${led.to.x}, ${led.to.y}) 열로 전류가 흘러요(보라색).` : '.') : ' LED는 찾았지만 다리 끝 구멍을 모두 찾지 못했어요.';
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

  function render() {
    if (!imgData) return;
    if (showImg.checked) ctx.putImageData(imgData, 0, 0);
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

