part(() => {
    /* 파이 연결: 파이를 찾고 → 파이 화면에서 허용하면 → 연결 주소(토큰 포함)를 저장.
       찾는 순서: 전에 쓰던 주소·흔한 이름 → 블루투스(주소만 읽음) → 주소를 직접 적기 */
    const BLE_SERVICE = '0b4d1c00-6f68-4d69-8c01-70692d6f686d', BLE_ADDRESS = '0b4d1c01-6f68-4d69-8c01-70692d6f686d';
    const piDlg = $('piLink'), piForm = $('piLinkForm'), piIn = $('piLinkIn'), piGoBtn = $('piLinkGo');
    const piNames = () => { let h = ''; try { h = localStorage.getItem(PI_HOST) || ''; const u = piLink(); if (u) h = new URL(u).host; } catch {} return [...new Set([h, 'mini-pi.local:5000', 'ohmic.local:5000', 'raspberrypi.local:5000'])].filter(Boolean); };
    const piPing = (hosts, ms) => Promise.any(hosts.map(async h => { const { r } = await piFetch(`http://${h}/ping`, ms); if (!r.ok) throw 0; return h; })).catch(() => null);
    const piHostOf = v => { v = v.trim().replace(/^https?:\/\//i, '').replace(/[/?].*$/, ''); return v && (/:\d+$/.test(v) ? v : v + ':5000'); };
    const piLate = (p, ms, why) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(piFail(why)), ms); })]).finally(() => clearTimeout(t)); };
    async function piBlue(stop) {                          // 블루투스로 주소 읽기. 고르지 않으면 null
      let dev;
      try { dev = await navigator.bluetooth.requestDevice({ filters: [{ services: [BLE_SERVICE] }] }); }
      catch (e) { if (e && e.name === 'NotFoundError') return null; throw e; }
      try {
        if (stop.aborted) return null;
        const v = await piLate((async () => (await (await (await dev.gatt.connect()).getPrimaryService(BLE_SERVICE)).getCharacteristic(BLE_ADDRESS)).readValue())(), 15000, '블루투스로 파이를 읽지 못했어요');
        const { a, p } = JSON.parse(new TextDecoder().decode(v));
        if (!Array.isArray(a) || !Number.isInteger(p) || p < 1 || p > 65535) throw piFail('블루투스로 파이를 읽지 못했어요');
        const hosts = a.filter(x => /^\d{1,3}(\.\d{1,3}){3}$/.test(x)).slice(0, 3).map(x => `${x}:${p}`);
        if (!hosts.length) throw piFail('파이를 와이파이에 연결해 주세요');
        return hosts;
      } finally { try { dev.gatt.disconnect(); } catch {} }
    }
    async function piAllow(host, say, stop) {              // 파이 화면에서 허용하기를 기다림. 연결 주소를 돌려줌
      const call = async (path, ms) => { const { r, body } = await piFetch(`http://${host}${path}`, ms, stop); return { s: r.status, v: body ? JSON.parse(await body.text()) : null }; };
      const { s, v } = await call('/connect', 6000);
      if (!v || !v.id) throw piFail(s === 404 ? '파이 프로그램을 업데이트해 주세요' : s === 409 ? '다른 창에서 연결하고 있어요' : s === 429 ? '10초 뒤에 다시 눌러 주세요' : '연결하지 못했어요');
      let over = false;
      const drop = () => { if (!over) fetch(`http://${host}/connect-cancel?id=${v.id}`, { cache: 'no-store', keepalive: true }).catch(() => {}); };
      addEventListener('pagehide', drop);
      try {
        say('allow', '파이 화면에서 허용을 눌러 주세요', '숫자가 같은지 확인하세요.', v.n);
        for (;;) {
          const { v: w } = await call(`/connect-wait?id=${v.id}`, 20000);
          if (w && w.state === 'waiting') continue;
          over = true;
          if (w && w.state === 'allowed' && w.t) return `http://${host}/capture?t=${encodeURIComponent(w.t)}`;
          throw piFail({ denied: '파이에서 거절했어요', busy: '파이 화면의 촬영을 먼저 끝내 주세요', expired: '시간이 지났어요' }[w && w.state] || '연결하지 못했어요');
        }
      } finally { removeEventListener('pagehide', drop); drop(); }
    }
    let piLinking = null;
    piConnect = () => piLinking || (piLinking = new Promise(resolve => {
      const stop = new AbortController(), blue = !!(navigator.bluetooth && navigator.bluetooth.requestDevice); let url = null, turn = 0;
      const say = (k, title, desc = '', num = '') => {
        piDlg.dataset.k = k; $('piLinkT').textContent = title; $('piLinkD').textContent = desc; $('piLinkD').hidden = !desc;
        $('piLinkN').textContent = num; $('piLinkN').hidden = !num; $('piLinkIc').hidden = !!num;
        $('piLinkF').hidden = k !== 'bad'; piGoBtn.hidden = k !== 'bad' && k !== 'ready';
        piGoBtn.textContent = piIn.value.trim() && k === 'bad' ? '연결' : blue ? '블루투스로 찾기' : '다시 찾기';
      };
      async function run(how) {                            // how: names | blue | typed
        const my = ++turn, live = () => my === turn && !stop.signal.aborted;
        try {
          let hosts = piNames();
          if (how === 'typed') hosts = [piHostOf(piIn.value)];
          if (how !== 'blue') say('find', '파이를 찾고 있어요');
          let host = how === 'blue' ? null : await piPing(hosts, how === 'typed' ? 5000 : 2500);
          if (!live()) return;
          if (!host && blue && how !== 'typed') {
            say('find', '목록에서 Ohmic을 골라 주세요', '파이의 블루투스를 찾고 있어요.');
            let found;
            try { found = await piBlue(stop.signal); }
            catch (e) { if (!live()) return; if (e && e.name === 'SecurityError') { say('ready', '블루투스로 파이를 찾을게요'); piGoBtn.focus(); return; } throw e && e.why ? e : piFail('블루투스를 켜 주세요'); }
            if (!live()) return;
            if (!found) throw piFail('파이를 고르지 않았어요');
            say('find', '파이와 연결하고 있어요');
            host = await piPing(found, 5000); if (!live()) return;
            if (!host) throw piFail('맥과 파이를 같은 와이파이에 연결해 주세요');
          }
          if (!host) throw piFail('파이를 찾지 못했어요');
          const u = await piAllow(host, (...a) => { if (live()) say(...a); }, stop.signal);
          if (!live()) return;
          url = u; piKeep(u); piDlg.close(); toast('연결했어요');
        } catch (e) { if (live()) { say('bad', e && e.why || '연결하지 못했어요', '파이의 설정 → 웹 연결에 나온 주소를 적어도 돼요.'); piGoBtn.focus(); } }
      }
      piForm.onsubmit = e => { e.preventDefault(); if (piGoBtn.hidden) return; run(piDlg.dataset.k === 'bad' && piIn.value.trim() ? 'typed' : blue ? 'blue' : 'names'); };
      piIn.oninput = () => { piGoBtn.textContent = piIn.value.trim() ? '연결' : blue ? '블루투스로 찾기' : '다시 찾기'; };
      $('piLinkX').onclick = () => piDlg.close(); piDlg.onclick = e => { if (e.target === piDlg) piDlg.close(); };
      piDlg.onclose = () => { stop.abort(); piLinking = null; resolve(url); };
      piIn.value = ''; piDlg.showModal(); $('piLinkX').focus(); run('names');
    }));

});
