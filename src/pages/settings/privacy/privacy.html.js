part(`
          <section class="set-panel" data-set="privacy" hidden>
            <h2>개인정보 보호</h2>
            <ul class="pv-points">
              <li><b>프로젝트 · 사진 · 코드 · 메모는 이 브라우저에만</b> 저장돼요. Ohmic 서버로 보내지 않아요.</li>
              <li>비밀번호는 그대로 두지 않고 <b>풀 수 없게 바꿔서(PBKDF2)</b> 저장해요.</li>
              <li>3D 화면을 처음 열 때만 3D 도구(Three.js)를 jsdelivr에서 받아요. 회로나 사진은 보내지 않아요.</li>
              <li>파이 카메라는 같은 네트워크의 내 파이와만 직접 연결해요.</li>
            </ul>
            <h2>내 데이터</h2>
            <div class="set-row"><span class="set-t"><b>백업 내보내기</b><small>이 계정의 프로젝트·사진과 이 브라우저의 설정을 파일 하나로 받아요. 다른 컴퓨터로 옮길 때 써요.</small></span><button class="ghost" type="button" id="pvExport">내보내기</button></div>
            <div class="set-row"><span class="set-t"><b>백업 가져오기</b><small>내보낸 파일의 프로젝트를 이 계정에 더해요. 지금 있는 프로젝트는 그대로이고, 설정은 바꾸기 전에 물어봐요.</small></span><button class="ghost" type="button" id="pvImport">가져오기</button><input type="file" id="pvFile" accept=".json,application/json" hidden></div>
            <div class="set-row"><span class="set-t"><b>설정 기본값으로</b><small>화면 · 인식 · 촬영 버튼 · AI 설정을 처음 값으로 돌려요. 프로젝트 · 사진 · 계정 · 파이 연결은 그대로예요.</small></span><button class="ghost" type="button" id="pvReset">기본값으로</button></div>
            <div class="set-row"><span class="set-t"><b>계정 삭제</b><small>이 계정과 모든 프로젝트 · 사진을 이 브라우저에서 지워요. 되돌릴 수 없어요.</small></span><button class="ghost danger" type="button" id="pvDelete">삭제</button></div>
          </section>
`);
