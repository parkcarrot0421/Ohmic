(() => {
  const $ = id => document.getElementById(id);
  const drop = $('drop'), fileIn = $('file'), bar = $('bar'), stage = $('stage');
  const cv = $('cv'), ctx = cv.getContext('2d', { willReadFrequently: true });
  const SENS = 34, SHAPE = 5, DIGIT_OFF = true, FILL_MISSING = true,   // 분석 설정에서 뺀 항목: 예전 기본값(민감도 34, 학습 엄격도 50, 글자 제거, 빠진 구멍 채우기) 그대로
    showImg = $('showImg'), num = $('num'), msg = $('msg'), warn = $('warn'), pick = $('pick');

  const MAX = 1400;           // 분석용 최대 해상도
  let imgData = null;         // 원본(축소) 픽셀
  let srcImg = null;          // 원본 사진 그대로 (보드만 잘라 고해상도로 다시 분석할 때 씀)
  let holes = [], cells = [], pitch = 0, plug = null, resistor = null, led = null;
  let wires = [], wireId = null, hover = -1, hideT = 0, baseMsg = '';
  let editEl = null;                                          // 카드 팝업 '수정'으로 수정 창을 띄운 사진 카드 (없으면 null)
  let manual = [], linking = false, linkFrom = null;          // 직접 연결한 점퍼: 양 끝 구멍 좌표 ['x,y', 'x,y']
  const roles = new Map();                                    // 점퍼가 꽂힌 좌표 → '5V' | 'GND' (사진을 다시 분석해도 유지)
  const ROLE_COLOR = { '5V': '#ff2a2a', GND: '#4aa3ff', '3V3': '#ff9f0a' };
  // 점퍼선이 꽂힌 핀 종류: Connector(5V·GND) / Digital(D0~D13) / Analog(A0~A5). 디지털·아날로그는 색으로만 구분
  // 보드별 설정: 핀 목록, 언어, 파일 종류. 핀 지정 이름은 보드에 따라 D3 / PA0 / GPIO17 처럼 달라짐
  const range = (pre, a, b) => Array.from({ length: b - a + 1 }, (_, i) => pre + (a + i));
  const BOARDS = {
    arduino: { label: 'Arduino', lang: 'cpp', ext: 'ino', file: 'sketch.ino', power: ['5V', 'GND'], digital: range('D', 0, 13), analog: range('A', 0, 5), dlabel: 'D0 – D13', alabel: 'A0 – A5', pwm: new Set(['D3', 'D5', 'D6', 'D9', 'D10', 'D11']), def: { dig: '13', pwm: '9', ana: 'A0' } },
    stm32: { label: 'STM32', lang: 'cpp', ext: 'ino', file: 'sketch.ino', power: ['3V3', '5V', 'GND'], digital: [...range('PA', 0, 10), 'PA15', ...range('PB', 0, 15), 'PC13', 'PC14', 'PC15'], analog: [...range('PA', 0, 7), 'PB0', 'PB1'], dlabel: 'PA · PB · PC', alabel: 'ADC', pwm: new Set(['PA0', 'PA1', 'PA2', 'PA3', 'PA6', 'PA7', 'PA8', 'PA9', 'PA10', 'PB0', 'PB1', 'PB6', 'PB7', 'PB8', 'PB9']), def: { dig: 'PC13', pwm: 'PA8', ana: 'PA0' } },
    pi: { label: 'Raspberry Pi', lang: 'py', ext: 'py', file: 'main.py', power: ['3V3', '5V', 'GND'], digital: range('GPIO', 2, 27), analog: [], dlabel: 'GPIO 2 – 27', alabel: '', pwm: new Set(['GPIO12', 'GPIO13', 'GPIO18', 'GPIO19']), def: { dig: '17', pwm: '18', ana: '17' } },
  };
  let boardKey = 'arduino';
  const isPower = r => r === '5V' || r === 'GND' || r === '3V3';
  const roleColor = r => ROLE_COLOR[r] || (/^A\d$/.test(r || '') ? '#ffd23f' : '#ff5fa2');
  const workEmpty = $('workEmpty'), workArea = $('workArea');
  let analysis = null, detailText = '', warnLong = '', circuitIssues = [];   // circuitIssues: 사진에서 찾은 문제 [{lv:'err'(빨강)|'amb'(주황, 애매함), text, long}]
  let canvasChain = () => {}, chainNow = null, liveRid = null, canvasOpen = () => {};   // 수정본 줄(원본 → 수정본…) 화면 ↔ 캔버스 연결
  let onCircuitSum = () => {}, onWorkReset = () => {}, liveRec = () => null, removeRevs = async () => {}, piShoot = async () => null, canvasClose = () => {}, canvasMenu = null, openCardPopup = () => {}, onPhotoStart = () => {}, clearSnap = async () => {}, reanalyzeSnap = async () => false, addReport = async () => {}, getReports = async () => [], noteStore = null, noteUI = null, openNoteMenu = () => {}, startNote = () => {}, dropReport = async () => {}, markReanalyzed = () => {}, askUser = async () => true;   // 캔버스 우클릭 메뉴 항목 / 카드 팝업 열기 (서로 연결)   // 프로젝트 블록에서 연결
  let canvasProject = () => null;   // 지금 열린 프로젝트 id (프로젝트 블록에서 연결)
  let canvasResume = () => {};   // 움직임 없이 바로 캔버스로(캔버스 블록에서 연결)
  let canvasOff = () => {};      // 캔버스 모드 즉시 끄기(캔버스 블록에서 연결)
  let resultThink = () => {};    // 말풍선을 바로 '생각 중(점 세 개)'으로 (말풍선 블록에서 연결)
  let resultFull = () => {};     // 다음 결과를 '생각 중 → 열림' 연출로 보여주도록 표시(말풍선 블록에서 연결)
  let copyFeedback = () => {};   // 복사 버튼 애니메이션(더보기 블록에서 연결): 1 성공 / 2 실패
  /* 사진 넣기 팝업: [사진 찍기 · 업로드]. 사진 찍기는 piShoot(라즈베리파이 카메라)로 사진 한 장을 받아 onShoot 이 이어받음. '+ 수정본'과 첫 사진 올리기 상자가 함께 씀 */
  function makeShootPop(anchor, onUpload, label, onShoot) {
    const pop = document.createElement('div');
    pop.className = 'card-pop rev-pop'; pop.setAttribute('role', 'menu'); pop.setAttribute('aria-label', label); pop.tabIndex = -1; pop.hidden = true;
    const ic = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
    pop.innerHTML = `<button type="button" class="cp-item" role="menuitem" data-k="shoot">${ic('<path d="M4 8h3l1.6-2.5h6.8L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.6"/>')}<span class="cp-label">사진 찍기</span></button>`
      + `<button type="button" class="cp-item" role="menuitem" data-k="upload">${ic('<path d="M12 16V5M7.5 9.5L12 5l4.5 4.5"/><path d="M5 15v4h14v-4"/>')}<span class="cp-label">업로드</span></button>`;
    document.body.append(pop);
    const [shoot, upload] = pop.querySelectorAll('.cp-item'), sheet = () => matchMedia('(max-width:560px)').matches;
    const api = { el: pop, isOpen: () => !pop.hidden };
    api.close = refocus => {
      if (pop.hidden) return; pop.hidden = true; pop.classList.remove('in'); anchor.setAttribute('aria-expanded', 'false');
      if (refocus) anchor.focus({ preventScroll: true });
    };
    let below = true;
    const place = () => {                                  // 버튼 가운데 아래에(모자라면 위에). 스크롤되거나 버튼이 움직여도 따라감
      const r = anchor.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
      pop.style.left = Math.max(10, Math.min(innerWidth - w - 10, r.left + r.width / 2 - w / 2)) + 'px';
      pop.style.top = (below ? r.bottom + 8 : Math.max(10, r.top - 8 - h)) + 'px';
      return anchor.offsetParent !== null && r.bottom > 0 && r.top < innerHeight;
    };
    const follow = () => { if (pop.hidden) return; if (!sheet() && !place()) { api.close(); return; } requestAnimationFrame(follow); };
    api.open = byKey => {
      pop.hidden = false; pop.classList.toggle('sheet', sheet()); anchor.setAttribute('aria-expanded', 'true');
      if (!sheet()) { below = anchor.getBoundingClientRect().bottom + 8 + pop.offsetHeight <= innerHeight - 10; pop.style.transformOrigin = `50% ${below ? '0' : '100%'}`; place(); }
      pop.classList.remove('in'); void pop.offsetWidth; pop.classList.add('in');
      (byKey ? shoot : pop).focus({ preventScroll: true }); requestAnimationFrame(follow);
    };
    api.toggle = byKey => (pop.hidden ? api.open(byKey) : api.close());
    anchor.setAttribute('aria-haspopup', 'menu'); anchor.setAttribute('aria-expanded', 'false');
    shoot.addEventListener('click', () => { api.close(); if (onShoot) onShoot(); });
    upload.addEventListener('click', () => { api.close(); onUpload(); });
    document.addEventListener('pointerdown', e => { if (!pop.hidden && !pop.contains(e.target) && !anchor.contains(e.target)) api.close(); }, true);
    addEventListener('resize', () => api.close());
    document.addEventListener('keydown', e => {
      if (pop.hidden) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); api.close(true); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Tab') { e.preventDefault(); (document.activeElement === upload ? shoot : document.activeElement === shoot ? upload : e.key === 'ArrowUp' || e.shiftKey ? upload : shoot).focus({ preventScroll: true }); }
    }, true);
    return api;
  }
  let onPhotoLoaded = () => {}, onStateChanged = () => {}, resetDropZone = () => {}, uploadHere = () => false;   // 프로젝트 블록에서 연결

  // Copy Button: 아이콘이 체크로 바뀌고, 글자가 위로 굴러 Copy → Copied 가 되며 버튼 너비가 스프링으로 맞춰짐.
  // btn 안에 .cp-i-copy / .cp-i-ok(아이콘)와 .cp-roll > .cp-w > b ×3(기본·성공·실패 글자)가 있으면 어디서든 사용 가능.
  // 반환 함수: fx(state, snap)  state 0 기본 / 1 성공 / 2 실패, snap=true 면 애니메이션 없이 바로 적용
  function copyFx(btn, onReset) {
    const iCopy = btn.querySelector('.cp-i-copy'), iOk = btn.querySelector('.cp-i-ok'), roll = btn.querySelector('.cp-roll'), word = btn.querySelector('.cp-w');
    const R = S(0, 260, 20), I = S(0, 420, 18), RW = S(0, 300, 24);
    let timer = 0, raf = 0, last = 0;
    const widths = () => [...word.children].map(b => b.offsetWidth);
    const settled = () => [R, I, RW].every(sp => Math.abs(sp.x - sp.t) < .002 && Math.abs(sp.v) < .02);
    function render() {
      roll.style.width = RW.x.toFixed(2) + 'px';
      word.style.transform = `translateY(${(-18 * R.x).toFixed(2)}px)`;
      const ok = clamp(I.x, -.2, 1.2), k = clamp(ok, 0, 1);
      iCopy.style.opacity = clamp(1 - ok * 1.6, 0, 1).toFixed(3);
      iCopy.style.transform = `scale(${(1 - .5 * k).toFixed(3)}) rotate(${(-40 * k).toFixed(1)}deg)`;
      iOk.style.opacity = clamp(ok * 1.6 - .4, 0, 1).toFixed(3);
      iOk.style.transform = `scale(${(.4 + .6 * ok).toFixed(3)})`;
    }
    function tick(now) {
      const dt = Math.min((now - last) / 1000, 1 / 30); last = now;
      for (let n = 0; n < 4; n++) [R, I, RW].forEach(sp => step(sp, dt / 4));
      render();
      if (settled()) { raf = 0; return; }
      raf = requestAnimationFrame(tick);
    }
    const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
    const fx = (state, snap) => {
      clearTimeout(timer);
      const w = widths();
      R.t = state; I.t = state === 1 ? 1 : 0; RW.t = Math.max(...w) || w[0];   // 가장 긴 글자에 맞춰 폭을 고정
     
      if (snap || !RW.x) { R.x = R.t; I.x = I.t; RW.x = RW.t; [R, I, RW].forEach(sp => { sp.v = 0; }); render(); }
      wake();
      if (state) timer = setTimeout(() => { fx(0); if (onReset) onReset(); }, 1800);
    };
    return fx;
  }

  // 점퍼 연결 모드에 맞춰 버튼·안내 바 상태 동기화
  function syncLinkUI() {
    $('linkBtn').setAttribute('aria-pressed', String(linking));
    syncBar($('linkSlot'), $('linkBar'), linking);
    document.querySelector('.work-main:not(.snap)').classList.toggle('linking', linking);
    document.querySelectorAll('.edit-slot').forEach(sl => { const m = sl.closest('.work-main'); syncBar(sl, sl.querySelector('.linkbar'), m === editEl); m.classList.toggle('editing', m === editEl); });
  }
  function syncBar(slot, bar2, on) {
    if (on && slot.classList.contains('open')) return;
    if (on) {                       // 빈 칸이 열려 사진이 내려가고, 그 자리에 팝업이 튀어오름
      bar2.classList.remove('leaving');
      bar2.style.animation = 'none'; void bar2.offsetWidth; bar2.style.animation = '';
      slot.classList.add('open');
    } else if (slot.classList.contains('open')) {   // 팝업이 가라앉고 사진이 같은 곡선으로 올라옴
      bar2.classList.add('leaving');
      slot.classList.remove('open');
    }
  }
  // 사진이 없을 때의 안내(오류)는 업로드 영역 아래에, 있을 때는 사진 아래 상태 줄에
  let handleToken = 0, busyT = 0, busyOn = false;
  const busyBar = document.createElement('div');           // 사진을 분석하는 동안 아래에 뜨는 안내
  busyBar.className = 'pi-bar busy-bar'; busyBar.hidden = true; busyBar.setAttribute('role', 'status'); busyBar.innerHTML = '<i aria-hidden="true"></i><span></span>'; document.body.append(busyBar);
  function setBusy(text) {                                 // 금방 끝나면 깜빡이지 않게 조금 기다렸다 보여줌
    busyOn = !!text; clearTimeout(busyT); if (!text) { busyBar.hidden = true; return; }
    busyBar.firstElementChild.nextSibling.textContent = text; busyT = setTimeout(() => { busyBar.hidden = false; }, 200);
  }
  function usable(items) {                                 // 지금 쓸 수 있는 항목만 (메뉴가 길어 사진을 가리지 않게). 겹치는 구분선도 뺌
    const l = items.filter(it => it === '-' || it[2]());
    return l.filter((it, i) => it !== '-' || (i > 0 && i < l.length - 1 && l[i - 1] !== '-' && l.slice(i + 1).some(x => x !== '-') && l.slice(0, i).some(x => x !== '-')));
  }
  let toastT = 0; const toastBar = document.createElement('div');   // 잠깐 떴다 사라지는 안내 (화면 아래 가운데)
  toastBar.className = 'pi-bar busy-bar toast'; toastBar.hidden = true; toastBar.setAttribute('role', 'status'); document.body.append(toastBar);
  function toast(text) { toastBar.textContent = text; toastBar.hidden = true; void toastBar.offsetWidth; toastBar.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { toastBar.hidden = true; }, 3200); }
  const notify = text => { (workArea.hidden ? $('dropMsg') : msg).textContent = text; };
  function shortStatus() {
    if (!holes.length || !cells.length) return baseMsg;
    return '분석 완료' + (analysis ? ` · ${(analysis.ms / 1000).toFixed(1)}초` : '');
  }
  // 업로드 영역이 사라지고 작업 화면이 들어오는 전환
  let enterGen = 0, countToken = 0;
  function countUp(to, ms = 700) {
    const els = [num, $('ciHoles')], t0 = performance.now(), token = ++countToken;
    els.forEach(el => { el.textContent = 0; });
    const tick = now => {
      if (token !== countToken) return;
      const k = clamp((now - t0) / ms, 0, 1), v = Math.round(to() * (1 - Math.pow(1 - k, 3)));
      els.forEach(el => { el.textContent = v; });
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  function enterWork() {
    workArea.classList.remove('enter'); void workArea.offsetWidth; workArea.classList.add('enter');
    if (!reduceMotion) countUp(() => holes.length);
  }
  function showWork() {
    const go = () => { workEmpty.classList.remove('leaving', 'restoring'); workEmpty.hidden = true; workArea.hidden = false; resetDropZone(); enterWork(); };
    if (workEmpty.hidden) { go(); return; }
    workEmpty.classList.add('leaving');
    const g = ++enterGen;
    setTimeout(() => { if (g === enterGen) go(); }, reduceMotion ? 0 : 220);
  }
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
  }
  function circuitSum() { return { h: cells.length, w: wires.length + manual.length, v5: cells.filter(c => c.net).length, g: cells.filter(c => c.gnd).length, r: resistor ? 1 : 0, l: led ? 1 : 0 }; }

  // 새 사진을 올리기 전 상태로 되돌림 (프로젝트를 바꿀 때 / 사진을 지울 때)
  function resetWork() {
    canvasOff(); onWorkReset();
    handleToken++; setBusy(''); workEmpty.classList.remove('restoring');   // 분석 중이던 사진은 버림
    imgData = null; holes = []; cells = []; pitch = 0; plug = null; resistor = null; led = null; wires = []; wireId = null; hover = -1; baseMsg = '';
    manual = []; linking = false; editEl = null; linkFrom = null; roles.clear();
    syncLinkUI(); cv.style.cursor = '';
    analysis = null; detailText = ''; circuitIssues = [];
    ctx.clearRect(0, 0, cv.width, cv.height);
    bar.classList.remove('on'); stage.classList.remove('on'); pick.classList.remove('on');
    $('tip').style.display = 'none'; warn.classList.remove('on'); warn.textContent = ''; msg.textContent = ''; num.textContent = '0';
    window.OhmicGrid = []; window.OhmicNet = null;
    enterGen++; countToken++; workEmpty.classList.remove('leaving'); workArea.classList.remove('enter');
    workEmpty.hidden = false; workArea.hidden = true; $('dropMsg').textContent = ''; resetDropZone();
    renderCircuit();
  }
  function makeThumb() {                      // 분석 표시가 얹히기 전, 깨끗한 사진으로 기록용 썸네일 만들기
    const w = Math.min(360, cv.width), t = document.createElement('canvas');
    t.width = w; t.height = Math.max(1, Math.round(cv.height * w / cv.width));
    t.getContext('2d').drawImage(cv, 0, 0, t.width, t.height);
    try { return t.toDataURL('image/jpeg', .72); } catch { return ''; }
  }

  const appSidebar = $('appSidebar'), sidebarToggle = $('sidebarToggle');
  const setSidebarCollapsed = collapsed => {
    appSidebar.classList.toggle('collapsed', collapsed);
    sidebarToggle.setAttribute('aria-expanded', String(!collapsed));
    sidebarToggle.setAttribute('aria-label', collapsed ? '사이드바 펼치기' : '사이드바 접기');
  };
  sidebarToggle.addEventListener('click', () => { const c = !appSidebar.classList.contains('collapsed'); setSidebarCollapsed(c); try { localStorage.setItem('ohmic.sidebar', c ? 'collapsed' : ''); } catch {} });
  try { if (localStorage.getItem('ohmic.sidebar')) setSidebarCollapsed(true); } catch {}
  // 페이지 이동: #/projects · #/recent · #/settings (새로고침·뒤로가기 지원)
  const PAGES = { projects: '프로젝트', recent: '최근 작업', settings: '설정', project: '프로젝트' };
  const navItems = [...document.querySelectorAll('#appSidebar .nav-item')];
  let renderRecent = () => {}, renderSettings = () => {};
  let refreshProjects = () => {};       // 프로젝트 목록을 정렬 순서대로 다시 그림 (새 프로젝트 블록에서 연결)
  let getProject = () => null;          // 새 프로젝트 블록에서 연결
  let renderProjectView = () => {};
  const parseHash = () => { const m = location.hash.match(/^#\/(\w+)(?:\/([\w-]+))?/); return { page: m ? m[1] : 'projects', id: m && m[2] }; };
  const pageFromHash = () => parseHash().page;
  const showPage = name => {
    if (!PAGES[name]) name = 'projects';
    let title = PAGES[name];
    if (name === 'recent') renderRecent();
    if (name === 'settings') renderSettings();
    if (name === 'projects') refreshProjects();            // 다른 화면에서 고친 내용이 순서에 반영되게
    if (name === 'project') {
      const project = getProject(parseHash().id);
      if (!project) { location.replace('#/projects'); return; }
      renderProjectView(project);
      title = project.name;
    }
    const navKey = name === 'project' ? 'projects' : name;   // 프로젝트 안에서도 사이드바는 '프로젝트' 유지
    Object.keys(PAGES).forEach(key => { $('view-' + key).hidden = key !== name; });
    navItems.forEach(link => {
      const on = link.dataset.page === navKey;
      link.classList.toggle('active', on);
      if (on) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
    });
    document.querySelectorAll('.page-only').forEach(el => { el.hidden = el.dataset.for !== name; });
    $('pageTitle').textContent = title;
    document.title = name === 'projects' ? 'Ohmic' : title + ' · Ohmic';
    document.querySelector('.workspace').scrollTop = 0;
  };
  const goPage = name => { if (pageFromHash() === name) showPage(name); else location.hash = '#/' + name; };
  window.addEventListener('hashchange', () => showPage(pageFromHash()));
  // 첫 화면 표시는 프로젝트 목록을 불러온 뒤(새 프로젝트 블록 끝)에 합니다.

  const commandPalette = $('commandPalette'), commandTrigger = $('commandTrigger'), projectSearch = $('projectSearch');
  const commandRows = [...document.querySelectorAll('.command-row')];
  const commandList = $('commandList'), allRows = () => [...commandList.querySelectorAll('.command-row')];
  let pickProject = false, listProjects = () => [];        // pickProject: '사진 올리기'를 눌러 올릴 프로젝트를 고르는 중. listProjects 는 새 프로젝트 블록에서 연결
  function drawCommands() {                                // 명령 + 이름이 맞는 프로젝트
    const q = projectSearch.value.trim().toLowerCase();
    commandList.querySelectorAll('[data-project]').forEach(b => b.parentElement.remove());
    commandRows.forEach(row => row.classList.toggle('hidden', pickProject || (!!q && !row.textContent.toLowerCase().includes(q))));
    if (q || pickProject) listProjects().filter(p => p.name.toLowerCase().includes(q)).slice(0, 7).forEach(p => {
      const li = document.createElement('li'), b = document.createElement('button'), t = document.createElement('span'), k = document.createElement('small');
      b.type = 'button'; b.className = 'command-row'; b.dataset.project = p.id; t.textContent = p.name; k.textContent = '프로젝트'; b.append(t, k);
      b.addEventListener('click', () => runProject(p.id)); li.append(b); commandList.append(li);
    });
    $('commandEmpty').classList.toggle('show', visibleCommands().length === 0);
    commandIndex = 0; markCommand();
  }
  function runProject(id) {
    const up = pickProject; setCommandPalette(false); location.hash = '#/project/' + id;
    if (up) setTimeout(uploadHere, 60);                    // 프로젝트 화면으로 바뀐 뒤 파일 고르기
  }
  let commandIndex = 0;
  const visibleCommands = () => allRows().filter(row => !row.classList.contains('hidden'));
  const markCommand = () => {
    const commands = visibleCommands();
    commandIndex = Math.min(commandIndex, Math.max(0, commands.length - 1));
    allRows().forEach(row => row.classList.toggle('active', row === commands[commandIndex]));
  };
  const setCommandPalette = open => {
    commandPalette.classList.toggle('open', open);
    commandTrigger.setAttribute('aria-expanded', String(open));
    if (!open) { projectSearch.value = ''; pickProject = false; projectSearch.placeholder = '프로젝트 또는 명령 검색'; }
    drawCommands(); if (open) projectSearch.focus();
  };
  let openNewProject = () => {};
  const runCommand = command => {
    if (command === 'upload' && parseHash().page !== 'project' && listProjects().length) {   // 프로젝트 밖: 어디에 올릴지 먼저 고름
      pickProject = true; projectSearch.value = ''; projectSearch.placeholder = '어느 프로젝트에 올릴까요?'; drawCommands(); projectSearch.focus(); return;
    }
    setCommandPalette(false);
    if (command === 'new-project') openNewProject(commandTrigger);
    if (command === 'upload' && !uploadHere()) openNewProject(commandTrigger);
    if (command === 'home') goPage('projects');
    if (command === 'settings') goPage('settings');
  };
  commandTrigger.addEventListener('click', () => setCommandPalette(!commandPalette.classList.contains('open')));
  projectSearch.addEventListener('input', () => {
    drawCommands();
  });
  projectSearch.addEventListener('keydown', e => {
    const commands = visibleCommands();
    if (e.key === 'ArrowDown') { e.preventDefault(); commandIndex = (commandIndex + 1) % Math.max(commands.length, 1); markCommand(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); commandIndex = (commandIndex - 1 + commands.length) % Math.max(commands.length, 1); markCommand(); }
    if (e.key === 'Enter' && commands[commandIndex]) { e.preventDefault(); const c = commands[commandIndex]; c.dataset.project ? runProject(c.dataset.project) : runCommand(c.dataset.command); }
    if (e.key === 'Escape') { e.preventDefault(); setCommandPalette(false); commandTrigger.focus(); }
  });
  commandRows.forEach(row => row.addEventListener('click', () => runCommand(row.dataset.command)));
  document.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setCommandPalette(true); } });
  document.addEventListener('pointerdown', e => { if (!commandPalette.contains(e.target)) setCommandPalette(false); });

  const sortMenu = $('sortMenu'), sortTrigger = $('sortTrigger'), sortValue = $('sortValue');
  const setSortMenu = open => { sortMenu.classList.toggle('open', open); sortTrigger.setAttribute('aria-expanded', String(open)); };
  sortTrigger.addEventListener('click', () => setSortMenu(!sortMenu.classList.contains('open')));
  const SORT_KEY = 'ohmic.sort';
  let sortMode = 'recent'; try { if (localStorage.getItem(SORT_KEY) === 'name') sortMode = 'name'; } catch {}
  const markSort = () => document.querySelectorAll('.sort-option').forEach(item => {
    const selected = item.dataset.sort === sortMode; item.classList.toggle('active', selected); item.setAttribute('aria-selected', String(selected));
    if (selected) sortValue.textContent = item.textContent;
  });
  markSort();
  document.querySelectorAll('.sort-option').forEach(option => option.addEventListener('click', () => {
    sortMode = option.dataset.sort; try { localStorage.setItem(SORT_KEY, sortMode); } catch {}
    markSort(); refreshProjects(); setSortMenu(false);
  }));
  document.addEventListener('pointerdown', e => { if (!sortMenu.contains(e.target)) setSortMenu(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') setSortMenu(false); });

