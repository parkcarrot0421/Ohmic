part(() => {
    /* --- 기록(스냅샷) --- */
    const fmtTime = t => { const d = new Date(t), n = new Date(); const hm = d.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false }); return d.toDateString() === n.toDateString() ? hm : `${d.getMonth() + 1}/${d.getDate()} ${hm}`; };
    function pushSnap(pj, code, why) {
      const h = pj.codeHistory || (pj.codeHistory = []);
      if (h[0] && h[0].code === code) return;
      h.unshift({ t: Date.now(), code, why }); h.length = Math.min(h.length, 15);
    }
    function snapshot(why) { const pj = getProject(currentId); if (pj && ed.value.trim()) { pushSnap(pj, ed.value, why); save(); } }
    function restoreSnap(s) { snapshot('복원'); replaceAll(s.code, 0); ed.scrollTop = 0; flash('복원됨'); }

});
