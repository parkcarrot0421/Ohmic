part(() => {
    clearSnap = async main => {                            // 예전 사진의 '모두 지우기': 화면은 그대로 두고 그 사진만 뒤에서 다시 계산해 그림·말풍선·회로 정보를 바꿈
      const id = ([...items].find(([, it]) => it.main === main) || [])[0], pid = currentId;
      const rec = id && await dbDo('readonly', st => st.get(id)).catch(() => null);
      const n = rec && rec.snap ? (rec.roles || []).length + (rec.manual || []).length : 0;
      if (!n || !(await ask({ title: '모두 지울까요?', desc: `고른 핀과 직접 이은 점퍼선 ${n}개를 지워요. 되돌릴 수 없어요.`, ok: '모두 지우기', danger: true }))) return;
      await recalcSnap(id, pid, rec, { roles: [], manual: [] });
    };
    reanalyzeSnap = async id => {                          // 예전 사진의 '다시 분석': 고른 핀과 점퍼선은 그대로 두고 인식만 다시
      const pid = currentId, rec = await dbDo('readonly', st => st.get(id)).catch(() => null);
      const it = items.get(id); if (!rec || !rec.snap || !it) return false;
      const th = thinkSnap(it, rec.snap.list);
      let ok = false;
      try { ok = await recalcSnap(id, pid, rec, {}, th); } finally { if (!ok) th.cancel(); }
      return ok;
    };
    /* 예전 사진의 말풍선: 지금 사진과 같은 움직임(점 세 개 → 한 방울 → 열림)을 저장된 그림 위에서 재생 */
    function thinkSnap(it, list0) {
      const box = it.main.querySelector('.result'), html0 = box.innerHTML, rb = box.querySelector('.rb'), none = { finish: async () => {}, cancel() {} };
      if (!rb || reduceMotion) return none;
      it.thinking = true; box.querySelectorAll('.rlist').forEach(n => n.remove()); rb.onclick = rb.onkeydown = null;
      const a = rb.querySelector('.rans'), rc = rb.querySelector('.rcount'), t0 = performance.now(), wait = ms => new Promise(r => setTimeout(r, ms));
      const dots = [...rb.querySelectorAll('.rgoo i')].map((el, i) => ({ el, x: S(14.5 + i * 13, 300, 22), y: S(0, 420, 14) }));
      const W = S(rb.offsetWidth, 240, 24), H = S(rb.offsetHeight, 240, 24), A = S(rb.classList.contains('ok') ? 0 : 1, 260, 28), drop = S(0, 300, 26), big = S(1, 300, 24), all = [W, H, A, drop, big, ...dots.flatMap(d => [d.x, d.y])];
      rb.classList.remove('ok', 'guide', 'danger', 'amber', 'expandable'); rb.setAttribute('role', 'status'); rb.removeAttribute('tabindex'); rb.setAttribute('aria-label', '다시 분석하는 중'); rc.textContent = '';
      W.t = 64; H.t = 40; A.t = 0; drop.t = 1;
      let hopping = true, hop = .3, n = 0, last = t0, alive = true;
      (function tick(now) {
        if (!alive || !rb.isConnected) return;
        const dt = Math.max(0, Math.min((now - last) / 1000, 1 / 30)); last = now;
        if (hopping && (hop -= dt) <= 0) { dots[n % 3].y.v = -95; n++; hop = n % 3 ? .16 : .46; }
        for (let k = 0; k < 4; k++) all.forEach(s => step(s, dt / 4));
        rb.style.width = Math.max(0, W.x).toFixed(2) + 'px'; rb.style.height = Math.max(0, H.x).toFixed(2) + 'px'; rb.style.borderRadius = Math.max(0, Math.min(22, W.x / 2, H.x / 2)).toFixed(2) + 'px';
        const sc = clamp(drop.x, 0, 1.2) * big.x, al = clamp(A.x, 0, 1);
        dots.forEach(d => { d.el.style.transform = `translate(${d.x.x.toFixed(2)}px,${(15.5 + d.y.x).toFixed(2)}px) scale(${sc.toFixed(3)})`; });
        a.style.opacity = rc.style.opacity = al.toFixed(3); a.style.transform = `translateY(${((1 - A.x) * 8).toFixed(2)}px)`;
        requestAnimationFrame(tick);
      })(t0);
      const put = (html, list) => { alive = false; it.thinking = false; if (!box.isConnected) return; box.innerHTML = html; wireSnapList(box, list); };
      return {
        cancel() { if (alive) put(html0, list0); },
        async finish(html, list) {
          await wait(Math.max(0, 700 - (performance.now() - t0)));
          hopping = false; dots.forEach(d => { d.x.t = 27.5; d.y.t = 0; }); big.t = 1.45;
          await wait(450); drop.t = 0; await wait(150);
          const d = document.createElement('div'); d.innerHTML = html; const tr = d.querySelector('.rb'), ta = tr.querySelector('.rans'), ok = tr.classList.contains('ok');
          rb.className = tr.className; a.textContent = ta.textContent; a.style.whiteSpace = ta.style.whiteSpace; a.style.width = ta.style.width; rc.textContent = list && list.length > 1 ? '+' + (list.length - 1) : '';
          if (ok) { tune(W, 320, 20); tune(H, 320, 20); }
          W.t = parseFloat(tr.style.width); H.t = parseFloat(tr.style.height);
          await wait(120); if (!ok) A.t = 1;
          await wait(780); put(html, list);
        },
      };
    }
    async function recalcSnap(id, pid, rec, change, th) {
      const url = URL.createObjectURL(rec.blob), src = await loadImg(url); URL.revokeObjectURL(url);
      const m = src && await preAnalyze(src);               // 오래 걸리는 계산은 뒤에서
      if (m) m.shown = await movedImage(rec, m.w, m.h);
      if (!src || currentId !== pid || !items.has(id)) return false;
      Object.assign(rec, change);
      const keep = [circuitIssues, detailText], cur = currentRec; let out = null;
      currentRec = null;                                   // 잠깐 다른 사진을 계산하는 동안 지금 사진 기록을 고치지 않게
      try {
        out = withPhoto(src, rec, () => {
          const [img, dots] = shootHoles(), list = collectIssues().map(i => ({ lv: i.lv, text: i.text, long: i.long }));
          circuitIssues = list; detailText = list.map(i => (i.lv === 'err' ? '⚠ ' : '△ ') + i.long).join(' '); renderCircuit();
          const pn = stripIds(livePanel.cloneNode(true)); pn.querySelectorAll('.cvscale').forEach(n => n.remove());
          return { img, dots, w: cv.width, h: cv.height, panel: pn.innerHTML, sum: circuitSum(), list: list.map(i => ({ lv: i.lv, text: i.text })), av: analysisVer(), need: wires.some(wv => wv.kind === 'external' && !wv.role) };
        }, m);
      } finally { [circuitIssues, detailText] = keep; currentRec = cur; renderCircuit(); }
      if (!out || !out.img) return false;
      const { need, ...snap } = out;
      snap.res = resultHtml(items.get(id).main.querySelector('.result'), snap.list, need);
      const now = await dbDo('readonly', st => st.get(id)).catch(() => null);   // 기다리는 사이 바뀐 다른 내용(틀린 점 등)은 그대로 둠
      if (!now) return false;
      Object.assign(now, change, { snap, sum: snap.sum, holes: snap.sum ? snap.sum.h : now.holes }); if ((now.movedImg || '') === (rec.movedImg || '')) delete now.snapOld;
      await saveRec(now); renderRevs(); renderHistory(); touch();
      if (th) await th.finish(snap.res, snap.list);
      return true;
    }
    wireSource = async id => {                             // 편집: 예전 사진의 인식 결과 (옮기기 전)
      const pid = currentId, rec = await dbDo('readonly', st => st.get(id)).catch(() => null); if (!rec || !rec.blob) return null;
      const url = URL.createObjectURL(rec.blob), src = await loadImg(url); URL.revokeObjectURL(url);
      const m = src && await preAnalyze(src); if (!src || currentId !== pid) return null;
      const J = withPhoto(src, { ...rec, moves: [] }, () => wireData(), m);
      return J && { J, moves: rec.moves || [] };
    };
    saveWires = (id, moves, movedImg) => dbDo('readwrite', st => {   // 편집: 예전 사진에 옮긴 내용을 저장. snapOld = 저장된 모습을 다시 그려야 함
      const g = st.get(id); g.onsuccess = () => { const r = g.result; if (r) { Object.assign(r, { moves, movedImg, snapOld: true }); st.put(r); } }; return g;
    }).then(r => !!r);
    const redoing = new Set();
    refreshWires = async id => { if (redoing.has(id)) return; redoing.add(id); try { await reanalyzeSnap(id); } catch {} finally { redoing.delete(id); } };
    markReanalyzed = () => { if (!currentRec) return; onStateChanged(); renderHistory(); };
});
