part(() => {
    /* 메모 저장: rec.notes = [{ id, at, c(선 색), x, y(사진에 대한 비율 0~1), hole: [x, y] | 없음, steps: [{ k, t, at, rid }], ok, fix: { rid, x, y } }] */
    noteStore = {
      save: (id, notes) => editRec(id, rec => { rec.notes = notes; }).then(touch),
      past: () => (currentId ? photosOf(currentId) : Promise.resolve([])).then(l => l.flatMap(r => (r.notes || []).flatMap(n => n.steps || []))),
    };
});
