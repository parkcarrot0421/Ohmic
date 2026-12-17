part(`
      <div class="v3d-stage" id="v3dStage" hidden>
        <div class="v3d-note"><span class="v3d-tag">3D 테스트</span><span id="v3dNote"></span><button class="v3d-code-open" id="v3dCodeOpen" type="button" aria-controls="v3dCode" aria-expanded="false">코드</button></div>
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
            <button class="v3d-item" type="button" data-part="X" data-hue="C" title="끌어다 브레드보드에 꽂기"><svg viewBox="0 0 40 28" aria-hidden="true"><path class="leg" d="M17 19v8M23 19v8"/><rect x="12" y="3" width="16" height="16" rx="3"/></svg><span>커패시터</span></button>
            <button class="v3d-item" type="button" data-part="X" data-hue="D" title="끌어다 브레드보드에 꽂기"><svg viewBox="0 0 40 28" aria-hidden="true"><path class="leg" d="M3 14h7M30 14h7"/><rect x="10" y="9" width="20" height="10" rx="2"/><path class="leg" d="M25 9v10"/></svg><span>다이오드</span></button>
            <button class="v3d-item" type="button" data-part="X" data-hue="B" title="끌어다 브레드보드에 꽂기"><svg viewBox="0 0 40 28" aria-hidden="true"><path class="leg" d="M15 21v6M25 21v6"/><rect x="9" y="7" width="22" height="14" rx="3"/><path class="leg" d="M20 11v5M17.5 13.5h5"/></svg><span>부저</span></button>
            <button class="v3d-item" type="button" data-part="X" data-hue="P" title="끌어다 브레드보드에 꽂기"><svg viewBox="0 0 40 28" aria-hidden="true"><path class="leg" d="M17 20v7M23 20v7"/><circle cx="20" cy="11" r="9"/><path class="leg" d="M15 8h10M15 12h10M16 16h8"/></svg><span>조도 센서</span></button>
            <button class="v3d-item" type="button" data-part="X" data-hue="S" title="끌어다 브레드보드에 꽂기"><svg viewBox="0 0 40 28" aria-hidden="true"><path class="leg" d="M14 21v6M26 21v6"/><rect x="11" y="9" width="18" height="12" rx="2"/><path class="leg" d="M16 7h8v2h-8z"/></svg><span>버튼</span></button>
            <button class="v3d-item" type="button" data-part="X" data-hue="V" title="끌어다 브레드보드에 꽂기"><svg viewBox="0 0 40 28" aria-hidden="true"><path class="leg" d="M13 20v7M20 20v7M27 20v7"/><rect x="9" y="5" width="22" height="16" rx="3"/><circle cx="20" cy="13" r="5" style="fill:#e9e9e2;stroke:none"/></svg><span>가변저항</span></button>
            <button class="v3d-item" type="button" data-part="X" data-hue="G" title="끌어다 브레드보드에 꽂기"><svg viewBox="0 0 40 28" aria-hidden="true"><path class="leg" d="M15 18v8M18.5 18v10M21.5 18v8M25 18v8"/><path d="M13 18v-7a7 7 0 0 1 14 0v7z" style="fill:#e9ecf5;stroke:#8a8f99;stroke-width:1.2"/><circle cx="17" cy="12" r="2" style="fill:#ff3b30;stroke:none"/><circle cx="23" cy="12" r="2" style="fill:#3b82f6;stroke:none"/><circle cx="20" cy="8.5" r="2" style="fill:#2bd46a;stroke:none"/></svg><span>RGB LED</span></button>
            <button class="v3d-item" type="button" data-part="X" data-hue="N" title="끌어다 브레드보드에 꽂기"><svg viewBox="0 0 40 28" aria-hidden="true"><path class="leg" d="M15 17v10M20 17v10M25 17v10"/><path d="M11 17v-4a9 9 0 0 1 18 0v4z" style="fill:#1d1e1f;stroke:none"/></svg><span>트랜지스터</span></button>
            <button class="v3d-item" type="button" data-part="X" data-hue="E" title="끌어다 브레드보드에 꽂기 (다리 GND·VCC·신호)"><svg viewBox="0 0 40 28" aria-hidden="true"><path class="leg" d="M15 19v8M20 19v8M25 19v8"/><path d="M8 9h24v11H8z" style="fill:#1f5fbf;stroke:none"/><path d="M24 4h12v4H24z" style="fill:#f1f1ee;stroke:#888"/></svg><span>서보 모터</span></button>
            <button class="v3d-item" type="button" data-part="X" data-hue="U" title="끌어다 브레드보드에 꽂기 (다리 VCC·Trig·Echo·GND)"><svg viewBox="0 0 40 28" aria-hidden="true"><path class="leg" d="M14 20v7M18 20v7M22 20v7M26 20v7"/><path d="M4 6h32v15H4z" style="fill:#1d5fa8;stroke:none"/><circle cx="12" cy="13" r="5.5" style="fill:#c9ccd1;stroke:none"/><circle cx="28" cy="13" r="5.5" style="fill:#c9ccd1;stroke:none"/></svg><span>초음파 센서</span></button>
            <button class="v3d-item" type="button" data-part="X" data-hue="7" title="끌어다 브레드보드 가운데 홈에 걸쳐 꽂기"><svg viewBox="0 0 40 28" aria-hidden="true"><path d="M11 2h18v24H11z" style="fill:#1b1c1e;stroke:none"/><path d="M16 6h7M16 14h7M16 22h7M24 7v6M24 15v6M15 7v6M15 15v6" style="fill:none;stroke:#ff4a3a;stroke-width:1.8"/></svg><span>7세그먼트</span></button>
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
        <div class="v3d-help" id="v3dHelp" role="dialog" aria-label="3D 조작 방법" hidden>
          <b>조작 방법</b>
          <dl>
            <dt>부품 옮기기</dt><dd>부품을 끌기 · 초록 구멍에 꽂힘</dd>
            <dt>부품 고르기</dt><dd>부품을 누르기</dd>
            <dt>점퍼선 잇기</dt><dd>구멍 두 개를 차례로 누르기</dd>
            <dt>돌리기 · 빼기</dt><dd><kbd>R</kbd> · <kbd>Delete</kbd></dd>
            <dt>점퍼선 색</dt><dd><kbd>1</kbd>~<kbd>8</kbd></dd>
            <dt>되돌리기</dt><dd><kbd>⌘Z</kbd> · 다시 <kbd>⌘⇧Z</kbd></dd>
            <dt>화면 돌리기</dt><dd>빈 곳을 끌기 · <kbd>Shift</kbd>+두 손가락</dd>
            <dt>화면 옮기기</dt><dd>두 손가락 · 오른쪽 끌기 · <kbd>Shift</kbd>+끌기</dd>
            <dt>보드 옮기기</dt><dd>아래 도구 막대의 위치 조정 · <kbd>M</kbd></dd>
            <dt>확대 · 축소</dt><dd>벌리기·모으기 · <kbd>+</kbd> <kbd>−</kbd></dd>
            <dt>처음 각도 · 위에서</dt><dd><kbd>0</kbd> · <kbd>T</kbd> · 빈 곳 두 번 누르기</dd><dt>캔버스 구도로</dt><dd><kbd>F</kbd> · 아래 도구 막대의 맞춤</dd>
            <dt>이어진 구멍</dt><dd>구멍에 마우스를 올리기</dd>
          </dl>
        </div>
        <div class="v3d-tip" id="v3dTip" hidden></div>
        <div class="v3d-flash" id="v3dFlash" role="status" hidden></div>
      </div>
      <section class="v3d-code" id="v3dCode" aria-label="코드" hidden>
        <div class="v3d-code-head"><b>코드</b><span id="v3dCodeFile"></span><span class="v3d-code-gap"></span>
          <button class="ghost tb-btn" id="v3dCodeCompile" type="button">컴파일</button>
          <button class="ghost tb-btn" id="v3dCodeRun" type="button">실행</button>
          <button class="ghost tb-btn" id="v3dCodeStop" type="button" disabled>정지</button>
          <button class="v3d-btn" id="v3dCodeClose" type="button" aria-label="코드 창 닫기" title="닫기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg></button>
        </div>
        <div class="v3d-code-body"><pre id="v3dCodeNums" aria-hidden="true"></pre><textarea id="v3dCodeEd" spellcheck="false" autocapitalize="off" autocomplete="off" wrap="off" aria-label="코드"></textarea></div>
        <p class="v3d-code-status" id="v3dCodeStatus" role="status"></p>
      </section>
`);
