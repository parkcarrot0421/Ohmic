part(`
    <div class="view" id="view-settings" hidden>
      <section class="set" id="setPage">
        <div class="set-nav">
          <label class="set-find"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg><input id="setFind" type="search" placeholder="검색" aria-label="설정 검색" autocomplete="off" spellcheck="false"></label>
          <nav class="set-links" aria-label="설정">
            <a href="#/settings/display" data-set="display"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="12" rx="2"/><path d="M9 21h6M12 17v4"/></svg>화면</a>
            <a href="#/settings/camera" data-set="camera"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l1.6-2.5h6.8L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.6"/></svg>카메라</a>
            <a href="#/settings/storage" data-set="storage"><svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/></svg>저장 공간</a>
            <a href="#/settings/account" data-set="account"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.8"/><path d="M4.5 20c.7-4 3.7-6 7.5-6s6.8 2 7.5 6"/></svg>계정</a>
          </nav>
        </div>
        <div class="set-main">
          <a class="set-back" href="#/settings"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 6.5-5.5 5.5 5.5 5.5"/></svg>설정</a>
@@include pages/settings/display/display.html
@@include pages/settings/camera/camera.html
@@include pages/settings/storage/storage.html
@@include pages/settings/account/account.html
          <p class="set-none" id="setNone" hidden>없음</p>
        </div>
      </section>
    </div>
`);
