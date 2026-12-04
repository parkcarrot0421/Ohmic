part(`
<aside class="wr-panel" id="wrPanel" aria-label="점퍼선 모양" hidden>
  <header><b>점퍼선</b><button class="wr-x" id="wrX" type="button" aria-label="닫기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></header>
  <div class="wr-body">
    <div class="seg wr-ends" id="wrEnds" role="radiogroup" aria-label="어느 쪽 끝" hidden><label><input type="radio" name="wrEnd" value="0"><span>한쪽 끝</span></label><label><input type="radio" name="wrEnd" value="1"><span>반대쪽 끝</span></label></div>
    <section><h3>위치</h3><div class="wr-two"><label class="wr-in">X<input id="wrX0" inputmode="numeric" maxlength="2" autocomplete="off"></label><label class="wr-in">줄<input id="wrY0" maxlength="3" autocomplete="off" autocapitalize="characters" spellcheck="false"></label></div></section>
    <section id="wrFrom"><h3>선이 오는 곳<button type="button" data-zero="out">되돌리기</button></h3><div class="seg wr-ends wr-sides" role="radiogroup" aria-label="선이 오는 곳"><label><input type="radio" name="wrSide" value="0"><span>왼쪽</span></label><label><input type="radio" name="wrSide" value="1"><span>위</span></label><label><input type="radio" name="wrSide" value="3"><span>아래</span></label><label><input type="radio" name="wrSide" value="2"><span>오른쪽</span></label></div></section>
    <section><h3>각도<button type="button" data-zero="ang">되돌리기</button></h3><div class="wr-two wr-ang"><input class="wr-range" id="wrAngR" type="range" min="-180" max="180" step="1" aria-label="각도"><label class="wr-in"><input id="wrAng" inputmode="numeric" aria-label="각도" autocomplete="off">°</label></div></section>
    <section><h3>기울기<button type="button" data-zero="tx,ty">되돌리기</button></h3><div class="wr-pads"><div class="wr-pad" data-pad="t" tabindex="0" role="application" aria-label="기울기. 방향키로 바꾸기"><span>뒤</span><span>앞</span><span>왼</span><span>오</span><i></i></div><div class="wr-nums"><label class="wr-in">좌우<input data-num="tx" inputmode="numeric" autocomplete="off"></label><label class="wr-in">앞뒤<input data-num="ty" inputmode="numeric" autocomplete="off"></label></div></div></section>
    <section><h3>휘어짐<button type="button" data-zero="bx,by">되돌리기</button></h3><div class="wr-pads"><div class="wr-pad" data-pad="b" tabindex="0" role="application" aria-label="휘어짐. 방향키로 바꾸기"><span>뒤</span><span>앞</span><span>왼</span><span>오</span><i></i></div><div class="wr-nums"><label class="wr-in">좌우<input data-num="bx" inputmode="numeric" autocomplete="off"></label><label class="wr-in">앞뒤<input data-num="by" inputmode="numeric" autocomplete="off"></label></div></div></section>
    <section><button class="ghost wr-all" id="wrAll" type="button">처음 모양으로</button></section>
  </div>
</aside>
`);
