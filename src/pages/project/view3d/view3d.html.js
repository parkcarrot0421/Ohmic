part(`
      <div class="v3d-stage" id="v3dStage" hidden>
        <div class="v3d-note"><span class="v3d-tag">3D 테스트</span><span id="v3dNote"></span></div>
        <div class="v3d-msg" id="v3dMsg" hidden></div>
        <aside class="v3d-bin" id="v3dBin" aria-label="부품 보관함">
          <div class="v3d-grip" id="v3dGrip" role="button" tabindex="0" aria-label="보관함 넣기·꺼내기" aria-controls="v3dBin"><i></i></div>
          <div class="v3d-bin-head"><b>부품</b><button class="v3d-reset" id="v3dReset" type="button" hidden title="3D에서 옮긴 것을 사진에서 인식한 처음 모습으로">처음대로</button></div>
          <div class="v3d-bin-list">
            <button class="v3d-item" type="button" data-part="J" title="끌어다 브레드보드에 꽂기"><svg viewBox="0 0 40 28" aria-hidden="true"><path class="w" d="M9 21C9 6 31 6 31 21"/><rect x="6" y="19" width="6" height="7" rx="1"/><rect x="28" y="19" width="6" height="7" rx="1"/></svg><span>점퍼선</span></button>
            <button class="v3d-item" type="button" data-part="R" title="끌어다 브레드보드에 꽂기"><svg viewBox="0 0 40 28" aria-hidden="true"><path class="leg" d="M3 14h7M30 14h7"/><rect class="rb" x="10" y="9" width="20" height="10" rx="5"/><path class="b1" d="M15 9v10"/><path class="b2" d="M19 9v10"/><path class="b3" d="M23 9v10"/><path class="b4" d="M27 9v10"/></svg><span>저항</span></button>
            <button class="v3d-item" type="button" data-part="L" data-hue="#ff3b30" style="--led:#ff3b30"><svg viewBox="0 0 40 28" aria-hidden="true"><path class="leg" d="M17 18v9M23 18v7"/><path class="led" d="M13 18v-7a7 7 0 0 1 14 0v7z"/><path class="rim" d="M12 18h16"/></svg><span>LED 빨강</span></button>
            <button class="v3d-item" type="button" data-part="L" data-hue="#2bd46a" style="--led:#2bd46a"><svg viewBox="0 0 40 28" aria-hidden="true"><path class="leg" d="M17 18v9M23 18v7"/><path class="led" d="M13 18v-7a7 7 0 0 1 14 0v7z"/><path class="rim" d="M12 18h16"/></svg><span>LED 초록</span></button>
            <button class="v3d-item" type="button" data-part="L" data-hue="#3b82f6" style="--led:#3b82f6"><svg viewBox="0 0 40 28" aria-hidden="true"><path class="leg" d="M17 18v9M23 18v7"/><path class="led" d="M13 18v-7a7 7 0 0 1 14 0v7z"/><path class="rim" d="M12 18h16"/></svg><span>LED 파랑</span></button>
            <button class="v3d-item" type="button" data-part="L" data-hue="#ffd23f" style="--led:#ffd23f"><svg viewBox="0 0 40 28" aria-hidden="true"><path class="leg" d="M17 18v9M23 18v7"/><path class="led" d="M13 18v-7a7 7 0 0 1 14 0v7z"/><path class="rim" d="M12 18h16"/></svg><span>LED 노랑</span></button>
            <button class="v3d-item" type="button" data-part="L" data-hue="#f4f6ff" style="--led:#e9ecf5"><svg viewBox="0 0 40 28" aria-hidden="true"><path class="leg" d="M17 18v9M23 18v7"/><path class="led" d="M13 18v-7a7 7 0 0 1 14 0v7z"/><path class="rim" d="M12 18h16"/></svg><span>LED 흰색</span></button>
          </div>
          <p class="v3d-bin-tip">끌어다 꽂기 · 여기로 다시 끌면 빼기</p>
        </aside>
        <div class="v3d-sel" id="v3dSel" role="toolbar" aria-label="선택한 부품" hidden>
          <span class="v3d-sel-name" id="v3dSelName"></span>
          <span class="v3d-sel-colors" id="v3dSelColors"></span>
          <button class="v3d-btn" id="v3dRotate" type="button" data-v3="rotate" aria-label="돌리기" title="돌리기 (R)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/></svg></button>
          <button class="v3d-btn danger" type="button" data-v3="remove" aria-label="빼기" title="빼기 (Delete)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/></svg></button>
          <button class="v3d-btn" type="button" data-v3="deselect" aria-label="선택 해제" title="선택 해제 (Esc)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg></button>
        </div>
        <div class="v3d-view" id="v3dView" role="toolbar" aria-label="3D 보기">
          <button class="v3d-btn" id="v3dUndo" type="button" data-v3="undo" aria-label="되돌리기" title="되돌리기 (⌘Z)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg></button>
          <button class="v3d-btn" id="v3dRedo" type="button" data-v3="redo" aria-label="다시 실행" title="다시 실행 (⌘⇧Z)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/></svg></button>
          <i class="v3d-sep" aria-hidden="true"></i>
          <button class="v3d-btn" type="button" data-v3="home" aria-label="처음 각도" title="처음 각도 (0)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 3 8l9 5 9-5-9-5Z"/><path d="m3 13 9 5 9-5"/></svg></button>
          <button class="v3d-btn" type="button" data-v3="top" aria-label="위에서 보기" title="위에서 보기 (T)"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="6" width="16" height="12" rx="2"/><path d="M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01"/></svg></button>
          <button class="v3d-btn" type="button" data-v3="zout" aria-label="축소" title="축소 (−)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12"/></svg></button>
          <button class="v3d-btn" type="button" data-v3="zin" aria-label="확대" title="확대 (+)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12M12 6v12"/></svg></button>
          <i class="v3d-sep" aria-hidden="true"></i>
          <button class="v3d-btn" id="v3dHelpBtn" type="button" data-v3="help" aria-label="조작 방법" title="조작 방법 (?)" aria-expanded="false" aria-controls="v3dHelp">?</button>
        </div>
        <div class="v3d-help" id="v3dHelp" role="dialog" aria-label="3D 조작 방법" hidden>
          <b>조작 방법</b>
          <dl>
            <dt>부품 옮기기</dt><dd>부품을 끌기 · 초록 구멍에 꽂혀요</dd>
            <dt>부품 고르기</dt><dd>부품을 누르기</dd>
            <dt>돌리기 · 빼기</dt><dd><kbd>R</kbd> · <kbd>Delete</kbd></dd>
            <dt>점퍼선 색</dt><dd><kbd>1</kbd>~<kbd>8</kbd></dd>
            <dt>되돌리기</dt><dd><kbd>⌘Z</kbd> · 다시 <kbd>⌘⇧Z</kbd></dd>
            <dt>화면 돌리기</dt><dd>빈 곳을 끌기</dd>
            <dt>화면 옮기기</dt><dd>두 손가락 · 오른쪽 끌기 · <kbd>Shift</kbd>+끌기</dd>
            <dt>확대 · 축소</dt><dd>벌리기·모으기 · <kbd>+</kbd> <kbd>−</kbd></dd>
            <dt>처음 각도 · 위에서</dt><dd><kbd>0</kbd> · <kbd>T</kbd> · 빈 곳 두 번 누르기</dd>
            <dt>이어진 구멍</dt><dd>구멍에 마우스를 올리기</dd>
          </dl>
        </div>
        <div class="v3d-tip" id="v3dTip" hidden></div>
        <div class="v3d-flash" id="v3dFlash" role="status" hidden></div>
      </div>
`);
