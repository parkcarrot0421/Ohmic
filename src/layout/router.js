part(() => {
  // 페이지 이동: #/projects · #/recent (새로고침·뒤로가기 지원). #/settings 는 보던 화면 위에 설정 창을 엶
  const PAGES = { projects: '프로젝트', recent: '최근 작업', project: '프로젝트' };
  const navItems = [...document.querySelectorAll('#appSidebar .nav-item')];
  let renderRecent = () => {}, openSettings = () => {}, lastHash = '#/projects';   // openSettings(메뉴): 설정 블록에서 연결
  let refreshProjects = () => {};       // 프로젝트 목록을 정렬 순서대로 다시 그림 (새 프로젝트 블록에서 연결)
  let getProject = () => null;          // 새 프로젝트 블록에서 연결
  let renderProjectView = () => {};
  const parseHash = () => { const m = location.hash.match(/^#\/(\w+)(?:\/([\w-]+))?/); return { page: m ? m[1] : 'projects', id: m && m[2] }; };
  const pageFromHash = () => parseHash().page;
  const showPage = name => {
    if (name === 'settings') { const { id } = parseHash(); location.replace(lastHash); openSettings(id); return; }
    if (!PAGES[name]) name = 'projects';
    let title = PAGES[name];
    if (name === 'recent') renderRecent();
    if (name === 'projects') refreshProjects();            // 다른 화면에서 고친 내용이 순서에 반영되게
    if (name === 'project') {
      const project = getProject(parseHash().id);
      if (!project) { location.replace('#/projects'); return; }
      renderProjectView(project);
      title = project.name;
    }
    const navKey = name === 'project' ? 'projects' : name;   // 프로젝트 안에서도 사이드바는 '프로젝트' 유지
    if (name === pageFromHash()) lastHash = location.hash || '#/projects';
    Object.keys(PAGES).forEach(key => { $('view-' + key).hidden = key !== name; });
    navItems.forEach(link => {
      const on = link.dataset.page === navKey;
      link.classList.toggle('active', on);
      if (on) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
    });
    document.querySelectorAll('.page-only').forEach(el => { el.hidden = el.dataset.for !== name; });
    $('pageTitle').textContent = title;
    document.title = name === 'projects' ? 'Ohmic' : title + ' · Ohmic';
    document.querySelector('.workspace').scrollTop = 0;
  };
  const goPage = name => { if (pageFromHash() === name) showPage(name); else location.hash = '#/' + name; };
  window.addEventListener('hashchange', () => showPage(pageFromHash()));
  // 첫 화면 표시는 프로젝트 목록을 불러온 뒤(새 프로젝트 블록 끝)에 합니다.

});
