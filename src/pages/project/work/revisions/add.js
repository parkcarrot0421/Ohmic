part(() => {
    async function addRevision(file) {
      const par = currentRec; if (!file || !par || !currentId) return;
      if (!(file.type.startsWith('image/') || /\.(jpe?g|jfif|png|webp|gif|bmp)$/i.test(file.name))) { notify('이미지 파일을 올려주세요.'); return; }
      const d = captureSnap(); if (!d) return;
      par.snap = d; par.sum = d.sum || par.sum; await saveRec(par);   // 지금 사진을 먼저 얼려 두고
      handle(file, { parent: par.id, seq: stateSeq });                                // 수정본을 같은 방식으로 새로 분석
    }
    const revBtn = rvAdd.querySelector('.rev-add'), revFile = $('revFile');
    /* '+ 수정본' 을 누르면 [사진 찍기 · 업로드] 팝업 (makeShootPop) */
    const revMenu = makeShootPop(revBtn, () => { revFile.value = ''; revFile.click(); }, '수정본 추가', async () => {
      const lab = revBtn.querySelector('span'), t0 = lab.textContent; lab.textContent = '촬영 대기 중…'; revBtn.disabled = true; revBtn.setAttribute('aria-busy', 'true');
      const f = await piShoot(); lab.textContent = t0; revBtn.disabled = false; revBtn.removeAttribute('aria-busy'); if (f) addRevision(f);
    });
    revBtn.addEventListener('click', e => revMenu.toggle(e.detail === 0));
    new MutationObserver(() => { if (!rvAdd.classList.contains('on')) revMenu.close(); }).observe(rvAdd, { attributes: true, attributeFilter: ['class'] });
    revFile.addEventListener('change', () => addRevision(revFile.files[0]));
    revBtn.addEventListener('dragover', e => { e.preventDefault(); revBtn.classList.add('over'); });
    revBtn.addEventListener('dragleave', () => revBtn.classList.remove('over'));
    revBtn.addEventListener('drop', e => { e.preventDefault(); revBtn.classList.remove('over'); addRevision(e.dataTransfer && e.dataTransfer.files[0]); });

});
