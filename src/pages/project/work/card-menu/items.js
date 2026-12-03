part(() => {
    const SHEET_W = 560;
    const ic = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
    const MENU = [
      { key: 'edit', label: '수정', icon: ic('<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>') },
      { key: 'ask', label: 'AI에게 물어보기', soon: '업데이트 예정', icon: ic('<path d="M11 3l1.9 5.1L18 10l-5.1 1.9L11 17l-1.9-5.1L4 10l5.1-1.9z"/><path d="M19 15l.7 2.1 2.1.7-2.1.7-.7 2.1-.7-2.1-2.1-.7 2.1-.7z"/>') },
      { key: 'reanalyze', label: '다시 분석', icon: ic('<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>') },
      { key: 'wrong', label: '인식이 틀렸어요', icon: ic('<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>') },
      { key: 'note', label: '메모 달기', icon: ic('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 13h5"/>') },
      '-',
      { key: 'group', label: '그룹화', canvas: true, icon: ic('<rect x="4" y="4" width="10" height="10" rx="2"/><rect x="10" y="10" width="10" height="10" rx="2"/>') },
      { key: 'custom', label: '사용자화...', canvas: true, sub: true, icon: ic('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>') },
      { hr: true, canvas: true },
      { key: 'del', label: '삭제', danger: true, icon: ic('<path d="M4 7h16M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13M9 7V4h6v3"/>') },
    ];
    const CARD_ACTIONS = {};                               // 단계별로 채움. 인자 ctx = { rid, rec, live, canvas, title, name, main, panel }
    window.OhmicCardActions = CARD_ACTIONS;
    CARD_ACTIONS.del = c => removeRevs(c.rids || [c.rid]);   // 삭제: 앞뒤 사진을 이어 붙이며 지움 (여러 장을 골라 뒀으면 전부)

});
