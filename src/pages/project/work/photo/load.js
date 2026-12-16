part(() => {
  function handle(file, opts = {}) {
    if (!file || !(file.type.startsWith('image/') || /\.(jpe?g|jfif|png|webp|gif|bmp)$/i.test(file.name))) { notify('이미지 파일을 올려주세요.'); return; }
    if (!opts.photoId) workEmpty.classList.remove('restoring');
    if (!opts.photoId && !opts.state && !opts.go && recogGet('auto') === 'off') { askAnalyze(file, opts); return; }   // 설정 › 인식 › 사진 올리면 바로 분석 끔
    const fail = () => {
      setBusy(''); workEmpty.classList.remove('restoring'); notify(badImage(file));
    };
    const my = ++handleToken, pid = canvasProject();       // 분석하는 동안 다른 사진을 열거나 프로젝트를 옮기면 이 사진은 버림
    const start = async src => {
      if (!(src.naturalWidth || src.width) || !(src.naturalHeight || src.height)) return fail();
      if (my !== handleToken) return;
      setBusy(opts.photoId ? '사진을 불러오는 중…' : '사진을 분석하는 중…');
      const m = await (opts.m || preAnalyze(src)), shown = opts.state ? await movedImage(opts.state, m.w, m.h) : null;         // 지금 화면은 그대로 쓸 수 있음. 다 끝난 뒤 한 번에 바뀜
      if (my !== handleToken) return;
      setBusy('');
      if (canvasProject() !== pid) return;
      wireEditEnd(); onPhotoStart(opts);                                  // 핀·점퍼선을 비우기 전에 앞 사진 기록을 마무리
      cv.width = m.w; cv.height = m.h; ctx.putImageData(m.id, 0, 0); imgData = m.id; srcImg = src;
      moves = []; shownImg = null; roles.clear(); manual = []; linking = false; linkFrom = null; syncLinkUI(); cv.style.cursor = '';
      if (opts.state) { (opts.state.roles || []).forEach(([k, v]) => roles.set(k, v)); manual = (opts.state.manual || []).map(m => m.slice()); moves = opts.state.moves || []; shownImg = shown; }
      const thumb = makeThumb();
      $('dropMsg').textContent = '';
      bar.classList.add('on'); stage.classList.add('on');
      resultFull();
      msg.textContent = '';
      run(m.pre);
      onPhotoLoaded(file, opts, thumb);
      showWork();
    };
    if (opts.src) start(opts.src); else decodeImage(file).then(start, fail);
  }
  function askAnalyze(file, opts) {            // 새로 올린 사진은 '분석'을 눌러야 분석. 취소하면 아무것도 바뀌지 않음
    const dlg = $('anAsk'), img = $('anAskImg'), reader = new FileReader(), pid = canvasProject();
    img.removeAttribute('src'); reader.onload = () => { img.src = reader.result; }; reader.readAsDataURL(file); $('anAskName').textContent = file.name;
    dlg.returnValue = '';
    dlg.onclose = () => { dlg.onclose = null; if (dlg.returnValue !== 'go') { resetDropZone(); return; }   // 취소: '업로드 완료' 표시를 처음으로
      if (canvasProject() === pid) handle(file, { ...opts, m: opts.m || null, go: true }); };
    dlg.showModal();
  }
  function badImage(file) {
    return /heic|heif/i.test(file.type + file.name) ? 'HEIC 사진은 열 수 없어요. JPEG나 PNG로 저장해서 올려주세요.'
      : `사진을 열 수 없어요 (${file.name}). 파일이 손상됐거나 지원하지 않는 형식일 수 있어요.`;
  }
  function decodeImage(file) {                 // 1순위: 데이터 URL → <img> (blob URL 차단 환경에서도 동작), 2순위: createImageBitmap
    return new Promise((res, rej) => {
      const reader = new FileReader(); reader.onerror = rej;
      reader.onload = () => {
        const img = new Image(); img.onload = () => (img.naturalWidth ? res(img) : rej());
        img.onerror = () => { if (window.createImageBitmap) createImageBitmap(file).then(res, rej); else rej(); };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  window.OhmicTest = { load: f => handle(f) };   // tests/bench.html 이 사진을 넣어 분석시키는 통로 (화면 동작과 무관)

});
