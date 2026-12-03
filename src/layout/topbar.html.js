part(`
    <header class="topbar">
      <a class="back-link page-only" data-for="project" href="#/projects" aria-label="프로젝트 목록으로" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 6.5-5.5 5.5 5.5 5.5"/></svg></a>
      <h1 id="pageTitle">프로젝트</h1>
      <div class="topbar-actions">
@@include layout/search.html
@@include pages/projects/sort.html
        <button class="new-project page-only" data-for="projects" type="button" id="newProject">+ 새 프로젝트</button>
      </div>
    </header>
`);
