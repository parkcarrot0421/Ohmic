part(() => {
    /* 카메라 설정 */
    const camPanel = $('camPanel'), camState = $('camState'), camView = $('camView'), camImg = $('camViewImg'), camLiveOn = $('camLiveOn');
    const camSeen = () => setDlg.open && !camPanel.hidden && !camPanel.classList.contains('nf') && camPanel.offsetParent !== null;
    const camSay = (k, text, tip = '') => { camState.dataset.k = k; if (camState.textContent !== text) camState.textContent = text; camState.title = tip; };
    let camSeq = 0, camT = 0, camShot = '';
    async function camCheck(quiet) {                         // 저장된 주소로 지금 연결되는지
      const url = piLink(), my = ++camSeq; camPanel.classList.toggle('linked', !!url); if (!quiet) $('camRelink').hidden = true;
      if (!url) { camSay('off', '연결 안 됨'); return; }
      if (!quiet) camSay('wait', '확인 중');
      let k = 'on', text = '연결됨', lost = false;
      try { if (JSON.parse(await (await piGet(url, '/state', {}, 4000)).text()).camera === false) { k = 'bad'; text = '카메라 없음'; } } catch (e) { k = 'bad'; lost = true; text = e && e.code === 403 ? '토큰 틀림' : '응답 없음'; }
      if (my === camSeq) { camSay(k, text, new URL(url).host); $('camRelink').hidden = !lost; }
    }
    function camEnter() {                                    // 카메라 메뉴가 보이는 동안 10초마다 다시 확인. 안 보이면 실시간 화면을 끔
      clearTimeout(camT);
      if (!camSeen()) { camLive(false); camSeq++; camPanel.classList.remove('other'); return; }
      document.querySelectorAll('[name=camMode]').forEach(r => { r.checked = r.value === piMode(); });
      const turnMark = () => document.querySelectorAll('[name=camTurn]').forEach(r => { r.checked = r.value === piTurned(); });
      turnMark(); const u = piLink(); if (u) piTurnSync(u).then(turnMark);   // 다른 컴퓨터에서 바꾼 방향도 보이게
      camCheck();
      const again = () => { camT = setTimeout(() => { if (!camSeen()) { camLive(false); return; } if (!document.hidden) camCheck(true); again(); }, 10000); }; again();
    }
    const camFree = () => { if (camShot) { URL.revokeObjectURL(camShot); camShot = ''; } };
    function camLive(on) {
      camLiveOn.checked = on; camImg.classList.toggle('turn', on && piTurned() === '180');
      if (on) { camFree(); camView.hidden = false; camImg.src = piApi(piLink(), '/stream', { n: Date.now() }); }
      else if (!camShot) { camImg.removeAttribute('src'); camView.hidden = true; }
    }
    camImg.addEventListener('error', () => { if (!camLiveOn.checked) return; camLive(false); toast('화면을 받지 못했어요'); camCheck(true); });
    camLiveOn.addEventListener('change', () => camLive(camLiveOn.checked && !!piLink()));
    $('camAgain').addEventListener('click', () => camCheck());
    $('camTry').addEventListener('click', async e => {
      const b = e.currentTarget, url = piLink(); if (!url) return; b.disabled = true;
      try { const f = await piSnap(url); camLive(false); camFree(); camShot = URL.createObjectURL(f); camImg.src = camShot; camView.hidden = false; camView.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' }); }
      catch (err) { toast(piWhy(err, url)); camCheck(true); }
      b.disabled = false;
    });
    document.querySelectorAll('[name=camMode]').forEach(r => r.addEventListener('change', () => { try { localStorage.setItem(PI_MODE, r.value); } catch {} }));
    document.querySelectorAll('[name=camTurn]').forEach(r => r.addEventListener('change', () => { try { localStorage.setItem(PI_TURN, r.value); } catch {} { const u = piLink(); if (u) piGet(u, '/turn', { v: r.value }, 4000).catch(() => {}); }   // 파이에도 저장: 다른 컴퓨터도 같은 방향
      if (camLiveOn.checked) camImg.classList.toggle('turn', r.value === '180'); else { camFree(); camLive(false); } }));
    /* 연결 */
    const camHosts = () => {                                 // 적은 이름이 있으면 그것만, 없으면 흔한 이름을 함께 찾아봄
      const v = $('camHost').value.trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, ''), port = h => /:\d+$/.test(h) ? h : h + ':5000';
      return v ? [port(v)] : piNames();
    };
    const camFind = hosts => Promise.any(hosts.map(async h => { const { r } = await piFetch(`http://${h}/ping`, 5000); if (!r.ok) throw 0; return h; }));
    const camSave = u => { piKeep(u); };
    addEventListener('ohmic-pi', () => { camPanel.classList.remove('other'); camFree(); camLive(false); if (camSeen()) camCheck(); });
    ['camLink', 'camRelink'].forEach(id => $(id).addEventListener('click', () => { camLive(false); piConnect(); }));
    let camBusy = false;
    $('camPair').addEventListener('submit', async e => {
      e.preventDefault(); if (camBusy) return;
      const code = $('camCode').value.replace(/\D/g, ''), b = $('camPair').querySelector('button');
      if (code.length !== 6) { toast('파이 화면의 6자리 숫자를 넣어 주세요'); $('camCode').focus(); return; }
      camBusy = b.disabled = true; camSay('wait', '찾는 중'); camSeq++;
      try {
        const h = await camFind(camHosts()).catch(() => { throw piFail('파이를 찾지 못했어요'); });
        const { r, body } = await piFetch(`http://${h}/pair?code=${code}`, 6000).catch(() => { throw piFail('파이를 찾지 못했어요'); });
        if (!r.ok) throw piFail(r.status === 404 ? '파이를 업데이트해 주세요' : r.status === 429 ? '1분 뒤 다시 해 주세요' : r.status === 403 ? '파이의 설정 → 웹 연결에 나온 숫자를 넣어 주세요' : '연결하지 못했어요');
        const { t } = JSON.parse(await body.text()); if (!t) throw piFail('연결하지 못했어요');
        $('camCode').value = ''; camSave(`http://${h}/capture?t=${encodeURIComponent(t)}`); toast('연결했어요');
      } catch (err) { toast(err && err.why || '연결하지 못했어요'); camCheck(true); $('camCode').select(); }
      camBusy = b.disabled = false;
    });
    $('camCode').addEventListener('input', () => { if ($('camCode').value.replace(/\D/g, '').length === 6) $('camPair').requestSubmit(); });
    $('setPiBtn').addEventListener('click', async () => { const u = await piSetup(); if (u) camSave(u); });
    $('camOff').addEventListener('click', async () => {
      if (!(await ask({ title: '연결을 끊을까요?', ok: '끊기', danger: true }))) return;
      piBye();
      try { localStorage.setItem(PI_HOST, new URL(piLink()).host); localStorage.removeItem(PI_KEY); } catch {} camFree(); camLive(false); $('camSteps').hidden = true; camCheck();
    });
    /* 문제 해결: 파이가 응답하는지 → 토큰이 맞는지 → 카메라가 켜졌는지 */
    $('camTest').addEventListener('click', async e => {
      const b = e.currentTarget, url = piLink(), li = [...$('camSteps').children]; b.disabled = true; $('camSteps').hidden = false;
      li.forEach(x => { x.removeAttribute('data-k'); });
      const run = async (i, fn, tip) => { li[i].dataset.k = 'wait'; let ok = false; try { ok = await fn(); } catch {} li[i].dataset.k = ok ? 'ok' : 'bad'; if (!ok) toast(tip); return ok; };
      await run(0, () => camFind(url ? [new URL(url).host] : camHosts()), '파이의 전원과 와이파이를 확인해 주세요') && url &&
        await run(1, () => piGet(url, '/state', {}, 5000), '다시 연결해 주세요') &&
        await run(2, async () => {
          const r = await piGet(url, '/health', {}, 12000).catch(err => { if (err.code === 404) return null; throw err; });
          return r ? JSON.parse(await r.text()).camera : !!(await piGet(url, '/capture', {}, 15000));   // 예전 파이 프로그램이면 한 장 찍어 봄
        }, '카메라 선을 확인해 주세요');
      b.disabled = false; camCheck(true);
    });
    $('camHelpBtn').addEventListener('click', e => { const h = $('camHelp'); h.hidden = !h.hidden; e.currentTarget.setAttribute('aria-expanded', String(!h.hidden)); e.currentTarget.textContent = h.hidden ? '보기' : '닫기'; });
    $('camHelp').addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      try { await navigator.clipboard.writeText(b.previousElementSibling.textContent); b.textContent = '복사됨'; setTimeout(() => { b.textContent = '복사'; }, 1500); } catch { toast('복사하지 못했어요. 브라우저에서 복사를 허용해 주세요'); }
    });
});
