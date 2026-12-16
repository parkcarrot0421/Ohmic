part(() => {
    /* 인식 설정: 사진을 분석하기 전에 어떻게 다룰지. ohmic.recog 에 기본값과 다른 것만 저장 (기본값 = 처음부터 있던 동작)
       corners: 파이 사진 모퉁이 확인 — ask(매번 확인 창) | auto(찾은 모퉁이로 바로 보정, 못 찾으면 확인 창) | original(보정 없이 원본)
       relight: 어두운 사진을 분석용으로만 밝혀서 봄 — on | off
       auto: 사진을 올리면 바로 분석 — on | off(분석 버튼을 눌러야 분석) */
    const RECOG_KEY = 'ohmic.recog', RECOG_DEFAULT = { corners: 'ask', relight: 'on', auto: 'on' }, RECOG_OK = { corners: ['ask', 'auto', 'original'], relight: ['on', 'off'], auto: ['on', 'off'] };
    const recogRead = () => { try { const o = JSON.parse(localStorage.getItem(RECOG_KEY) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { return {}; } };
    const recogGet = k => { const v = recogRead()[k]; return RECOG_OK[k].includes(v) ? v : RECOG_DEFAULT[k]; };
    const recogSet = (k, v) => {
      const o = recogRead(); if (v === RECOG_DEFAULT[k]) delete o[k]; else o[k] = v;
      try { if (Object.keys(o).length) localStorage.setItem(RECOG_KEY, JSON.stringify(o)); else localStorage.removeItem(RECOG_KEY); } catch {}
    };
});
