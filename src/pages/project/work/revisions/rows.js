part(() => {
    const sumOf = (r, cur) => r === cur ? cur.sum : (r.snap && r.snap.sum) || r.sum;
    function makeItem() {                                   // 숨겨 둔 틀(#snapMain, #snapCircuit)을 복제해 스냅샷 한 장 만들기
      const main = stripIds(tplMain.cloneNode(true)), panel = stripIds(tplPanel.cloneNode(true));
      main.hidden = false; panel.hidden = false; liveMain.before(main, panel);
      return { main, panel, img: null };
    }
    function placeRows() {                                  // 줄 순서대로 행 지정: 넓으면 [사진|카드] 한 행씩, 좁으면 사진·카드 각각 한 행씩
      const g = chainNow ? chainNow.groups : [];
      [liveMain, livePanel].forEach(e => { e.style.gridRow = ''; e.style.gridColumn = ''; });
      if (g.length < 2) return;
      const narrow = narrowMQ.matches;
      g.forEach(({ main, panel }, i) => {
        main.style.gridRow = String(narrow ? 2 * i + 1 : i + 1); main.style.gridColumn = '1';
        panel.style.gridRow = String(narrow ? 2 * i + 2 : i + 1); panel.style.gridColumn = narrow ? '1' : '2';
      });
    }
    narrowMQ.addEventListener('change', placeRows);
    const tails = [], workGrid = document.querySelector('.work-grid');
    const offTop = el => { let t = 0; for (let e = el; e && e !== workGrid; e = e.offsetParent) t += e.offsetTop; return t; };   // 그리드 기준 위치 (애니메이션 중 transform 영향 없이)
    function alignCards() {                                 // 작업 화면: 카드를 사진과 위 끝이 맞게
      if (workArea.classList.contains('canvas')) return;   // 캔버스가 열려 있는 동안은 값을 그대로 둠 → 닫을 때 전환 전 위치(왼쪽으로 붙은 자리)로 정확히 돌아옴
      const g = chainNow ? chainNow.groups : [{ main: liveMain, panel: livePanel }], wide = !narrowMQ.matches;
      g.forEach(({ main, panel }) => {
        const lk = wide && main.querySelector(':scope > .pair-link.t'), on = lk && getComputedStyle(lk).display !== 'none';   // 사진 위에 연결선이 있으면 카드도 그만큼 내려 사진과 위 끝을 맞춤
        panel.style.marginTop = on ? Math.max(0, lk.offsetHeight - 20) + 'px' : '';
      });
    }
    function drawTails() {
      alignCards();                                  // 작업 화면(넓은 배치): 카드 사이 연한 점선 + 사진 사이 선을 다음 사진까지 정확히 닿게
      const wide = !narrowMQ.matches, g = chainNow && wide && !workArea.classList.contains('canvas') ? chainNow.groups : []; let n = 0;
      for (let i = 0; i + 1 < g.length; i++) {
        const a = g[i].panel, b = g[i + 1].panel; if (!a.offsetWidth || !b.offsetWidth) continue;
        const top = a.offsetTop + a.offsetHeight, hgt = b.offsetTop - top;
        if (hgt > 0) {
          let el = tails[n]; if (!el) { el = document.createElement('div'); el.className = 'card-tail'; el.setAttribute('aria-hidden', 'true'); workGrid.append(el); tails.push(el); }
          el.style.display = ''; el.style.transform = `translate(${(a.offsetLeft + a.offsetWidth / 2 - .6).toFixed(1)}px,${top}px)`; el.style.height = hgt + 'px'; n++;
        }
        const lk = g[i].main.querySelector(':scope > .pair-link.b');   // 카드가 사진보다 길면 선이 다음 사진 위 끝까지 닿도록 길이 보정
        if (lk && getComputedStyle(lk).display !== 'none') { const lt = offTop(lk); lk.style.height = Math.max(120, top + 20 - lt) + 'px'; }
      }
      if (!wide) document.querySelectorAll('.work-main.snap .pair-link.b').forEach(l => { l.style.height = ''; });
      for (let i = n; i < tails.length; i++) tails[i].style.display = 'none';
    }
});
