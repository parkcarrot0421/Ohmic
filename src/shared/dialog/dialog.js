part(() => {
    /* 확인 / 이름 입력 대화상자 */
    const dlg = $('pjDialog'), dlgForm = $('dlgForm'), dlgInput = $('dlgInput'), dlgOk = $('dlgOk');
    // Hold Button: 누르고 있으면 왼쪽부터 차오르고(글자는 채워진 만큼만 반전), 중간에 놓으면 스프링으로 되돌아가며 흔들림,
    // 끝까지 누르면 글자가 위로 날아가고, 버튼이 취소 자리까지 넓어지며 '✓ 삭제했어요' 로 바뀜 (Springy Input 의 완료 모습, https://designbookmark.com/motion/springy-input 참고). onDone 은 바로, onEnd 는 그 모습을 보여준 뒤
    function armHold(btn, onDone, onEnd, signal) {
      const fill = btn.querySelector('.hl-fill'), top = btn.querySelector('.hl-top'), HOLD = 1.2;
      const p = S(0, 260, 14), W = S(0, 320, 20), sc = S(1, 520, 20), shake = S(0, 700, 9);
      let mode = 'idle', holding = false, raf = 0, last = 0, FULL = 0, ROW = 0, doneT = 0, alive = true;
      const settled = () => [p, W, sc, shake].every(sp => Math.abs(sp.x - sp.t) < .002 && Math.abs(sp.v) < .02);
      function frame(dt) {
        if (holding) { p.x = Math.min(1, p.x + dt / HOLD); p.v = 0; p.t = p.x; if (p.x >= 1) complete(); }
        else step(p, dt);
        step(W, dt); step(sc, dt); step(shake, dt);
      }
      function render() {
        const w = W.x, fw = Math.max(0, p.x) * w;
        btn.style.width = w.toFixed(2) + 'px';
        btn.style.marginLeft = (FULL - w).toFixed(2) + 'px';   // 오른쪽 끝은 그대로, 왼쪽(취소 자리)으로만 넓어짐
        btn.style.transform = `translateX(${shake.x.toFixed(2)}px) scale(${sc.x.toFixed(4)})`;
        fill.style.width = fw.toFixed(2) + 'px';
        top.style.clipPath = `inset(0 ${Math.max(0, w - fw).toFixed(2)}px 0 0)`;
      }
      function tick(now) {
        if (!alive) return;
        const dt = Math.min((now - last) / 1000, 1 / 30); last = now;
        for (let n = 0; n < 4; n++) frame(dt / 4);
        render();
        raf = (holding || !settled()) ? requestAnimationFrame(tick) : 0;
      }
      const wake = () => { if (!raf && alive) { last = performance.now(); raf = requestAnimationFrame(tick); } };
      function start() {
        if (mode !== 'idle') return;
        FULL = btn.offsetWidth; ROW = btn.parentElement.clientWidth; W.x = W.t = FULL; W.v = 0;
        btn.style.flex = 'none';
        holding = true; mode = 'holding'; sc.t = .96; wake();
      }
      function stop() {
        if (mode !== 'holding') return;
        holding = false; mode = 'idle'; sc.t = 1;
        if (p.x < 1) { tune(p, 260, 14); p.t = 0; shake.v += 260 * Math.min(1, p.x * 2 + .3); }
        wake();
      }
      function complete() {
        holding = false; mode = 'done';
        btn.classList.add('done'); btn.setAttribute('aria-label', '삭제했어요');
        tune(W, 300, 24); W.t = ROW; sc.t = 1; sc.v += 1;
        $('dlgCancel').classList.add('fade');
        onDone(); doneT = setTimeout(onEnd, reduceMotion ? 700 : 1100);
        wake();
      }
      const opt = { signal };
      btn.addEventListener('pointerdown', e => { start(); try { btn.setPointerCapture(e.pointerId); } catch {} }, opt);
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => btn.addEventListener(t, stop, opt));
      btn.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); start(); } }, opt);
      btn.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') stop(); }, opt);
      btn.addEventListener('contextmenu', e => e.preventDefault(), opt);
      btn.addEventListener('click', e => e.preventDefault(), opt);
      return () => { alive = false; cancelAnimationFrame(raf); clearTimeout(doneT); };
    }
    askUser = o => ask(o);
    const TRASH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>';
    function ask({ title, desc = '', value = null, ok = '확인', danger = false, placeholder = '', hold = false, max = 40, label = '프로젝트 이름', type = 'text' }) {
      return new Promise(resolve => {
        let result = null;
        $('dlgTitle').textContent = title;
        $('dlgDesc').textContent = desc; $('dlgDesc').hidden = !desc;
        $('dlgField').hidden = value === null;
        dlgInput.type = type; dlgInput.autocomplete = type === 'password' ? 'new-password' : 'off'; dlgInput.maxLength = max; dlgInput.setAttribute('aria-label', label);
        if (value !== null) { dlgInput.value = value; dlgInput.placeholder = placeholder; }
        dlgOk.classList.remove('hold', 'done'); dlgOk.removeAttribute('style'); dlgOk.removeAttribute('aria-label'); $('dlgCancel').classList.remove('fade');
        dlgOk.textContent = ok; dlgOk.classList.toggle('danger', danger && !hold); dlgOk.type = 'submit';
        dlgOk.disabled = value !== null && !value.trim();
        let holdOff = null, holdCtl = null;
        if (hold) {                                          // 길게 눌러야 확인되는 버튼
          holdCtl = new AbortController(); dlgOk.type = 'button'; dlgOk.classList.add('hold'); dlgOk.setAttribute('aria-label', ok + ' (길게 누르기)');
          dlgOk.innerHTML = `<span class="hl-label">${TRASH}${esc(ok)}</span><span class="hl-fill"></span><span class="hl-label hl-top" aria-hidden="true">${TRASH}${esc(ok)}</span><span class="hl-done" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>삭제했어요</span>`;
          holdOff = armHold(dlgOk, () => { result = true; }, () => dlg.close(), holdCtl.signal);
        }
        dlgForm.onsubmit = e => { e.preventDefault(); if (value === null) result = true; else { result = type === 'password' ? dlgInput.value : dlgInput.value.trim(); if (!result) return; } dlg.close(); };
        dlgInput.oninput = () => { dlgOk.disabled = !dlgInput.value.trim(); };
        $('dlgCancel').onclick = () => dlg.close();
        dlg.onclick = e => { if (e.target === dlg) dlg.close(); };
        dlg.onclose = () => { if (holdOff) { holdOff(); holdCtl.abort(); } resolve(result); };
        dlg.showModal();
        if (value !== null) { dlgInput.focus(); dlgInput.select(); } else dlgOk.focus();
      });
    }

});
