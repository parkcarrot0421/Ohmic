part(() => {
    /* 표시 단위: ohmic.units 에 기본값과 다른 것만 저장 (기본값 = 처음부터 있던 표시)
       hole: 구멍 이름 A1 | 1-A — 3D의 구멍 안내·고른 부품 / res: 저항값 220Ω | 0.22kΩ */
    const UNITS_KEY = 'ohmic.units';
    const unitsRead = () => { try { const o = JSON.parse(localStorage.getItem(UNITS_KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch { return {}; } };
    const unitHole = (letter, n) => unitsRead().hole === 'num' ? `${n}-${letter.toUpperCase()}` : letter + n;
    const unitRes = () => unitsRead().res === 'k' ? '0.22kΩ' : '220Ω';
    const unitDraw = () => [['unitHole', 'hole', 'az'], ['unitRes', 'res', 'ohm']].forEach(([name, k, def]) => document.querySelectorAll(`input[name=${name}]`).forEach(r => { r.checked = r.value === (unitsRead()[k] || def); }));
    document.addEventListener('change', e => {
      const k = e.target.name === 'unitHole' ? 'hole' : e.target.name === 'unitRes' ? 'res' : null; if (!k) return;
      const o = unitsRead(); if (e.target.value === 'az' || e.target.value === 'ohm') delete o[k]; else o[k] = e.target.value;
      try { if (Object.keys(o).length) localStorage.setItem(UNITS_KEY, JSON.stringify(o)); else localStorage.removeItem(UNITS_KEY); } catch {}
    });
    setTimeout(unitDraw);
    addEventListener('storage', e => { if (e.key === UNITS_KEY || e.key === null) unitDraw(); });
    addEventListener('hashchange', unitDraw);
});
