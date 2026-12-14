part(`
                <section class="compiler-result" id="compilerResult" aria-label="컴파일 결과" hidden>
                  <div class="compiler-top">
                    <p id="compilerStatus" role="status"></p>
                    <button type="button" class="ghost tb-btn" id="firmwareDownload" hidden>펌웨어 받기</button>
                  </div>
                  <p class="compiler-note" id="compilerNote" hidden></p>
                  <a class="compiler-link" id="compilerOpen" href="http://127.0.0.1:8765/" target="_blank" rel="noopener" hidden>로컬 컴파일러에서 Ohmic 열기</a>
                  <ul class="cx-issues compiler-issues" id="compilerIssues" hidden></ul>
                  <div class="uno-preview" id="unoPreview" hidden>
                    <p id="unoStatus" role="status"></p>
                    <div class="uno-led" id="unoLed" hidden><i aria-hidden="true"></i><span id="unoLedText"></span></div>
                    <p class="compiler-note" id="unoWiring" hidden></p>
                    <button type="button" class="ghost tb-btn" id="unoJump" hidden></button>
                  </div>
                  <details class="compiler-log" id="compilerDetails" hidden>
                    <summary>빌드 로그</summary>
                    <pre id="compilerLog"></pre>
                  </details>
                </section>
`);
