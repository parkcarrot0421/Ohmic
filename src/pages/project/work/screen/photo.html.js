part(`
      <div class="work-main">
        <div class="cvgrip" aria-hidden="true"></div>
        <div class="warn" id="warn"></div>
        <div class="linkslot" id="linkSlot"><div><div class="linkbar" id="linkBar"><span>구멍 두 곳을 차례로 눌러 점퍼선을 이어요</span><button type="button" id="linkClear">모두 지우기</button><button type="button" class="lb-done" id="linkDone">끝내기</button></div></div></div>
        <div class="linkslot edit-slot"><div><div class="linkbar"><span>수정</span><button type="button" data-edit="clear">모두 지우기</button><button type="button" class="lb-done" data-edit="done">끝내기</button></div></div></div>
        <div class="stage-wrap">
        <div class="stage" id="stage">
          <canvas id="cv"></canvas>
        </div>
        <button class="card-more" type="button" aria-label="카드 메뉴" aria-haspopup="menu"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5.5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="18.5" cy="12" r="1.7"/></svg></button>
        <button class="cvx-btn" id="cvxBtn" type="button" aria-label="캔버스로 확장" aria-pressed="false">
            <svg class="i-out" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5h4v4M9 19H5v-4M19 5l-5.5 5.5M5 19l5.5-5.5"/></svg>
            <svg class="i-in" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 9h-4V5M5 15h4v4M15 9l5-5M9 15l-5 5"/></svg>
          </button>
        </div>
        <div class="msg" id="msg"></div>
@@include pages/project/work/result/result.html
@@include pages/project/work/revisions/add-button.html
      </div>
`);
