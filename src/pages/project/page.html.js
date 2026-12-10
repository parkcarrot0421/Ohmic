part(`
    <div class="view" id="view-project" hidden>
      <section class="project-page">
@@include pages/project/header.html
        <div id="pjSolo">
@@include pages/project/tabs.html
@@include pages/project/work/page.html
@@include pages/project/code/page.html
@@include pages/project/view3d/view3d.html
@@include pages/project/history/history.html
@@include pages/project/info/info.html
        </div>
      </section>
    </div>
`);
