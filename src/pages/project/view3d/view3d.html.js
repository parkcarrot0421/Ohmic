part(`
          <div class="tabpanel" id="panel-3d" role="tabpanel" aria-labelledby="tab-3d" hidden>
            <div class="v3d">
              <div class="v3d-bar">
                <span class="v3d-tag">테스트</span>
                <span class="v3d-note" id="v3dNote">지금 사진의 인식 결과를 3D로 보여줘요</span>
                <button class="ghost v3d-reset" type="button" id="v3dReset">처음 각도로</button>
              </div>
              <div class="v3d-stage" id="v3dStage">
                <div class="v3d-msg" id="v3dMsg" hidden></div>
              </div>
              <p class="v3d-help">끌어서 돌리기 · Shift나 오른쪽 버튼으로 끌어서 옮기기 · 휠로 확대 · 두 번 눌러 처음 각도로</p>
            </div>
          </div>
`);
