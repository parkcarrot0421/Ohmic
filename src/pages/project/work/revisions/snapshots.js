part(() => {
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
    let anVer = null;
    function analysisVer() {                                // 인식 코드 버전: ANALYSIS 구간 글자의 해시. 인식 코드를 고치면 바뀜 → 예전 사진에 저장된 인식이 낡았는지 앎
      if (anVer) return anVer;
      const all = [...document.scripts].map(x => x.textContent).find(x => x.includes('/*ANALYSIS' + '-BEGIN*/')) || '';
      const code = all.slice(all.indexOf('/*ANALYSIS' + '-BEGIN*/'), all.indexOf('/*ANALYSIS' + '-END*/'));
      let h = 5381; for (let i = 0; i < code.length; i++) h = (h * 33 + code.charCodeAt(i)) | 0;
      return (anVer = (h >>> 0).toString(36));
    }
    function captureSnap() {                                // 지금 화면(사진 + 판단 말풍선 + 회로 정보)을 그대로 얼려 저장
      if (!imgData || !cv.width) return null;
      const [img, dots] = shootHoles();                     // 구멍 점이 없는 그림과 있는 그림을 둘 다 저장 → 나중에도 '인식된 구멍 표시'로 켜고 끌 수 있음
      const res = stripIds($('result').cloneNode(true)); res.querySelectorAll('.rlist').forEach(n => n.remove());
      const pn = stripIds($('circuit').cloneNode(true)); pn.querySelectorAll('.cvscale').forEach(n => n.remove());
      return img ? { img, dots, w: cv.width, h: cv.height, res: res.innerHTML, panel: pn.innerHTML, sum: cells.length ? circuitSum() : null, list: circuitIssues.map(i => ({ lv: i.lv, text: i.text })), av: analysisVer() } : null;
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
});
