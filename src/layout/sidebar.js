part(() => {
  const appSidebar = $('appSidebar'), sidebarToggle = $('sidebarToggle');
  const setSidebarCollapsed = collapsed => {
    appSidebar.classList.toggle('collapsed', collapsed);
    sidebarToggle.setAttribute('aria-expanded', String(!collapsed));
    sidebarToggle.setAttribute('aria-label', collapsed ? '사이드바 펼치기' : '사이드바 접기'); sidebarToggle.title = sidebarToggle.getAttribute('aria-label');
    appSidebar.querySelectorAll('.nav-item').forEach(a => { if (collapsed) a.title = a.textContent.trim(); else a.removeAttribute('title'); });   // 접으면 글자가 숨으니 마우스를 올리면 이름이 보이게
    const acct = $('acctBtn'); if (collapsed) acct.title = '내 메뉴'; else acct.removeAttribute('title');
  };
  sidebarToggle.addEventListener('click', () => { const c = !appSidebar.classList.contains('collapsed'); setSidebarCollapsed(c); try { localStorage.setItem('ohmic.sidebar', c ? 'collapsed' : ''); } catch {} });
  try { if (localStorage.getItem('ohmic.sidebar')) setSidebarCollapsed(true); } catch {}
});
