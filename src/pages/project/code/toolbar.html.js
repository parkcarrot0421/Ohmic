part(`
                <div class="code-bar">
                  <div class="code-name"><span id="codeFile">sketch.ino</span><span class="code-state" id="codeState">저장됨</span></div>
                  <div class="pk-seg bd-seg" id="bdSeg" role="tablist" aria-label="보드"><span class="pk-hl" id="bdHl"></span><button type="button" role="tab" aria-selected="true">Arduino</button><button type="button" role="tab" aria-selected="false" tabindex="-1">STM32</button><button type="button" role="tab" aria-selected="false" tabindex="-1">Raspberry Pi</button></div>
                  <div class="code-actions">
                    <button class="ghost tb-btn run-btn" id="codeRun" type="button" aria-pressed="false"><svg class="run-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg><svg class="run-stop" viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="6.5" width="11" height="11" rx="2"/></svg><span>실행</span></button>
                    <button class="ghost tb-btn" id="codeCompile" type="button" aria-controls="compilerResult">컴파일</button>
                    <button class="ghost tb-btn" id="codePins" type="button">핀 넣기</button>
                    <button class="ghost tb-btn" id="codeFmt" type="button">정리</button>
                    <button class="cp-btn" id="codeCopy" type="button" aria-label="코드 복사">
                      <span class="cp-ic" aria-hidden="true">
                        <svg class="cp-i-copy" viewBox="0 0 24 24"><rect x="8.5" y="8.5" width="11" height="11" rx="3"/><path d="M15.5 8.5V7a2.5 2.5 0 0 0-2.5-2.5H7A2.5 2.5 0 0 0 4.5 7v6A2.5 2.5 0 0 0 7 15.5h1.5"/></svg>
                        <svg class="cp-i-ok" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>
                      </span>
                      <span class="cp-roll"><span class="cp-w"><b>복사</b><b>복사됨</b><b>실패</b></span></span>
                    </button>
                    <button class="ghost tb-btn" id="codeDl" type="button">.ino</button>
                    <div class="cm-wrap" id="cmWrap">
                      <button class="ghost tb-btn cm-btn more-trigger" id="codeTplBtn" type="button" aria-haspopup="menu" aria-expanded="false" aria-controls="codeTplMenu" aria-label="더보기"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></svg></button>
                      <div class="cm-menu" id="codeTplMenu" role="menu" aria-label="더보기" hidden><ul class="cm-list" id="cmList"></ul></div>
                    </div>
                  </div>
                </div>
`);
