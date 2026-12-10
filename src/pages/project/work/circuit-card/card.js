part(() => {
  // 오른쪽 '회로 정보' 패널: 핵심 5줄 + 안내 한 줄, 나머지는 '자세히 보기'
  function renderCircuit() {
    const has = cells.length > 0;
    const net = cells.filter(c => c.net).length, gnd = cells.filter(c => c.gnd).length, out = cells.filter(c => c.out).length;
    const ext = wires.filter(wv => wv.kind === 'external'), inner = wires.filter(wv => wv.kind === 'internal');
    const shorted = cells.some(c => c.net && c.gnd), legs = resistor && resistor.legs;
    const wireN = wires.length + manual.length;
    $('ciHoles').textContent = has ? cells.length : holes.length;
    $('ci5v').textContent = net || '–'; $('ciGnd').textContent = gnd || '–';
    const sigs = [...new Set(ext.filter(wv => wv.role && !isPower(wv.role)).map(wv => wv.role))].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
    $('ciSigRow').hidden = !sigs.length; $('ciSig').textContent = sigs.join(' · ');
    $('ciWires').textContent = !has ? '–' : wireN ? `${wireN}개` : '없음';
    $('ciRes').textContent = !has ? '–' : resistor ? '있음' : '없음';
    $('ciLed').textContent = !has ? '–' : led ? '있음' : '없음';
    let note = '';
    if (shorted) note = '⚠ 5V와 GND가 이어졌어요';
    else if (resistor && !(legs && legs[0] && legs[1])) note = '저항 다리 끝을 찾지 못했어요';
    else if (led && led.closed) note = 'LED가 GND까지 이어졌어요';
    else if (resistor && resistor.closed) note = led && led.to ? 'LED와 저항을 거쳐 GND까지 이어졌어요' : '저항을 거쳐 GND까지 이어졌어요';
    else if (led && led.to && resistor && legs && legs[0] && legs[1] && legs.every(t => t.out)) note = `LED와 저항을 거친 핀 ${out}개를 보라색으로 표시했어요`;
    else if (led && led.to && out) note = `LED를 거친 핀 ${out}개를 보라색으로 표시했어요`;
    else if (plug && resistor && out) note = `저항을 거친 핀 ${out}개를 보라색으로 표시했어요`;
    else if (holes.length && !has) note = '격자를 맞추지 못했어요. 보드 전체가 보이게 찍어주세요';
    if (circuitIssues.length) note = '';                   // 문제는 사진 아래 말풍선이 이미 알려줌
    $('ciNote').textContent = note; $('ciNote').hidden = !note; $('ciNote').classList.toggle('danger', shorted);
    const dl = $('ciDl'); dl.textContent = '';
    const add = (k, v) => { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = k; dd.textContent = v; dl.append(dt, dd); };
    if (analysis) {
      if (analysis.detected != null) add('직접 인식', analysis.detected + '개');
      if (analysis.inferred) add('격자로 보충', analysis.inferred + '개');
      if (analysis.covered) add('가려진 구멍', analysis.covered + '개');
      if (analysis.digits) add('제외한 글자', analysis.digits + '개');
      if (analysis.dropped) add('격자 밖 버림', analysis.dropped + '개');
      if (analysis.groups) GROUP_NAMES.forEach(name => add(name, (analysis.groups[name] ?? 0) + '개'));
    }
    if (has) {
      add('바깥 점퍼선', `${ext.length}개 (지정 ${ext.filter(wv => wv.role).length})`);
      add('보드 안 점퍼선', inner.length + '개'); add('직접 연결', manual.length + '개');
      if (led && led.legs[0] && led.legs[1]) add('LED 다리', led.legs.map(t => `(${t.x}, ${t.y})`).join(' · '));
      if (legs && legs[0] && legs[1]) add('저항 다리', `(${legs[0].x}, ${legs[0].y}) · (${legs[1].x}, ${legs[1].y})`);
    }
    $('ciLog').textContent = detailText;
    if (has) onCircuitSum(circuitSum());
    v3Changed();                                          // 3D 탭이 보이는 중이면 같이 다시 그림
  }
  function circuitSum() { return { h: cells.length, w: wires.length + manual.length, v5: cells.filter(c => c.net).length, g: cells.filter(c => c.gnd).length, r: resistor ? 1 : 0, l: led ? 1 : 0 }; }

});
