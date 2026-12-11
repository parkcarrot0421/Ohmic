part(`
          <section class="set-panel" data-set="profile" hidden>
            <h2>프로필</h2>
            <div class="set-row pf-preview"><span class="pf-av" id="pfAv" aria-hidden="true">O</span><span class="set-t"><b id="pfShow">Ohmic</b><small id="pfSub">이 브라우저에 저장</small></span></div>
            <form class="set-row" id="pfNameForm" novalidate><span class="set-t"><b><label for="pfName">이름</label></b><small>사이드바와 내 메뉴에 보여요. 비우면 아이디를 써요.</small></span><span class="set-ctl"><input class="set-in" id="pfName" maxlength="20" autocomplete="off" spellcheck="false"><button class="ghost" type="submit" id="pfNameOk" disabled>저장</button></span></form>
            <div class="set-row"><span class="set-t"><b id="pfColorL">색</b><small>프로필 그림의 바탕색이에요.</small></span><span class="pf-colors" role="radiogroup" aria-labelledby="pfColorL" id="pfColors"></span></div>
          </section>
`);
