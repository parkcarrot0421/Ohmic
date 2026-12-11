part(() => {
    /* 화면 테마: system(기기 설정을 따름) | light | dark. <html data-theme> 로 theme.css 의 색을 고름 */
    const THEME_KEY = 'ohmic.theme';
    const getTheme = () => { try { const t = localStorage.getItem(THEME_KEY); return t === 'light' || t === 'dark' ? t : 'system'; } catch { return 'system'; } };
    const setTheme = t => { if (t === 'system') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t; };
    setTheme(getTheme());
    document.querySelectorAll('input[name=setTheme]').forEach(r => {
      r.checked = r.value === getTheme();
      r.addEventListener('change', () => { if (!r.checked) return; try { if (r.value === 'system') localStorage.removeItem(THEME_KEY); else localStorage.setItem(THEME_KEY, r.value); } catch {} setTheme(r.value); });
    });
    addEventListener('storage', e => { if (e.key === THEME_KEY) { setTheme(getTheme()); document.querySelectorAll('input[name=setTheme]').forEach(r => { r.checked = r.value === getTheme(); }); } });
});
