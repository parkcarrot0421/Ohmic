part(() => {
  const resetMenu = makeShootPop($('reset'), () => { fileIn.value = ''; fileIn.click(); }, '다른 사진', async () => { const f = await piShoot(); if (f) handle(f); });
  $('reset').addEventListener('click', e => resetMenu.toggle(e.detail === 0));
});
