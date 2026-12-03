part(`
      <div class="work-main snap" id="snapMain" hidden>
        <div class="cvgrip" aria-hidden="true"></div>
        <div class="pair-link t" id="snapLinkT"><span></span></div>
        <div class="linkslot edit-slot"><div><div class="linkbar"><span>수정</span><button type="button" data-edit="clear">모두 지우기</button><button type="button" class="lb-done" data-edit="done">끝내기</button></div></div></div>
        <div class="stage-wrap">
          <div class="stage on"><canvas id="snapCv"></canvas></div>
          <button class="card-more" type="button" aria-label="카드 메뉴" aria-haspopup="menu"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5.5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="18.5" cy="12" r="1.7"/></svg></button>
          <button class="cvx-btn snap-load" id="snapLoad" type="button" aria-label="캔버스로 확장"><svg class="i-out" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5h4v4M9 19H5v-4M19 5l-5.5 5.5M5 19l5.5-5.5"/></svg><svg class="i-in" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 9h-4V5M5 15h4v4M15 9l5-5M9 15l-5 5"/></svg></button>
        </div>
        <div class="result" id="snapResult"></div>
        <div class="pair-link b" id="snapLinkB"><span></span></div>
      </div>
      <aside class="circuit snap" id="snapCircuit" aria-label="이전 회로 정보" hidden><div class="cvscale" aria-hidden="true"></div><div id="snapPanelBody"></div></aside>
`);
