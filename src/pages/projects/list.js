part(() => {
    const STORE = 'ohmic.projects';
    const KINDS = {
      individual: { label: '개인', title: '개인 프로젝트', sub: '혼자 진행하는 프로젝트의 이름을 지어주세요.', ph: '예: LED 깜빡이 회로', w: 340, startW: 56, avatars: 1 },
      team: { label: '팀', title: '팀 프로젝트', sub: '팀원들과 함께 부를 이름을 지어주세요.', ph: '예: 스마트 화분 팀', w: 400, startW: 132, avatars: 3 },
    };
    const AV_COLORS = ['#e5322d', '#3f7cff', '#34d17a'];
    const PERSON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="3.6"/><path d="M5 20c.6-3.6 3.6-5.6 7-5.6s6.4 2 7 5.6"/></svg>';

    /* --- 저장 / 목록 --- */
    const stored = () => { try { const a = JSON.parse(localStorage.getItem(STORE) || '[]'); return Array.isArray(a) ? a.filter(Boolean) : []; } catch { return []; } };
    const load = () => (account ? stored().filter(p => p.owner === account.uid && typeof p.name === 'string' && KINDS[p.kind]) : []);   // 로그인한 계정의 프로젝트만
    const save = () => { if (!account) return; try { localStorage.setItem(STORE, JSON.stringify([...stored().filter(p => p.owner !== account.uid), ...projects])); } catch {} };   // 다른 계정의 프로젝트는 그대로 둠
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
      $('sortMenu').classList.toggle('no-items', !projects.length);   // 정렬할 프로젝트가 없으면 정렬 버튼을 숨김
    }
    getProject = id => projects.find(p => p.id === id) || null;
    let justMade = null;
    refreshProjects = () => renderProjects(justMade);
    listProjects = () => [...projects].sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt));
    renderProjects();

});
