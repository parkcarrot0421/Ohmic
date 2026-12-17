part(() => {
    /* 내 데이터: 백업 내보내기 · 가져오기 · 계정 삭제. 백업 파일 = { app:'ohmic', v:2, projects, photos, settings } (사진 속 Blob 은 data: 주소로). v1(settings 없음)도 가져옴 */
    const SETKEYS = ['ohmic.theme', 'ohmic.view', 'ohmic.recog', 'ohmic.units', 'ohmic.pi.mode', AI_URL, AI_MODEL];   // 백업에 담고 '기본값으로'에서 지우는 설정. 없는 키 = 기본값
    const toData = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(b); });
    const fromData = s => { const [h, d] = s.split(','), bin = atob(d), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type: (h.match(/data:([^;]*)/) || [])[1] || '' }); };
    async function pack(o) { const r = {}; for (const [k, v] of Object.entries(o)) r[k] = v instanceof Blob ? { __blob: await toData(v) } : v; return r; }
    const unpack = o => { const r = {}; for (const [k, v] of Object.entries(o)) r[k] = v && typeof v === 'object' && typeof v.__blob === 'string' ? fromData(v.__blob) : v; return r; };
    const flushAll = () => { flushCode(); flushState(); const p = getProject(currentId); if (p && (p.desc !== $('pjDesc').value || p.memo !== $('pjMemo').value)) { p.desc = $('pjDesc').value; p.memo = $('pjMemo').value; save(); } };
    const day = () => new Date().toLocaleDateString('sv-SE');

    $('pvExport').addEventListener('click', async e => {
      if (!account) return; const b = e.currentTarget; b.disabled = true;
      try {
        flushAll();
        const ids = new Set(projects.map(p => p.id)), photos = [];
        for (const r of await allPhotos()) if (ids.has(r.projectId)) photos.push(await pack(r));
        const layouts = Object.fromEntries([...ids].map(id => [id, localStorage.getItem('ohmic.v3.layout.' + id)]).filter(([, v]) => v != null));   // 3D에 꽂은 부품·보드 자리
        const file = new Blob([JSON.stringify({ app: 'ohmic', v: 2, at: Date.now(), projects, photos, layouts, settings: Object.fromEntries(SETKEYS.map(k => [k, localStorage.getItem(k)]).filter(([, v]) => v != null)) })], { type: 'application/json' });
        const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = `ohmic-백업-${day()}.json`; document.body.append(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        toast(`프로젝트 ${projects.length}개 · 사진 ${photos.length}장 내보냄`);
      } catch { toast('내보내기 실패'); }
      b.disabled = false;
    });

    $('pvImport').addEventListener('click', () => $('pvFile').click());
    $('pvFile').addEventListener('change', async e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f || !account) return;
      let data; try { data = JSON.parse(await f.text()); } catch { data = null; }
      if (!data || data.app !== 'ohmic' || !Array.isArray(data.projects)) { toast('Ohmic 백업 파일이 아님'); return; }
      try {
        const have = new Set(stored().map(p => p.id)), map = new Map(), fresh = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
        const add = data.projects.filter(p => p && p.id && typeof p.name === 'string').map(p => { const id = have.has(p.id) ? fresh() : p.id; map.set(p.id, id); return { ...p, id, owner: account.uid }; });
        const old = new Set((await allPhotos()).map(r => r.id));
        const recs = (data.photos || []).filter(r => r && r.id && map.has(r.projectId)).map(r => { const x = unpack(r); x.projectId = map.get(r.projectId); if (old.has(x.id)) x.id = fresh(); return x; });
        if (recs.length) await dbDo('readwrite', st => { recs.forEach(r => st.put(r)); });
        for (const [from, to] of map) { const v = data.layouts?.[from]; if (typeof v === 'string') try { localStorage.setItem('ohmic.v3.layout.' + to, v); } catch {} }
        projects.push(...add); save(); renderProjects(); drawStore(); if (pageFromHash() === 'recent') renderRecent();
        toast(`프로젝트 ${add.length}개 · 사진 ${recs.length}장 가져옴`);
        const s = data.settings;               // v2: 백업의 설정이 지금과 다르면 덮어쓸지 물어봄
        const val = k => typeof s[k] === 'string' ? s[k] : null;
        if (s && typeof s === 'object' && SETKEYS.some(k => val(k) !== localStorage.getItem(k))
            && await ask({ title: '설정도 백업대로 변경', desc: '테마·표시 단위·사진 보기·인식·촬영 버튼·AI 서버 주소와 모델을 백업한 때의 값으로 바꾸고 화면을 새로 열기. 가져온 프로젝트는 어느 쪽이든 유지.', ok: '설정 바꾸기' })) {
          SETKEYS.forEach(k => { const v = val(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); });
          location.reload();
        }
      } catch { toast('가져오기 실패'); }
    });

    /* 설정 기본값으로: 이 브라우저의 보기·인식·촬영 버튼·AI 설정만 처음 값으로. 바뀐 값은 화면에도 바로 반영 */
    $('pvReset').addEventListener('click', async () => {
      if (!await ask({ title: '설정 기본값으로', desc: '테마는 시스템, 표시 단위는 a1·220Ω, 사진 보기는 격자선·원본 사진 켜짐, 인식은 매번 확인·밝히기 켜짐, 촬영 버튼은 파이, AI 서버 주소와 모델은 자동.', ok: '기본값으로' })) return;
      const pick = (name, v) => { const r = document.querySelector(`input[name=${name}][value="${v}"]`); if (r && !r.checked) { r.checked = true; r.dispatchEvent(new Event('change')); } };
      pick('setTheme', 'system'); pick('unitHole', 'az'); pick('unitRes', 'ohm'); pick('recogCorners', 'ask'); pick('camMode', 'pi');
      [['gridLines', true], ['showImg', true], ['showHoles', false], ['recogRelight', true]].forEach(([id, v]) => { const el = $(id); if (el && el.checked !== v) { el.checked = v; el.dispatchEvent(new Event('change')); } });
      document.querySelectorAll('[data-view]').forEach(c => { c.checked = $(c.dataset.view).checked; });
      try { SETKEYS.forEach(k => localStorage.removeItem(k)); } catch {}
      $('aiUrl').value = '';
      toast('설정을 기본값으로 돌림');
    });

    $('pvDelete').addEventListener('click', async () => {
      if (!account) return;
      const pw = await ask({ title: '계정 삭제', desc: `${account.id} 계정과 프로젝트 ${projects.length}개 모두 삭제 · 비밀번호 입력.`, value: '', ok: '다음', type: 'password', max: 128, label: '비밀번호' }); if (!pw) return;
      const u = await tryUser(account.id, 'hash', pw);
      if (typeof u === 'number') { toast(`${u}초 뒤 다시 시도`); return; }
      if (!u) { toast('비밀번호 불일치'); return; }
      if (!await ask({ title: '정말 삭제', desc: '지운 계정과 사진은 되돌릴 수 없음.', ok: '계정 삭제', hold: true })) return;
      const mine = [...projects.map(p => p.id), ...stored().filter(p => p.owner === account.uid).map(p => p.id)];
      await Promise.all([...new Set(mine)].map(id => deleteProjectPhotos(id).catch(() => {})));
      try {
        mine.forEach(id => localStorage.removeItem('ohmic.v3.layout.' + id));
        localStorage.setItem('ohmic.projects', JSON.stringify(stored().filter(p => p.owner !== account.uid)));
        setUsers(getUsers().filter(x => x.uid !== account.uid)); localStorage.removeItem(SESSION_KEY);
      } catch {}
      projects.length = 0; location.hash = ''; location.reload();
    });
});
