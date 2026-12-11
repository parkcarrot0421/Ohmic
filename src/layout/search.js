part(() => {
  const commandPalette = $('commandPalette'), commandTrigger = $('commandTrigger'), projectSearch = $('projectSearch');
  const commandRows = [...document.querySelectorAll('.command-row')];
  const commandList = $('commandList'), allRows = () => [...commandList.querySelectorAll('.command-row')];
  let pickProject = false, listProjects = () => [];        // pickProject: '사진 올리기'를 눌러 올릴 프로젝트를 고르는 중. listProjects 는 새 프로젝트 블록에서 연결
  function drawCommands() {                                // 명령 + 이름이 맞는 프로젝트
    const q = projectSearch.value.trim().toLowerCase();
    commandList.querySelectorAll('[data-project]').forEach(b => b.parentElement.remove());
    commandRows.forEach(row => row.classList.toggle('hidden', pickProject || (!!q && !row.textContent.toLowerCase().includes(q))));
    if (q || pickProject) listProjects().filter(p => p.name.toLowerCase().includes(q)).slice(0, 7).forEach(p => {
      const li = document.createElement('li'), b = document.createElement('button'), t = document.createElement('span'), k = document.createElement('small');
      b.type = 'button'; b.className = 'command-row'; b.dataset.project = p.id; t.textContent = p.name; k.textContent = '프로젝트'; b.append(t, k);
      b.addEventListener('click', () => runProject(p.id)); li.append(b); commandList.append(li);
    });
    $('commandEmpty').classList.toggle('show', visibleCommands().length === 0);
    commandIndex = 0; markCommand();
  }
  function runProject(id) {
    const up = pickProject; setCommandPalette(false); location.hash = '#/project/' + id;
    if (up) setTimeout(uploadHere, 60);                    // 프로젝트 화면으로 바뀐 뒤 파일 고르기
  }
  let commandIndex = 0;
  const visibleCommands = () => allRows().filter(row => !row.classList.contains('hidden'));
  const markCommand = () => {
    const commands = visibleCommands();
    commandIndex = Math.min(commandIndex, Math.max(0, commands.length - 1));
    allRows().forEach(row => row.classList.toggle('active', row === commands[commandIndex]));
  };
  const setCommandPalette = open => {
    commandPalette.classList.toggle('open', open);
    commandTrigger.setAttribute('aria-expanded', String(open));
    if (!open) { projectSearch.value = ''; pickProject = false; projectSearch.placeholder = '프로젝트 또는 명령 검색'; }
    drawCommands(); if (open) projectSearch.focus();
  };
  let openNewProject = () => {};
  let openHelp = () => {};                                 // layout/help 에서 채움
  const runCommand = command => {
    if (command === 'upload' && parseHash().page !== 'project' && listProjects().length) {   // 프로젝트 밖: 어디에 올릴지 먼저 고름
      pickProject = true; projectSearch.value = ''; projectSearch.placeholder = '어느 프로젝트에 올릴까요?'; drawCommands(); projectSearch.focus(); return;
    }
    setCommandPalette(false);
    if (command === 'new-project') openNewProject(commandTrigger);
    if (command === 'upload' && !uploadHere()) openNewProject(commandTrigger);
    if (command === 'home') goPage('projects');
    if (command === 'settings') openSettings();
    if (command === 'keys') openHelp('keys');
    if (command === 'guide') openHelp('guide');
  };
  commandTrigger.addEventListener('click', () => setCommandPalette(!commandPalette.classList.contains('open')));
  projectSearch.addEventListener('input', () => {
    drawCommands();
  });
  projectSearch.addEventListener('keydown', e => {
    const commands = visibleCommands();
    if (e.key === 'ArrowDown') { e.preventDefault(); commandIndex = (commandIndex + 1) % Math.max(commands.length, 1); markCommand(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); commandIndex = (commandIndex - 1 + commands.length) % Math.max(commands.length, 1); markCommand(); }
    if (e.key === 'Enter' && commands[commandIndex]) { e.preventDefault(); const c = commands[commandIndex]; c.dataset.project ? runProject(c.dataset.project) : runCommand(c.dataset.command); }
  });
  commandPalette.addEventListener('keydown', e => {      // 목록 버튼에 포커스가 있어도 Esc 로 닫힘
    if (e.key === 'Escape' && commandPalette.classList.contains('open')) { e.preventDefault(); setCommandPalette(false); commandTrigger.focus(); }
  });
  commandPalette.addEventListener('focusout', e => {      // Tab 으로 패널 밖에 나가면 닫음 (열린 채 남지 않게)
    if (e.relatedTarget && !commandPalette.contains(e.relatedTarget)) setCommandPalette(false);
  });
  commandRows.forEach(row => row.addEventListener('click', () => runCommand(row.dataset.command)));
  document.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && !document.querySelector('dialog[open]')) { e.preventDefault(); setCommandPalette(true); } });
  document.addEventListener('pointerdown', e => { if (!commandPalette.contains(e.target)) setCommandPalette(false); });

});
