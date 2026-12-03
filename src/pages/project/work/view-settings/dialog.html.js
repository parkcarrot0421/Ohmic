part(`
<dialog class="sd" id="setDialog" aria-labelledby="sdTitle">
  <button class="sd-head" id="sdHead" type="button" aria-label="닫기"><span class="sd-title" id="sdTitle">분석 설정</span><span class="pm-tog" aria-hidden="true"><i id="sdB1"></i><i id="sdB2"></i></span></button>
  <div class="sd-body" id="sdBody">
    <div class="sd-row"><label class="sd-switch">격자선<input type="checkbox" id="gridLines" checked></label></div>
    <div class="sd-row"><label class="sd-switch">원본 사진<input type="checkbox" id="showImg" checked></label></div>
    <div class="sd-row"><label class="sd-switch">인식된 구멍 표시<input type="checkbox" id="showHoles" autocomplete="off"></label></div>
    <div class="sd-row pm-actions"><button type="button" class="pm-back" id="sdReset">기본값으로</button><button type="button" class="pm-create" id="sdDone">완료</button></div>
  </div>
</dialog>
`);
