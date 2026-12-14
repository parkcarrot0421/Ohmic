part(() => {
    /* 설정 > AI: LM Studio 서버 주소와 모델. 메뉴를 열 때마다 서버에 닿는지 보고 모델 목록을 새로 받음 */
    const aiState = $('aiState'), aiUrl = $('aiUrl'), aiSel = $('aiModel');
    let aiSeq = 0;
    const aiSay = (k, text, tip = '') => { aiState.dataset.k = k; aiState.textContent = text; aiState.title = tip; };
    function aiFill(list) {                                 // 고른 모델이 목록에 없어도(서버가 꺼져 있을 때 등) 그대로 보여줌
      const now = aiGet(AI_MODEL); aiSel.textContent = '';
      const add = (v, t) => { const o = document.createElement('option'); o.value = v; o.textContent = t; aiSel.append(o); };
      add('', list.length ? '자동 (첫 번째 모델)' : '모델 없음');
      list.forEach(id => add(id, id));
      if (now && !list.includes(now)) add(now, now + ' (지금 없음)');
      aiSel.value = now;
    }
    async function aiCheck() {
      const my = ++aiSeq; aiSay('wait', '확인 중');
      try {
        const list = await aiModels();
        if (my !== aiSeq) return;
        aiFill(list); aiSay(list.length ? 'on' : 'bad', list.length ? `연결됨 · 모델 ${list.length}개` : '모델 없음', aiBase());
      } catch (e) { if (my !== aiSeq) return; aiFill([]); aiSay('bad', e.why === 'net' ? '닿지 않음' : '오류', e.message); }
    }
    aiSel.addEventListener('change', () => aiSet(AI_MODEL, aiSel.value));
    $('aiUrlForm').addEventListener('submit', e => {
      e.preventDefault();
      const u = aiClean(aiUrl.value);
      if (u) { try { new URL(u); } catch { toast('주소를 확인해 주세요'); return; } }
      aiSet(AI_URL, u); aiUrl.value = u; aiFound = ''; aiCheck();
    });
    $('aiAgain').addEventListener('click', aiCheck);
    new MutationObserver(() => { if (!$('aiPanel').hidden && $('setDlg').open) { aiUrl.value = aiGet(AI_URL); aiCheck(); } }).observe($('aiPanel'), { attributes: true, attributeFilter: ['hidden'] });
    aiFill([]);
});
