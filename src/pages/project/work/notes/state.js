part(() => {
    const COL = ['#7f77dd', '#1d9e75', '#d85a30', '#d4537e'], NS = 'http://www.w3.org/2000/svg', wait = ms => new Promise(r => setTimeout(r, ms));
    const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 13h5"/></svg>';
    const COMMON = {
      시도: ['LED 다리를 반대로 꽂아 봤어요.', '저항 값을 바꿔 봤어요.', '점퍼선을 한 줄 옆으로 옮겨 봤어요.', '다른 점퍼선으로 바꿔 봤어요.', 'GND 선을 다시 꽂아 봤어요.', '5V 선을 다시 꽂아 봤어요.', '코드의 핀 번호를 확인해 봤어요.'],
      고침: ['LED 다리를 반대로 꽂으니까 켜졌어요.', 'GND 선을 같은 줄로 옮기니까 해결됐어요.', '저항을 넣으니까 해결됐어요.', '점퍼선을 끝까지 꽂으니까 해결됐어요.', '코드의 핀 번호를 맞추니까 해결됐어요.'],
    };
    const local = new Map(), views = new Map();            // 사진 기록 id → 메모 목록(화면이 들고 있는 최신) / 사진 카드 → 화면 요소
    let groups = [], diffs = [], past = [], saving = Promise.resolve();
    const gi = rid => groups.findIndex(g => g.rid === rid), notesOf = rid => local.get(rid) || [], find = (rid, id) => notesOf(rid).find(n => n.id === id);
    const copy = l => l.map(n => ({ ...n, steps: (n.steps || []).map(x => ({ ...x })) }));
    function commit(rid, fn) {                             // 바로 화면에 반영하고 차례대로 저장. 저장에 실패하면 되돌림
      const prev = notesOf(rid), next = fn(copy(prev)); local.set(rid, next); draw();
      saving = saving.then(() => noteStore.save(rid, next)).catch(() => { if (local.get(rid) === next) { local.set(rid, prev); draw(); } toast('메모를 저장하지 못했어요'); });
    }
    const change = (rid, id, fn) => commit(rid, l => { const n = l.find(q => q.id === id); if (n) fn(n); return l; });

});
