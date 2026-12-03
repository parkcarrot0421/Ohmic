part(() => {
  /* ---------- 분석 결과 말풍선 (Goo Thinking: 점 세 개 → 한 방울 → 말풍선이 열려 결과 표시) ---------- */
  (() => {
    const res = $('result'), rb = $('rb'), rans = $('rans'), rcount = $('rcount'), rlist = $('rlist'), rlistUl = $('rlistUl');
    const dots = [...$('rgoo').children].map((el, i) => ({ el, x: S(14.5 + i * 13, 300, 22), y: S(0, 420, 14), i }));
    const W = S(64, 240, 24), H = S(0, 240, 24), V = S(0, 300, 28), drop = S(1, 300, 26), A = S(0, 260, 28), big = S(1, 300, 24), P = S(1, 520, 20);   // P: 체크 완료 때 톡 튀는 눌림
    let phase = 'idle', hop = .3, hopN = 0, raf = 0, last = 0, gen = 0, shown = '', shownKind = '', shownKey = '', shownFollow = '', shownExtra = 0, shownList = [], fullNext = false;
    const later = (fn, ms) => { const g = gen; setTimeout(() => { if (g === gen) fn(); }, ms); };
    const springs = () => [W, H, V, drop, A, big, P, ...dots.flatMap(d => [d.x, d.y])];
    const settled = () => springs().every(sp => Math.abs(sp.x - sp.t) < .01 && Math.abs(sp.v) < .05);
    function render() {
      rb.style.width = Math.max(0, W.x).toFixed(2) + 'px';
      rb.style.height = Math.max(0, H.x).toFixed(2) + 'px';
      rb.style.borderRadius = Math.max(0, Math.min(22, W.x / 2, H.x / 2)).toFixed(2) + 'px';
      rb.style.opacity = clamp(V.x, 0, 1).toFixed(3);
      rb.style.transform = `scale(${P.x.toFixed(4)})`;
      const sc = clamp(drop.x, 0, 1.2) * big.x;      // 합쳐지면 한 방울로 보이고, 그 방울이 가라앉음
      dots.forEach(d => { d.el.style.transform = `translate(${d.x.x.toFixed(2)}px,${(15.5 + d.y.x).toFixed(2)}px) scale(${sc.toFixed(3)})`; });
      rans.style.opacity = clamp(A.x, 0, 1).toFixed(3); rcount.style.opacity = clamp(A.x, 0, 1).toFixed(3);
      rans.style.transform = `translateY(${((1 - A.x) * 8).toFixed(2)}px)`;
    }
    function tick(now) {
      const dt = Math.min((now - last) / 1000, 1 / 30); last = now;
      if (phase === 'think' && (hop -= dt) <= 0) {   // 점이 하나씩 차례로 튀어 오름
        dots[hopN % 3].y.v = -95; hopN++; hop = hopN % 3 ? .16 : .46;
      }
      for (let n = 0; n < 4; n++) springs().forEach(sp => step(sp, dt / 4));
      render();
      raf = (phase === 'think' || !settled()) ? requestAnimationFrame(tick) : 0;
    }
    const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
    function openBubble(text, guide = false, extra = 0) {
      if (!res.offsetParent) { later(() => openBubble(text, guide, extra), 120); return; }   // 작업 화면이 아직 안 보이면 잠깐 기다림
      rb.classList.remove('ok'); rb.classList.toggle('guide', guide); tune(W, 240, 24); tune(H, 240, 24);
      rans.textContent = text; rcount.textContent = extra ? '+' + extra : '';
      rb.classList.toggle('expandable', extra > 0); rb.setAttribute('role', extra ? 'button' : 'status'); rb.tabIndex = extra ? 0 : -1;
      // 한 줄로 들어가면 줄바꿈 없이(소수점 올림 + 여유 1px), 너무 길 때만 최대 너비에서 줄바꿈
      rans.style.whiteSpace = 'nowrap'; rans.style.width = 'max-content';
      const chipW = extra ? 40 : 0, max = Math.max(160, Math.min(res.clientWidth, 560) - 32 - chipW);
      const rr = rans.getBoundingClientRect(), kk = rans.offsetWidth && rr.width ? rr.width / rans.offsetWidth : 1;   // 캔버스 확대·축소(transform) 배율 보정
      let w = Math.ceil(rr.width / kk) + 1;
      if (w > max) { w = max; rans.style.whiteSpace = 'normal'; }
      rans.style.width = w + 'px';                                  // 열리는 동안 글자가 다시 줄바꿈되지 않게 고정
      const h = Math.ceil(rans.getBoundingClientRect().height / kk);
      phase = guide ? 'guide' : 'answer'; V.t = 1; W.t = w + 32 + chipW; H.t = h + 22; wake();
      later(() => { A.t = 1; }, 120);
    }
    // 분석에 이상이 없을 때: 알약이 초록 동그라미로 바뀌고 체크가 그려짐 (Hold Button의 완료 모양).
    // follow 가 있으면(바깥 점퍼선의 연결 핀을 아직 안 골라 회로가 완료되지 않았을 때) 체크 없이 바로 안내 문구로 열림
    function openCheck(follow = '') {
      if (follow) { openBubble(follow, true); return; }
      if (!res.offsetParent) { later(() => openCheck(follow), 120); return; }
      phase = 'check'; V.t = 1; A.t = 0; drop.t = 0;
      rb.classList.remove('guide');
      tune(W, 320, 20); tune(H, 320, 20); W.t = 44; H.t = 44; P.v += 2.5;
      rb.classList.add('ok');
      wake();
    }
    function merge() {
      phase = 'merge';
      dots.forEach(d => { d.x.t = 32 - 4.5; d.y.t = 0; });
      big.t = 1.45;
      later(() => { drop.t = 0; }, 450);
      later(() => (shownKind === 'ok' ? openCheck(shownFollow) : openBubble(shown, false, shownExtra)), 600);
    }
    function present(text, kind, follow = '', extra = 0, list = []) {
      const key = kind + '|' + text + '|' + follow + '|' + extra + '|' + list.map(i => i.text).join(',');
      if (!fullNext && key === shownKey) return;
      closeList();
      const full = fullNext || !shown || kind !== shownKind || (kind === 'ok' && phase !== 'check' && phase !== 'guide');
      fullNext = false; gen++;
      if (!text) { shown = ''; shownKind = ''; shownKey = ''; shownFollow = ''; shownExtra = 0; shownList = []; rcount.textContent = ''; rb.classList.remove('expandable', 'amber'); phase = 'idle'; rb.classList.remove('ok', 'guide'); tune(W, 240, 24); tune(H, 240, 24); A.t = 0; V.t = 0; H.t = 0; W.t = 64; wake(); return; }
      shown = text; shownKind = kind; shownKey = key; shownFollow = follow; shownExtra = extra; shownList = list;
      rb.classList.toggle('danger', kind === 'danger'); rb.classList.toggle('amber', kind === 'amber');
      rb.setAttribute('aria-label', follow ? text + ' · ' + follow : text); rb.title = kind === 'ok' && !follow ? text : '';
      if (!full && kind === 'ok') {                   // 같은 분석 결과: 안내만 바뀌었거나 재분석
        if (follow && phase === 'check') later(() => openBubble(follow, true), 350);   // 완료였다가 안내가 새로 생김 → 체크가 안내로 바뀜
        else if (!follow && phase === 'guide') openCheck();                           // 모두 골랐다 → 다시 체크로
        else if (!follow) { P.v += 2.5; wake(); }                                     // 이상 없이 재분석 → 체크가 톡
        return;
      }
      if (reduceMotion || !full) {                    // 같은 종류의 메시지 교체: 글자만 바꾸고 크기를 스프링으로 맞춤
        phase = 'idle'; V.t = 1; A.t = 0; wake();
        later(() => (kind === 'ok' ? openCheck(follow) : openBubble(text, false, extra)), 130);
        return;
      }
      rb.classList.remove('ok', 'guide'); tune(W, 240, 24); tune(H, 240, 24);
      phase = 'think'; V.t = 1; A.t = 0; W.t = 64; H.t = 40; drop.t = 1; big.t = 1;
      dots.forEach(d => { d.x.t = 14.5 + d.i * 13; d.y.t = 0; });
      wake();
      later(merge, 700);
    }
    // 오류가 둘 이상이면 첫 메시지 + 개수를 보여주고, 누르면 아래로 펼쳐져 위에서부터 차례로 나타남
    let listOpen = false, listT = 0;
    function closeList() {
      if (!listOpen) return;
      listOpen = false; rlist.classList.remove('open'); rb.setAttribute('aria-expanded', 'false');
      clearTimeout(listT); listT = setTimeout(() => { if (!listOpen) rlistUl.textContent = ''; }, 540);
    }
    function openList() {
      if (listOpen || !shownList.length) return;
      listOpen = true; clearTimeout(listT); rlistUl.textContent = '';
      shownList.forEach((it, i) => { const li = document.createElement('li'); li.className = it.lv; li.style.setProperty('--i', i); li.textContent = it.text; rlistUl.append(li); });
      rb.setAttribute('aria-expanded', 'true'); requestAnimationFrame(() => rlist.classList.add('open'));
    }
    rb.addEventListener('click', () => { if (shownExtra > 0) (listOpen ? closeList() : openList()); });
    rb.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && shownExtra > 0) { e.preventDefault(); listOpen ? closeList() : openList(); } });
    document.addEventListener('pointerdown', e => { if (listOpen && !res.contains(e.target)) closeList(); });
    resultFull = () => { fullNext = true; };
    resultThink = () => {                                  // 다시 분석: 결과가 나올 때까지 점 세 개가 계속 튀어 오름. 다음 결과가 이어받아 열림
      closeList(); gen++; shown = ''; shownKind = ''; shownKey = ''; shownFollow = ''; shownExtra = 0; shownList = []; fullNext = true;
      rb.classList.remove('ok', 'guide', 'danger', 'amber', 'expandable'); rb.setAttribute('role', 'status'); rb.tabIndex = -1; rb.title = ''; rb.setAttribute('aria-label', '다시 분석하는 중'); rcount.textContent = '';
      tune(W, 240, 24); tune(H, 240, 24); phase = 'think'; hop = .3; hopN = 0; V.t = 1; A.t = 0; W.t = 64; H.t = 40; drop.t = 1; big.t = 1;
      dots.forEach(d => { d.x.t = 14.5 + d.i * 13; d.y.t = 0; }); wake();
    };
    // msg(상태·안내)와 warn(경고)에 글이 쓰일 때마다 말풍선에 반영. 경고가 있으면 경고를 우선 보여줌
    let pend = 0;
    const sync = () => {
      if (pend) return;
      pend = requestAnimationFrame(() => {
        pend = 0;
        if (circuitIssues.length) { const f = circuitIssues[0]; present(f.text, f.lv === 'err' ? 'danger' : 'amber', '', circuitIssues.length - 1, circuitIssues); }
        else {
          const t = msg.textContent, ok = /^분석 완료/.test(t);
          const need = ok && wires.some(wv => wv.kind === 'external' && !wv.role);   // 바깥에서 오는 점퍼선의 5V/GND를 아직 안 골랐음
          present(t, ok ? 'ok' : 'info', need ? '바깥에서 오는 점퍼선의 연결 핀을 선택해 주세요' : '');
        }
      });
    };
    new MutationObserver(sync).observe(msg, { childList: true, characterData: true, subtree: true });
    new MutationObserver(sync).observe(warn, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  })();

});
