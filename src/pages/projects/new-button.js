part(() => {
  $('newProject').addEventListener('click', () => openNewProject($('newProject')));
  $('emptyNew').addEventListener('click', () => openNewProject($('emptyNew')));
});
