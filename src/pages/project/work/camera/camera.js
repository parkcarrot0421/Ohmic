part(() => {
    /* 라즈베리파이 카메라: 파이의 작은 서버(pi/ohmic_cam.py)에서 사진 한 장을 받아 파일로 만듦. 주소(토큰 포함)는 이 브라우저에 저장. 연결은 설정 → 카메라 */
    const PI_KEY = 'ohmic.pi', PI_HOST = 'ohmic.pi.host', PI_MODE = 'ohmic.pi.mode', PI_TURN = 'ohmic.pi.turn';
    const piPick = (key, list) => { let v = ''; try { v = localStorage.getItem(key); } catch {} return list.includes(v) ? v : list[0]; };
    const piMode = () => piPick(PI_MODE, ['pi', 'web']), piTurned = () => piPick(PI_TURN, ['180', '0']);   // 촬영 버튼이 있는 곳 / 사진 방향 (기본 180°: 파이 카메라가 사용자 맞은편에서 보드를 봄)
    const piUrl = raw => {                                 // 'http://주소:5000/capture?t=토큰' 모양으로 정리. 모자라면 null
      try {
        const u = new URL(/^https?:\/\//i.test(raw) ? raw : 'http://' + raw);
        if (u.pathname === '/' || u.pathname === '') u.pathname = '/capture';
        return u.searchParams.get('t') ? u.toString() : null;
      } catch { return null; }
    };
    const piLink = () => { try { return piUrl(localStorage.getItem(PI_KEY) || ''); } catch { return null; } };
    const piKeep = u => { try { localStorage.setItem(PI_KEY, u); localStorage.setItem(PI_HOST, new URL(u).host); } catch {} dispatchEvent(new Event('ohmic-pi')); };   // 주소(파이 이름)는 연결을 끊어도 남겨 다음에 바로 찾음
    async function piSetup() {                             // 주소를 직접 넣기. 올바르면 돌려줌 (취소하면 null)
      let note = '', v = '';
      for (;;) {
        v = await ask({ title: '파이 주소', desc: note, value: v, ok: '연결', placeholder: 'http://주소:5000/capture?t=토큰', max: 300, label: '라즈베리파이 주소' });
        if (v === null) return null;
        const u = piUrl(v); if (u) return u;
        note = '끝에 ?t=토큰 필요';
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
    const piFail = (why, code) => Object.assign(new Error(why), { why, code });
    const piApi = (url, path, q = {}) => { const b = new URL(url), u = new URL(path, b.origin); u.searchParams.set('t', b.searchParams.get('t')); for (const k in q) u.searchParams.set(k, q[k]); return u.toString(); };
    async function piGet(url, path, q, ms, sig) {
      const { r, body } = await piFetch(piApi(url, path, q), ms, sig);
      if (r.ok) return body;
      throw piFail(r.status === 403 ? '토큰 불일치 · 다시 연결' : r.status === 404 ? '파이 업데이트 필요' : r.status === 503 ? '카메라 선 확인' : `파이 오류 (${r.status})`, r.status);
    }
    const piWhy = (e, url) => e && e.why ? e.why : e && e.name === 'AbortError' ? '파이 응답 없음'
      : location.protocol === 'https:' && url.startsWith('http:') ? 'https 페이지에서는 파이 연결 불가' : '파이 연결 실패';
    async function piFile(blob) {                          // 받은 사진을 (필요하면 돌려서) 파일로
      if (!/^image\//.test(blob.type) || blob.size < 2000) throw piFail('사진 받기 실패');
      if (piTurned() === '180') {
        const im = await createImageBitmap(blob), c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
        const g = c.getContext('2d'); g.translate(c.width, c.height); g.rotate(Math.PI); g.drawImage(im, 0, 0);
        blob = await new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(piFail('사진 돌리기 실패'))), 'image/jpeg', .95));
      }
      const d = new Date(), z = n => String(n).padStart(2, '0');
      return new File([blob], `pi_${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}.jpg`, { type: blob.type });
    }
    const PI_TURN0 = 'ohmic.pi.turn180';                   // 12-21: 파이 카메라가 사용자 맞은편에서 찍어 사진이 거꾸로 보임 → 한 번 '180°'로 맞춤 (그 뒤 설정에서 고른 값은 그대로 따름)
    try { if (!localStorage.getItem(PI_TURN0)) localStorage.setItem(PI_TURN, '180'); } catch {}
    async function piTurnSync(url) {                       // 사진 방향은 파이에 저장된 값을 따름 → 어느 컴퓨터에서 찍어도 같은 방향. 파이에 값이 없으면 이 브라우저 값을 파이에 올림
      try {
        let done = '1'; try { done = localStorage.getItem(PI_TURN0); } catch {}
        if (!done) { await piGet(url, '/turn', { v: '180' }, 4000); try { localStorage.setItem(PI_TURN, '180'); localStorage.setItem(PI_TURN0, '1'); } catch {} return; }   // 파이 저장값도 180으로 (다른 컴퓨터가 0으로 덮지 않게)
        const v = JSON.parse(await (await piGet(url, '/turn', {}, 4000)).text()).turn;
        if (v === '0' || v === '180') { try { localStorage.setItem(PI_TURN, v); } catch {} }
        else { let mine = null; try { mine = localStorage.getItem(PI_TURN); } catch {} if (mine === '0' || mine === '180') await piGet(url, '/turn', { v: mine }, 4000); }
      } catch {}                                            // 예전 파이 프로그램(/turn 없음)이면 이 브라우저 값 그대로
    }
    const piSnap = async url => { await piTurnSync(url); return piFile(await piGet(url, '/capture', {}, 20000)); };   // 바로 한 장
    async function piRun(url) {                            // 파이에서 찍기: 촬영 대기 → 파이 화면의 촬영 버튼 → 사진 받기. 취소하면 null
      const json = async (...a) => JSON.parse(await (await piGet(url, ...a)).text());
      await piTurnSync(url);
      const { sid } = await json('/arm', {}, 8000);
      const stop = new AbortController(); let user = false;
      piBar.querySelector('span').textContent = '파이에서 촬영 버튼 누르기'; piBar.hidden = false;
      piBar.querySelector('button').onclick = () => { user = true; stop.abort(); };
      const drop = () => fetch(piApi(url, '/cancel', { sid }), { cache: 'no-store' }).catch(() => {});
      addEventListener('pagehide', drop);
      let done = false;
      try {
        for (;;) {
          const w = await json('/wait', { sid }, 30000, stop.signal);
          if (w.state === 'armed' || w.state === 'shooting') continue;
          if (w.state === 'error') { done = true; throw piFail('파이 카메라 켜기 실패'); }
          if (w.state !== 'shot') { done = true; return null; }   // 파이 화면에서 취소했거나, 5분이 지났거나, 다른 창이 새로 찍기 시작함
          done = true; piBar.querySelector('span').textContent = '사진을 받는 중…';
          return await piFile(await piGet(url, '/photo', { sid }, 20000, stop.signal));
        }
      } catch (e) { if (user) return null; throw e; }
      finally { piBar.hidden = true; removeEventListener('pagehide', drop); if (!done) drop(); }
    }
    async function piWeb(url) {                            // 웹에서 찍기: 실시간 화면을 보고 촬영 버튼. 닫으면 null
      await piGet(url, '/state', {}, 8000);                // 연결·토큰부터 확인
      await piTurnSync(url);
      const d = $('camDlg'), img = $('camDlgImg'), x = d.querySelector('.cam-x'), b = d.querySelector('.cam-shot');
      return new Promise((ok, no) => {
        let over = false;
        const end = (v, err) => { if (over) return; over = true; img.onerror = null; img.removeAttribute('src'); if (d.open) d.close(); if (err) no(err); else ok(v); };
        img.classList.toggle('turn', piTurned() === '180'); img.onerror = () => end(null, piFail('화면 받기 실패')); img.src = piApi(url, '/stream', { n: Date.now() });
        b.disabled = false; x.onclick = () => end(null); d.onclose = () => end(null); d.onclick = e => { if (e.target === d) end(null); };
        b.onclick = async () => { b.disabled = true; if (!reduceMotion) img.animate([{ opacity: .15 }, { opacity: 1 }], { duration: 300 }); try { const f = await piSnap(url); end(f); } catch (e) { end(null, e); } };
        d.showModal(); b.focus();
      });
    }
    const piGo = () => { openSettings('camera'); };
    let piBusy = false;
    piShoot = async () => {
      if (piBusy) return null; piBusy = true;
      const pid = currentId;
      try {
        for (let url = piLink(); ;) {
          if (!url) { if (!(url = await piConnect()) || currentId !== pid) return null; }
          try {
            const file = await (piMode() === 'web' ? piWeb(url) : piRun(url));
            if (!file || currentId !== pid) return null;
            const cropped = await adjustCameraCorners(file);
            return currentId === pid ? cropped : null;
          }
          catch (e) {
            const lost = !e || !e.why || e.code === 403;   // 파이를 못 찾거나 토큰이 바뀜: 다시 연결하면 됨
            if (!(await ask({ title: '사진 가져오기 실패', desc: piWhy(e, url), ok: lost ? '다시 연결' : '설정' }))) return null;
            if (!lost) { piGo(); return null; }
            url = null;
          }
        }
      } finally { piBusy = false; }
    };

});
