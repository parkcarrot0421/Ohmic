part(`
          <section class="set-panel" id="camPanel" data-set="camera" hidden>
            <h2>연결</h2>
            <div class="set-row"><span>상태</span><span class="set-ctl"><span class="cam-state" id="camState" role="status"></span><button class="ghost" type="button" id="camRelink" data-on hidden>다시 연결</button><button class="ghost set-ic" type="button" id="camAgain" aria-label="다시 확인" data-on><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/></svg></button></span></div>
            <div class="set-row" data-off><span>파이</span><button class="new-project" type="button" id="camLink">연결</button></div>
            <h2 data-off data-other>다른 방법</h2>
            <form class="set-row" id="camPair" data-off data-other novalidate><span>숫자로 연결</span><span class="set-ctl"><input class="set-in" id="camHost" placeholder="ohmic.local" aria-label="파이 이름 또는 주소" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="80"><input class="set-in cam-code" id="camCode" placeholder="000000" aria-label="파이 화면의 6자리 숫자" inputmode="numeric" autocomplete="off" maxlength="7"><button class="ghost" type="submit">연결</button></span></form>
            <div class="set-row" data-off data-other><span>주소로 연결</span><button class="ghost" type="button" id="setPiBtn">입력</button></div>
            <div class="set-row" data-on><span>연결 끊기</span><button class="ghost danger" type="button" id="camOff">끊기</button></div>
            <h2 data-on>촬영</h2>
            <div class="set-row" data-on><span id="camModeL">촬영 버튼</span><span class="seg" role="radiogroup" aria-labelledby="camModeL"><label><input type="radio" name="camMode" value="pi"><span>파이</span></label><label><input type="radio" name="camMode" value="web"><span>웹</span></label></span></div>
            <div class="set-row" data-on><span id="camTurnL">방향</span><span class="seg" role="radiogroup" aria-labelledby="camTurnL"><label><input type="radio" name="camTurn" value="0"><span>0°</span></label><label><input type="radio" name="camTurn" value="180"><span>180°</span></label></span></div>
            <div class="set-row" data-on><span>시험 촬영</span><button class="ghost" type="button" id="camTry">찍기</button></div>
            <label class="set-row" data-on><span>실시간 화면</span><span class="sw"><input type="checkbox" role="switch" id="camLiveOn"><i></i></span></label>
            <div class="cam-view" id="camView" data-on hidden><img id="camViewImg" alt="카메라 화면"></div>
            <h2>문제 해결</h2>
            <div class="set-row"><span>연결 검사</span><span class="set-ctl"><ol class="cam-steps" id="camSteps" aria-live="polite" hidden><li>파이</li><li>토큰</li><li>카메라</li></ol><button class="ghost" type="button" id="camTest">검사</button></span></div>
            <div class="set-row"><span>파이 설치</span><button class="ghost" type="button" id="camHelpBtn" aria-expanded="false" aria-controls="camHelp">보기</button></div>
            <ol class="cam-help" id="camHelp" hidden>
              <li><code>scp ~/Desktop/Ohmic/pi/* pi@raspberrypi.local:</code><button class="ghost" type="button">복사</button></li>
              <li><code>ssh -t pi@raspberrypi.local bash ohmic_install.sh</code><button class="ghost" type="button">복사</button></li>
            </ol>
          </section>
`);
