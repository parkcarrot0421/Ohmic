part(() => {
    /* 인식이 틀렸어요: 적은 내용을 그 사진 기록에 저장 (rec.reports = [{ text, at }]) */
    const editRec = async (id, fn) => {                    // 지금 사진은 화면이 들고 있는 기록을 고쳐야 나중 저장에 덮이지 않음
      const rec = currentRec && currentRec.id === id ? currentRec : await dbDo('readonly', st => st.get(id));
      if (!rec) throw new Error('기록 없음');
      fn(rec); await dbDo('readwrite', st => st.put(rec));
    };
    addReport = (id, text) => editRec(id, rec => { rec.reports = [...(rec.reports || []), { text, at: Date.now() }]; });
    dropReport = (id, at) => editRec(id, rec => { rec.reports = (rec.reports || []).filter(x => x.at !== at); });
    getReports = async id => { const rec = currentRec && currentRec.id === id ? currentRec : await dbDo('readonly', st => st.get(id)); return (rec && rec.reports) || []; };
});
