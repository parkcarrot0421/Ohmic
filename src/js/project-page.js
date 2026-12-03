    /* --- 프로젝트 안: 작업 / 사진 기록 / 정보 --- */
    let currentId = null, currentRec = null, lastCount = 0, stateTimer = 0, stateSeq = 0;
    const flushState = () => {                             // 저장 대기 중인 핀·점퍼선을 지금 바로 저장 (다른 사진으로 바뀌기 전에. 나중에 저장되면 다음 사진의 내용이 섞임)
      if (!stateTimer) return;
      clearTimeout(stateTimer); stateTimer = 0;
      const rec = currentRec; if (!rec) return;
      rec.roles = [...roles]; rec.manual = manual.map(m => m.slice());
      dbDo('readwrite', st => st.put(rec)).catch(() => {});
    };
    onPhotoStart = opts => {                               // 새 사진: 앞 사진 기록에서 손을 떼고 분석 (분석 중에 앞 사진 기록을 고치지 않게). 새 기록은 onPhotoLoaded 가 만듦
      flushState();
      const cur = currentRec;
      if (cur && opts.parent === cur.id && opts.seq !== stateSeq) { const d = captureSnap(); if (d) { cur.snap = d; saveRec(cur); } }   // 수정본을 분석하는 사이에 앞 사진을 더 고쳤으면 그 모습으로 저장
      currentRec = opts.rec || null;
      if (noteUI) noteUI.wipe(liveMain);                               // 앞 사진의 메모 자리가 새 사진 위에 잠깐 남지 않게
    };
    canvasProject = () => currentId;
    const fmtDT = t => new Date(t).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    const touch = () => { const p = getProject(currentId); if (p) { p.updatedAt = Date.now(); save(); updateStats(); } };

    // 사진 기록은 IndexedDB에 보관 (사진 원본 + 5V/GND·직접 연결 선택). 사용할 수 없으면 기록만 건너뜁니다.
    let dbPromise = null;
    const getDb = () => dbPromise || (dbPromise = new Promise((res, rej) => {
      try {
        const r = indexedDB.open('ohmic', 1);
        r.onupgradeneeded = () => { r.result.createObjectStore('photos', { keyPath: 'id' }).createIndex('projectId', 'projectId'); };
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      } catch (e) { rej(e); }
    }));
    const dbDo = (mode, fn) => getDb().then(db => new Promise((res, rej) => {
      const t = db.transaction('photos', mode); let req;
      try { req = fn(t.objectStore('photos')); } catch (e) { rej(e); return; }
      t.oncomplete = () => res(req ? req.result : undefined);
      t.onerror = t.onabort = () => rej(t.error);
    }));
    const photosOf = pid => dbDo('readonly', st => st.index('projectId').getAll(pid));
    const deleteProjectPhotos = pid => dbDo('readwrite', st => {
      const req = st.index('projectId').openKeyCursor(IDBKeyRange.only(pid));
      req.onsuccess = () => { const c = req.result; if (c) { st.delete(c.primaryKey); c.continue(); } };
      return req;
    });

    /* 확인 / 이름 입력 대화상자 */
    const dlg = $('pjDialog'), dlgForm = $('dlgForm'), dlgInput = $('dlgInput'), dlgOk = $('dlgOk');
    // Hold Button: 누르고 있으면 왼쪽부터 차오르고(글자는 채워진 만큼만 반전), 중간에 놓으면 스프링으로 되돌아가며 흔들림,
    // 끝까지 누르면 초록 동그라미로 줄어들며 체크가 그려진 뒤 onDone 실행
    function armHold(btn, onDone, signal) {
      const fill = btn.querySelector('.hl-fill'), top = btn.querySelector('.hl-top'), HOLD = 1.2, DOT = 44;
      const p = S(0, 260, 14), W = S(0, 320, 20), sc = S(1, 520, 20), shake = S(0, 700, 9);
      let mode = 'idle', holding = false, raf = 0, last = 0, FULL = 0, doneT = 0, alive = true;
      const settled = () => [p, W, sc, shake].every(sp => Math.abs(sp.x - sp.t) < .002 && Math.abs(sp.v) < .02);
      function frame(dt) {
        if (holding) { p.x = Math.min(1, p.x + dt / HOLD); p.v = 0; p.t = p.x; if (p.x >= 1) complete(); }
        else step(p, dt);
        step(W, dt); step(sc, dt); step(shake, dt);
      }
      function render() {
        const w = W.x, fw = Math.max(0, p.x) * w, k = clamp((FULL - w) / Math.max(1, FULL - DOT), 0, 1);
        btn.style.width = w.toFixed(2) + 'px';
        btn.style.borderRadius = (12 + 10 * k).toFixed(2) + 'px';
        btn.style.transform = `translateX(${shake.x.toFixed(2)}px) scale(${sc.x.toFixed(4)})`;
        fill.style.width = fw.toFixed(2) + 'px';
        top.style.clipPath = `inset(0 ${Math.max(0, w - fw).toFixed(2)}px 0 0)`;
      }
      function tick(now) {
        if (!alive) return;
        const dt = Math.min((now - last) / 1000, 1 / 30); last = now;
        for (let n = 0; n < 4; n++) frame(dt / 4);
        render();
        raf = (holding || !settled()) ? requestAnimationFrame(tick) : 0;
      }
      const wake = () => { if (!raf && alive) { last = performance.now(); raf = requestAnimationFrame(tick); } };
      function start() {
        if (mode !== 'idle') return;
        FULL = btn.offsetWidth; W.x = W.t = FULL; W.v = 0;
        btn.style.flex = 'none';
        holding = true; mode = 'holding'; sc.t = .96; wake();
      }
      function stop() {
        if (mode !== 'holding') return;
        holding = false; mode = 'idle'; sc.t = 1;
        if (p.x < 1) { tune(p, 260, 14); p.t = 0; shake.v += 260 * Math.min(1, p.x * 2 + .3); }
        wake();
      }
      function complete() {
        holding = false; mode = 'done';
        btn.classList.add('done'); btn.setAttribute('aria-label', '삭제됨');
        tune(W, 320, 20); W.t = DOT; sc.t = 1; sc.v += 2.5;
        $('dlgCancel').classList.add('fade');
        doneT = setTimeout(onDone, 800);
        wake();
      }
      const opt = { signal };
      btn.addEventListener('pointerdown', e => { start(); try { btn.setPointerCapture(e.pointerId); } catch {} }, opt);
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => btn.addEventListener(t, stop, opt));
      btn.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); start(); } }, opt);
      btn.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') stop(); }, opt);
      btn.addEventListener('contextmenu', e => e.preventDefault(), opt);
      btn.addEventListener('click', e => e.preventDefault(), opt);
      return () => { alive = false; cancelAnimationFrame(raf); clearTimeout(doneT); };
    }
    askUser = o => ask(o);
    const TRASH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>';
    function ask({ title, desc = '', value = null, ok = '확인', danger = false, placeholder = '', hold = false, max = 40, label = '프로젝트 이름' }) {
      return new Promise(resolve => {
        let result = null;
        $('dlgTitle').textContent = title;
        $('dlgDesc').textContent = desc; $('dlgDesc').hidden = !desc;
        $('dlgField').hidden = value === null;
        dlgInput.maxLength = max; dlgInput.setAttribute('aria-label', label);
        if (value !== null) { dlgInput.value = value; dlgInput.placeholder = placeholder; }
        dlgOk.classList.remove('hold', 'done'); dlgOk.removeAttribute('style'); dlgOk.removeAttribute('aria-label'); $('dlgCancel').classList.remove('fade');
        dlgOk.textContent = ok; dlgOk.classList.toggle('danger', danger && !hold); dlgOk.type = 'submit';
        dlgOk.disabled = value !== null && !value.trim();
        let holdOff = null, holdCtl = null;
        if (hold) {                                          // 길게 눌러야 확인되는 버튼
          holdCtl = new AbortController(); dlgOk.type = 'button'; dlgOk.classList.add('hold'); dlgOk.setAttribute('aria-label', ok + ' (길게 누르기)');
          dlgOk.innerHTML = `<span class="hl-label">${TRASH}${esc(ok)}</span><span class="hl-fill"></span><span class="hl-label hl-top" aria-hidden="true">${TRASH}${esc(ok)}</span><svg class="hl-check" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
          holdOff = armHold(dlgOk, () => { result = true; dlg.close(); }, holdCtl.signal);
        }
        dlgForm.onsubmit = e => { e.preventDefault(); if (value === null) result = true; else { result = dlgInput.value.trim(); if (!result) return; } dlg.close(); };
        dlgInput.oninput = () => { dlgOk.disabled = !dlgInput.value.trim(); };
        $('dlgCancel').onclick = () => dlg.close();
        dlg.onclick = e => { if (e.target === dlg) dlg.close(); };
        dlg.onclose = () => { if (holdOff) { holdOff(); holdCtl.abort(); } resolve(result); };
        dlg.showModal();
        if (value !== null) { dlgInput.focus(); dlgInput.select(); } else dlgOk.focus();
      });
    }

    /* 탭 */
    const tabs = [...document.querySelectorAll('#pjTabs .tab')];
    let tabBoot = true; const TAB_KEY = 'ohmic.tab';       // 새로고침해도 보던 탭으로
    const savedTab = id => { if (!tabBoot) return ''; tabBoot = false; try { const [pid, t] = (sessionStorage.getItem(TAB_KEY) || '').split('|'); return pid === id && tabs.some(x => x.dataset.tab === t) ? t : ''; } catch { return ''; } };
    function setTab(name) {
      try { if (currentId) sessionStorage.setItem(TAB_KEY, currentId + '|' + name); } catch {}
      if (name !== 'work') canvasOff();
      tabs.forEach(t => { const on = t.dataset.tab === name; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
      ['work', 'code', 'history', 'info'].forEach(k => { $('panel-' + k).hidden = k !== name; });
      if (name === 'code') { codeRender(); codeCopyFx(0, true); assistShow(); }   // 탭이 보일 때 복사 버튼 너비를 다시 잼
      if (name === 'history') renderHistory();
    }
    let resumeCanvas = null;                               // 캔버스를 보다가 다른 탭에 다녀오면 다시 캔버스로 (같은 프로젝트일 때)
    const goTab = name => {
      if (name !== 'work' && workArea.classList.contains('canvas')) resumeCanvas = currentId;
      setTab(name);
      if (name === 'work') { const back = resumeCanvas === currentId; resumeCanvas = null; if (back) canvasResume(); }
    };
    tabs.forEach(t => t.addEventListener('click', () => goTab(t.dataset.tab)));
    $('pjTabs').addEventListener('keydown', e => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const i = tabs.indexOf(document.activeElement); if (i < 0) return;
      const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
      n.focus(); goTab(n.dataset.tab);
    });

    /* 사진 기록 */
    let histToken = 0;
    function updateStats() {
      const p = getProject(currentId); if (!p) return;
      $('pjStats').textContent = `사진 ${lastCount}장 · 생성 ${fmtDate(p.createdAt)} · 마지막 수정 ${fmtDT(p.updatedAt || p.createdAt)}`;
    }
    function renderHistory() {
      if (!currentId) return Promise.resolve();
      const my = ++histToken, grid2 = $('photoGrid');
      return photosOf(currentId).then(list => {
        if (my !== histToken) return;
        list.sort((a, b) => b.createdAt - a.createdAt);   // 최신 사진이 위
        lastCount = list.length; $('histCount').textContent = list.length; updateStats();
        grid2.textContent = '';
        $('histEmpty').textContent = '아직 올린 사진이 없어요. 작업 탭에서 브레드보드 사진을 올려 보세요.';
        $('histEmpty').hidden = list.length > 0;
        list.forEach(rec => {
          const li = document.createElement('li'); li.className = 'photo-item';
          const card = document.createElement('button'); card.type = 'button';
          card.className = 'photo-card' + (currentRec && currentRec.id === rec.id ? ' current' : '');
          const img = new Image(); img.alt = ''; img.src = rec.thumb || '';
          const info = document.createElement('div'); info.className = 'pi';
          const nm = document.createElement('b'); nm.textContent = rec.name;
          const meta = document.createElement('small'); meta.textContent = `구멍 ${rec.holes}개 · ${fmtDT(rec.createdAt)}`;
          info.append(nm, meta); card.append(img, info);
          card.addEventListener('click', () => openPhoto(rec.id));
          const del = document.createElement('button'); del.type = 'button'; del.className = 'photo-del'; del.textContent = '×'; del.setAttribute('aria-label', rec.name + ' 삭제');
          del.addEventListener('click', () => removePhoto(rec));
          li.append(card, del); grid2.append(li);
        });
      }).catch(() => {
        if (my !== histToken) return;
        grid2.textContent = ''; $('histEmpty').hidden = false;
        $('histEmpty').textContent = '이 브라우저에서는 사진 기록을 저장하거나 불러올 수 없어요.';
      });
    }
    function openPhoto(id, keepTab) {
      if (!keepTab) { resumeCanvas = null; setTab('work'); }
      if (currentRec && currentRec.id === id) return;       // 이미 열려 있는 사진
      flushState();
      const pid = currentId;
      dbDo('readonly', st => st.get(id)).then(rec => {
        if (!rec || currentId !== pid || (keepTab && !workEmpty.classList.contains('restoring'))) { workEmpty.classList.remove('restoring'); return; }
        handle(new File([rec.blob], rec.name, { type: rec.type }), { photoId: rec.id, rec, state: { roles: rec.roles, manual: rec.manual } });   // 분석이 끝나 화면이 바뀔 때 currentRec 도 함께 바뀜 (onPhotoStart)
      }).catch(() => { workEmpty.classList.remove('restoring'); });
    }
    function restoreLast(p) {                               // 새로고침하거나 프로젝트를 다시 열면 마지막에 보던 사진(없으면 가장 최근 사진)을 다시 엶
      workEmpty.classList.add('restoring');
      const stop = () => workEmpty.classList.remove('restoring');
      photosOf(p.id).then(list => {
        if (currentId !== p.id) return;
        if (!list.length || currentRec) { stop(); return; }
        const last = list.find(r => r.id === p.lastPhoto) || list.sort((a, b) => b.createdAt - a.createdAt)[0];
        openPhoto(last.id, true);
      }).catch(stop);
    }
    const noteLast = id => { const p = getProject(currentId); if (p && p.lastPhoto !== id) { p.lastPhoto = id; save(); } };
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
      if (!src || currentId !== pid || !items.has(id)) return false;
      Object.assign(rec, change);
      const keep = [circuitIssues, detailText], cur = currentRec; let out = null;
      currentRec = null;                                   // 잠깐 다른 사진을 계산하는 동안 지금 사진 기록을 고치지 않게
      try {
        out = withPhoto(src, rec, () => {
          const [img, dots] = shootHoles(), list = collectIssues().map(i => ({ lv: i.lv, text: i.text, long: i.long }));
          circuitIssues = list; detailText = list.map(i => (i.lv === 'err' ? '⚠ ' : '△ ') + i.long).join(' '); renderCircuit();
          const pn = stripIds(livePanel.cloneNode(true)); pn.querySelectorAll('.cvscale').forEach(n => n.remove());
          return { img, dots, w: cv.width, h: cv.height, panel: pn.innerHTML, sum: circuitSum(), list: list.map(i => ({ lv: i.lv, text: i.text })), need: wires.some(wv => wv.kind === 'external' && !wv.role) };
        }, m);
      } finally { [circuitIssues, detailText] = keep; currentRec = cur; renderCircuit(); }
      if (!out || !out.img) return false;
      const { need, ...snap } = out;
      snap.res = resultHtml(items.get(id).main.querySelector('.result'), snap.list, need);
      const now = await dbDo('readonly', st => st.get(id)).catch(() => null);   // 기다리는 사이 바뀐 다른 내용(틀린 점 등)은 그대로 둠
      if (!now) return false;
      Object.assign(now, change, { snap, sum: snap.sum, holes: snap.sum ? snap.sum.h : now.holes });
      await saveRec(now); renderRevs(); renderHistory(); touch();
      if (th) await th.finish(snap.res, snap.list);
      return true;
    }
    markReanalyzed = () => { if (!currentRec) return; onStateChanged(); renderHistory(); };
    /* 인식이 틀렸어요: 적은 내용을 그 사진 기록에 저장 (rec.reports = [{ text, at }]) */
    const editRec = async (id, fn) => {                    // 지금 사진은 화면이 들고 있는 기록을 고쳐야 나중 저장에 덮이지 않음
      const rec = currentRec && currentRec.id === id ? currentRec : await dbDo('readonly', st => st.get(id));
      if (!rec) throw new Error('기록 없음');
      fn(rec); await dbDo('readwrite', st => st.put(rec));
    };
    addReport = (id, text) => editRec(id, rec => { rec.reports = [...(rec.reports || []), { text, at: Date.now() }]; });
    dropReport = (id, at) => editRec(id, rec => { rec.reports = (rec.reports || []).filter(x => x.at !== at); });
    getReports = async id => { const rec = currentRec && currentRec.id === id ? currentRec : await dbDo('readonly', st => st.get(id)); return (rec && rec.reports) || []; };
    /* 메모 저장: rec.notes = [{ id, at, c(선 색), x, y(사진에 대한 비율 0~1), hole: [x, y] | 없음, steps: [{ k, t, at, rid }], ok, fix: { rid, x, y } }] */
    noteStore = {
      save: (id, notes) => editRec(id, rec => { rec.notes = notes; }).then(touch),
      past: () => (currentId ? photosOf(currentId) : Promise.resolve([])).then(l => l.flatMap(r => (r.notes || []).flatMap(n => n.steps || []))),
    };
    function resultHtml(box, list, need) {                  // 말풍선을 새 판단으로 바꾼 모습 (문제 있음 / 핀 선택 안내 / 이상 없음)
      const c = box.cloneNode(true), rb = c.querySelector('.rb'); c.querySelectorAll('.rlist').forEach(n => n.remove()); if (!rb) return c.innerHTML;
      const f = list[0], text = f ? f.text : need ? '바깥에서 오는 점퍼선의 연결 핀을 선택해 주세요' : '', a = rb.querySelector('.rans'), n = list.length - 1;
      rb.classList.remove('danger', 'amber', 'ok', 'guide', 'expandable'); rb.classList.add(f ? (f.lv === 'err' ? 'danger' : 'amber') : need ? 'guide' : 'ok');
      rb.title = ''; rb.setAttribute('aria-label', text || '분석 완료'); rb.style.opacity = '1'; rb.style.transform = '';
      rb.querySelectorAll('.rgoo i').forEach(d => { d.style.transform = 'scale(0)'; });
      const rc = rb.querySelector('.rcount'); rc.textContent = n > 0 ? '+' + n : ''; rc.style.opacity = n > 0 ? '1' : '0';
      a.textContent = text; a.style.transform = ''; a.style.opacity = text ? '1' : '0'; a.style.whiteSpace = 'nowrap'; a.style.width = 'max-content';
      c.style.visibility = 'hidden'; c.style.position = 'absolute'; c.style.width = box.clientWidth + 'px'; box.after(c);   // 글자 크기를 재려고 잠깐 붙임
      const chip = n > 0 ? 40 : 0, max = Math.max(160, Math.min(box.clientWidth, 560) - 32 - chip); let w = a.offsetWidth + 1;
      if (w > max) { w = max; a.style.whiteSpace = 'normal'; }
      a.style.width = w + 'px'; const h = a.offsetHeight; c.remove();
      rb.style.width = (text ? w + 32 + chip : 44) + 'px'; rb.style.height = (text ? h + 22 : 44) + 'px'; rb.style.borderRadius = '22px';
      return c.innerHTML;
    }
    async function removePhoto(rec) {
      const ok = await ask({ title: '이 사진을 삭제할까요?', desc: '이 사진의 분석 결과와 선택 내용도 함께 삭제되고 되돌릴 수 없어요.', ok: '길게 눌러 삭제', danger: true, hold: true });
      if (!ok) return;
      if (currentRec && currentRec.id === rec.id) { clearTimeout(stateTimer); stateTimer = 0; clearTimeout(snapT); }   // 아직 저장 대기 중인 내용이 지운 기록을 되살리지 않게
      try { await dropRecs([rec.id]); } catch { return; }
      if (currentRec && currentRec.id === rec.id) { currentRec = null; resetWork(); } else renderRevs();
      touch(); renderHistory();
    }
    async function dropRecs(ids) {                          // 기록 지우기. 지운 사진의 다음 사진은 남아 있는 가장 가까운 앞 사진에 이어 붙임 (원본 → 1 → 2 에서 1을 지우면 원본 → 2)
      const list = await photosOf(currentId), byId = new Map(list.map(r => [r.id, r])), gone = new Set(ids.filter(id => byId.has(id))), dirty = new Set();
      list.forEach(r => {
        if (gone.has(r.id) || !r.parentId || !gone.has(r.parentId)) return;
        let p = r.parentId; while (p && gone.has(p)) p = (byId.get(p) || {}).parentId;
        const t = currentRec && currentRec.id === r.id ? currentRec : r;   // 지금 열려 있는 사진은 화면이 들고 있는 기록을 고쳐서 저장
        if (p) t.parentId = p; else delete t.parentId;
        dirty.add(t);
      });
      await dbDo('readwrite', st => { dirty.forEach(t => st.put(t)); gone.forEach(id => st.delete(id)); });
      return gone;
    }

    /* 수정본: 원본 → 수정본 1 → 수정본 2 … 를 위에서 아래로 쌓아 보여줌. 지금 사진만 실시간 분석, 나머지는 저장된 모습(스냅샷) */
    const rvAdd = $('rvAdd'), tplMain = $('snapMain'), tplPanel = $('snapCircuit'), liveMain = document.querySelector('.work-main:not(.snap)'), livePanel = $('circuit');
    let revToken = 0, snapT = 0, lastChainKey = '';
    const items = new Map();                                // rec.id → { main, panel, img } (스냅샷 한 장의 화면 요소)
    const narrowMQ = matchMedia('(max-width: 980px)');
    const sgn = (n, l) => n ? `${l} ${n > 0 ? '+' : '−'}${Math.abs(n)}` : '';
    const diffText = (a, b) => { if (!a || !b) return ''; const t = [sgn(b.h - a.h, '구멍'), sgn(b.w - a.w, '점퍼선'), sgn(b.v5 - a.v5, '5V'), sgn(b.g - a.g, 'GND'), sgn(b.r - a.r, '저항'), a.l == null || b.l == null ? '' : sgn(b.l - a.l, 'LED')].filter(Boolean); return t.length ? t.join(' · ') : '변화 없음'; };
    const stripIds = el => { el.removeAttribute('id'); el.querySelectorAll('[id]').forEach(n => n.removeAttribute('id')); return el; };
    function shootHoles() {                                 // [점 없는 그림, 점 있는 그림]. 끝나면 지금 설정대로 다시 그림
      const box = $('showHoles'), was = box.checked;
      const shot = v => { box.checked = v; render(); try { return cv.toDataURL('image/jpeg', .85); } catch { return ''; } };
      const r = [shot(false), shot(true)]; box.checked = was; render(); return r;
    }
    const oldSnaps = new Map();                             // 예전 방식(점이 사진에 합쳐진 그림 한 장) 기록을 다시 만든 결과. 같은 사진을 두 번 분석하지 않음
    function upgradeSnap(rec) {
      const old = rec.snap.img, key = rec.id + '|' + old.length;
      if (!oldSnaps.has(key)) oldSnaps.set(key, (async () => {
        const url = URL.createObjectURL(rec.blob), src = await loadImg(url); URL.revokeObjectURL(url);
        const m = src && await preAnalyze(src), two = src && withPhoto(src, rec, shootHoles, m); if (!two || !two[0] || !two[1]) return null;
        dbDo('readonly', st => st.get(rec.id)).then(now => { if (now && now.snap && !now.snap.dots && now.snap.img === old) { [now.snap.img, now.snap.dots] = two; return saveRec(now); } }).catch(() => {});
        return two;
      })().catch(() => null));
      return oldSnaps.get(key).then(two => { if (two) [rec.snap.img, rec.snap.dots] = two; });
    }
    function paintSnap(it) {                                // 저장된 사진도 '인식된 구멍 표시' 설정대로 그림
      const c = it.main.querySelector('canvas'), im = ($('showHoles').checked && it.imDots) || it.im;
      if (im) c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    }
    $('showHoles').addEventListener('change', () => items.forEach(paintSnap));
    function captureSnap() {                                // 지금 화면(사진 + 판단 말풍선 + 회로 정보)을 그대로 얼려 저장
      if (!imgData || !cv.width) return null;
      const [img, dots] = shootHoles();                     // 구멍 점이 없는 그림과 있는 그림을 둘 다 저장 → 나중에도 '인식된 구멍 표시'로 켜고 끌 수 있음
      const res = stripIds($('result').cloneNode(true)); res.querySelectorAll('.rlist').forEach(n => n.remove());
      const pn = stripIds($('circuit').cloneNode(true)); pn.querySelectorAll('.cvscale').forEach(n => n.remove());
      return img ? { img, dots, w: cv.width, h: cv.height, res: res.innerHTML, panel: pn.innerHTML, sum: cells.length ? circuitSum() : null, list: circuitIssues.map(i => ({ lv: i.lv, text: i.text })) } : null;
    }
    const saveRec = rec => dbDo('readwrite', st => st.put(rec)).catch(() => {});
    function scheduleSnap() {                               // 수정본 관계가 있는 사진은 분석이 끝난 모습을 자동 저장
      const rec = currentRec; if (!rec || !(rec.parentId || rec.snap)) return;
      clearTimeout(snapT);
      snapT = setTimeout(() => { if (rec !== currentRec) return; const d = captureSnap(); if (d) { rec.snap = d; saveRec(rec); } }, 2600);
    }
    const loadImg = src => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
    const mergeOld = (html, found) => {                      // 예전 기록: 저장돼 있던 첫 메시지 + 다시 분석해 찾은 것. 못 찾은 개수는 안내 줄로 알려줌
      const d = document.createElement('div'); d.innerHTML = html;
      const rb = d.querySelector('.rb'), a = d.querySelector('.rans'), text = a ? a.textContent : '';
      if (!rb || !text || !(rb.classList.contains('danger') || rb.classList.contains('amber'))) return [];
      const stored = parseInt(((d.querySelector('.rcount') || {}).textContent || '').replace('+', ''), 10) || 0;
      const list = [{ lv: rb.classList.contains('danger') ? 'err' : 'amb', text }, ...found.filter(i => i.text !== text)];
      if (list.length - 1 < stored) list.push({ lv: 'amb', text: `예전에 저장된 기록이라 나머지 ${stored - (list.length - 1)}개는 내용을 불러올 수 없어요` });
      return list;
    };
    const oldFills = new Map();                             // 예전에 저장된 수정본(LED 유무·문제 목록이 없음): 사진을 한 번 다시 분석해 채워 둠
    function fillOld(rec) {
      const sum = sumOf(rec, null), needL = !!(sum && sum.l == null), needList = !!(rec.snap && !rec.snap.list);
      if (!rec.blob || !(needL || needList)) return null;
      if (!oldFills.has(rec.id)) oldFills.set(rec.id, (async () => {
        const url = URL.createObjectURL(rec.blob), src = await loadImg(url); URL.revokeObjectURL(url);
        const m = src && await preAnalyze(src), out = src ? withPhoto(src, rec, () => ({ l: led ? 1 : 0, list: collectIssues().map(i => ({ lv: i.lv, text: i.text })) }), m) : null; if (!out) return null;
        if (needList) out.list = mergeOld(rec.snap.res, out.list);
        dbDo('readonly', st => st.get(rec.id)).then(now => {
          if (!now) return; let ch = false; const t = sumOf(now, null);
          if (t && t.l == null) { t.l = out.l; ch = true; }
          if (now.snap && !now.snap.list) { now.snap.list = out.list; ch = true; }
          if (ch) return saveRec(now);
        }).catch(() => {});
        return out;
      })().catch(() => null));
      return oldFills.get(rec.id).then(out => { if (!out) return; if (sum && sum.l == null) sum.l = out.l; if (rec.snap && !rec.snap.list) rec.snap.list = out.list; });
    }
    /* 수정 전 사진 카드의 말풍선: 지금 사진과 똑같이 '+N'을 누르면 문제 목록이 아래로 펼쳐지고, 다시 누르거나 다른 곳을 누르면 닫힘 */
    const snapLists = new Set();
    document.addEventListener('pointerdown', e => snapLists.forEach(a => { if (!a.box.contains(e.target)) a.close(); }));
    function wireSnapList(box, list) {
      const rb = box && box.querySelector('.rb'); if (!rb) return;
      box.querySelectorAll('.rlist').forEach(n => n.remove());
      const rc = rb.querySelector('.rcount'), n = list ? list.length - 1 : 0;
      if (n < 1) { rb.classList.remove('expandable'); rb.removeAttribute('tabindex'); rb.removeAttribute('aria-expanded'); if (rb.getAttribute('role') === 'button') rb.setAttribute('role', 'status'); if (list && rc) rc.textContent = ''; return; }
      if (rc) rc.textContent = '+' + n;
      const wrap = document.createElement('div'); wrap.className = 'rlist'; wrap.innerHTML = '<div><ul aria-label="오류 목록"></ul></div>'; box.append(wrap);
      const ul = wrap.querySelector('ul'), api = { box }; let open = false, t = 0;
      api.close = () => { if (!open) return; open = false; wrap.classList.remove('open'); rb.setAttribute('aria-expanded', 'false'); clearTimeout(t); t = setTimeout(() => { if (!open) ul.textContent = ''; }, 540); snapLists.delete(api); };
      const show = () => {
        if (open) return; open = true; clearTimeout(t); ul.textContent = '';
        list.forEach((it, i) => { const li = document.createElement('li'); li.className = it.lv; li.style.setProperty('--i', i); li.textContent = it.text; ul.append(li); });
        rb.setAttribute('aria-expanded', 'true'); requestAnimationFrame(() => wrap.classList.add('open')); snapLists.add(api);
      };
      rb.classList.add('expandable'); rb.setAttribute('role', 'button'); rb.tabIndex = 0; rb.setAttribute('aria-expanded', 'false');
      rb.onclick = () => (open ? api.close() : show());
      rb.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open ? api.close() : show(); } };
    }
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
    /* 자세히 보기: 아래 카드가 튀지 않게 부드럽게 펼치고 접음 */
    const foldAnims = new WeakMap();
    workGrid.addEventListener('click', e => {
      const sm = e.target.closest('summary'), d = sm && sm.closest('.circuit details'); if (!d || reduceMotion) return;
      e.preventDefault();
      const prev = foldAnims.get(d), opening = prev ? !prev.opening : !d.open, h0 = d.offsetHeight;
      if (prev) prev.a.cancel();
      d.open = false; const shut = d.offsetHeight; d.open = true; const full = d.offsetHeight;
      d.style.overflow = 'hidden';
      const a = d.animate([{ height: h0 + 'px' }, { height: (opening ? full : shut) + 'px' }], { duration: 440, easing: 'cubic-bezier(.45,.05,.3,1)' });
      foldAnims.set(d, { a, opening });
      a.onfinish = () => { d.open = opening; d.style.overflow = ''; foldAnims.delete(d); };
    });
    let tailRaf = 0; const tailsSoon = () => { cancelAnimationFrame(tailRaf); tailRaf = requestAnimationFrame(drawTails); };
    const tailRO = new ResizeObserver(tailsSoon);   // 카드가 커지거나(자세히 보기) 사진이 바뀌어도 다시 그림
    tailRO.observe(workGrid); addEventListener('resize', tailsSoon);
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
      if (before && fresh.length && !reduceMotion) {        // 지금 사진이 자기 자리에서 아래로 밀려 내려가는 모습
        [[liveMain, before[0]], [livePanel, before[1]]].forEach(([e, t0]) => { const dy = t0 - e.getBoundingClientRect().top; if (Math.abs(dy) > 1) e.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 650, easing: 'cubic-bezier(.2,.85,.25,1)' }); });
        setTimeout(() => liveMain.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60);
      }
    }
    function renderRevs() {
      const my = ++revToken, cur = currentRec;
      if (!currentId || !cur) { rvAdd.classList.remove('on'); return setChain([], null, my); }
      return photosOf(currentId).then(list => {
        if (my !== revToken || currentRec !== cur) return;
        const byId = new Map(list.map(r => [r.id, r])), seen = new Set([cur.id]), up = [], down = [];
        for (let p = byId.get(cur.parentId); p && p.snap && !seen.has(p.id); p = byId.get(p.parentId)) { seen.add(p.id); up.unshift(p); }   // 원본까지 거슬러 올라감
        for (let c = cur; ;) {                                // 아래로: 가장 최근 수정본을 차례로 따라감 (갈래가 있으면 최신 갈래)
          const n = list.filter(r => r.parentId === c.id && r.snap && !seen.has(r.id)).sort((a, b) => b.createdAt - a.createdAt)[0];
          if (!n) break; seen.add(n.id); down.push(n); c = n;
        }
        rvAdd.classList.toggle('on', !down.length);           // 맨 아래(가장 최근) 사진일 때만 '+ 수정본'
        return setChain([...up, cur, ...down], cur, my);
      }).catch(() => {});
    }
    onWorkReset = () => { flushState(); currentRec = null; renderRevs(); };
    liveRec = () => currentRec;                           // 길게 누르기 팝업이 '지금 사진'의 기록을 알 수 있게
    onCircuitSum = s => {
      const rec = currentRec; if (!rec || (rec.sum && JSON.stringify(rec.sum) === JSON.stringify(s))) return;
      rec.sum = s; onStateChanged(); renderRevs(); scheduleSnap();
    };

    async function addRevision(file) {
      const par = currentRec; if (!file || !par || !currentId) return;
      if (!(file.type.startsWith('image/') || /\.(jpe?g|jfif|png|webp|gif|bmp)$/i.test(file.name))) { notify('이미지 파일을 올려주세요.'); return; }
      const d = captureSnap(); if (!d) return;
      par.snap = d; par.sum = d.sum || par.sum; await saveRec(par);   // 지금 사진을 먼저 얼려 두고
      handle(file, { parent: par.id, seq: stateSeq });                                // 수정본을 같은 방식으로 새로 분석
    }
    const revBtn = rvAdd.querySelector('.rev-add'), revFile = $('revFile');
    /* '+ 수정본' 을 누르면 [사진 찍기 · 업로드] 팝업 (makeShootPop) */
    const revMenu = makeShootPop(revBtn, () => { revFile.value = ''; revFile.click(); }, '수정본 추가', async () => {
      const lab = revBtn.querySelector('span'), t0 = lab.textContent; lab.textContent = '촬영 대기 중…'; revBtn.disabled = true; revBtn.setAttribute('aria-busy', 'true');
      const f = await piShoot(); lab.textContent = t0; revBtn.disabled = false; revBtn.removeAttribute('aria-busy'); if (f) addRevision(f);
    });
    revBtn.addEventListener('click', e => revMenu.toggle(e.detail === 0));
    new MutationObserver(() => { if (!rvAdd.classList.contains('on')) revMenu.close(); }).observe(rvAdd, { attributes: true, attributeFilter: ['class'] });
    revFile.addEventListener('change', () => addRevision(revFile.files[0]));
    revBtn.addEventListener('dragover', e => { e.preventDefault(); revBtn.classList.add('over'); });
    revBtn.addEventListener('dragleave', () => revBtn.classList.remove('over'));
    revBtn.addEventListener('drop', e => { e.preventDefault(); revBtn.classList.remove('over'); addRevision(e.dataTransfer && e.dataTransfer.files[0]); });

    // 사진을 올리면 기록에 저장, 기록에서 다시 연 사진은 새로 저장하지 않음
    onPhotoLoaded = (file, opts, thumb) => {
      if (!currentId) return;
      if (opts && opts.photoId) { noteLast(opts.photoId); renderHistory(); renderRevs(); return; }
      if (opts && opts.parent) opts = { parent: opts.parent };
      const rec = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), projectId: currentId, name: file.name || 'photo', type: file.type, blob: file, thumb, holes: +num.textContent || 0, roles: [], manual: [], createdAt: Date.now(), sum: cells.length ? circuitSum() : null };
      if (opts && opts.parent) rec.parentId = opts.parent;
      currentRec = rec; noteLast(rec.id); renderRevs();
      if (rec.parentId) scheduleSnap();                    // 수정본은 분석 결과가 그대로여도 모습을 저장해 둬야 다른 사진에서 열었을 때 줄에 보임
      dbDo('readwrite', st => st.put(rec)).then(() => { touch(); renderHistory(); }).catch(() => { currentRec = null; });
    };
    onStateChanged = () => {
      const rec = currentRec; if (!rec) return;
      stateSeq++; clearTimeout(stateTimer);
      scheduleSnap();
      stateTimer = setTimeout(() => {
        stateTimer = 0;
        rec.roles = [...roles]; rec.manual = manual.map(m => m.slice()); rec.holes = +num.textContent || rec.holes;
        dbDo('readwrite', st => st.put(rec)).then(touch).catch(() => {});
      }, 500);
    };
    uploadHere = () => {
      const p = parseHash().page === 'project' && getProject(parseHash().id);
      if (!p) return false;
      setTab('work'); fileIn.value = ''; fileIn.click(); return true;
    };

    /* 최근 작업: 모든 프로젝트의 최근 사진. 누르면 그 프로젝트에서 그 사진을 엶 */
    const allPhotos = () => dbDo('readonly', st => st.getAll());
    let recentToken = 0;
    renderRecent = () => {
      const my = ++recentToken;
      allPhotos().then(list => {
        if (my !== recentToken) return;
        const g = $('recentGrid'); g.textContent = '';
        list = list.filter(r => getProject(r.projectId)).sort((a, b) => b.createdAt - a.createdAt).slice(0, 24);
        $('recentEmpty').hidden = list.length > 0;
        list.forEach(r => {
          const li = document.createElement('li'), c = document.createElement('button'), img = new Image(), info = document.createElement('div'), nm = document.createElement('b'), meta = document.createElement('small');
          li.className = 'photo-item'; c.type = 'button'; c.className = 'photo-card'; img.alt = ''; img.src = r.thumb || ''; info.className = 'pi';
          nm.textContent = getProject(r.projectId).name; meta.textContent = `${r.name} · ${fmtDT(r.createdAt)}`; info.append(nm, meta); c.append(img, info);
          c.addEventListener('click', () => { const p = getProject(r.projectId); if (!p) return; const same = currentId === p.id; p.lastPhoto = r.id; save(); location.hash = '#/project/' + p.id; if (same) openPhoto(r.id); });
          li.append(c); g.append(li);
        });
      }).catch(() => { $('recentEmpty').hidden = false; });
    };
    /* 설정 */
    renderSettings = () => {
      document.querySelectorAll('[data-view]').forEach(c => { c.checked = $(c.dataset.view).checked; });
      const u = piUrl(localStorage.getItem(PI_KEY) || ''); $('setPi').textContent = u ? new URL(u).host + ' 에 연결하도록 저장됨' : '아직 연결하지 않았어요';
      $('setPiBtn').textContent = u ? '바꾸기' : '설정';
      allPhotos().then(l => { const b = l.reduce((n, r) => n + ((r.blob && r.blob.size) || 0) + (r.snap ? (r.snap.img || '').length + (r.snap.dots || '').length : 0), 0); $('setStore').textContent = `${l.length}장 · 약 ${(b / 1e6).toFixed(1)} MB`; }).catch(() => {});
    };
    document.querySelectorAll('[data-view]').forEach(c => c.addEventListener('change', () => { const t = $(c.dataset.view); t.checked = c.checked; t.dispatchEvent(new Event('change')); }));
    $('setPiBtn').addEventListener('click', async () => { await piSetup(); renderSettings(); });

    /* 라즈베리파이 카메라: 파이의 작은 서버(ohmic_cam.py)에서 사진 한 장을 받아 파일로 만듦. 주소(토큰 포함)는 한 번 입력하면 이 브라우저에 저장 */
    const PI_KEY = 'ohmic.pi';
    const piUrl = raw => {                                 // 'http://주소:5000/capture?t=토큰' 모양으로 정리. 모자라면 null
      try {
        const u = new URL(/^https?:\/\//i.test(raw) ? raw : 'http://' + raw);
        if (u.pathname === '/' || u.pathname === '') u.pathname = '/capture';
        return u.searchParams.get('t') ? u.toString() : null;
      } catch { return null; }
    };
    async function piSetup(first) {                        // 주소 입력 창. 올바른 주소를 저장해 돌려줌 (취소하면 null)
      let note = '';
      for (;;) {
        const v = await ask({ title: '라즈베리파이 카메라 연결', desc: (note ? note + ' ' : '') + '파이 서버가 알려준 사진 주소를 붙여넣으세요. 예: http://10.150.1.155:5000/capture?t=토큰', value: first || localStorage.getItem(PI_KEY) || '', ok: '저장하고 찍기', placeholder: 'http://파이주소:5000/capture?t=토큰', max: 300, label: '라즈베리파이 사진 주소' });
        if (v === null) return null;
        const u = piUrl(v); if (u) { try { localStorage.setItem(PI_KEY, u); } catch {} return u; }
        note = '주소 끝에 ?t=토큰 이 있어야 해요.'; first = v;
      }
    }
    const piBar = document.createElement('div');           // 파이 화면에서 찍기를 기다리는 동안 아래에 뜨는 안내
    piBar.className = 'pi-bar'; piBar.hidden = true; piBar.setAttribute('role', 'status');
    piBar.innerHTML = '<i aria-hidden="true"></i><span></span><button type="button">취소</button>'; document.body.append(piBar);
    const piFetch = async (u, ms, outer) => {              // 시간 제한이 있는 요청
      const ac = new AbortController(), timer = setTimeout(() => ac.abort(), ms), stop = () => ac.abort();
      if (outer) { if (outer.aborted) ac.abort(); outer.addEventListener('abort', stop); }
      try { const r = await fetch(u, { cache: 'no-store', signal: ac.signal }); return r.ok ? { r, body: await r.blob() } : { r }; }
      finally { clearTimeout(timer); if (outer) outer.removeEventListener('abort', stop); }
    };
    const piFail = why => Object.assign(new Error(why), { why });
    async function piRun(url) {                            // 촬영 대기 → 파이 화면의 촬영 버튼 → 사진 받기. 취소하면 null
      const base = new URL(url), api = (path, q = {}) => { const u = new URL(path, base.origin); u.searchParams.set('t', base.searchParams.get('t')); for (const k in q) u.searchParams.set(k, q[k]); return u.toString(); };
      const get = async (path, q, ms, sig) => {
        const { r, body } = await piFetch(api(path, q), ms, sig);
        if (r.status === 403) throw piFail('토큰이 맞지 않아요. 파이에서 cat ~/.ohmic_token 으로 확인해 보세요.');
        if (r.status === 404 && path === '/arm') throw piFail('파이의 서버가 예전 버전이에요. 새 ohmic_cam.py 로 바꿔 주세요.');
        if (!r.ok) throw piFail(`파이가 오류를 돌려줬어요 (${r.status}).`);
        return body;
      };
      const json = async (...a) => JSON.parse(await (await get(...a)).text());
      const { sid } = await json('/arm', {}, 8000);
      const stop = new AbortController(); let user = false;
      piBar.querySelector('span').textContent = '라즈베리파이 화면에서 촬영 버튼을 눌러 주세요'; piBar.hidden = false;
      piBar.querySelector('button').onclick = () => { user = true; stop.abort(); };
      const drop = () => fetch(api('/cancel', { sid }), { cache: 'no-store' }).catch(() => {});
      addEventListener('pagehide', drop);
      let done = false;
      try {
        for (;;) {
          const w = await json('/wait', { sid }, 30000, stop.signal);
          if (w.state === 'armed' || w.state === 'shooting') continue;
          if (w.state !== 'shot') { done = true; return null; }   // 파이 화면에서 취소했거나, 5분이 지났거나, 다른 창이 새로 찍기 시작함
          done = true; piBar.querySelector('span').textContent = '사진을 받는 중…';
          const blob = await get('/photo', { sid }, 20000, stop.signal);
          if (!/^image\//.test(blob.type) || blob.size < 2000) throw piFail('파이에서 사진이 아닌 응답이 왔어요.');
          const d = new Date(), z = n => String(n).padStart(2, '0');
          return new File([blob], `pi_${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}.jpg`, { type: blob.type });
        }
      } catch (e) { if (user) return null; throw e; }
      finally { piBar.hidden = true; removeEventListener('pagehide', drop); if (!done) drop(); }
    }
    let piBusy = false;
    piShoot = async () => {
      if (piBusy) return null; piBusy = true;
      const pid = currentId;
      try {
        let url = piUrl(localStorage.getItem(PI_KEY) || ''); if (!url && !(url = await piSetup())) return null;
        for (;;) {
          let why = '';
          try { const f = await piRun(url); return currentId === pid ? f : null; }   // 기다리는 사이 다른 프로젝트로 옮겼으면 넣지 않음
          catch (e) {
            why = e && e.why ? e.why : e && e.name === 'AbortError' ? '파이가 제때 응답하지 않아요. 파이 서버가 멈췄을 수 있어요 (파이에서 서버를 다시 켜 보세요).'
              : location.protocol === 'https:' && url.startsWith('http:') ? 'https 페이지에서는 http 파이에 연결할 수 없어요 (브라우저가 막아요).' : '파이에 연결할 수 없어요. 파이가 켜져 있는지, 같은 네트워크인지, 서버가 실행 중인지 확인하세요.';
          }
          const again = await ask({ title: '사진을 가져오지 못했어요', desc: why, ok: '주소 다시 설정' });
          if (!again || !(url = await piSetup(url))) return null;
        }
      } finally { piBusy = false; }
    };

    /* 카드 팝업 '삭제': 고른 사진(들)을 지우고 앞뒤 사진을 이어 붙임. 지운 카드는 흐려지며 사라지고 아래 카드들이 부드럽게 올라옴 */
    removeRevs = async ids => {
      const cur = currentRec; if (!currentId || !cur) return;
      ids = [...new Set((ids || []).filter(Boolean))]; if (!ids.length) return;
      const order = chainNow ? chainNow.groups.map(g => g.rid) : [cur.id], liveGone = ids.includes(cur.id);
      const rest = order.filter(id => !ids.includes(id));
      const ok = await ask({
        title: ids.length > 1 ? `선택한 ${ids.length}개 사진을 삭제할까요?` : '이 사진을 삭제할까요?',
        desc: (rest.length && order.length > 1 ? '앞뒤 사진은 순서대로 이어져요. ' : '') + '분석 결과와 선택 내용도 함께 삭제되고 되돌릴 수 없어요.', ok: '길게 눌러 삭제', danger: true, hold: true });
      if (!ok || currentRec !== cur) return;
      const inCv = workArea.classList.contains('canvas'), still = id => !ids.includes(id);
      const fade = ids.filter(id => id !== cur.id).map(id => items.get(id)).filter(Boolean).flatMap(it => [it.main, it.panel]);
      const before = new Map();                              // 남는 카드들의 지금 세로 위치 (사라진 만큼 올라오는 움직임용. 캔버스는 스프링이 알아서 움직임)
      if (!inCv && !reduceMotion && !liveGone && chainNow) chainNow.groups.forEach(g => { if (still(g.rid)) [g.main, g.panel].forEach(e => before.set(e, e.getBoundingClientRect().top)); });
      if (liveGone) { clearTimeout(stateTimer); stateTimer = 0; clearTimeout(snapT); }
      const anims = reduceMotion ? [] : fade.map(e => e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease', fill: 'forwards' }));
      const [res] = await Promise.all([dropRecs(ids).catch(() => null), new Promise(r => setTimeout(r, anims.length ? 210 : 0))]);
      if (!res) { anims.forEach(a => a.cancel()); notify('삭제하지 못했어요.'); return; }
      if (inCv) canvasClose(ids);                            // 캔버스: 아래 카드들이 빈 자리를 메우며 올라옴
      if (liveGone) {                                        // 지금 사진을 지우면 가장 가까운 남은 사진(앞쪽 먼저)을 지금 사진으로 엶. 없으면 빈 작업 화면
        const i = order.indexOf(cur.id), near = [...order.slice(0, i).reverse(), ...order.slice(i + 1)].find(still);
        if (near) { currentRec = null; openPhoto(near); } else { currentRec = null; resetWork(); }
      } else {
        await renderRevs();
        if (before.size && chainNow) chainNow.groups.forEach(g => [g.main, g.panel].forEach(e => {
          const t0 = before.get(e); if (t0 == null) return; const dy = t0 - e.getBoundingClientRect().top;
          if (Math.abs(dy) > 1) e.animate([{ translate: `0 ${dy}px` }, { translate: '0 0' }], { duration: 650, easing: 'cubic-bezier(.2,.85,.25,1)' });
        }));
      }
      touch(); renderHistory();
    };

    /* 정보 탭 */
    let infoTimer = 0;
    const onInfoInput = () => {
      const id = currentId, d = $('pjDesc').value, m = $('pjMemo').value;
      clearTimeout(infoTimer);
      infoTimer = setTimeout(() => { const p = getProject(id); if (!p) return; p.desc = d; p.memo = m; p.updatedAt = Date.now(); save(); if (id === currentId) updateStats(); }, 300);
    };
    $('pjDesc').addEventListener('input', onInfoInput);
    $('pjMemo').addEventListener('input', onInfoInput);

    /* 이름 변경 / 삭제 */
    $('pjRename').addEventListener('click', async () => {
      const p = getProject(currentId); if (!p) return;
      const name = await ask({ title: '프로젝트 이름 변경', value: p.name, ok: '저장', placeholder: '프로젝트 이름' });
      if (!name || name === p.name) return;
      p.name = name; p.updatedAt = Date.now(); save(); renderProjects(); showPage('project');
    });
    $('pjDelete').addEventListener('click', async () => {
      const p = getProject(currentId); if (!p) return;
      const ok = await ask({ title: '프로젝트를 삭제할까요?', desc: `"${p.name}" 프로젝트와 올린 사진 기록이 모두 삭제되고 되돌릴 수 없어요.`, ok: '길게 눌러 삭제', danger: true, hold: true });
      if (!ok) return;
      const id = p.id;
      projects.splice(projects.findIndex(x => x.id === id), 1); save();
      deleteProjectPhotos(id).catch(() => {});
      currentId = null; currentRec = null; resetWork();
      renderProjects(); location.hash = '#/projects';
    });

