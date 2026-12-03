part(() => {
    /* 사진 기록 */
    let histToken = 0;
    function updateStats() {
      const p = getProject(currentId); if (!p) return;
      $('pjStats').textContent = `사진 ${lastCount}장 · 생성 ${fmtDate(p.createdAt)} · 마지막 수정 ${fmtDT(p.updatedAt || p.createdAt)}`;
    }
    function renderHistory() {
      if (!currentId) return Promise.resolve();
      const my = ++histToken, grid2 = $('photoGrid');
      return photosOf(currentId).then(list => {
        if (my !== histToken) return;
        list.sort((a, b) => b.createdAt - a.createdAt);   // 최신 사진이 위
        lastCount = list.length; $('histCount').textContent = list.length; updateStats();
        grid2.textContent = '';
        $('histEmpty').textContent = '아직 올린 사진이 없어요. 작업 탭에서 브레드보드 사진을 올려 보세요.';
        $('histEmpty').hidden = list.length > 0;
        list.forEach(rec => {
          const li = document.createElement('li'); li.className = 'photo-item';
          const card = document.createElement('button'); card.type = 'button';
          card.className = 'photo-card' + (currentRec && currentRec.id === rec.id ? ' current' : '');
          const img = new Image(); img.alt = ''; img.src = rec.thumb || '';
          const info = document.createElement('div'); info.className = 'pi';
          const nm = document.createElement('b'); nm.textContent = rec.name;
          const meta = document.createElement('small'); meta.textContent = `구멍 ${rec.holes}개 · ${fmtDT(rec.createdAt)}`;
          info.append(nm, meta); card.append(img, info);
          card.addEventListener('click', () => openPhoto(rec.id));
          const del = document.createElement('button'); del.type = 'button'; del.className = 'photo-del'; del.textContent = '×'; del.setAttribute('aria-label', rec.name + ' 삭제');
          del.addEventListener('click', () => removePhoto(rec));
          li.append(card, del); grid2.append(li);
        });
      }).catch(() => {
        if (my !== histToken) return;
        grid2.textContent = ''; $('histEmpty').hidden = false;
        $('histEmpty').textContent = '이 브라우저에서는 사진 기록을 저장하거나 불러올 수 없어요.';
      });
    }
});
