part(`
<dialog class="pj-dialog" id="pjDialog" aria-labelledby="dlgTitle">
  <form id="dlgForm" novalidate>
    <h3 id="dlgTitle"></h3>
    <p id="dlgDesc"></p>
    <label class="pm-field" id="dlgField"><input id="dlgInput" type="text" maxlength="40" autocomplete="off" spellcheck="false" aria-label="프로젝트 이름"></label>
    <div class="pm-actions"><button type="button" class="pm-back" id="dlgCancel">취소</button><button type="submit" class="pm-create" id="dlgOk">확인</button></div>
  </form>
</dialog>
`);
