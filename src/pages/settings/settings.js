part(() => {
    /* 설정 */
    renderSettings = () => {
      document.querySelectorAll('[data-view]').forEach(c => { c.checked = $(c.dataset.view).checked; });
      const u = piUrl(localStorage.getItem(PI_KEY) || ''); $('setPi').textContent = u ? new URL(u).host + ' 에 연결하도록 저장됨' : '아직 연결하지 않았어요';
      $('setPiBtn').textContent = u ? '바꾸기' : '설정';
      allPhotos().then(l => { const b = l.reduce((n, r) => n + ((r.blob && r.blob.size) || 0) + (r.snap ? (r.snap.img || '').length + (r.snap.dots || '').length : 0), 0); $('setStore').textContent = `${l.length}장 · 약 ${(b / 1e6).toFixed(1)} MB`; }).catch(() => {});
    };
    document.querySelectorAll('[data-view]').forEach(c => c.addEventListener('change', () => { const t = $(c.dataset.view); t.checked = c.checked; t.dispatchEvent(new Event('change')); }));
    $('setPiBtn').addEventListener('click', async () => { await piSetup(); renderSettings(); });

});
