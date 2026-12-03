part(() => {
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

});
