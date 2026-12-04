part(() => {
    /* 카드 팝업 '삭제': 묻지 않고 고른 사진(들)을 바로 지우고 앞뒤 사진을 이어 붙임. 알약이나 ⌘Z 로 되돌릴 수 있음. 지운 카드는 흐려지며 사라지고 아래 카드들이 부드럽게 올라옴 */
    let lane = Promise.resolve();                          // 지우기와 되돌리기를 눌린 차례대로 하나씩
    const inLane = fn => (lane = lane.then(fn, fn));
    removeRevs = (ids, redo) => inLane(() => removeNow(ids, redo));
    async function removeNow(ids, redo) {
      await wireEditEnd();                                   // 편집하던 것까지 저장한 뒤 지움 (되돌리면 그대로 돌아오게)
      const cur = currentRec, pid = currentId; if (!pid || !cur) return;
      ids = [...new Set((ids || []).filter(Boolean))]; if (!ids.length) return;
      const order = chainNow ? chainNow.groups.map(g => g.rid) : [cur.id], liveGone = ids.includes(cur.id);
      const inCv = workArea.classList.contains('canvas'), still = id => !ids.includes(id);
      const fade = ids.filter(id => id !== cur.id).map(id => items.get(id)).filter(Boolean).flatMap(it => [it.main, it.panel]);
      const before = new Map();                              // 남는 카드들의 지금 세로 위치 (사라진 만큼 올라오는 움직임용. 캔버스는 스프링이 알아서 움직임)
      if (!inCv && !reduceMotion && !liveGone && chainNow) chainNow.groups.forEach(g => { if (still(g.rid)) [g.main, g.panel].forEach(e => before.set(e, e.getBoundingClientRect().top)); });
      const view = canvasUndo ? canvasUndo.view() : null;   // 되돌릴 때 카드를 놓을 자리
      if (liveGone) { flushState(); clearTimeout(snapT); }   // 저장을 기다리던 핀·점퍼선까지 남긴 뒤 지움
      const anims = reduceMotion ? [] : fade.map(e => e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease', fill: 'forwards' }));
      const [res] = await Promise.all([dropRecs(ids).catch(() => null), new Promise(r => setTimeout(r, anims.length ? 210 : 0))]);
      if (!res) { anims.forEach(a => a.cancel()); notify('삭제하지 못했어요.'); return; }
      if (!res.recs.length) { anims.forEach(a => a.cancel()); return; }
      const i = order.indexOf(cur.id), near = liveGone ? [...order.slice(0, i).reverse(), ...order.slice(i + 1)].find(still) || null : null;   // 지금 사진을 지우면 대신 열 사진 (앞쪽 먼저)
      const n = res.recs.length, job = { pid, ids, recs: res.recs, links: res.links, live: liveGone ? cur.id : null, near, view, gone: true };
      job.undo = () => undoRemove(job); job.redo = () => removeRevs(job.ids, true);
      if (canvasUndo) canvasUndo.push(job, redo);
      job.pill = showUndo({ text: n > 1 ? `사진 ${n}장을 삭제했어요` : '사진을 삭제했어요', onCommit: () => {}, onUndo: job.undo });
      if (currentId !== pid || currentRec !== cur) return;   // 지우는 사이에 다른 프로젝트나 사진으로 옮겼으면 화면은 그대로
      if (inCv) canvasClose(ids);                            // 캔버스: 아래 카드들이 빈 자리를 메우며 올라옴
      if (liveGone) {                                        // 지금 사진을 지우면 가장 가까운 남은 사진(앞쪽 먼저)을 지금 사진으로 엶. 없으면 빈 작업 화면
        if (near) { currentRec = null; openPhoto(near); } else { currentRec = null; resetWork(); }
      } else {
        await renderRevs();
        if (before.size && chainNow) chainNow.groups.forEach(g => [g.main, g.panel].forEach(e => {
          const t0 = before.get(e); if (t0 == null) return; const dy = t0 - e.getBoundingClientRect().top;
          if (Math.abs(dy) > 1) e.animate([{ translate: `0 ${dy}px` }, { translate: '0 0' }], { duration: 650, easing: 'cubic-bezier(.2,.85,.25,1)' });
        }));
      }
      touch(); renderHistory();
    }
    function undoRemove(job) {                              // 알약을 누르거나 ⌘Z
      if (!job.gone) return; job.gone = false;
      const top = canvasUndo ? canvasUndo.drop(job) : false;
      if (job.pill) job.pill.settle('되돌렸어요');
      inLane(() => restoreNow(job, top));
    }
    async function restoreNow(job, top) {                   // 지운 기록과 앞뒤 연결을 되살리고, 지금 사진이었으면 다시 엶
      if (!getProject(job.pid)) return;
      const c = currentRec;
      try {
        await dbDo('readwrite', st => {
          job.recs.forEach(r => st.put(r));
          job.links.forEach(l => {
            if (c && c.id === l.id) { c.parentId = l.parentId; st.put(c); return; }
            const g = st.get(l.id); g.onsuccess = () => { if (g.result) { g.result.parentId = l.parentId; st.put(g.result); } };
          });
        });
      } catch { toast('되돌리지 못했어요'); return; }
      if (currentId !== job.pid) return;
      if (currentRec) { chainStay = true; try { await renderRevs(); } finally { chainStay = false; } }
      if (canvasUndo) canvasUndo.back(job.view, job.ids, top);
      const rec = job.live && (!currentRec || currentRec.id === job.near) ? job.recs.find(r => r.id === job.live) : null;   // 그사이 다른 사진을 열었으면 그대로 둠
      if (rec) {
        if (workArea.hidden) workEmpty.classList.add('restoring');
        flushState(); handle(new File([rec.blob], rec.name, { type: rec.type }), { photoId: rec.id, rec, state: { roles: rec.roles, manual: rec.manual, moves: rec.moves, movedImg: rec.movedImg } });
      }
      touch(); renderHistory();
    }

});
