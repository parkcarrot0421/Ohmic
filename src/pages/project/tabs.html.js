part(`
          <div class="tabs" id="pjTabs"><div class="tab-list" role="tablist" aria-label="프로젝트 메뉴">
            <button class="tab" type="button" role="tab" id="tab-work" aria-controls="panel-work" aria-selected="true" data-tab="work">작업</button>
            <button class="tab" type="button" role="tab" id="tab-code" aria-controls="panel-code" aria-selected="false" tabindex="-1" data-tab="code">코드</button>
            <button class="tab" type="button" role="tab" id="tab-3d" aria-controls="panel-3d" aria-selected="false" tabindex="-1" data-tab="3d">3D</button>
            <button class="tab" type="button" role="tab" id="tab-history" aria-controls="panel-history" aria-selected="false" tabindex="-1" data-tab="history">사진 기록<span class="tab-count" id="histCount">0</span></button>
            <button class="tab" type="button" role="tab" id="tab-info" aria-controls="panel-info" aria-selected="false" tabindex="-1" data-tab="info">정보</button>
          </div>
@@include pages/project/work/screen/buttons.html
          </div>
`);
