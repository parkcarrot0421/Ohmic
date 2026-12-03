part(() => {
  /* ---------- 되돌리기 버튼 ----------
     화면 아래 가운데에 알약이 떠서 "삭제했어요 | 되돌리기 5 ⌘Z" 를 보여줌. 테두리가 줄어들며 남은 시간을 알려주고, 마우스를 올리거나 다른 탭을 보는 동안은 시간이 멈춤.
     움직임은 Kokonut UI 의 undo-button (@dorianbaffier, MIT, https://kokonutui.com) 을 참고해 다시 만듦 */
  const showUndo = (() => {
    const EASE = 'cubic-bezier(.23,1,.32,1)', LINE = 1.5, MAC = /Mac|iPhone|iPad/.test(navigator.platform);
    const ICON = { back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>', ok: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' };
    const el = document.createElement('div'); el.className = 'undo'; el.hidden = true;
    el.innerHTML = '<button type="button" class="undo-btn"><span class="undo-in"></span></button><svg class="undo-line" aria-hidden="true"><path/></svg><span class="undo-say" role="status"></span>';
    document.body.append(el);
    const btn = el.querySelector('.undo-btn'), box = el.querySelector('.undo-in'), path = el.querySelector('path'), say = el.querySelector('.undo-say');
    let job = null, hovered = false, raf = 0, outT = 0, left = 1;
    const paint = () => { const L = path.getTotalLength(); path.style.strokeDasharray = `${(L * left).toFixed(2)} ${L.toFixed(2)}`; };
    const outline = () => {                                 // 위 가운데에서 시작해 시계 방향으로 도는 알약 모양
      const w = btn.offsetWidth, h = btn.offsetHeight; if (!w) return;
      const s = LINE / 2, r = h / 2 - s, a = s + r, b = w - s - r;
      path.setAttribute('d', `M${w / 2} ${s}H${b}A${r} ${r} 0 0 1 ${b} ${h - s}H${a}A${r} ${r} 0 0 1 ${a} ${s}Z`); paint();
    };
    new ResizeObserver(outline).observe(btn);
    function swap(html, label, spoken) {                    // 글자는 위로 흐려지며 나가고 새 글자가 올라옴. 폭은 새 글자에 맞춰 늘거나 줄어듦
      const from = btn.offsetWidth, old = box.firstElementChild, now = document.createElement('span');
      now.className = 'undo-row'; now.innerHTML = html;
      if (old) { old.classList.add('out'); old.style.width = old.offsetWidth + 'px'; }
      box.append(now); btn.setAttribute('aria-label', label); say.textContent = spoken;
      if (reduceMotion || !from) { if (old) old.remove(); outline(); return; }
      const to = btn.offsetWidth, t = { duration: 220, easing: EASE };
      btn.animate([{ width: from + 'px' }, { width: to + 'px' }], t);
      now.animate([{ opacity: 0, transform: 'translateY(8px)', filter: 'blur(2px)' }, { opacity: 1, transform: 'none', filter: 'none' }], t);
      if (old) old.animate([{ opacity: 1, transform: 'none', filter: 'none' }, { opacity: 0, transform: 'translateY(-8px)', filter: 'blur(2px)' }], t).onfinish = () => old.remove();
    }
    function count(n) {
      const c = box.querySelector('.undo-row:not(.out) .undo-n'); if (!c || c.dataset.n === String(n)) return;
      const old = c.querySelector('b:not(.out)'), b = document.createElement('b'); b.textContent = n; c.dataset.n = n; c.append(b);
      if (!old) return; if (reduceMotion) { old.remove(); return; }
      const t = { duration: 200, easing: EASE }; old.classList.add('out');
      b.animate([{ transform: 'translateY(10px)', opacity: 0 }, { transform: 'none', opacity: 1 }], t);
      old.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-10px)', opacity: 0 }], t).onfinish = () => old.remove();
    }
    function finish(text, call) {                           // 시간이 다 됐거나 되돌림: 체크와 글을 잠깐 보여주고 사라짐
      cancelAnimationFrame(raf); raf = 0; job = null; el.classList.remove('wait');
      swap(`${ICON.ok}<span class="undo-dim">${text}</span>`, text, text); btn.setAttribute('aria-disabled', 'true'); call();
      clearTimeout(outT); outT = setTimeout(() => {
        const off = () => { if (!job) { el.hidden = true; box.textContent = ''; say.textContent = ''; } };
        if (reduceMotion) off(); else el.animate([{ opacity: 1 }, { opacity: 0, translate: '0 10px' }], { duration: 200, easing: 'ease' }).onfinish = off;
      }, 1600);
    }
    const undo = () => { if (job) { const j = job; finish('되돌렸어요', j.onUndo); } };
    btn.addEventListener('click', undo);
    btn.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') hovered = true; });
    btn.addEventListener('pointerleave', () => { hovered = false; });
    document.addEventListener('keydown', e => {             // ⌘Z. 글을 쓰는 중이거나 캔버스에서는 원래 쓰던 되돌리기가 먼저
      if (!job || !(e.metaKey || e.ctrlKey) || e.shiftKey || e.key.toLowerCase() !== 'z' || document.querySelector('dialog[open]')) return;
      const a = e.target; if (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName || '') || (workArea.offsetParent && workArea.classList.contains('canvas'))) return;
      e.preventDefault(); e.stopImmediatePropagation(); undo();
    }, true);
    return ({ text, ms = 5000, onCommit, onUndo }) => {
      if (job) { const j = job; job = null; j.onCommit(); }  // 앞의 것이 남아 있으면 그것은 바로 확정
      cancelAnimationFrame(raf); clearTimeout(outT); el.getAnimations().forEach(a => a.cancel());
      job = { onCommit, onUndo }; left = 1; hovered = false; const me = job, first = el.hidden;
      if (first) box.textContent = '';
      el.hidden = false; el.classList.add('wait'); btn.removeAttribute('aria-disabled');
      swap(`<span class="undo-dim">${text}</span><i></i>${ICON.back}<span>되돌리기</span><span class="undo-n"></span><kbd>${MAC ? '⌘Z' : 'Ctrl Z'}</kbd>`, text + '. 되돌리기', `${text}. ${ms / 1000}초 안에 되돌릴 수 있어요`);
      if (first && !reduceMotion) el.animate([{ opacity: 0, translate: '0 14px', scale: .94 }, { opacity: 1, translate: '0 0', scale: 1 }], { duration: 320, easing: 'cubic-bezier(.2,1.2,.35,1)' });
      let gone = 0, last = performance.now(); count(Math.ceil(ms / 1000)); outline();
      const tick = now => {
        if (job !== me) return;
        if (!hovered && !document.hidden) gone += Math.min(now - last, 250); last = now;
        const rest = Math.max(0, ms - gone); left = rest / ms; paint(); count(Math.ceil(rest / 1000));
        if (!rest) { finish(text, me.onCommit); return; }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      return { settle: t => { if (job === me) finish(t, () => {}); } };   // 캔버스의 ⌘Z 처럼 다른 곳에서 먼저 되돌린 경우
    };
  })();

});
