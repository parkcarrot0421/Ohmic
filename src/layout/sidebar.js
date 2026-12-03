part(() => {
  const appSidebar = $('appSidebar'), sidebarToggle = $('sidebarToggle');
  const setSidebarCollapsed = collapsed => {
    appSidebar.classList.toggle('collapsed', collapsed);
    sidebarToggle.setAttribute('aria-expanded', String(!collapsed));
    sidebarToggle.setAttribute('aria-label', collapsed ? '사이드바 펼치기' : '사이드바 접기');
  };
  sidebarToggle.addEventListener('click', () => { const c = !appSidebar.classList.contains('collapsed'); setSidebarCollapsed(c); try { localStorage.setItem('ohmic.sidebar', c ? 'collapsed' : ''); } catch {} });
  try { if (localStorage.getItem('ohmic.sidebar')) setSidebarCollapsed(true); } catch {}
});
