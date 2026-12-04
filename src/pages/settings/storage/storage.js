part(() => {
    const drawStore = () => allPhotos().then(all => { const l = all.filter(r => getProject(r.projectId)); const b = l.reduce((n, r) => n + ((r.blob && r.blob.size) || 0) + (r.snap ? (r.snap.img || '').length + (r.snap.dots || '').length : 0), 0); const mb = `${(b / 1e6).toFixed(1)} MB`; $('setStore').textContent = `${l.length}장 · ${mb}`; $('amStore').textContent = mb; }).catch(() => { $('setStore').textContent = '–'; $('amStore').textContent = ''; });
});
