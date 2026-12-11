part(`
        <div class="command-palette" id="commandPalette">
          <button class="command-trigger" id="commandTrigger" type="button" aria-expanded="false" aria-haspopup="dialog"><svg viewBox="0 0 24 24"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg><span>검색 또는 명령</span><kbd>⌘ K</kbd></button>
          <div class="command-panel" id="commandPanel" role="dialog" aria-label="명령 검색">
            <label class="command-query"><svg viewBox="0 0 24 24"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg><input id="projectSearch" type="search" placeholder="프로젝트 또는 명령 검색" autocomplete="off" spellcheck="false"></label>
            <ul class="command-list" id="commandList">
              <li><button class="command-row" type="button" data-command="new-project"><span>새 프로젝트 만들기</span></button></li>
              <li><button class="command-row" type="button" data-command="upload"><span>브레드보드 사진 올리기</span></button></li>
              <li><button class="command-row" type="button" data-command="home"><span>프로젝트 홈으로 이동</span></button></li>
              <li><button class="command-row" type="button" data-command="settings"><span>설정 열기</span></button></li>
              <li><button class="command-row" type="button" data-command="keys"><span>키보드 단축키 보기</span></button></li>
              <li><button class="command-row" type="button" data-command="guide"><span>사용자 가이드 보기</span></button></li>
            </ul>
            <p class="command-empty" id="commandEmpty">일치하는 항목이 없어요.</p>
          </div>
        </div>
`);
