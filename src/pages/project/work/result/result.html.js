part(`
        <div class="result" id="result">
          <div class="rb" id="rb" role="status" aria-live="polite" aria-label="분석 결과">
            <div class="rgoo" id="rgoo" aria-hidden="true"><i></i><i></i><i></i></div>
            <p class="rans" id="rans"></p>
            <span class="rcount" id="rcount" aria-hidden="true"></span>
            <svg class="rcheck" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>
          </div>
          <div class="rlist" id="rlist"><div><ul id="rlistUl" aria-label="오류 목록"></ul></div></div>
        </div>
`);
