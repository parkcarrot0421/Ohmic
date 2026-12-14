part(`
<dialog class="camera-crop" id="cameraCrop" aria-labelledby="cameraCropTitle">
  <form method="dialog">
    <h2 id="cameraCropTitle">브레드보드 모퉁이 확인</h2>
    <p id="cameraCropHint" role="status">네 점을 보드 모퉁이에 맞춰 주세요. 방향키로 조금씩 옮길 수 있어요.</p>
    <div class="camera-crop-frame" id="cameraCropFrame">
      <img id="cameraCropImage" alt="촬영한 브레드보드">
      <canvas id="cameraCropGuide" aria-hidden="true"></canvas>
      <button type="button" class="camera-corner" aria-label="왼쪽 위 모퉁이"></button>
      <button type="button" class="camera-corner" aria-label="오른쪽 위 모퉁이"></button>
      <button type="button" class="camera-corner" aria-label="오른쪽 아래 모퉁이"></button>
      <button type="button" class="camera-corner" aria-label="왼쪽 아래 모퉁이"></button>
    </div>
    <div class="camera-crop-actions">
      <button type="submit" class="ghost tb-btn" value="cancel">취소</button>
      <button type="button" class="ghost tb-btn" id="cameraCropReset">처음 위치</button>
      <button type="submit" class="ghost tb-btn" value="original">원본 사용</button>
      <button type="button" class="ghost tb-btn camera-crop-confirm" id="cameraCropApply">보정해서 사용</button>
    </div>
  </form>
</dialog>
`);
