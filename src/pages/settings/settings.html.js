part(`
    <div class="view" id="view-settings" hidden>
      <section class="list-page set-page">
        <h2>분석 화면</h2>
        <div class="set-box">
          <label class="set-row"><span>격자선<small>구멍을 잇는 선을 사진 위에 보여줘요</small></span><input type="checkbox" data-view="gridLines"></label>
          <label class="set-row"><span>원본 사진<small>끄면 사진 없이 분석 결과만 보여줘요</small></span><input type="checkbox" data-view="showImg"></label>
          <label class="set-row"><span>인식된 구멍 표시<small>찾은 구멍마다 점을 찍어요</small></span><input type="checkbox" data-view="showHoles"></label>
        </div>
        <h2>라즈베리파이 카메라</h2>
        <div class="set-box"><div class="set-row"><span>연결 주소<small id="setPi"></small></span><button class="ghost" type="button" id="setPiBtn">설정</button></div></div>
        <h2>저장 공간</h2>
        <div class="set-box"><div class="set-row"><span>이 브라우저에 저장된 사진<small id="setStore"></small></span></div></div>
      </section>
    </div>
`);
