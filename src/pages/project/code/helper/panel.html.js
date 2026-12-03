part(`
              <aside class="cx" id="cx" aria-label="코드 도우미">
                <div class="pk-seg cx-seg" id="cxSeg" role="tablist" aria-label="도우미">
                  <span class="pk-hl" id="cxHl"></span>
                  <button type="button" role="tab" aria-selected="true">핀</button>
                  <button type="button" role="tab" aria-selected="false" tabindex="-1">점검<i class="cx-badge" id="cxBadge" hidden></i></button>
                  <button type="button" role="tab" aria-selected="false" tabindex="-1">참고</button>
                </div>
                <section class="cx-pane" id="cx-pins" role="tabpanel">
                  <div class="cx-prev"><img id="cxImg" alt=""><canvas id="cxCv"></canvas><div class="cx-empty" id="cxPrevEmpty">사진 없음</div></div>
                  <div class="cx-pow" id="cxPow" hidden></div>
                  <ul class="cx-rows" id="cxRows"></ul>
                  <button class="cx-fill" id="cxFill" type="button">setup 채우기</button>
                  <pre class="cx-log" id="cxLog" aria-live="polite" hidden></pre>
                </section>
                <section class="cx-pane" id="cx-check" role="tabpanel" hidden><ul class="cx-issues" id="cxIssues"></ul></section>
                <section class="cx-pane" id="cx-ref" role="tabpanel" hidden>
                  <div class="cx-pts" id="cxPinTable"></div>
                  <div class="cx-sns" id="cxSnips"></div>
                  <input class="cx-q" id="cxQ" type="search" placeholder="함수 검색" aria-label="함수 검색" autocomplete="off" spellcheck="false">
                  <ul class="cx-fns" id="cxFns"></ul>
                </section>
              </aside>
`);
