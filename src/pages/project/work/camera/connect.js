part(() => {
    /* 파이 연결 (에어팟처럼): 파이에서 [페어링]을 누르면 → 이 창에 파이 이름이 나오고 → 이름을 누르면 연결 주소(토큰 포함)를 저장.
       찾는 곳: 전에 쓰던 주소·흔한 이름·적은 주소는 이 창에, 블루투스는 브라우저가 보여 주는 목록에 나옴 */
    const BLE_SERVICE = '0b4d1c00-6f68-4d69-8c01-70692d6f686d', BLE_ADDRESS = '0b4d1c01-6f68-4d69-8c01-70692d6f686d';
    const piDlg = $('piLink'), piIn = $('piLinkIn'), piBlueOk = () => !!(navigator.bluetooth && navigator.bluetooth.requestDevice);
    const piNames = () => { let h = ''; try { h = localStorage.getItem(PI_HOST) || ''; const u = piLink(); if (u) h = new URL(u).host; } catch {} return [...new Set([h, 'mini-pi.local:5000', 'ohmic.local:5000', 'raspberrypi.local:5000'])].filter(Boolean); };
    const piHostOf = v => { v = v.trim().replace(/^https?:\/\//i, '').replace(/[/?].*$/, ''); return v && (/:\d+$/.test(v) ? v : v + ':5000'); };
    const piLate = (p, ms, why) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(piFail(why)), ms); })]).finally(() => clearTimeout(t)); };
    async function piWho(host, sig) {                      // 그 주소에 있는 파이의 이름과 페어링 중인지. 파이가 아니면 null
      try {
        const { r, body } = await piFetch(`http://${host}/who`, 3000, sig);
        if (r.status === 404) return { host, id: host, name: host, old: true };
        const v = body && JSON.parse(await body.text()); return v && v.ohmic ? { host, id: String(v.id), name: String(v.name || host).slice(0, 40), pairing: !!v.pairing } : null;
      } catch { return null; }
    }
    async function piBlue(sig) {                           // 브라우저의 블루투스 목록에서 고르면 그 파이의 주소들. 고르지 않으면 null
      let dev;
      try { dev = await navigator.bluetooth.requestDevice({ filters: [{ services: [BLE_SERVICE] }] }); }
      catch (e) { if (e && e.name === 'NotFoundError') return null; throw e && e.name === 'SecurityError' ? e : piFail('맥의 블루투스를 켜 주세요'); }
      try {
        if (sig.aborted) return null;
        const v = await piLate((async () => (await (await (await dev.gatt.connect()).getPrimaryService(BLE_SERVICE)).getCharacteristic(BLE_ADDRESS)).readValue())(), 15000, '블루투스로 파이를 읽지 못했어요').catch(e => { throw e && e.why ? e : piFail('블루투스로 파이를 읽지 못했어요'); });
        let a, p; try { ({ a, p } = JSON.parse(new TextDecoder().decode(v))); } catch {}
        const hosts = Array.isArray(a) && Number.isInteger(p) && p > 0 && p < 65536 ? a.filter(x => /^\d{1,3}(\.\d{1,3}){3}$/.test(x)).slice(0, 3).map(x => `${x}:${p}`) : [];
        if (!hosts.length) throw piFail('파이를 와이파이에 연결해 주세요');
        return hosts;
      } finally { try { dev.gatt.disconnect(); } catch {} }
    }
    const PI_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l1.6-2.5h6.8L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.6"/></svg>';
    let piLinking = null;
    piConnect = () => piLinking || (piLinking = new Promise(resolve => {
      const ac = new AbortController(), sig = ac.signal, extra = []; let url = null, busy = false, choosing = false, found = new Map(), shown = null, timer = 0, rounds = 0;
      const say = (text, bad = false) => { $('piLinkD').textContent = text; $('piLinkD').classList.toggle('bad', bad); };
      const hint = () => say('파이 화면에서 페어링을 눌러 주세요.');
      function draw() {                                    // 바뀐 것이 있을 때만 다시 그림 (누르던 단추가 사라지지 않게)
        const list = [...found.values()], key = JSON.stringify([list, busy]); if (key === shown) return; shown = key;
        const at = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.id : '';
        $('piList').replaceChildren(...(list.length ? list.map(d => {
          const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.dataset.id = d.id; b.disabled = busy || d.old || !d.pairing;
          b.innerHTML = `<i>${PI_ICON}</i><span><b></b><small></small></span>`; b.querySelector('b').textContent = d.name;
          b.querySelector('small').textContent = d.old ? '파이 프로그램을 업데이트해 주세요' : busy === d.id ? '연결하는 중' : d.pairing ? '눌러서 연결' : '파이에서 페어링을 눌러 주세요';
          b.onclick = () => link(d); li.append(b); return li;
        }) : [Object.assign(document.createElement('li'), { className: 'wait', textContent: '파이를 찾고 있어요' })]));
        if (at) { const b = [...$('piList').querySelectorAll('button')].find(x => x.dataset.id === at); if (b) b.focus(); }
      }
      async function look() {                              // 한 번 둘러보기. 같은 파이가 여러 주소로 보이면 하나만
        const all = (await Promise.all([...new Set([...extra, ...piNames()])].map(h => piWho(h, sig)))).filter(Boolean);
        if (sig.aborted || busy) return;
        found = new Map(); all.forEach(d => { if (!found.has(d.id)) found.set(d.id, d); }); draw();
      }
      async function loop() {
        await look(); if (sig.aborted) return;
        if (!rounds++ && !found.size && piBlueOk() && !choosing) blue(true);
        timer = setTimeout(loop, 1200);
      }
      async function link(d) {                             // 페어링 중인 파이와 연결
        if (busy) return; busy = d.id; draw();
        try {
          const { r, body } = await piFetch(`http://${d.host}/connect`, 6000, sig), v = body && JSON.parse(await body.text());
          if (!v || !v.t) throw piFail(r.status === 403 ? '페어링 시간이 끝났어요. 파이에서 다시 눌러 주세요.' : r.status === 404 ? '파이 프로그램을 업데이트해 주세요.' : '연결하지 못했어요. 다시 해 주세요.');
          url = `http://${d.host}/capture?t=${encodeURIComponent(v.t)}`; piKeep(url); piDlg.close(); toast(`${d.name}에 연결했어요`);
        } catch (e) { if (!sig.aborted) { busy = false; say(e && e.why || '연결하지 못했어요. 다시 해 주세요.', true); draw(); look(); } }
      }
      async function blue(auto) {
        if (choosing || busy) return; choosing = true;
        try {
          const hosts = await piBlue(sig); if (sig.aborted || !hosts) return;
          say('연결하는 중이에요.');
          extra.unshift(...hosts);
          const d = (await Promise.all(hosts.map(h => piWho(h, sig)))).find(Boolean); if (sig.aborted) return;
          if (!d) throw piFail('맥과 파이를 같은 와이파이에 연결해 주세요.');
          found.set(d.id, d); await link(d);               // 브라우저 목록에서 이미 이름을 골랐으므로 바로 연결
        } catch (e) { if (!sig.aborted && !(auto && e && e.name === 'SecurityError')) say(e && e.why || '블루투스를 쓸 수 없어요.', true); }
        finally { choosing = false; }
      }
      $('piBlueBtn').hidden = !piBlueOk(); $('piBlueBtn').onclick = () => blue(false);
      const typing = on => { $('piLinkF').hidden = $('piLinkGo').hidden = !on; $('piTypeBtn').hidden = on; if (on) piIn.focus(); };
      $('piTypeBtn').onclick = () => typing(true);
      $('piLinkForm').onsubmit = async e => {
        e.preventDefault(); const h = piHostOf(piIn.value); if ($('piLinkGo').hidden || !h) return;
        say('찾고 있어요.'); const d = await piWho(h, sig); if (sig.aborted) return;
        if (!d) { say('그 주소에 파이가 없어요.', true); return; }
        if (!extra.includes(h)) extra.unshift(h); found.set(d.id, d); draw(); hint();
      };
      $('piLinkX').onclick = () => piDlg.close(); piDlg.onclick = e => { if (e.target === piDlg) piDlg.close(); };
      piDlg.onclose = () => { ac.abort(); clearTimeout(timer); piLinking = null; resolve(url); };
      piIn.value = ''; typing(false); hint(); draw(); piDlg.showModal(); $('piLinkX').focus(); loop();
    }));
    /* 연결 유지: 웹이 열려 있는 동안 파이에 알려서, 파이 화면이 로고 대기 화면으로 돌아가지 않게 함 */
    const piMe = Math.random().toString(36).slice(2, 12);
    const piHello = async () => { const u = piLink(); if (u) try { await piFetch(piApi(u, '/hello', { c: piMe }), 5000); } catch {} };
    piBye = () => { const u = piLink(); if (u) try { fetch(piApi(u, '/bye', { c: piMe }), { cache: 'no-store', keepalive: true }).catch(() => {}); } catch {} };
    setInterval(piHello, 15000); piHello();
    addEventListener('ohmic-pi', piHello); addEventListener('pagehide', () => piBye()); addEventListener('pageshow', e => { if (e.persisted) piHello(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) piHello(); });

});
