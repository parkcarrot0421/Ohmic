part(() => {
    /* 파이 연결 (에어팟처럼): 파이에서 [페어링] → 웹에서 [연결] → 브라우저의 블루투스 목록에서 파이 이름 고르기.
       주소와 연결 열쇠(토큰)를 블루투스로 받아 저장. 사진은 그 주소에서 와이파이로 받음 */
    const BLE_SERVICE = '0b4d1c00-6f68-4d69-8c01-70692d6f686d', BLE_ADDRESS = '0b4d1c01-6f68-4d69-8c01-70692d6f686d', BLE_KEY = '0b4d1c02-6f68-4d69-8c01-70692d6f686d';
    const piDlg = $('piLink'), piBlueOk = () => !!(navigator.bluetooth && navigator.bluetooth.requestDevice);
    const piNames = () => { let h = ''; try { h = localStorage.getItem(PI_HOST) || ''; const u = piLink(); if (u) h = new URL(u).host; } catch {} return [...new Set([h, 'mini-pi.local:5000', 'ohmic.local:5000', 'raspberrypi.local:5000'])].filter(Boolean); };
    const piLate = (p, ms, why) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(piFail(why)), ms); })]).finally(() => clearTimeout(t)); };
    const piAt = async (host, sig) => { const { r, body } = await piFetch(`http://${host}/who`, 4000, sig); if (!r.ok || JSON.parse(await body.text()).ohmic !== 1) throw 0; return host; };   // 와이파이로 그 주소의 파이에 닿는지
    async function piPickDevice() {                        // 브라우저의 블루투스 목록. 고르지 않으면 null
      try { return await navigator.bluetooth.requestDevice({ filters: [{ services: [BLE_SERVICE] }] }); }
      catch (e) {
        if (e && e.name === 'SecurityError') throw piFail('파이 찾기를 눌러 주세요.');   // 누른 지 오래되어 브라우저가 막음
        const on = await navigator.bluetooth.getAvailability().catch(() => true);
        if (!on || !e || e.name !== 'NotFoundError') throw piFail('이 컴퓨터의 블루투스를 켜 주세요.');
        return null;
      }
    }
    let piTry = 0;                                         // 지금 시도. 취소한 예전 시도가 새 연결을 끊지 않게
    async function piTake(dev, sig) {                      // 고른 파이에서 주소 → (와이파이로 닿는지) → 열쇠. 연결 주소를 돌려줌
      const lost = '블루투스로 파이와 이야기하지 못했어요. 다시 해 주세요.', over = '페어링이 끝났어요. 파이에서 다시 눌러 주세요.';
      const my = ++piTry, stop = () => { if (my === piTry) try { dev.gatt.disconnect(); } catch {} };
      const step = async (p, why = lost, missing = why) => { let v; try { v = await piLate(p, 15000, why); } catch (e) { throw e && e.why ? e : piFail(e && e.name === 'NotFoundError' ? missing : why); } if (sig.aborted) throw piFail(lost); return v; };
      const text = v => JSON.parse(new TextDecoder().decode(v));
      sig.addEventListener('abort', stop);
      try {
        const gatt = await step(dev.gatt.connect()), service = await step(gatt.getPrimaryService(BLE_SERVICE), lost, over);
        const key = await step(service.getCharacteristic(BLE_KEY), lost, '파이 프로그램을 업데이트해 주세요.');
        const { a, p } = await step((async () => text(await (await service.getCharacteristic(BLE_ADDRESS)).readValue()))());
        const hosts = Array.isArray(a) && Number.isInteger(p) && p > 0 && p < 65536 ? a.filter(x => /^\d{1,3}(\.\d{1,3}){3}$/.test(x)).slice(0, 3).map(x => `${x}:${p}`) : [];
        if (!hosts.length) throw piFail('파이를 와이파이에 연결해 주세요.');
        const host = await Promise.any(hosts.map(h => piAt(h, sig))).catch(() => { throw piFail(location.protocol === 'https:' ? 'https 페이지에서는 파이에 연결할 수 없어요.' : '이 컴퓨터와 파이를 같은 와이파이에 연결해 주세요.'); });
        if (sig.aborted) throw piFail(lost);
        const { t } = await step((async () => text(await key.readValue()))(), over);
        const url = piUrl(`http://${host}/capture?t=${encodeURIComponent(t || '')}`); if (!url) throw piFail(lost);
        await piGet(url, '/hello', { c: piMe }, 6000, sig).catch(e => { throw piFail(e && e.code === 403 ? over : '이 컴퓨터와 파이를 같은 와이파이에 연결해 주세요.'); });
        return url;
      } finally { sig.removeEventListener('abort', stop); stop(); }
    }
    const piOther = () => {                                // 블루투스를 쓸 수 없을 때: 설정의 숫자·주소 칸을 보여 줌 (연결된 적이 있어도)
      piGo(); setTimeout(() => { $('camPanel').classList.add('other'); $('camPair').scrollIntoView({ block: 'center' }); $('camHost').focus(); }, 150);
    };
    let piLinking = null;
    piConnect = () => piLinking || (piLinking = new Promise(resolve => {
      const ac = new AbortController(), sig = ac.signal, go = $('piLinkGo'), one = $('piOne'), other = $('piLinkOther'); let url = null;
      const say = (text, bad = false) => { $('piLinkD').textContent = text; $('piLinkD').classList.toggle('bad', bad); };
      const card = (name, small) => { one.hidden = !name; one.querySelector('b').textContent = name; one.querySelector('small').textContent = small; };
      const ready = (text, bad = false) => { if (sig.aborted) return; card(''); say(text, bad); go.hidden = go.disabled = other.hidden = false; go.focus(); };
      async function find() {
        go.disabled = other.hidden = true; card(''); say('파이에서 페어링을 누르고, 브라우저 창에서 파이 이름을 고르세요.');
        try {
          const dev = await piPickDevice(); if (sig.aborted) return;
          if (!dev) { ready('파이에서 페어링을 누른 뒤 다시 찾아 주세요.'); return; }
          const name = String(dev.name || '파이').slice(0, 40); go.hidden = true; say(''); card(name, '연결하는 중');
          const got = await piTake(dev, sig); if (sig.aborted) return;
          url = got; piKeep(url); piDlg.close(); toast(`${name}에 연결했어요`);
        } catch (e) { ready(e && e.why || '연결하지 못했어요. 다시 해 주세요.', true); }
      }
      const away = () => { piDlg.close(); piOther(); };
      go.hidden = go.disabled = false; other.hidden = true; go.textContent = piBlueOk() ? '파이 찾기' : '다른 방법'; card('');
      $('piLinkForm').onsubmit = e => { e.preventDefault(); if (go.disabled || go.hidden) return; if (piBlueOk()) find(); else away(); };
      other.onclick = away;
      $('piLinkX').onclick = () => piDlg.close(); piDlg.onclick = e => { if (e.target === piDlg) piDlg.close(); };
      piDlg.onclose = () => { ac.abort(); piLinking = null; resolve(url); };
      piDlg.showModal(); $('piLinkX').focus();
      if (piBlueOk()) find(); else say('블루투스 연결은 크롬이나 엣지에서 할 수 있어요.');
    }));
    /* 연결 유지: 웹이 열려 있는 동안 파이에 알려서, 파이 화면이 로고 대기 화면으로 돌아가지 않게 함 */
    const piMe = Math.random().toString(36).slice(2, 12);
    const piHello = async () => { const u = piLink(); if (u) try { await piFetch(piApi(u, '/hello', { c: piMe }), 5000); } catch {} };
    piBye = () => { const u = piLink(); if (u) try { fetch(piApi(u, '/bye', { c: piMe }), { cache: 'no-store', keepalive: true }).catch(() => {}); } catch {} };
    setInterval(piHello, 15000); piHello();
    addEventListener('ohmic-pi', piHello); addEventListener('pagehide', () => piBye()); addEventListener('pageshow', e => { if (e.persisted) piHello(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) piHello(); });

});
