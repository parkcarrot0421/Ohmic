part(() => {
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
});
