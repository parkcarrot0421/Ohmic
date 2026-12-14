part(`
          <section class="set-panel" id="aiPanel" data-set="ai" hidden>
            <h2>LM Studio</h2>
            <div class="set-row"><span class="set-t"><b>상태</b><small>이 컴퓨터의 LM Studio 서버에 닿는지 확인해요.</small></span><span class="set-ctl"><span class="cam-state" id="aiState" role="status"></span><button class="ghost set-ic" type="button" id="aiAgain" aria-label="다시 확인"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/></svg></button></span></div>
            <form class="set-row" id="aiUrlForm" novalidate><span class="set-t"><b>서버 주소</b><small>비워 두면 1234와 1235 포트를 찾아봐요. LM Studio에 나온 주소를 넣어도 돼요.</small></span><span class="set-ctl"><input class="set-in ai-url" id="aiUrl" placeholder="자동 (1234, 1235)" aria-label="LM Studio 서버 주소" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="120"><button class="ghost" type="submit">저장</button></span></form>
            <div class="set-row"><span class="set-t"><b><label for="aiModel">모델</label></b><small>사진을 볼 수 있는 모델(Vision)을 골라요.</small></span><select class="set-in ai-model" id="aiModel"></select></div>
            <h2>처음 설정</h2>
            <div class="set-row"><span class="set-t"><b>LM Studio 준비</b><small>LM Studio에서 Vision 모델을 받고, Developer 탭에서 서버를 켠 뒤 Enable CORS를 켜요. 사진과 코드는 이 컴퓨터 밖으로 나가지 않아요.</small></span></div>
          </section>
`);
