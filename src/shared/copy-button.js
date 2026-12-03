part(() => {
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

});
