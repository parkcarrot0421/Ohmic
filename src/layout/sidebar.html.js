part(`
  <aside class="sidebar" id="appSidebar" aria-label="주 메뉴">
    <div class="sidebar-panel">
      <div class="sidebar-head">
        <button class="sidebar-toggle" id="sidebarToggle" type="button" aria-label="사이드바 접기" aria-expanded="true"><svg viewBox="0 0 24 24"><path d="m14.5 6.5-5.5 5.5 5.5 5.5"/></svg></button>
      </div>
      <nav class="nav">
        <a class="nav-item active" href="#/projects" data-page="projects" aria-current="page"><svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg><span>프로젝트</span></a>
        <ul class="nav-sub" id="navProjects" aria-label="내 프로젝트" hidden></ul>
        <a class="nav-item" href="#/recent" data-page="recent"><svg viewBox="0 0 24 24"><path d="M4 5h16v14H4z"/><path d="M8 9h8M8 13h5"/></svg><span>최근 작업</span></a>
      </nav>
      <button class="brand" id="acctBtn" type="button" aria-label="내 메뉴" aria-haspopup="menu" aria-expanded="false"><span class="brand-mark" aria-hidden="true">O</span><span class="brand-name" id="brandName">Ohmic</span></button>
    </div>
  </aside>
`);
