part(() => {
    /* 설정 › 인식: 라디오 묶음을 ohmic.recog 와 맞춤 (다른 탭에서 바꿔도 따라옴) */
    const recogRadios = [['corners', 'recogCorners']];
    const recogDraw = () => recogRadios.forEach(([k, name]) => document.querySelectorAll(`input[name=${name}]`).forEach(r => { r.checked = r.value === recogGet(k); }));
    recogRadios.forEach(([k, name]) => document.querySelectorAll(`input[name=${name}]`).forEach(r => r.addEventListener('change', () => { if (r.checked) recogSet(k, r.value); })));
    const lit = $('recogRelight'), litDraw = () => { lit.checked = recogGet('relight') !== 'off'; };
    lit.addEventListener('change', () => recogSet('relight', lit.checked ? 'on' : 'off'));
    const au = $('recogAuto'), auDraw = () => { au.checked = recogGet('auto') !== 'off'; };
    au.addEventListener('change', () => recogSet('auto', au.checked ? 'on' : 'off'));
    recogDraw(); litDraw(); auDraw();
    addEventListener('storage', e => { if (e.key === RECOG_KEY || e.key === null) { recogDraw(); litDraw(); auDraw(); } });
});
