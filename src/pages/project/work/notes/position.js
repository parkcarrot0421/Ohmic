part(() => {
    /* --- 자리 --- */
    function holeAt(main, x, y) {                          // 지금 사진이면 누른 자리에서 가장 가까운 구멍
      const g = groups.find(q => q.main === main); if (!g || !g.live || !cells.length) return null;
      let best = null, bd = (pitch || 12) * .7;
      for (const c of cells) { const d = Math.hypot(c.px - x * cv.width, c.py - y * cv.height); if (d < bd) { bd = d; best = c; } }
      return best ? [best.x, best.y] : null;
    }
    function posOf(n, g, carry) {                          // 다음 사진으로 이어진 메모는 같은 구멍 자리를 찾아감 (사진 각도가 달라도)
      if (!carry) return [n.x, n.y];
      if (n.fix && n.fix.rid === g.rid) return [n.fix.x, n.fix.y];
      const c = g.live && n.hole && cells.find(q => q.x === n.hole[0] && q.y === n.hole[1]);
      return c ? [c.px / cv.width, c.py / cv.height] : [n.x, n.y];
    }
    function entries(g) {
      const i = gi(g.rid), out = notesOf(g.rid).map(n => ({ n, rid: g.rid, carry: false }));
      for (let j = 0; j < i; j++) for (const n of notesOf(groups[j].rid)) {
        if (n.ok ? n.fix && n.fix.rid === g.rid : g.live && (n.steps || []).length) out.push({ n, rid: groups[j].rid, carry: true });
      }
      return out;
    }
});
