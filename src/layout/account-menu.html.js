part(`
<div class="card-pop acct-pop" id="acctPop" role="menu" aria-label="내 메뉴" tabindex="-1" hidden>
  <div class="cp-main" id="acctMain">
    <button class="cp-item acct-me" type="button" role="menuitem" data-set-go="account"><span class="brand-mark" aria-hidden="true">O</span><span class="acct-id"><b id="acctId">Ohmic</b><small>이 브라우저에 저장</small></span></button>
    <hr>
    <button class="cp-item" type="button" role="menuitem" data-set-go="storage"><svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/></svg>저장 공간<span class="acct-val" id="amStore"></span></button>
    <button class="cp-item" type="button" role="menuitem" data-set-go="display"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>화면 설정</button>
    <button class="cp-item" type="button" role="menuitem" data-set-go="profile"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="10" r="3"/><path d="M6.5 18.5c1-2.4 3-3.5 5.500-3.500s4.500 1.100 5.500 3.500"/></svg>프로필</button>
    <button class="cp-item" type="button" role="menuitem" data-set-go=""><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.800 14.300 5l3.100-.4.900 3 2.700 1.600L19.700 12l1.300 2.800-2.700 1.600-.9 3-3.100-.4L12 21.200 9.700 19l-3.100.4-.9-3L3 14.800 4.300 12 3 9.200l2.700-1.600.9-3 3.100.4z"/><circle cx="12" cy="12" r="3.200"/></svg>설정<kbd id="acctKey">⌘,</kbd></button>
    <hr>
    <button class="cp-item" id="acctHelp" type="button" role="menuitem" aria-haspopup="menu" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.600"/><path d="m5.700 5.700 3.700 3.700M14.600 14.600l3.700 3.700M18.300 5.700l-3.700 3.700M9.400 14.600l-3.700 3.700"/></svg>도움말<svg class="cp-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>
    <button class="cp-item" type="button" role="menuitem" data-acct="out"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9"/></svg>로그아웃</button>
  </div>
  <div class="cp-sub acct-sub" id="acctSub" role="menu" aria-label="도움말" hidden>
    <button class="cp-back" id="acctBack" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg><span>도움말</span></button>
    <button class="cp-item" type="button" role="menuitem" data-acct="news"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.500" y="8" width="17" height="4.500" rx="1"/><path d="M5 12.500V20h14v-7.500M12 8v12M12 8C9 8 7 7 7 5.300S8.300 3 9.300 3C11 3 12 5.500 12 8zM12 8c3 0 5-1 5-2.700S15.700 3 14.700 3C13 3 12 5.500 12 8z"/></svg>새로운 기능</button>
    <hr>
    <button class="cp-item" type="button" role="menuitem" data-set-go="camera"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l1.600-2.500h6.800L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.600"/></svg>파이 카메라 설정</button>
    <button class="cp-item" type="button" role="menuitem" data-acct="keys"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.500" y="6" width="19" height="12" rx="2.500"/><path d="M6.500 10h.01M10.200 10h.01M13.800 10h.01M17.500 10h.01M8 14h8"/></svg>키보드 단축키</button>
    <button class="cp-item" type="button" role="menuitem" data-acct="guide"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6.500C10.200 5 7.500 4.500 4 4.500v13.500c3.500 0 6.200.5 8 2 1.800-1.500 4.500-2 8-2V4.500c-3.500 0-6.200.5-8 2zM12 6.500V20"/></svg>사용자 가이드</button>
    <button class="cp-item" type="button" role="menuitem" data-set-go="privacy"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 5 5.500V11c0 4.800 2.900 8 7 10 4.100-2 7-5.200 7-10V5.500z"/><path d="m9 12 2.200 2.200L15.200 10"/></svg>개인정보 보호</button>
  </div>
</div>
`);
