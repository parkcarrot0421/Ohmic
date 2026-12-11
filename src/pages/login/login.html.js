part(`
<main class="login" id="login" hidden>
  <div class="lg">
@@include pages/login/logo.html
    <p class="lg-cap">Breadboard notebook</p>
    <form id="lgForm" novalidate>
      <div class="lg-f"><label for="lgId">아이디</label><input id="lgId" name="username" autocomplete="username" autocapitalize="off" spellcheck="false" maxlength="20"></div>
      <div class="lg-f" id="lgCodeF" hidden><label for="lgCode">복구 코드</label><input class="lg-mono" id="lgCode" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="20"></div>
      <div class="lg-f"><label for="lgPw" id="lgPwL">비밀번호</label><input id="lgPw" name="password" type="password" autocomplete="current-password" maxlength="128"><button type="button" id="lgSee" aria-pressed="false" aria-label="비밀번호 보기">보기</button></div>
      <p class="lg-say" id="lgSay" role="alert"></p>
      <button class="lg-go" id="lgGo" type="submit">로그인</button>
    </form>
    <section class="lg-done" id="lgDone" hidden>
      <p>비밀번호를 잊으면 이 코드가 필요해요.</p>
      <div class="lg-code"><output id="lgNew"></output><button type="button" id="lgCopy">복사</button></div>
      <button class="lg-go" id="lgStart" type="button">적어 뒀어요</button>
    </section>
    <div class="lg-alt" id="lgAlt"><button type="button" id="lgSwap">계정 만들기</button><button type="button" id="lgLost">비밀번호를 잊었어요</button></div>
  </div>
</main>
`);
