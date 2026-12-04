part(() => {
  // 새 사진을 올리기 전 상태로 되돌림 (프로젝트를 바꿀 때 / 사진을 지울 때)
  function resetWork() {
    wireEditEnd(); canvasOff(); onWorkReset();
    handleToken++; setBusy(''); workEmpty.classList.remove('restoring');   // 분석 중이던 사진은 버림
    imgData = null; holes = []; cells = []; pitch = 0; plug = null; resistor = null; led = null; wires = []; wireId = null; hover = -1; baseMsg = '';
    moves = []; shownImg = null; wireId0 = null; manual = []; linking = false; editEl = null; linkFrom = null; roles.clear();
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

});
