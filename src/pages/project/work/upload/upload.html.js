part(`
            <section class="work-empty" id="workEmpty">
              <h2>브레드보드 사진 올리기</h2>
              <p>구멍 좌표·점퍼선·저항 자동 인식</p>
        <div class="zone" id="drop" tabindex="0" role="button" aria-label="브레드보드 사진 올리기. 사진을 끌어다 놓거나 Enter로 선택 (JPG, PNG, WEBP).">
          <div class="core" id="dzCore">
            <i class="g" id="dzG"></i>
            <svg class="ring" id="dzRing" viewBox="0 0 72 72" fill="none" stroke-width="3" stroke-linecap="round"><circle class="trk" cx="36" cy="36" r="33"/><circle class="arc" id="dzArc" cx="36" cy="36" r="33"/></svg>
            <span class="ic" id="dzUp"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/></svg></span>
            <span class="ic pct" id="dzPct">0</span>
            <span class="ic ok" id="dzOk"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path id="dzTick" d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>
          </div>
          <div class="line t" id="dzT"><span>브레드보드 사진 올리기</span></div>
          <div class="line s" id="dzS"><span>클릭 또는 끌어다 놓기</span></div>
        </div>
              <div class="msg" id="dropMsg" role="status"></div>
            </section>
  <dialog class="pj-dialog an-ask" id="anAsk" aria-labelledby="anAskT">
    <form method="dialog">
      <h3 id="anAskT">사진 분석</h3>
      <img id="anAskImg" alt="올린 사진 미리보기">
      <p id="anAskName"></p>
      <div class="pm-actions"><button class="pm-back" value="">취소</button><button class="pm-create" value="go" autofocus>분석</button></div>
    </form>
  </dialog>
  <input type="file" id="file" accept="image/jpeg,image/jpg,image/png,image/webp,.jpg,.jpeg,.png,.webp,image/*">
`);
