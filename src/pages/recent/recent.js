part(() => {
    /* 최근 작업: 모든 프로젝트의 최근 사진. 누르면 그 프로젝트에서 그 사진을 엶 */
    const allPhotos = () => dbDo('readonly', st => st.getAll());
    let recentToken = 0;
    renderRecent = () => {
      const my = ++recentToken;
      allPhotos().then(list => {
        if (my !== recentToken) return;
        const g = $('recentGrid'); g.textContent = '';
        list = list.filter(r => getProject(r.projectId)).sort((a, b) => b.createdAt - a.createdAt).slice(0, 24);
        $('recentEmpty').hidden = list.length > 0;
        list.forEach(r => {
          const li = document.createElement('li'), c = document.createElement('button'), img = new Image(), info = document.createElement('div'), nm = document.createElement('b'), meta = document.createElement('small');
          li.className = 'photo-item'; c.type = 'button'; c.className = 'photo-card'; img.alt = ''; img.src = r.thumb || ''; info.className = 'pi';
          nm.textContent = getProject(r.projectId).name; meta.textContent = `${r.name} · ${fmtDT(r.createdAt)}`; info.append(nm, meta); c.append(img, info);
          c.addEventListener('click', () => { const p = getProject(r.projectId); if (!p) return; const same = currentId === p.id; p.lastPhoto = r.id; save(); location.hash = '#/project/' + p.id; if (same) openPhoto(r.id); });
          li.append(c); g.append(li);
        });
      }).catch(() => { $('recentEmpty').hidden = false; });
    };
});
