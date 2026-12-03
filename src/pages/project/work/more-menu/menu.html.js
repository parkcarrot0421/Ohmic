part(`
        <div class="more" id="more">
          <button class="ghost tb-btn more-trigger" id="moreBtn" type="button" aria-haspopup="menu" aria-expanded="false" aria-label="더보기"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></svg></button>
          <div class="more-menu" id="moreMenu" role="dialog" aria-label="더보기">
            <button class="mm-item" id="settingsBtn" type="button" aria-haspopup="dialog">분석 설정</button>
            <div class="mm-row">
            <code class="cp-code" id="cpCode"><span class="dim">{ }</span> 구멍 좌표 · JSON</code>
            <button class="cp-btn" id="copy" type="button" aria-label="좌표를 JSON으로 복사">
              <span class="cp-ic" aria-hidden="true">
                <svg class="cp-i-copy" viewBox="0 0 24 24"><rect x="8.5" y="8.5" width="11" height="11" rx="3"/><path d="M15.5 8.5V7a2.5 2.5 0 0 0-2.5-2.5H7A2.5 2.5 0 0 0 4.5 7v6A2.5 2.5 0 0 0 7 15.5h1.5"/></svg>
                <svg class="cp-i-ok" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>
              </span>
              <span class="cp-roll"><span class="cp-w"><b>복사</b><b>복사됨</b><b>복사 실패</b></span></span>
            </button></div>
          </div>
        </div>
`);
