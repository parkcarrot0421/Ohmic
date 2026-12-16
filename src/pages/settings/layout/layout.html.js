part(`
<dialog class="set-dlg" id="setDlg" aria-labelledby="setTitle">
  <section class="set" id="setPage">
    <header class="set-head"><h2 id="setTitle">설정</h2><button class="set-x" id="setX" type="button" aria-label="닫기"><span class="pm-tog" aria-hidden="true"><i id="stB1"></i><i id="stB2"></i></span></button></header>
    <div class="set-in-body" id="setBody">
      <div class="set-nav">
        <label class="set-find"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg><input id="setFind" type="search" placeholder="검색" aria-label="설정 검색" autocomplete="off" spellcheck="false"></label>
        <nav class="set-links" aria-label="설정 메뉴">
          <button type="button" data-set="account"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.8"/><path d="M4.5 20c.7-4 3.7-6 7.5-6s6.8 2 7.5 6"/></svg>계정</button>
          <button type="button" data-set="profile"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="10" r="3"/><path d="M6.5 18.5c1-2.4 3-3.5 5.5-3.5s4.5 1.1 5.5 3.5"/></svg>프로필</button>
          <button type="button" data-set="storage"><svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/></svg>저장 공간</button>
          <hr>
          <button type="button" data-set="display"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="12" rx="2"/><path d="M9 21h6M12 17v4"/></svg>화면</button>
          <button type="button" data-set="camera"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l1.6-2.5h6.8L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.6"/></svg>카메라</button>
          <button type="button" data-set="recog"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><circle cx="12" cy="12" r="3.2"/></svg>인식</button>
          <button type="button" data-set="ai"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 3l1.9 5.1L18 10l-5.1 1.9L11 17l-1.9-5.1L4 10l5.1-1.9z"/><path d="M19 15l.7 2.1 2.1.7-2.1.7-.7 2.1-.7-2.1-2.1-.7 2.1-.7z"/></svg>AI</button>
          <hr>
          <button type="button" data-set="privacy"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 5 5.5V11c0 4.8 2.9 8 7 10 4.1-2 7-5.2 7-10V5.5z"/><path d="m9 12 2.2 2.2L15.2 10"/></svg>개인정보 보호</button>
        </nav>
      </div>
      <div class="set-main">
        <button class="set-back" id="setBack" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 6.5-5.5 5.5 5.5 5.5"/></svg>설정</button>
@@include pages/settings/display/display.html
@@include pages/settings/camera/camera.html
@@include pages/settings/recog/recog.html
@@include pages/settings/ai/ai.html
@@include pages/settings/storage/storage.html
@@include pages/settings/account/account.html
@@include pages/settings/profile/profile.html
@@include pages/settings/privacy/privacy.html
        <p class="set-none" id="setNone" hidden>없음</p>
      </div>
    </div>
  </section>
</dialog>
`);
