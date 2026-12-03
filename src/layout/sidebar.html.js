part(`
  <aside class="sidebar" id="appSidebar" aria-label="주 메뉴">
    <div class="sidebar-panel">
      <div class="sidebar-head">
        <div class="brand"><span class="brand-mark">O</span><span class="brand-name">Ohmic<span class="brand-user" id="brandUser"></span></span></div>
        <button class="sidebar-toggle" id="sidebarToggle" type="button" aria-label="사이드바 접기" aria-expanded="true"><svg viewBox="0 0 24 24"><path d="m14.5 6.5-5.5 5.5 5.5 5.5"/></svg></button>
      </div>
      <nav class="nav">
        <a class="nav-item active" href="#/projects" data-page="projects" aria-current="page"><svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg><span>프로젝트</span></a>
        <a class="nav-item" href="#/recent" data-page="recent"><svg viewBox="0 0 24 24"><path d="M4 5h16v14H4z"/><path d="M8 9h8M8 13h5"/></svg><span>최근 작업</span></a>
        <a class="nav-item" id="settingsLink" href="#/settings" data-page="settings"><svg viewBox="0 0 24 24"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/><circle cx="12" cy="12" r="3.5"/></svg><span>설정</span></a>
      </nav>
    </div>
  </aside>
`);
