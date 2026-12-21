part(() => {
  /* 선택한 점퍼 역할(5V/GND)에 따라 핀 색·저항 안내를 다시 계산 */
  const sameNet = (t, c) => c.group === t.group && (isRail(t.y) ? c.y === t.y : c.x === t.x);   // 같은 열 5개 / 전원줄은 같은 줄
  // 한 열의 접점과 점퍼로 연결된 여러 열을 구분한다. 전원 레일은 행별, 단자는 홈 양쪽별로 분리한다.
  const netId = c => isRail(c.y) ? 'rail'+c.y : (c.y<7 ? 'bottom' : 'top')+c.x;
  const wiredTogether = (a,b) => sameNet(a,b) || (a.linkNet != null && a.linkNet === b.linkNet);
  function indexJumperNets(cells, links) {
    const parent = new Map();
    const root = key => {
      let id = key;
      while (parent.has(id)) id = parent.get(id);
      if (key !== id) parent.set(key,id);
      return id;
    };
    for (const {plugs} of links) {
      if (plugs.length!==2 || !plugs.every(Boolean)) continue;
      const [a,b] = plugs.map(pin=>root(netId(pin)));
      if (a!==b) parent.set(a,b);
    }
    for (const c of cells) c.linkNet = root(netId(c));
  }
  const pinList = list => list.sort((a, b) => a.y - b.y || a.x - b.x).map(c => `(${c.x},${c.y})`).join(' ');
  // 사진만 보고 알 수 있는 문제 모으기. 확실한 것은 빨강('err'), 판단이 애매한 것은 주황('amb')
  function collectIssues() {
    const out = [];
    if (!imgData) return out;
    const add = (lv, text, long) => out.push({ lv, text, long: long || text });
    if (!holes.length) { add('amb', '구멍 못 찾음 · 밝게 정면에서 다시 촬영'); return out; }
    if (!cells.length) { add('amb', '격자 맞추기 실패 · 보드 전체가 보이게 촬영'); return out; }
    const ext = wires.filter(w => w.kind === 'external'), inner = wires.filter(w => w.kind === 'internal');
    const sigW = ext.filter(w => w.role && !isPower(w.role));
    const at = key => cells.find(c => c.x + ',' + c.y === key);
    const has5 = ext.some(w => w.role === '5V' || w.role === '3V3'), hasG = ext.some(w => w.role === 'GND') || cells.some(c => c.gnd);
    // ----- 빨강: 확실한 문제 -----
    if (cells.some(c => c.net && c.gnd)) add('err', '5V·GND 연결됨', '5V·GND 직접 연결(단락). 실제 회로라면 전원을 끄고 점퍼 위치 확인.');
    const legs = resistor && resistor.legs;
    if (legs && legs[0] && legs[1]) {
      if (wiredTogether(...legs)) add(resistor.unsure ? 'amb' : 'err', '저항 두 다리가 같은 배선에 연결됨');
      else if (plug && !resistor.from && !legs.some(t=>t.net || t.sig || t.out || t.gnd)) add('amb','저항과 전원 사이의 연결 경로 미확인');
    }
    if (led && led.legs.every(Boolean) && wiredTogether(...led.legs)) add(led.unsure ? 'amb' : 'err', 'LED 두 다리가 같은 배선에 연결됨');
    if (led && !(led.legs[0] && led.legs[1])) add('amb', led.weak ? '사진이 비스듬하거나 흐려 LED 다리 판단 불가 · 위에서 다시 촬영' : 'LED 다리 끝 못 찾음');
    else if (led && led.unsure) add('amb', 'LED 다리 위치 추정 · 꽂힌 구멍 확인');
    if (resistor && !legs.every(Boolean)) add('amb', '저항 다리 끝 못 찾음 · 꽂힌 구멍 확인');
    else if (resistor && resistor.unsure) add('amb', '저항 다리 위치 불확실 · 꽂힌 구멍 확인');
    if (has5 && !hasG) add('amb', 'GND 점퍼선 미확인');
    const low = ext.filter(w=>w.role==='3V3');
    if (low.some(w=>w.plug.gnd)) add('err','3.3V·GND 직접 연결');
    if (low.some(w=>w.plug.net)) add('err','3.3V·5V 직접 연결');
    const dup = {}; sigW.forEach(w => { dup[w.role] = (dup[w.role] || 0) + 1; });
    Object.keys(dup).filter(r => dup[r] > 1).forEach(r => add('err', r + '가 두 선에 지정됨'));
    sigW.forEach(w => {
      const pw = w.plug.net ? '5V' : w.plug.gnd ? 'GND' : low.some(v=>wiredTogether(v.plug,w.plug)) ? '3.3V' : null;
      if (pw) add('err', `${w.role} 선이 ${pw} 열에 꽂힘`);
    });
    for (let i = 0; i < sigW.length; i++) for (let j = i + 1; j < sigW.length; j++)
      if (sigW[i].role !== sigW[j].role && wiredTogether(sigW[i].plug, sigW[j].plug)) add('err', `${sigW[i].role}·${sigW[j].role} 같은 배선`);
    // ----- 주황: 애매한 문제 (사진 인식이나 보이지 않는 부품 때문에 확신할 수 없음) -----
    if (!has5 && !hasG && sigW.length) add('amb', 'GND 점퍼선 안 보임');
    const loops = inner.filter(w => w.plugs.length === 2 && sameNet(w.plugs[0], w.plugs[1])).length
      + manual.filter(m => { const a = at(m[0]), b = at(m[1]); return a && b && sameNet(a, b); }).length;
    if (loops) add('amb', `같은 열을 잇는 점퍼선 ${loops}개`);
    const skipped = inner.filter(w => w.plugs.length !== 2).length;
    if (skipped) add('amb', `겹친 점퍼선 ${skipped}곳 판단 불가`);
    if (ext.some(w=>w.cut)) add('amb','사진 끝에서 점퍼선 위치 추정 · 연결 핀 확인');
    if (analysis?.stripeOrientation) add('amb','전원 레일 색으로 방향 추정 · 첫 열 위치 확인');
    const EXP = { '하단 전원': 100, '아래 단자': 315, '위 단자': 315, '상단 전원': 100 }, g = analysis && analysis.groups;
    if (g && Object.keys(EXP).some(k => (g[k] || 0) < EXP[k] * .75)) add('amb', '보드 일부만 보이는 듯');
    if (analysis && cells.length && analysis.inferred / cells.length > .35) add('amb', '인식 불안정 · 사진 다시 촬영');
    const stale = [...roles.keys()].filter(k => !ext.some(w => wireKey(w) === k)).length;
    if (stale) add('amb', `예전에 고른 핀 ${stale}개가 선과 불일치`);
    return out;
  }

});
