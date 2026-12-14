part(`
@@include shared/effects.html
<div class="app-shell">
@@include layout/sidebar.html
  <section class="workspace">
@@include layout/topbar.html
    <main>
@@include pages/projects/list.html
@@include pages/project/page.html
@@include pages/recent/recent.html
    </main>
  </section>
</div>


@@include pages/login/login.html
@@include pages/projects/new-project.html
@@include pages/settings/layout/layout.html
@@include layout/account-menu.html

@@include shared/dialog/dialog.html
@@include layout/help/help.html

@@include pages/project/work/view-settings/dialog.html
@@include pages/project/work/wire-edit/panel.html
@@include pages/project/work/camera/viewer.html
@@include pages/project/work/camera/crop.html
@@include pages/project/work/camera/connect.html

`);
