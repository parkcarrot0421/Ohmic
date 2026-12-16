part(`
          <section class="set-panel" data-set="recog" hidden>
            <h2>사진 준비</h2>
            <div class="set-row"><span class="set-t"><b id="recogCornersL">파이 사진 모퉁이</b><small>파이로 찍은 사진의 보드 모퉁이를 맞추는 방법이에요. 자동은 모퉁이를 못 찾으면 확인 창을 열어요.</small></span><span class="seg" role="radiogroup" aria-labelledby="recogCornersL"><label><input type="radio" name="recogCorners" value="ask"><span>매번 확인</span></label><label><input type="radio" name="recogCorners" value="auto"><span>자동 보정</span></label><label><input type="radio" name="recogCorners" value="original"><span>원본</span></label></span></div>
            <label class="set-row"><span class="set-t"><b>사진 올리면 바로 분석</b><small>끄면 사진을 올린 뒤 ‘분석’ 버튼을 눌러야 분석해요.</small></span><span class="sw"><input type="checkbox" role="switch" id="recogAuto"><i></i></span></label>
            <label class="set-row"><span class="set-t"><b>어두운 사진 밝혀서 분석</b><small>어두운 사진은 분석할 때만 밝게 바꿔서 봐요. 화면에 보이는 사진은 그대로예요. 끄면 어두운 사진의 부품을 잘 못 찾을 수 있어요.</small></span><span class="sw"><input type="checkbox" role="switch" id="recogRelight"><i></i></span></label>
          </section>
`);
