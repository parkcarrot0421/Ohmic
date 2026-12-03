part(`
<dialog class="pj-dialog pi-link" id="piLink" aria-labelledby="piLinkT">
  <form id="piLinkForm" novalidate>
    <div class="pi-link-ic" id="piLinkIc" aria-hidden="true"><svg viewBox="0 0 24 24"><path class="i-cam" d="M4 8h3l1.6-2.5h6.8L17 8h3v11H4z"/><circle class="i-cam" cx="12" cy="13" r="3.6"/><path class="i-bad" d="M12 6v7M12 17.5v.5"/></svg></div>
    <output class="pi-link-num" id="piLinkN" aria-label="확인 숫자" hidden></output>
    <h3 id="piLinkT" role="status"></h3>
    <p id="piLinkD"></p>
    <label class="pm-field" id="piLinkF" hidden><input id="piLinkIn" type="text" maxlength="80" placeholder="파이 주소 (예: 10.0.0.5)" aria-label="파이 주소" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
    <div class="pm-actions"><button type="button" class="pm-back" id="piLinkX">취소</button><button type="submit" class="pm-create" id="piLinkGo" hidden></button></div>
  </form>
</dialog>
`);
