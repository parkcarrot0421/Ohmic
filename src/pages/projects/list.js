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
      drawNavProjects(list);
    }
    /* 사이드바: '프로젝트' 아래에 목록과 같은 순서로 쌓음. 많으면 앞의 NAV_MAX 개 + 모두 보기 */
    const NAV_MAX = 8;
    const DOC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M14 3v5h5M9 13h6M9 17h6"/></svg>';
    function drawNavProjects(list) {
      const ul = $('navProjects'); ul.textContent = '';
      list.slice(0, NAV_MAX).forEach(p => {
        const li = document.createElement('li'), a = document.createElement('a'), t = document.createElement('span');
        a.href = '#/project/' + p.id; a.dataset.id = p.id; a.title = p.name; a.innerHTML = DOC; t.textContent = p.name; a.append(t); li.append(a); ul.append(li);
      });
      if (list.length > NAV_MAX) {
        const li = document.createElement('li'), a = document.createElement('a'), t = document.createElement('span');
        a.href = '#/projects'; a.className = 'nav-more'; a.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="12" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="18" cy="12" r="1" fill="currentColor"/></svg>';
        t.textContent = '모두 보기'; a.append(t); li.append(a); ul.append(li);
      }
      ul.hidden = !list.length;
      markNavProject();
    }
    getProject = id => projects.find(p => p.id === id) || null;
    let justMade = null;
    refreshProjects = () => renderProjects(justMade);
    listProjects = () => [...projects].sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt));
    renderProjects();

});
