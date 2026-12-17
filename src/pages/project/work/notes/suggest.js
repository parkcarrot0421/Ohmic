part(() => {
    /* --- 흐린 제안 --- */
    function fixIdea(t) {                                  // 고침을 쓸 때: 두 사진의 실제 변화로 만든 문장
      const a = gi(t.rid), me = gi(t.g.rid), b = me > a ? me : groups.length - 1; if (a < 0 || b <= a) return '';
      const part = {}; for (let i = a; i < b; i++) realDiff(i).split(' · ').forEach(x => { const m = x.match(/^(.+) ([+−])(\d+)$/); if (m) part[m[1]] = [m[2], m[3]]; });
      const has = k => part[k], plus = k => part[k] && part[k][0] === '+';
      if (has('저항')) return plus('저항') ? '저항 추가로 해결.' : '저항 제거로 해결.';
      if (has('LED')) return plus('LED') ? 'LED 다시 꽂아 해결.' : 'LED 제거로 해결.';
      if (has('점퍼선')) return plus('점퍼선') ? `점퍼선 ${part['점퍼선'][1]}개 추가로 해결.` : `점퍼선 ${part['점퍼선'][1]}개 제거로 해결.`;
      if (plus('GND')) return 'GND 연결로 해결.';
      if (plus('5V')) return '5V 연결로 해결.';
      const now = groups[b].issues().map(i => i.text), lost = groups[a].issues().find(i => !now.includes(i.text));
      return lost ? `"${lost.text}" 문제 사라짐.` : '';
    }
    function suggest(t, composing) {
      const v = t.ta.value; t.ghost = '';
      const n = find(t.rid, t.id);
      if (!composing && n && !n.ok && t.kind !== '문제') {
        const idea = t.kind === '고침' ? fixIdea(t) : '';
        if (idea && idea !== v && idea.startsWith(v)) t.ghost = idea.slice(v.length);
        else if (v.trim().length >= 2) {
          const s = [...past.filter(x => x.k === t.kind).map(x => x.t).reverse(), ...COMMON[t.kind]].find(x => x !== v && x.startsWith(v));
          if (s) t.ghost = s.slice(v.length);
        }
      }
      paint(t);
    }
    function paint(t) {
      const mir = t.el.querySelector('.nt-mir'), gs = mir.querySelector('.gs'); mir.querySelector('.t').textContent = t.ta.value; gs.textContent = '';
      t.ta.setAttribute('aria-label', t.kind + ' 쓰기'); t.el.querySelector('.nt-ft span').textContent = '';
      if (!t.ghost && !t.ta.value) { const h = document.createElement('i'); h.textContent = { 문제: '예: LED 안 켜짐', 시도: '해 본 것', 고침: '고친 방법' }[t.kind]; gs.append(h); }
      t.ghost.split(/( )/).forEach(w => {                  // 줄바꿈은 낱말 사이에서만
        if (w === ' ') { gs.append(' '); return; } if (!w) return;
        const o = document.createElement('span'); o.style.whiteSpace = 'nowrap'; [...w].forEach(c => { const e = document.createElement('span'); e.className = 'g'; e.textContent = c; o.append(e); }); gs.append(o);
      });
      [...gs.querySelectorAll('.g')].forEach((e, i) => setTimeout(() => e.classList.add('s'), reduceMotion ? 0 : i * 8));
      if (t.ghost) { const b = document.createElement('kbd'); b.textContent = 'Tab'; b.addEventListener('pointerdown', ev => ev.preventDefault()); b.addEventListener('click', () => accept(t)); gs.append(b); }
      t.ta.style.height = 'auto'; t.ta.style.height = Math.max(30, mir.scrollHeight, t.ta.scrollHeight) + 'px';
    }
    async function accept(t) {                             // 흐린 글자가 왼쪽부터 통통 튀며 진해짐
      if (!t.ghost || t.busy) return; t.busy = true; t.ta.readOnly = true;
      const g = t.ghost, gs = t.el.querySelector('.gs'), kb = gs.querySelector('kbd'); if (kb) kb.remove(); t.ghost = '';
      for (const e of gs.querySelectorAll('.g')) { e.classList.add('s', 'ok'); if (!reduceMotion) await wait(16); }
      await wait(reduceMotion ? 0 : 380); t.busy = false; t.ta.readOnly = false; if (!t.ta.isConnected) return;
      t.ta.value += g; suggest(t); t.ta.focus({ preventScroll: true }); t.ta.setSelectionRange(t.ta.value.length, t.ta.value.length);
    }
});
