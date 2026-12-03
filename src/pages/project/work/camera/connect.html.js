part(`
<dialog class="pj-dialog pi-link" id="piLink" aria-labelledby="piLinkT">
  <form id="piLinkForm" novalidate>
    <h3 id="piLinkT">연결할 파이를 고르세요</h3>
    <p id="piLinkD" role="status"></p>
    <ul class="pi-list" id="piList"></ul>
    <label class="pm-field" id="piLinkF" hidden><input id="piLinkIn" type="text" maxlength="80" placeholder="파이 주소 (예: 10.0.0.5)" aria-label="파이 주소" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
    <div class="pi-link-more"><button type="button" id="piBlueBtn">블루투스로 찾기</button><button type="button" id="piTypeBtn">주소 적기</button></div>
    <div class="pm-actions"><button type="button" class="pm-back" id="piLinkX">취소</button><button type="submit" class="pm-create" id="piLinkGo" hidden>찾기</button></div>
  </form>
</dialog>
`);
