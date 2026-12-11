part(`
          <section class="set-panel" data-set="storage" hidden>
            <h2>저장 공간</h2>
            <div class="set-row"><span class="set-t"><b>사진</b><small>이 브라우저에 저장된 사진의 수와 크기예요.</small></span><b id="setStore"></b></div>
            <ul class="st-list" id="stByProject" aria-label="프로젝트별 사진" hidden></ul>
            <div class="set-row" id="stQuotaRow"><span class="set-t"><b>브라우저 공간</b><small>Ohmic이 쓰는 공간과 브라우저가 내준 공간이에요.</small></span><span class="set-ctl"><span class="st-bar" aria-hidden="true"><i id="stQuotaBar"></i></span><b class="st-q" id="stQuota"></b></span></div>
            <div class="set-row" id="stKeepRow"><span class="set-t"><b>오래 보관</b><small>디스크가 모자라도 브라우저가 Ohmic 데이터를 지우지 않게 해요.</small></span><button class="ghost" type="button" id="stKeep">켜기</button></div>
            <div class="set-row"><span class="set-t"><b>백업</b><small>프로젝트와 사진을 파일로 내보내거나 가져와요.</small></span><button class="ghost" type="button" data-set-jump="privacy">열기</button></div>
          </section>
`);
