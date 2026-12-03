part(() => {
  // 점퍼 연결 모드에 맞춰 버튼·안내 바 상태 동기화
  function syncLinkUI() {
    $('linkBtn').setAttribute('aria-pressed', String(linking));
    syncBar($('linkSlot'), $('linkBar'), linking);
    document.querySelector('.work-main:not(.snap)').classList.toggle('linking', linking);
    document.querySelectorAll('.edit-slot').forEach(sl => { const m = sl.closest('.work-main'); syncBar(sl, sl.querySelector('.linkbar'), m === editEl); m.classList.toggle('editing', m === editEl); });
  }
  function syncBar(slot, bar2, on) {
    if (on && slot.classList.contains('open')) return;
    if (on) {                       // 빈 칸이 열려 사진이 내려가고, 그 자리에 팝업이 튀어오름
      bar2.classList.remove('leaving');
      bar2.style.animation = 'none'; void bar2.offsetWidth; bar2.style.animation = '';
      slot.classList.add('open');
    } else if (slot.classList.contains('open')) {   // 팝업이 가라앉고 사진이 같은 곡선으로 올라옴
      bar2.classList.add('leaving');
      slot.classList.remove('open');
    }
  }
});
