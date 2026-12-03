  /* ---------- 공유 스프링 헬퍼 ---------- */
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const S = (x, k = 400, c = 30) => ({ x, v: 0, t: x, k, c: reduceMotion ? 2 * Math.sqrt(k) : c });
  const tune = (s, k, c) => { s.k = k; s.c = reduceMotion ? 2 * Math.sqrt(k) : c; };
  const step = (s, dt) => { const a = -s.k * (s.x - s.t) - s.c * s.v; s.v += a * dt; s.x += s.v * dt; };

  /* ---------- 업로드 ---------- */
  // File Drop: 스프링으로 움직이는 업로드 영역. 파일이 오면 삼키고 → 링이 차오르고 → 초록 체크 → 실제 처리(handle).
  (() => {
    const timers = [];
    const after = (sec, fn) => timers.push({ t: sec, fn });

    const core = $('dzCore'), g = $('dzG'), ring = $('dzRing'), arc = $('dzArc'), up = $('dzUp'), pct = $('dzPct'), ok = $('dzOk'), tick = $('dzTick');
    const CIRC = 2 * Math.PI * 33, DUR = 2.1;
    const IDLE_T = '브레드보드 사진 올리기', IDLE_S = '클릭하거나 사진을 끌어다 놓으세요';
    arc.style.strokeDasharray = CIRC.toFixed(2);

    const line = id => { const el = $(id); return { el, cur: el.firstElementChild, old: null, o: S(1, 360, 30) }; };
    const T = line('dzT'), U = line('dzS');
    function say(l, text) {
      if (l.cur.textContent === text) return;
      if (l.old) l.old.remove();
      l.old = l.cur;
      l.cur = document.createElement('span');
      l.cur.textContent = text;
      l.el.appendChild(l.cur);
      l.o.x = 0; l.o.v = 0; l.o.t = 1;
    }

    const ZS = S(1, 380, 16), ZH = S(0, 300, 26), CS = S(1, 420, 14);
    const UP = S(1, 420, 30), PO = S(0, 420, 30), RO = S(0, 300, 30), G = S(0, 260, 21), K = S(0, 200, 26);
    let phase = 'idle', p = 0, tUp = 0, total = 0, job = null, dur = DUR, name = '', overAt = -9, clock = 0, run = 0, pending = null;

    const fmt = b => b >= 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB';
    const short = n => n.length > 20 ? n.slice(0, 10) + '…' + n.slice(-8) : n;
    const pace = x => x < .35 ? x * 1.4 : x < .6 ? .49 + (x - .35) * .4 : .59 + (x - .6) * 1.025;
    const visible = () => drop.offsetParent !== null;
    const isImage = f => f && (f.type.startsWith('image/') || /\.(jpe?g|jfif|png|webp|gif|bmp)$/i.test(f.name));

    function begin(n, bytes) {
      name = short(n); total = bytes; phase = 'upload'; p = 0; tUp = 0; dur = pending ? .7 : DUR;   // 진짜 파일은 짧게
      UP.t = 0; PO.t = 1; RO.t = 1; G.t = 0; K.t = 0;
      CS.x = 1.2; ZS.x = .965;
      say(T, name + ' 올리는 중'); say(U, '0 KB / ' + fmt(total));
    }
    function done() {
      const me = run;
      phase = 'done'; p = 1;
      PO.t = 0; RO.t = 0; G.t = 1; K.t = 1; CS.x = .84;
      say(T, '업로드 완료'); say(U, name + ' · ' + fmt(total));
      if (pending) {
        const f = pending, j = job; pending = null; job = null;
        after(.35, () => { if (me === run) handle(f, j || {}); });
      } else {
        after(2.6, () => { if (me === run) reset(); });
      }
    }
    function reset() {
      phase = 'idle';
      G.t = 0; K.t = 0; UP.t = 1; PO.t = 0; RO.t = 0;
      say(T, IDLE_T); say(U, IDLE_S);
    }

    function take(f) {
      if (!f || phase === 'upload') return;
      if (!isImage(f)) { handle(f); return; }   // 잘못된 파일은 기존 안내 문구 그대로
      const me = ++run; pending = f; job = null;
      handleToken++; workEmpty.classList.remove('restoring');   // 마지막 사진을 불러오던 중이면 새 사진이 우선
      begin(f.name, f.size);
      decodeImage(f).then(src => { if (me === run) job = { src, m: preAnalyze(src) }; }, () => {   // 열 수 있는 사진인지 확인한 뒤에만 '완료'. 분석도 바로 시작해 기다리는 시간을 줄임
        if (me === run) { run++; pending = null; reset(); notify(badImage(f)); }
      });
    }
    const chooseFile = () => { fileIn.value = ''; fileIn.click(); };
    const dropMenu = makeShootPop(drop, chooseFile, '사진 넣기', async () => {
      const f = await piShoot();
      if (f && phase !== 'upload') { run++; phase = 'idle'; take(f); }
    });
    const choose = byKey => { dropMenu.toggle(byKey === true); };

    drop.addEventListener('dragenter', e => e.preventDefault());
    drop.addEventListener('dragover', e => {
      e.preventDefault(); overAt = clock;
    });
    drop.addEventListener('drop', e => { e.preventDefault(); overAt = -9; take(e.dataTransfer && e.dataTransfer.files[0]); });
    drop.addEventListener('click', e => choose(e.detail === 0));
    drop.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(true); } });
    drop.addEventListener('pointerdown', () => { ZS.x = .975; });
    fileIn.addEventListener('change', () => { const f = fileIn.files[0]; if (visible()) take(f); else handle(f); });

    resetDropZone = () => { run++; pending = null; reset(); };

    let last = performance.now();
    function frame(dt) {
      clock += dt;
      if (phase === 'upload') {
        tUp += dt;
        p = clamp(pace(tUp / dur), 0, pending && !job ? .95 : 1);
        if (tUp >= dur && !(pending && !job)) done();
      }
      ZH.t = phase !== 'upload' && phase !== 'done' && clock - overAt < .2 ? 1 : 0;
      [ZS, ZH, CS, UP, PO, RO, G, K, T.o, U.o].forEach(s => step(s, dt));
    }
    function render() {
      const h = clamp(ZH.x, 0, 1);
      drop.style.setProperty('--h', h.toFixed(3));
      drop.style.transform = `scale(${(ZS.x * (1 + .025 * ZH.x)).toFixed(4)})`;
      core.style.transform = `translateY(${(-5 * ZH.x).toFixed(2)}px) scale(${CS.x.toFixed(4)})`;
      const bob = -3.5 * h * (.5 + .5 * Math.sin(clock * 7));
      up.style.opacity = clamp(UP.x, 0, 1).toFixed(3);
      up.style.transform = `translateY(${(bob + (1 - UP.x) * -12).toFixed(2)}px) scale(${(.6 + .4 * UP.x).toFixed(3)})`;
      pct.style.opacity = clamp(PO.x, 0, 1).toFixed(3);
      pct.style.transform = `scale(${(.7 + .3 * PO.x).toFixed(3)})`;
      ring.style.opacity = clamp(RO.x, 0, 1).toFixed(3);
      arc.style.strokeDashoffset = (CIRC * (1 - p)).toFixed(2);
      g.style.transform = `scale(${Math.max(0, G.x).toFixed(4)})`;
      ok.style.opacity = clamp(K.x * 4, 0, 1).toFixed(3);
      tick.style.strokeDashoffset = (24 * (1 - clamp(K.x, 0, 1))).toFixed(2);
      if (phase === 'upload') {
        const n = String(Math.round(p * 100));
        if (pct.textContent !== n) pct.textContent = n;
        const s = fmt(p * total) + ' / ' + fmt(total);
        if (U.cur.textContent !== s) U.cur.textContent = s;
      }
      [T, U].forEach(l => {
        const o = clamp(l.o.x, 0, 1);
        l.cur.style.opacity = clamp((o - .35) / .65, 0, 1).toFixed(3);
        l.cur.style.transform = `translateY(${((1 - l.o.x) * 16).toFixed(2)}px)`;
        if (l.old) {
          if (o > .985) { l.old.remove(); l.old = null; }
          else { l.old.style.opacity = clamp(1 - o * 1.8, 0, 1).toFixed(3); l.old.style.transform = `translateY(${(-l.o.x * 16).toFixed(2)}px)`; }
        }
      });
    }
    function loop(now) {
      const dt = Math.min((now - last) / 1000, 1 / 30); last = now;
      if (visible()) {
        for (let i = timers.length - 1; i >= 0; i--) if ((timers[i].t -= dt) <= 0) timers.splice(i, 1)[0].fn();
        for (let k = 0; k < 4; k++) frame(dt / 4);
        render();
      }
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  })();

