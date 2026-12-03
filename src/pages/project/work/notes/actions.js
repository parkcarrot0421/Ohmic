part(() => {
    noteUI = {
      draw, wipe,
      add(main, x, y) {                                    // 자리를 정하면 선이 꽂히고 꼬리표가 열려 바로 쓸 수 있음
        const g = groups.find(q => q.main === main); if (!g) return false;
        const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6), hole = holeAt(main, x, y), l = notesOf(g.rid), c = l.length ? (Math.max(...l.map((n, i) => n.c == null ? i : n.c)) + 1) % COL.length : gi(g.rid) % COL.length;
        commit(g.rid, q => [...q, { id, at: Date.now(), c, x, y, ...(hole ? { hole } : {}), steps: [], ok: false }]);
        const t = tagOf(main, g.rid, id); if (!t) return false;
        t.born = true; drawIn(t); toggle(t, true); t.ta.focus({ preventScroll: true }); reveal(t); return true;
      },
      move(ref, main, x, y) {
        const g = groups.find(q => q.main === main), n = find(ref.rid, ref.id); if (!g || !n) return false;
        const hole = holeAt(main, x, y), put = m => { m.x = x; m.y = y; if (hole) m.hole = hole; else delete m.hole; return m; };
        if (g.rid === ref.rid) change(ref.rid, ref.id, put);
        else { const m = put(copy([n])[0]); if (m.fix && m.fix.rid === g.rid) delete m.fix; commit(g.rid, l => [...l, m]); commit(ref.rid, l => l.filter(q => q.id !== ref.id)); }
        const t = tagOf(main, g.rid, ref.id); if (t) drawIn(t); return true;
      },
      reopen(ref) { change(ref.rid, ref.id, n => { n.ok = false; delete n.fix; }); follow(); },
      async remove(ref) {
        const n = find(ref.rid, ref.id); if (!n) return;
        if (n.steps.length && !(await askUser({ title: '이 메모를 삭제할까요?', desc: `적은 글 ${n.steps.length}개도 함께 삭제되고 되돌릴 수 없어요.`, ok: '길게 눌러 삭제', danger: true, hold: true }))) return;
        commit(ref.rid, l => l.filter(q => q.id !== ref.id)); follow();
      },
    };
});
