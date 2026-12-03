part(() => {
  const updatePick = () => pickUI.sync();
  const closePick = () => {
    cancelHide(); pickFor = null; pickUI.hide();
    if (hover !== -1) { hover = -1; render(); }
  };
  const showPick = e => {
    cancelHide();
    if (pick.classList.contains('on') && pickFor === wires[hover]) { updatePick(); return; }   // 같은 선이면 창을 고정 (마우스를 따라다니지 않음)
    pickFor = wires[hover];
    pickUI.show(wires[hover], e.clientX, e.clientY);
  };
  document.addEventListener('pointerdown', e => { if (pick.classList.contains('on') && !pick.contains(e.target) && e.target !== cv) closePick(); });   // 바깥을 누르면 닫힘
  document.querySelector('.workspace').addEventListener('wheel', () => { if (pick.classList.contains('on')) closePick(); }, { passive: true });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && pick.classList.contains('on')) closePick(); });
});
