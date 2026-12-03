part(`
<div class="pm-overlay" id="pmOverlay" hidden>
  <div class="pm-menu" id="pmMenu" role="dialog" aria-modal="true" aria-label="새 프로젝트 만들기" hidden>
    <button class="pm-head" id="pmHead" type="button" aria-label="닫기"><span class="pm-brand">새 프로젝트</span><span class="pm-tog" aria-hidden="true"><i id="pmB1"></i><i id="pmB2"></i></span></button>
    <ul class="pm-links">
      <li><button type="button" data-kind="individual"><span class="pm-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="3.6"/><path d="M5 20c.6-3.6 3.6-5.6 7-5.6s6.4 2 7 5.6"/></svg></span><span class="pm-txt"><b>개인 프로젝트</b><small>혼자 진행해요</small></span><span class="pm-chip">1명</span></button></li>
      <li><button type="button" data-kind="team"><span class="pm-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8.5" r="3.2"/><path d="M3 19.5c.5-3.2 3-5 6-5s5.5 1.8 6 5"/><circle cx="17" cy="9.5" r="2.5"/><path d="M16.5 14.6c2.4.1 4.1 1.6 4.5 4.4"/></svg></span><span class="pm-txt"><b>팀 프로젝트</b><small>함께 진행해요</small></span><span class="pm-chip">여러 명</span></button></li>
    </ul>
  </div>
  <form class="pm-card" id="pmCard" role="dialog" aria-modal="true" aria-labelledby="pmTitle" novalidate hidden>
    <div class="pm-avatars" id="pmAvatars" aria-hidden="true"></div>
    <div class="pm-body" id="pmBody">
      <div class="pm-row"><h3 id="pmTitle"></h3><p id="pmSub"></p></div>
      <label class="pm-field pm-row"><span class="sr-only" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">프로젝트 이름</span><input id="pmName" type="text" maxlength="40" autocomplete="off" spellcheck="false"></label>
      <div class="pm-actions pm-row"><button type="button" class="pm-back" id="pmBack">뒤로</button><button type="submit" class="pm-create" id="pmCreate" disabled>만들기</button></div>
    </div>
  </form>
</div>
`);
