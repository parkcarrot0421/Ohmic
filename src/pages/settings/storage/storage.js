part(() => {
    const drawStore = () => allPhotos().then(l => { const b = l.reduce((n, r) => n + ((r.blob && r.blob.size) || 0) + (r.snap ? (r.snap.img || '').length + (r.snap.dots || '').length : 0), 0); $('setStore').textContent = `${l.length}장 · ${(b / 1e6).toFixed(1)} MB`; }).catch(() => { $('setStore').textContent = '–'; });
});
