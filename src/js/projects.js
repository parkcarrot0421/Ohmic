  /* ---------- 새 프로젝트 만들기 ---------- */
  // Individual / Team 선택 메뉴(Dynamic Menu) → 종류별 이름 짓기 카드 → 만든 순서대로 프로젝트에 저장.
  (() => {
    const STORE = 'ohmic.projects';
    const KINDS = {
      individual: { label: '개인', title: '개인 프로젝트', sub: '혼자 진행하는 프로젝트의 이름을 지어주세요.', ph: '예: LED 깜빡이 회로', w: 340, startW: 56, avatars: 1 },
      team: { label: '팀', title: '팀 프로젝트', sub: '팀원들과 함께 부를 이름을 지어주세요.', ph: '예: 스마트 화분 팀', w: 400, startW: 132, avatars: 3 },
    };
    const AV_COLORS = ['#e5322d', '#3f7cff', '#34d17a'];
    const PERSON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="3.6"/><path d="M5 20c.6-3.6 3.6-5.6 7-5.6s6.4 2 7 5.6"/></svg>';

    /* --- 저장 / 목록 --- */
    const load = () => { try { const a = JSON.parse(localStorage.getItem(STORE) || '[]'); return Array.isArray(a) ? a.filter(p => p && typeof p.name === 'string' && KINDS[p.kind]) : []; } catch { return []; } };
    const save = () => { try { localStorage.setItem(STORE, JSON.stringify(projects)); } catch {} };
    const projects = load();
    const grid = $('projectGrid');
    const fmtDate = t => new Date(t).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' });
    function renderProjects(newId) {
      grid.textContent = '';
      const time = p => p.updatedAt || p.createdAt || 0;
      const list = [...projects].sort(sortMode === 'name' ? (a, b) => a.name.localeCompare(b.name, 'ko', { numeric: true }) || time(b) - time(a) : (a, b) => time(b) - time(a));
      list.forEach((p, i) => {
        const li = document.createElement('li');
        const link = document.createElement('a'); link.className = 'project-card' + (p.id === newId ? ' new' : ''); link.href = '#/project/' + p.id;
        const top = document.createElement('div'); top.className = 'pc-top';
        const no = document.createElement('span'); no.className = 'pc-no'; no.textContent = String(i + 1).padStart(2, '0');
        const kind = document.createElement('span'); kind.className = 'pc-kind'; kind.textContent = KINDS[p.kind].label;
        top.append(no, kind);
        const name = document.createElement('b'); name.textContent = p.name;
        const date = document.createElement('small'); date.textContent = fmtDate(p.createdAt) + ' 생성';
        link.append(top, name, date); li.append(link); grid.append(li);
      });
      $('projectList').classList.toggle('empty', !projects.length);
      $('emptyState').classList.toggle('has-projects', projects.length > 0);
    }
    getProject = id => projects.find(p => p.id === id) || null;
    let justMade = null;
    refreshProjects = () => renderProjects(justMade);
    listProjects = () => [...projects].sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt));
    renderProjects();

    /* --- 모달 --- */
    const ov = $('pmOverlay'), menu = $('pmMenu'), card = $('pmCard'), head = $('pmHead'), b1 = $('pmB1'), b2 = $('pmB2');
    const input = $('pmName'), create = $('pmCreate'), body = $('pmBody'), avBox = $('pmAvatars');
    const rows = [...menu.querySelectorAll('.pm-links li')].map(el => ({ el, s: S(0, 260, 22) }));
    const cRows = [...card.querySelectorAll('.pm-row')].map(el => ({ el, s: S(0, 260, 22) }));
    let av = [];
    const BO = S(0, 300, 30);
    const MW = S(150, 320, 26), MH = S(52, 240, 22), MX = S(0, 380, 24), MP = S(0, 420, 32);
    const CW = S(56, 340, 21), CH = S(56, 230, 21), CP = S(0, 420, 32), GP = S(16, 260, 18);
    let view = null, kind = 'individual', gen = 0, opener = null, raf = 0, last = 0;
    const later = (fn, ms) => { const g = gen; setTimeout(() => { if (g === gen) fn(); }, ms); };
    const reset = s => { s.v = 0; };

    function renderAll() {
      ov.style.opacity = clamp(BO.x, 0, 1).toFixed(3);
      menu.style.width = MW.x.toFixed(2) + 'px';
      menu.style.height = MH.x.toFixed(2) + 'px';
      menu.style.borderRadius = (26 - 4 * clamp(MX.x, 0, 1)).toFixed(2) + 'px';
      menu.style.opacity = clamp(MP.x, 0, 1).toFixed(3);
      menu.style.transform = `translate(-50%,-50%) scale(${(.92 + .08 * MP.x).toFixed(4)})`;
      const x = clamp(MX.x, -.1, 1.1);
      b1.style.transform = `translateY(${(-4 * (1 - x)).toFixed(2)}px) rotate(${(45 * x).toFixed(2)}deg)`;
      b2.style.transform = `translateY(${(4 * (1 - x)).toFixed(2)}px) rotate(${(-45 * x).toFixed(2)}deg)`;
      rows.forEach(r => { r.el.style.opacity = clamp(r.s.x, 0, 1).toFixed(3); r.el.style.transform = `translateY(${((1 - r.s.x) * 18).toFixed(2)}px)`; });
      card.style.width = CW.x.toFixed(2) + 'px';
      card.style.height = CH.x.toFixed(2) + 'px';
      card.style.borderRadius = Math.max(0, Math.min(28, CH.x / 2)).toFixed(2) + 'px';
      card.style.opacity = clamp(CP.x, 0, 1).toFixed(3);
      card.style.transform = `translate(-50%,-50%) scale(${(.92 + .08 * CP.x).toFixed(4)})`;
      av.forEach((a, i) => {
        const dx = av.length > 1 ? (i - (av.length - 1) / 2) * GP.x : 0;
        const rot = av.length > 1 ? 0 : (1 - a.s.x) * -28;
        a.el.style.transform = `translateX(${dx.toFixed(2)}px) rotate(${rot.toFixed(2)}deg) scale(${Math.max(0, a.s.x).toFixed(4)})`;
      });
      cRows.forEach(r => { r.el.style.opacity = clamp(r.s.x, 0, 1).toFixed(3); r.el.style.transform = `translateY(${((1 - r.s.x) * 16).toFixed(2)}px)`; });
    }
    function tick(now) {
      const dt = Math.min((now - last) / 1000, 1 / 30); last = now;
      const all = [BO, MW, MH, MX, MP, CW, CH, CP, GP, ...rows.map(r => r.s), ...cRows.map(r => r.s), ...av.map(a => a.s)];
      for (let k = 0; k < 4; k++) all.forEach(s => step(s, dt / 4));
      renderAll();
      raf = requestAnimationFrame(tick);
    }
    const show = () => { ov.hidden = false; document.querySelector('.workspace').style.overflow = 'hidden'; last = performance.now(); raf = requestAnimationFrame(tick); };
    const hide = () => { cancelAnimationFrame(raf); ov.hidden = true; menu.hidden = true; card.hidden = true; document.querySelector('.workspace').style.overflow = ''; };

    function openMenu() {
      gen++; view = 'menu';
      if (ov.hidden) { BO.x = 0; BO.v = 0; show(); }
      BO.t = 1;
      card.hidden = true; menu.hidden = false;
      MP.x = 0; MW.x = 150; MH.x = 52; MX.x = 0; [MP, MW, MH, MX].forEach(reset); MP.t = 1;
      rows.forEach(r => { r.s.x = 0; r.s.v = 0; r.s.t = 0; });
      renderAll();
      later(() => {
        MW.t = Math.min(320, innerWidth - 32); MH.t = 52 + 4 + rows.length * 64 + 10; MX.t = 1;
        rows.forEach((r, i) => later(() => { r.s.t = 1; }, 80 + i * 55));
      }, 120);
      later(() => rows[0].el.querySelector('button').focus({ preventScroll: true }), 380);
    }
    function collapseMenu() {
      rows.forEach((r, i) => later(() => { r.s.t = 0; }, (rows.length - 1 - i) * 30));
      MW.t = 150; MH.t = 52; MX.t = 0;
      later(() => { MP.t = 0; }, 260);
    }
    function openCard(k) {
      gen++; view = 'card'; kind = k;
      const K = KINDS[k];
      $('pmTitle').textContent = K.title; $('pmSub').textContent = K.sub;
      input.placeholder = K.ph; input.value = ''; create.disabled = true;
      avBox.textContent = '';
      av = Array.from({ length: K.avatars }, (_, i) => {
        const el = document.createElement('span'); el.className = 'pm-av'; el.style.background = AV_COLORS[i]; el.innerHTML = PERSON;
        avBox.append(el); return { el, s: S(0, 520, 16) };
      });
      const W = Math.min(K.w, innerWidth - 32);
      body.style.width = W + 'px'; menu.hidden = true; card.hidden = false;
      const H = 56 + body.offsetHeight;
      CW.x = K.startW; CH.x = 56; CP.x = 0; GP.x = 16; [CW, CH, CP, GP].forEach(reset); CP.t = 1; GP.t = 16;
      cRows.forEach(r => { r.s.x = 0; r.s.v = 0; r.s.t = 0; });
      renderAll();
      later(() => {
        CW.t = W; CH.t = H; GP.t = 46;
        av.forEach((a, i) => later(() => { a.s.t = 1; }, i * 70));
        cRows.forEach((r, i) => later(() => { r.s.t = 1; }, 260 + i * 70));
      }, 60);
      later(() => input.focus({ preventScroll: true }), 620);
    }
    function collapseCard() {
      cRows.forEach((r, i) => later(() => { r.s.t = 0; }, (cRows.length - 1 - i) * 30));
      av.forEach(a => { a.s.t = 0; });
      CW.t = KINDS[kind].startW; CH.t = 56; GP.t = 16;
      later(() => { CP.t = 0; }, 260);
    }
    function pick(k) {
      if (view !== 'menu') return;
      gen++; view = 'busy';
      collapseMenu();
      later(() => openCard(k), 420);
    }
    function back() {
      if (view !== 'card') return;
      gen++; view = 'busy';
      collapseCard();
      later(openMenu, 480);
    }
    function closeAll() {
      if (!view) return;
      const wasCard = view === 'card';
      view = null; gen++;
      if (wasCard) collapseCard(); else collapseMenu();
      later(() => { BO.t = 0; }, 300);
      later(() => { hide(); if (opener && opener.focus) opener.focus({ preventScroll: true }); }, 700);
    }
    function open(from) {
      if (view) return;
      opener = from || document.activeElement;
      openMenu();
    }
    openNewProject = open;

    head.addEventListener('click', closeAll);
    menu.querySelectorAll('[data-kind]').forEach(b => b.addEventListener('click', () => pick(b.dataset.kind)));
    $('pmBack').addEventListener('click', back);
    ov.addEventListener('pointerdown', e => { if (e.target === ov) closeAll(); });
    input.addEventListener('input', () => { create.disabled = !input.value.trim(); });
    card.addEventListener('submit', e => {
      e.preventDefault();
      const name = input.value.trim();
      if (!name || view !== 'card') return;
      const now = Date.now();
      const project = { id: now.toString(36) + Math.random().toString(36).slice(2, 6), name, kind, createdAt: now, updatedAt: now };
      projects.push(project); save();   // 만든 순서대로 뒤에 추가
      justMade = project.id; setTimeout(() => { justMade = null; }, 1500);
      goPage('projects');
      renderProjects(project.id);
      closeAll();
      setTimeout(() => { location.hash = '#/project/' + project.id; }, reduceMotion ? 0 : 320);   // 만든 프로젝트를 바로 엶
    });
    document.addEventListener('keydown', e => {
      if (ov.hidden) return;
      if (e.key === 'Escape') { e.preventDefault(); closeAll(); return; }
      if (e.key === 'Tab') {
        const f = [...ov.querySelectorAll('button, input')].filter(el => !el.disabled && el.offsetParent !== null);
        if (!f.length) return;
        const first = f[0], lastEl = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); lastEl.focus(); }
        else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); first.focus(); }
        else if (!ov.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
      }
    });
