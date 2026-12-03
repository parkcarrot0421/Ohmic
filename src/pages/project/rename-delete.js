part(() => {
    /* 이름 변경 / 삭제 */
    $('pjRename').addEventListener('click', async () => {
      const p = getProject(currentId); if (!p) return;
      const name = await ask({ title: '프로젝트 이름 변경', value: p.name, ok: '저장', placeholder: '프로젝트 이름' });
      if (!name || name === p.name) return;
      p.name = name; p.updatedAt = Date.now(); save(); renderProjects(); showPage('project');
    });
    $('pjDelete').addEventListener('click', async () => {
      const p = getProject(currentId); if (!p) return;
      const ok = await ask({ title: '프로젝트를 삭제할까요?', desc: `"${p.name}" 프로젝트와 올린 사진 기록이 모두 삭제되고 되돌릴 수 없어요.`, ok: '길게 눌러 삭제', danger: true, hold: true });
      if (!ok) return;
      const id = p.id;
      projects.splice(projects.findIndex(x => x.id === id), 1); save();
      deleteProjectPhotos(id).catch(() => {});
      currentId = null; currentRec = null; resetWork();
      renderProjects(); location.hash = '#/projects';
    });

});
