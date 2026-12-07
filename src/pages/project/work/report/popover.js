part(() => {
    /* 인식이 틀렸어요: 누른 메뉴 줄이 그대로 커지며 작성 창이 되고, 저장하면 작은 알약으로 줄어듦 (Morph Popover) */
    let openWrong = () => {};
    (() => {
      const el = document.createElement('div'); el.className = 'mp'; el.hidden = true; el.tabIndex = -1; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '인식이 틀렸어요');
      const key = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';
      el.innerHTML = `<div class="mp-title">${ic('<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>')}<span>인식이 틀렸어요</span></div>
        <form class="mp-form"><ul class="mp-list" aria-label="전에 적은 내용"></ul>
        <textarea maxlength="500" aria-label="틀린 점" placeholder="무엇이 틀렸나요?&#10;예: LED가 있는데 없다고 나와요"></textarea>
        <div class="mp-foot"><span class="mp-hint"><kbd>${key}</kbd><kbd>↵</kbd> 로 저장</span><button type="submit" disabled>저장</button></div></form>
        <div class="mp-sent" role="status"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="8"/><path d="M4.75 8.25 7 10.5l4.25-4.75"/></svg><span>적어 뒀어요</span></div>`;
      document.body.append(el);
      const form = el.querySelector('form'), ta = el.querySelector('textarea'), send = el.querySelector('[type=submit]'), list = el.querySelector('.mp-list'), sent = el.querySelector('.mp-sent');
      const sp = () => S(0, 224, 25.7), X = sp(), Y = sp(), W = sp(), H = sp(), R = sp(), A = S(1, 300, 34), all = [X, Y, W, H, R, A];   // 0.42초, 살짝 튕김
      const drafts = new Map(); let phase = 'idle', rid = null, raf = 0, last = 0, back = null, origin = null, timer = 0;
      const PILL = 36, wide = () => Math.min(340, innerWidth - 24);
      function render() {
        el.style.left = X.x.toFixed(2) + 'px'; el.style.top = Y.x.toFixed(2) + 'px'; el.style.width = Math.max(0, W.x).toFixed(2) + 'px'; el.style.height = Math.max(0, H.x).toFixed(2) + 'px';
        el.style.borderRadius = Math.max(0, R.x).toFixed(2) + 'px'; el.style.opacity = clamp(A.x, 0, 1).toFixed(3);
      }
      function tick(now) {
        const dt = Math.min((now - last) / 1000, 1 / 30); last = now;
        if (reduceMotion) all.forEach(s => { s.x = s.t; s.v = 0; }); else for (let n = 0; n < 4; n++) all.forEach(s => step(s, dt / 4));
        render();
        const done = all.every(s => Math.abs(s.x - s.t) < .05 && Math.abs(s.v) < .5);
        if (done && phase === 'idle') { el.hidden = true; raf = 0; return; }
        raf = done ? 0 : requestAnimationFrame(tick);
      }
      const go = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
      function setPhase(p) { phase = p; el.dataset.phase = p; ta.disabled = p === 'sending'; syncSend(); }
      function syncSend() { send.disabled = phase !== 'open' || !ta.value.trim(); send.textContent = phase === 'sending' ? '저장 중' : '저장'; send.classList.toggle('busy', phase === 'sending'); }
      function fit() {                                     // 펼친 크기와 자리 (화면 밖으로 나가지 않게)
        const w = wide(); form.style.width = (w - 2) + 'px';
        W.t = w; H.t = 38 + form.offsetHeight + 2; R.t = 16;
        X.t = clamp(origin.left, 12, Math.max(12, innerWidth - w - 12));
        Y.t = clamp(origin.top, 12, Math.max(12, (innerWidth <= 560 ? Math.min(innerHeight, 70 + H.t + 12) : innerHeight) - H.t - 12));   // 휴대폰: 키보드에 가리지 않게 위쪽
      }
      function drawList(items) {
        list.textContent = '';
        items.slice().reverse().forEach(it => {
          const li = document.createElement('li'), t = document.createElement('span'), x = document.createElement('button');
          t.textContent = it.text; x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', '이 내용 지우기');
          x.addEventListener('click', async () => { const id = rid; try { await dropReport(id, it.at); } catch { toast('지우지 못했어요'); return; } if (rid !== id || phase === 'idle') return; li.remove(); if (phase === 'open') { fit(); go(); ta.focus({ preventScroll: true }); } });
          li.append(t, x); list.append(li);
        });
      }
      openWrong = async c => {
        if (!c.rid) { toast('저장된 사진이 아니라서 적을 수 없어요'); return; }
        clearTimeout(timer); rid = c.rid; back = c.main.querySelector('.card-more'); origin = c.from;
        ta.value = drafts.get(rid) || ''; list.textContent = '';
        [[X, origin.left], [Y, origin.top], [W, origin.width], [H, origin.height], [R, 12], [A, 1]].forEach(([s, v]) => { s.x = s.t = v; s.v = 0; });
        el.hidden = false; setPhase('open'); el.style.opacity = '1'; render(); fit(); go();
        ta.focus({ preventScroll: true }); ta.setSelectionRange(ta.value.length, ta.value.length);
        const id = rid; let items = []; try { items = await getReports(id); } catch {}
        if (rid === id && phase === 'open' && items.length) { drawList(items); fit(); go(); }
      };
      function shut(focus = true) {                        // 원래 메뉴 줄 크기로 줄어들며 사라짐. 쓰던 글은 남겨 둠
        if (phase !== 'open' && phase !== 'sent') return;
        clearTimeout(timer);
        if (phase === 'open') { drafts.set(rid, ta.value); [X.t, Y.t, W.t, H.t, R.t] = [origin.left, origin.top, origin.width, origin.height, 12]; }
        setPhase('idle'); A.t = 0; go();
        if (focus && back && back.isConnected) back.focus({ preventScroll: true });
      }
      async function submit(e) {
        if (e) e.preventDefault();
        const text = ta.value.trim(), id = rid; if (!text || phase !== 'open') return;
        setPhase('sending');
        try { await addReport(id, text); } catch { setPhase('open'); toast('저장하지 못했어요. 다시 눌러 주세요'); ta.focus({ preventScroll: true }); return; }
        drafts.delete(id); ta.value = '';
        setPhase('sent'); W.t = sent.offsetWidth + 2; H.t = PILL; R.t = PILL / 2; go();
        if (back && back.isConnected) back.focus({ preventScroll: true });
        timer = setTimeout(() => shut(false), 1600);
      }
      form.addEventListener('submit', submit); ta.addEventListener('input', syncSend);
      el.addEventListener('keydown', e => {
        e.stopPropagation();                               // 캔버스 단축키 등이 같이 눌리지 않게
        if (e.isComposing) return;
        if (e.key === 'Escape') { e.preventDefault(); shut(); }
        else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); submit(); }
        else if (e.key === 'Tab' && phase === 'open') {    // 창 안에서만 이동
          const f = [...el.querySelectorAll('textarea, button')].filter(b => !b.disabled), i = f.indexOf(document.activeElement);
          e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus({ preventScroll: true });
        }
      });
      document.addEventListener('pointerdown', e => { if (phase === 'open' && !el.contains(e.target)) shut(false); }, true);
      addEventListener('resize', () => { if (phase === 'open') { fit(); go(); } });
      addEventListener('hashchange', () => shut(false));
    })();
    CARD_ACTIONS.edit = async c => {                         // 수정: 그 카드의 사진 위에 수정 창
      if (!c.live && c.rid) {                                // 예전 사진은 저장된 인식을 그대로 보여 줌 → 지금 인식 코드보다 낡았으면 먼저 다시 인식(고른 핀·이은 점퍼는 그대로)
        const rec = await dbDo('readonly', st => st.get(c.rid)).catch(() => null);
        if (rec && rec.snap && rec.snap.av !== analysisVer() && !(await reanalyzeSnap(c.rid).catch(() => false))) toast('다시 분석하지 못했어요');
      }
      setEditing(c.main);
    };
});
