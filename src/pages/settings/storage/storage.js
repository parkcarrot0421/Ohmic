part(() => {
    /* 저장 공간: 사진 수 · 크기, 프로젝트별 나눔, 브라우저가 내준 공간, 오래 보관(브라우저가 공간이 모자라도 지우지 않게) */
    const sizeOf = r => ((r.blob && r.blob.size) || 0) + (r.snap ? (r.snap.img || '').length + (r.snap.dots || '').length : 0);
    const fmt = b => b >= 1e9 ? (b / 1e9).toFixed(1) + ' GB' : (b / 1e6).toFixed(1) + ' MB';
    const drawStore = () => {
      allPhotos().then(all => {
        const l = all.filter(r => getProject(r.projectId)), b = l.reduce((n, r) => n + sizeOf(r), 0), mb = `${(b / 1e6).toFixed(1)} MB`;
        $('setStore').textContent = `${l.length}장 · ${mb}`; $('amStore').textContent = mb;
        const by = new Map(); l.forEach(r => { const x = by.get(r.projectId) || { n: 0, b: 0 }; x.n++; x.b += sizeOf(r); by.set(r.projectId, x); });
        const rows = [...by].sort((p, q) => q[1].b - p[1].b), ul = $('stByProject'); ul.textContent = '';
        rows.forEach(([id, x]) => { const li = document.createElement('li'), name = document.createElement('b'); name.textContent = getProject(id).name; li.append(name, `${x.n}장 · ${fmt(x.b)}`); ul.append(li); });
        ul.hidden = !rows.length;
      }).catch(() => { $('setStore').textContent = '–'; $('amStore').textContent = ''; });
      const est = navigator.storage && navigator.storage.estimate;
      $('stQuotaRow').hidden = !est;
      if (est) navigator.storage.estimate().then(({ usage = 0, quota = 0 }) => {
        $('stQuota').textContent = quota ? `${fmt(usage)} / ${fmt(quota)}` : fmt(usage);
        $('stQuotaBar').style.width = quota ? Math.max(1, Math.min(100, usage / quota * 100)) + '%' : '0';
      }).catch(() => {});
      const per = navigator.storage && navigator.storage.persisted;
      $('stKeepRow').hidden = !per;
      if (per) navigator.storage.persisted().then(on => { $('stKeep').disabled = on; $('stKeep').textContent = on ? '켜짐' : '켜기'; }).catch(() => {});
    };
    $('stKeep').addEventListener('click', () => navigator.storage.persist().then(ok => { toast(ok ? '이 브라우저가 Ohmic 데이터를 지우지 않게 했어요' : '브라우저가 허락하지 않았어요. 즐겨찾기에 넣으면 허락될 수 있어요'); drawStore(); }).catch(() => toast('켜지 못했어요')));
});
