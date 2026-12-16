part(`
          <section class="set-panel" data-set="display" hidden>
            <h2>화면</h2>
            <div class="set-row"><span class="set-t"><b id="setThemeL">테마</b><small>밝은 화면과 어두운 화면 가운데 골라요. 시스템은 기기 설정을 따라요.</small></span><span class="seg" role="radiogroup" aria-labelledby="setThemeL"><label><input type="radio" name="setTheme" value="system"><span>시스템</span></label><label><input type="radio" name="setTheme" value="light"><span>밝게</span></label><label><input type="radio" name="setTheme" value="dark"><span>어둡게</span></label></span></div>
            <h2>표시 단위</h2>
            <div class="set-row"><span class="set-t"><b id="unitHoleL">구멍 이름</b><small>3D에서 구멍을 부르는 방법이에요.</small></span><span class="seg" role="radiogroup" aria-labelledby="unitHoleL"><label><input type="radio" name="unitHole" value="az"><span>a1</span></label><label><input type="radio" name="unitHole" value="num"><span>1-A</span></label></span></div>
            <div class="set-row"><span class="set-t"><b id="unitResL">저항값</b><small>3D에서 저항값을 적는 방법이에요.</small></span><span class="seg" role="radiogroup" aria-labelledby="unitResL"><label><input type="radio" name="unitRes" value="ohm"><span>220Ω</span></label><label><input type="radio" name="unitRes" value="k"><span>0.22kΩ</span></label></span></div>
            <h2>사진 보기</h2>
            <label class="set-row"><span class="set-t"><b>격자선</b><small>사진 위에 구멍을 잇는 격자를 그려요.</small></span><span class="sw"><input type="checkbox" role="switch" data-view="gridLines"><i></i></span></label>
            <label class="set-row"><span class="set-t"><b>원본 사진</b><small>분석 결과 뒤에 찍은 사진을 함께 보여줘요.</small></span><span class="sw"><input type="checkbox" role="switch" data-view="showImg"><i></i></span></label>
            <label class="set-row"><span class="set-t"><b>구멍 표시</b><small>회로에 쓰이지 않은 구멍도 점으로 보여줘요.</small></span><span class="sw"><input type="checkbox" role="switch" data-view="showHoles"><i></i></span></label>
          </section>
`);
