part(() => {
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
});
