part(`
<dialog class="help-dlg" id="helpDlg" aria-labelledby="helpTitle">
  <header class="help-head">
    <h2 id="helpTitle">도움말</h2>
    <button class="set-x" id="helpX" type="button" aria-label="닫기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
  </header>
  <div class="help-tabs" role="tablist" aria-label="도움말 종류">
    <button type="button" role="tab" id="helpTabNews" aria-controls="helpNews" data-help="news">새로운 기능</button>
    <button type="button" role="tab" id="helpTabKeys" aria-controls="helpKeys" data-help="keys">키보드 단축키</button>
    <button type="button" role="tab" id="helpTabGuide" aria-controls="helpGuide" data-help="guide">사용자 가이드</button>
  </div>
  <div class="help-body">
    <section class="help-panel" id="helpNews" role="tabpanel" aria-labelledby="helpTabNews" tabindex="0">
      <ol class="help-news">
        <li><time datetime="2026-12-11">12월 11일</time><b>3D 편집 도구</b><p>구멍에 마우스를 올리면 이어진 구멍을 보여 주고, 부품을 눌러 고른 뒤 돌리기(R)·빼기(Delete)·색 바꾸기를 할 수 있어요. ⌘Z로 되돌리고, 저항 없이 이은 LED는 경고해요.</p></li>
        <li><time datetime="2026-12-11">12월 11일</time><b>3D 부품 보관함</b><p>오른쪽 보관함에서 점퍼선·저항·LED를 끌어다 꽂고, 다시 끌어다 놓으면 빠져요.</p></li>
        <li><time datetime="2026-12-11">12월 11일</time><b>더 읽기 쉬운 화면</b><p>회색 글자와 빨간 버튼을 더 또렷하게 바꾸고, 정렬·검색을 키보드로 다룰 수 있게 했어요.</p></li>
        <li><time datetime="2026-12-10">12월 10일</time><b>3D로 보기</b><p>캔버스 도구 막대의 3D를 누르면 인식한 회로를 입체로 보여 줘요. 트랙패드로 돌리고 옮기고 확대해요.</p></li>
        <li><time datetime="2026-12-07">12월 7일</time><b>더 정확한 인식</b><p>어둡거나 비스듬히 찍은 사진, 가장자리에 잘린 커넥터에서도 구멍·점퍼선·저항·LED 자리를 찾아요.</p></li>
        <li><time datetime="2026-12-04">12월 4일</time><b>사진 속 부품 옮기기</b><p>캔버스 카드 메뉴의 편집에서 점퍼선과 LED를 사진에서 떼어 옮기고 돌릴 수 있어요.</p></li>
        <li><time datetime="2026-12-04">12월 4일</time><b>파이 카메라 블루투스 연결</b><p>연결을 누르면 주변 파이 목록이 바로 열려요.</p></li>
      </ol>
    </section>
    <section class="help-panel" id="helpKeys" role="tabpanel" aria-labelledby="helpTabKeys" tabindex="0" hidden>
      <h3>어디서나</h3>
      <dl class="help-keys">
        <dt>검색 · 명령</dt><dd><kbd>⌘</kbd><kbd>K</kbd></dd>
        <dt>설정</dt><dd><kbd>⌘</kbd><kbd>,</kbd></dd>
        <dt>키보드 단축키</dt><dd><kbd>?</kbd></dd>
        <dt>방금 지운 것 되돌리기</dt><dd><kbd>⌘</kbd><kbd>Z</kbd></dd>
        <dt>창 · 메뉴 닫기</dt><dd><kbd>Esc</kbd></dd>
      </dl>
      <h3>캔버스</h3>
      <dl class="help-keys">
        <dt>고르기 · 손 · 확대</dt><dd><kbd>V</kbd><kbd>H</kbd><kbd>Z</kbd></dd>
        <dt>화면에 맞추기 · 격자</dt><dd><kbd>F</kbd><kbd>G</kbd></dd>
        <dt>화면 옮기기</dt><dd><kbd>Space</kbd> 누른 채 끌기</dd>
        <dt>모두 고르기</dt><dd><kbd>⌘</kbd><kbd>A</kbd></dd>
        <dt>묶기 · 풀기</dt><dd><kbd>⌘</kbd><kbd>G</kbd> · <kbd>⌘</kbd><kbd>⇧</kbd><kbd>G</kbd></dd>
        <dt>고른 것 옮기기</dt><dd><kbd>←</kbd><kbd>→</kbd><kbd>↑</kbd><kbd>↓</kbd> · <kbd>⇧</kbd> 10칸</dd>
        <dt>되돌리기 · 다시</dt><dd><kbd>⌘</kbd><kbd>Z</kbd> · <kbd>⌘</kbd><kbd>⇧</kbd><kbd>Z</kbd></dd>
        <dt>편집 중 LED 돌리기</dt><dd><kbd>R</kbd></dd>
      </dl>
      <h3>3D</h3>
      <dl class="help-keys">
        <dt>돌리기 · 빼기</dt><dd><kbd>R</kbd> · <kbd>Delete</kbd></dd>
        <dt>점퍼선 색</dt><dd><kbd>1</kbd> ~ <kbd>8</kbd></dd>
        <dt>확대 · 축소</dt><dd><kbd>+</kbd><kbd>−</kbd></dd>
        <dt>처음 각도 · 위에서</dt><dd><kbd>0</kbd> · <kbd>T</kbd></dd>
        <dt>보드 위치 조정</dt><dd><kbd>M</kbd></dd>
        <dt>캔버스 구도로 위에서</dt><dd><kbd>F</kbd></dd>
        <dt>조작 방법</dt><dd><kbd>?</kbd></dd>
      </dl>
      <h3>코드</h3>
      <dl class="help-keys">
        <dt>저장</dt><dd><kbd>⌘</kbd><kbd>S</kbd></dd>
        <dt>찾기 · 바꾸기</dt><dd><kbd>⌘</kbd><kbd>F</kbd></dd>
        <dt>주석 넣기 · 빼기</dt><dd><kbd>⌘</kbd><kbd>/</kbd></dd>
        <dt>줄 옮기기 · 복사</dt><dd><kbd>⌥</kbd><kbd>↑</kbd><kbd>↓</kbd> · <kbd>⌥</kbd><kbd>⇧</kbd><kbd>↓</kbd></dd>
        <dt>들여쓰기</dt><dd><kbd>Tab</kbd> · <kbd>⇧</kbd><kbd>Tab</kbd></dd>
        <dt>자동 완성 받기</dt><dd><kbd>Enter</kbd> 또는 <kbd>Tab</kbd></dd>
      </dl>
    </section>
    <section class="help-panel" id="helpGuide" role="tabpanel" aria-labelledby="helpTabGuide" tabindex="0" hidden>
      <ol class="help-steps">
        <li><b>프로젝트 만들기</b><p>프로젝트 화면의 <em>새 프로젝트</em>를 눌러 개인 또는 팀 프로젝트를 만들어요.</p></li>
        <li><b>브레드보드 찍기</b><p>보드가 화면을 꽉 채우도록 위에서 똑바로 찍어요. 사진을 끌어다 놓거나, 파이 카메라로 바로 찍을 수 있어요.</p></li>
        <li><b>인식 결과 확인</b><p>구멍·점퍼선·저항·LED를 찾아 회로로 보여 줘요. 틀린 곳은 카드 메뉴의 <em>인식이 틀렸어요</em>로 알려 주거나 편집에서 바로 고쳐요.</p></li>
        <li><b>5V · GND 정하기</b><p>보드 밖으로 나가는 선은 어느 핀에 꽂았는지 골라 주면 회로가 끝까지 이어져요.</p></li>
        <li><b>코드 쓰고 검사하기</b><p>코드 탭에서 예제를 불러오거나 직접 써요. 회로와 핀이 맞는지 검사해 줘요.</p></li>
        <li><b>3D로 살펴보기</b><p>캔버스 도구 막대의 <em>3D</em>에서 회로를 입체로 보고, 부품을 옮겨 가며 시험해 봐요.</p></li>
        <li><b>기록 남기기</b><p>고친 뒤 다시 찍으면 사진 기록에 차례로 쌓여요. 메모로 문제와 고친 방법을 남겨 두세요.</p></li>
      </ol>
      <p class="help-note">모든 내용은 이 브라우저에만 저장돼요. 다른 컴퓨터로 옮기려면 <button class="help-link" type="button" data-set-jump="privacy">개인정보 보호</button>에서 백업을 내보내세요.</p>
    </section>
  </div>
</dialog>
`);
