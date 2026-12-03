  $('newProject').addEventListener('click', () => openNewProject($('newProject')));
  $('emptyNew').addEventListener('click', () => openNewProject($('emptyNew')));
  const resetMenu = makeShootPop($('reset'), () => { fileIn.value = ''; fileIn.click(); }, '다른 사진', async () => { const f = await piShoot(); if (f) handle(f); });
  $('reset').addEventListener('click', e => resetMenu.toggle(e.detail === 0));
  showImg.addEventListener('change', render);
  const VIEW_KEY = 'ohmic.view', VIEW_IDS = ['gridLines', 'showImg', 'showHoles'];   // 분석 화면 표시 설정을 기억
  try { const v = JSON.parse(localStorage.getItem(VIEW_KEY) || '{}'); VIEW_IDS.forEach(id => { if (typeof v[id] === 'boolean') $(id).checked = v[id]; }); } catch {}
  VIEW_IDS.forEach(id => $(id).addEventListener('change', () => { try { localStorage.setItem(VIEW_KEY, JSON.stringify(Object.fromEntries(VIEW_IDS.map(k => [k, $(k).checked])))); } catch {} }));

  function handle(file, opts = {}) {
    if (!file || !(file.type.startsWith('image/') || /\.(jpe?g|jfif|png|webp|gif|bmp)$/i.test(file.name))) { notify('이미지 파일을 올려주세요.'); return; }
    if (!opts.photoId) workEmpty.classList.remove('restoring');
    const fail = () => {
      setBusy(''); workEmpty.classList.remove('restoring'); notify(badImage(file));
    };
    const my = ++handleToken, pid = canvasProject();       // 분석하는 동안 다른 사진을 열거나 프로젝트를 옮기면 이 사진은 버림
    const start = async src => {
      if (!(src.naturalWidth || src.width) || !(src.naturalHeight || src.height)) return fail();
      if (my !== handleToken) return;
      setBusy(opts.photoId ? '사진을 불러오는 중…' : '사진을 분석하는 중…');
      const m = await (opts.m || preAnalyze(src));         // 지금 화면은 그대로 쓸 수 있음. 다 끝난 뒤 한 번에 바뀜
      if (my !== handleToken) return;
      setBusy('');
      if (canvasProject() !== pid) return;
      onPhotoStart(opts);                                  // 핀·점퍼선을 비우기 전에 앞 사진 기록을 마무리
      cv.width = m.w; cv.height = m.h; ctx.putImageData(m.id, 0, 0); imgData = m.id; srcImg = src;
      roles.clear(); manual = []; linking = false; editEl = null; linkFrom = null; syncLinkUI(); cv.style.cursor = '';
      if (opts.state) { (opts.state.roles || []).forEach(([k, v]) => roles.set(k, v)); manual = (opts.state.manual || []).map(m => m.slice()); }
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

