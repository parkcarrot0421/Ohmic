part(`
          <div class="tabpanel" id="panel-info" role="tabpanel" aria-labelledby="tab-info" hidden>
            <div class="info-form">
              <label>한 줄 설명<textarea id="pjDesc" rows="2" maxlength="200" placeholder="어떤 회로를 만드는 프로젝트인가요?"></textarea></label>
              <label>메모<textarea id="pjMemo" rows="8" maxlength="2000" placeholder="부품 목록, 확인할 점, 다음에 할 일을 적어두세요."></textarea></label>
              <div class="info-stats" id="pjStats"></div>
              <div class="pj-actions"><button class="ghost danger" type="button" id="pjDelete">프로젝트 삭제</button></div>
            </div>
          </div>
`);
