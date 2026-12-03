part(`
<dialog class="pj-dialog pi-link" id="piLink" aria-labelledby="piLinkT">
  <form id="piLinkForm" novalidate>
    <h3 id="piLinkT">파이 연결</h3>
    <p id="piLinkD" role="status"></p>
    <div class="pi-one" id="piOne" role="status" hidden><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l1.6-2.5h6.8L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.6"/></svg></i><span><b></b><small></small></span></div>
    <button type="button" class="pi-other" id="piLinkOther" hidden>다른 방법으로 연결</button>
    <div class="pm-actions"><button type="button" class="pm-back" id="piLinkX">취소</button><button type="submit" class="pm-create" id="piLinkGo">파이 찾기</button></div>
  </form>
</dialog>
`);
