part(() => {
    let tailRaf = 0; const tailsSoon = () => { cancelAnimationFrame(tailRaf); tailRaf = requestAnimationFrame(drawTails); };
    const tailRO = new ResizeObserver(tailsSoon);   // 카드가 커지거나(자세히 보기) 사진이 바뀌어도 다시 그림
    tailRO.observe(workGrid); addEventListener('resize', tailsSoon);
    let chainStay = false;                                 // 되돌리는 중: 카드가 다시 나타나도 화면을 스크롤하지 않음
    async function setChain(chain, cur, my) {
      liveRid = cur ? cur.id : null;                       // 캔버스가 사진별(기록 id) 배치를 기억하는 데 씀
      const ids = new Set(chain.filter(r => r !== cur).map(r => r.id));
      let need = [], ims = [];
      if (chain.length > 1) {                               // 새로 필요한 스냅샷 사진을 먼저 다 읽어 둠 (화면은 한 번에 바꿈)
        for (const r of chain) if (r !== cur && !r.snap.dots) { await upgradeSnap(r); if (my !== revToken) return; }
        for (const r of chain) if (r !== cur && fillOld(r)) { await fillOld(r); if (my !== revToken) return; }
        need = chain.filter(r => r !== cur && (!items.has(r.id) || items.get(r.id).img !== r.snap.img));
        ims = await Promise.all(need.map(r => Promise.all([loadImg(r.snap.img), r.snap.dots ? loadImg(r.snap.dots) : null])));
        if (my !== revToken) return;
      }
      const inCanvas = workArea.classList.contains('canvas');   // 새 스냅샷을 넣기 전에 지금 사진 위치를 재 둠 (아래로 밀려나는 움직임용)
      const before = !inCanvas ? [liveMain.getBoundingClientRect().top, livePanel.getBoundingClientRect().top] : null;
      {
        need.forEach((r, i) => { const [im, imDots] = ims[i]; if (!im) return; let it = items.get(r.id); if (!it) { it = makeItem(); it.fresh = true; items.set(r.id, it); }
          const c = it.main.querySelector('canvas'); c.width = r.snap.w; c.height = r.snap.h; it.im = im; it.imDots = imDots; paintSnap(it);
          if (!it.thinking) { it.main.querySelector('.result').innerHTML = r.snap.res; wireSnapList(it.main.querySelector('.result'), r.snap.list); }   // 다시 분석 움직임이 도는 중이면 끝날 때 바뀜
          it.panel.lastElementChild.innerHTML = r.snap.panel; it.img = r.snap.img; });
      }
      for (const [id, it] of items) if (!ids.has(id)) { if (editEl === it.main) editEl = null; it.main.remove(); it.panel.remove(); items.delete(id); }
      const shown = chain.filter(r => r === cur || items.has(r.id));
      const noteGroups = shown.map((r, i) => ({ rid: r.id, main: r === cur ? liveMain : items.get(r.id).main, live: r === cur, tag: i ? '수정본 ' + i : '원본', notes: r.notes || [], issues: () => (r === cur ? circuitIssues : (r.snap && r.snap.list) || []) }));
      if (shown.length < 2 && noteUI) noteUI.draw(noteGroups, []);
      if (shown.length < 2) {
        livePanel.removeAttribute('data-tag'); chainNow = null; lastChainKey = ''; placeRows(); tailsSoon(); canvasChain('hide'); return;
      }
      shown.forEach((r, i) => { (r === cur ? livePanel : items.get(r.id).panel).dataset.tag = (i ? '수정본 ' + i : '원본') + (r === cur ? ' · 지금 사진' : ''); });
      const ci = shown.indexOf(cur), fresh = [];
      chainNow = {
        groups: shown.map(r => r === cur ? { id: 'live', rid: r.id, name: r.name, main: liveMain, panel: livePanel } : { id: r.id, rid: r.id, name: r.name, main: items.get(r.id).main, panel: items.get(r.id).panel }),
        diffs: shown.slice(1).map((r, i) => diffText(sumOf(shown[i], cur), sumOf(r, cur))),
      };
      if (noteUI) noteUI.draw(noteGroups, chainNow.diffs);
      shown.forEach((r, i) => {
        if (r === cur) return;
        const it = items.get(r.id), after = i > ci;
        it.main.classList.toggle('before', !after); it.main.classList.toggle('after', after);
        it.main.querySelector('.snap-load').onclick = () => canvasOpen(it.main);   // 어느 사진에서 눌러도 캔버스로 확장, 그 사진을 맨 앞으로
        it.main.querySelector('.pair-link.b span').textContent = after ? '' : chainNow.diffs[i];      // 아래 사진으로의 변화
        it.main.querySelector('.pair-link.t span').textContent = after ? chainNow.diffs[i - 1] : '';  // 위 사진에서의 변화
        if (it.fresh) { it.fresh = false; fresh.push(it); }
      });
      placeRows(); chainNow.groups.forEach(g => { tailRO.observe(g.panel); tailRO.observe(g.main); }); tailsSoon();
      fresh.forEach(it => [it.main, it.panel].forEach(e => { e.classList.remove('in'); void e.offsetWidth; e.classList.add('in'); }));
      const key = chainNow.groups.map(g => g.id).join(',');
      canvasChain(key !== lastChainKey || fresh.length ? 'update' : 'refresh');   // 회로만 고쳤을 때(점퍼선·5V 등)는 캔버스 배치·확대를 건드리지 않고 칩 글자만 갱신
      lastChainKey = key;
      shown.forEach(r => { if (r !== cur && r.snapOld && wireEditing() !== r.id) refreshWires(r.id); });   // 편집한 뒤 다시 그리지 못한 사진
      if (before && fresh.length && !reduceMotion) {        // 지금 사진이 자기 자리에서 아래로 밀려 내려가는 모습
        [[liveMain, before[0]], [livePanel, before[1]]].forEach(([e, t0]) => { const dy = t0 - e.getBoundingClientRect().top; if (Math.abs(dy) > 1) e.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 650, easing: 'cubic-bezier(.2,.85,.25,1)' }); });
        if (!chainStay) setTimeout(() => liveMain.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60);
      }
    }
});
