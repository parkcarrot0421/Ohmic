part(() => {
  showImg.addEventListener('change', render);
  const VIEW_KEY = 'ohmic.view', VIEW_IDS = ['gridLines', 'showImg', 'showHoles'];   // 분석 화면 표시 설정을 기억
  try { const v = JSON.parse(localStorage.getItem(VIEW_KEY) || '{}'); VIEW_IDS.forEach(id => { if (typeof v[id] === 'boolean') $(id).checked = v[id]; }); } catch {}
  VIEW_IDS.forEach(id => $(id).addEventListener('change', () => { try { localStorage.setItem(VIEW_KEY, JSON.stringify(Object.fromEntries(VIEW_IDS.map(k => [k, $(k).checked])))); } catch {} }));

});
