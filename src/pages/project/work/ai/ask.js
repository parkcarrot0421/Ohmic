part(() => {
    (() => {                                              // 따로 감쌈: 카드 메뉴 조각과 이름(pop, close …)이 겹치지 않게
      /* AI에게 물어보기: 카드의 사진 + Ohmic 이 찾은 결과 + 아두이노 코드를 LM Studio 에 보내고, 답을 받는 대로 창에 보여줌.
         처음엔 '회로 점검'을 바로 물어보고, 아래 칸에 이어서 물어볼 수 있음 (사진은 첫 질문에만 붙임) */
      const AI_SYSTEM = [
        '너는 아두이노 브레드보드 회로를 학생과 함께 점검하는 도우미야.',
        '회로 사진, Ohmic 프로그램이 사진에서 자동으로 찾은 결과(틀릴 수 있음), 아두이노 코드를 받아.',
        '한국어로, 짧고 쉬운 말로 답해. 사진으로 확실히 알 수 없는 것은 확실하지 않다고 말해.',
        '처음 점검할 때는 이 순서로: 1) 한 줄 판단 2) 문제가 의심되는 곳 (어느 줄·핀인지) 3) 고쳐 볼 것. 전체 10줄 안으로, 이모지 없이.',
      ].join('\n');
      const AI_FIRST = '이 회로를 점검해 줘. 코드대로 작동할지, 잘못 꽂힌 곳이 있는지 알려 줘.';
      const pop = document.createElement('section');
      pop.className = 'ai-pop'; pop.hidden = true; pop.tabIndex = -1; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'AI에게 물어보기');
      pop.innerHTML = `<header class="ai-head">${ic('<path d="M11 3l1.9 5.1L18 10l-5.1 1.9L11 17l-1.9-5.1L4 10l5.1-1.9z"/><path d="M19 15l.7 2.1 2.1.7-2.1.7-.7 2.1-.7-2.1-2.1-.7 2.1-.7z"/>')}<b>AI에게 물어보기</b><span class="ai-sub"></span><button class="ai-x" type="button" aria-label="닫기">×</button></header>
        <div class="ai-log" aria-live="polite"></div>
        <form class="ai-ask"><input type="text" maxlength="500" placeholder="이어서 물어보기" aria-label="이어서 물어보기" autocomplete="off"><button type="submit">보내기</button></form>`;
      document.body.append(pop);
      const sub = pop.querySelector('.ai-sub'), log = pop.querySelector('.ai-log'), form = pop.querySelector('form'), input = form.querySelector('input'), sendBtn = form.querySelector('button');
      let msgs = [], ac = null, seq = 0, back = null;

      const tidy = t => t.replace(/\*\*(.+?)\*\*/g, '$1').replace(/^#{1,6}\s*/gm, '');   // 마크다운 굵게·제목 표시는 글자만 남김
      function bubble(kind, text) { const d = document.createElement('div'); d.className = 'ai-msg ' + kind; d.textContent = text; log.append(d); log.scrollTop = log.scrollHeight; return d; }
      function busy(on) { sendBtn.textContent = on ? '멈추기' : '보내기'; sendBtn.classList.toggle('stop', on); input.disabled = on; }
      async function shrink(src) {                            // 긴 쪽 1024px JPEG (작은 모델도 빨리 읽게)
        const k = Math.min(1, 1024 / Math.max(src.width, src.height)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(src.width * k)); c.height = Math.max(1, Math.round(src.height * k));
        c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
        return c.toDataURL('image/jpeg', .85);
      }
      async function photoOf(rec, live) {
        if (rec && rec.blob) { const b = await createImageBitmap(rec.blob); try { return await shrink(b); } finally { b.close && b.close(); } }
        if (live && srcImg) return shrink(srcImg);
        return null;
      }
      function contextText(c, rec) {                          // 사진에서 찾은 결과 · 사용자가 적은 인식 오류 · 코드
        const s = rec && rec.sum, parts = [];
        if (s) parts.push(`찾은 개수: 구멍 ${s.h}, 점퍼선 ${s.w}, 5V 줄 ${s.v5}, GND 줄 ${s.g}, 저항 ${s.r}` + (s.l == null ? '' : `, LED ${s.l}`));
        const rows = c.panel ? [...c.panel.querySelectorAll('.row, li, tr')].map(r => r.innerText.replace(/\s*\n\s*/g, ': ').trim()).filter(Boolean) : [];
        const panel = rows.length ? rows.join('\n') : c.panel ? c.panel.innerText.replace(/\s*\n\s*/g, ' · ').replace(/ · 자세히 보기$/, '').trim() : '';
        if (panel) parts.push('Ohmic 회로 정보:\n' + panel.slice(0, 1500));
        const issues = (c.live ? circuitIssues : rec && rec.snap && rec.snap.list) || [];   // 사진 아래에 뜨는 문제 안내
        if (issues.length) parts.push('Ohmic이 찾은 문제:\n' + issues.map(x => `- ${x.lv === 'err' ? '[문제]' : '[애매함]'} ${x.text}`).join('\n'));
        const rep = rec && rec.reports && rec.reports.map(x => '- ' + x.text).join('\n');
        if (rep) parts.push('사용자가 적은 "인식이 틀렸어요":\n' + rep);
        const code = ($('codeEd') && $('codeEd').value || '').trim();
        parts.push(code ? '아두이노 코드:\n```cpp\n' + code.slice(0, 6000) + '\n```' : '아두이노 코드: 아직 없음');
        return parts.join('\n\n');
      }
      async function send(content) {
        const my = ++seq; ac = new AbortController();
        msgs.push({ role: 'user', content });
        const out = bubble('ai think', '생각 중'); busy(true);
        try {
          const text = await aiChat(msgs, { signal: ac.signal, onText: t => { if (my !== seq || !t) return; out.classList.remove('think'); out.textContent = tidy(t); log.scrollTop = log.scrollHeight; } });
          if (my !== seq) return;
          out.classList.remove('think'); out.textContent = tidy(text) || '답이 비어 있어요. 다른 모델을 골라 보세요.';
          msgs.push({ role: 'assistant', content: text });
        } catch (e) {
          if (my !== seq) return;
          msgs.pop();                                         // 실패한 질문은 대화에 남기지 않음 (다시 보내면 사진도 다시 붙음)
          out.classList.remove('think');
          if (e.name === 'AbortError') { if (!out.textContent || out.textContent === '생각 중') out.textContent = '멈췄어요'; out.classList.add('cut'); return; }
          out.classList.add('err'); out.textContent = e.message || 'AI가 답하지 못했어요';
          const b = document.createElement('button'); b.type = 'button'; b.className = 'ai-set'; b.textContent = 'AI 설정 열기';
          b.addEventListener('click', () => { close(); openSettings('ai'); }); out.append(b);
        } finally { if (my === seq) { ac = null; busy(false); input.focus({ preventScroll: true }); } }
      }
      function place(from) {                                  // 누른 메뉴 자리 근처, 화면 안쪽
        const w = Math.min(440, innerWidth - 24), m = 12; pop.style.width = w + 'px';
        const h = Math.min(560, innerHeight - 24), x = from ? from.left : (innerWidth - w) / 2, y = from ? from.top : 80;
        pop.style.left = clamp(x, m, Math.max(m, innerWidth - w - m)) + 'px';
        pop.style.top = clamp(y, m, Math.max(m, innerHeight - h - m)) + 'px';
      }
      function close() {
        if (pop.hidden) return;
        seq++; if (ac) ac.abort(); ac = null; pop.hidden = true; msgs = [];
        if (back && back.isConnected) back.focus({ preventScroll: true }); back = null;
      }
      CARD_ACTIONS.ask = async c => {
        close(); const my = seq;
        back = c.main && c.main.querySelector('.card-more');
        sub.textContent = c.title + (c.name ? ' · ' + c.name : '');
        log.textContent = ''; input.value = ''; busy(false);
        pop.hidden = false; place(c.from); pop.focus({ preventScroll: true });
        let rec = c.rec, img = null;
        try { if (!rec && c.rid) rec = await photoRec(c.rid); img = await photoOf(rec, c.live); } catch {}
        if (my !== seq || pop.hidden) return;
        if (!img) { bubble('ai err', '사진을 읽지 못했어요'); return; }
        bubble('me', '회로 점검');
        msgs = [{ role: 'system', content: AI_SYSTEM }];
        send([{ type: 'text', text: AI_FIRST + '\n\n' + contextText(c, rec) }, { type: 'image_url', image_url: { url: img } }]);
      };
      form.addEventListener('submit', e => {
        e.preventDefault();
        if (ac) { ac.abort(); return; }                       // 답하는 중: 멈추기
        const q = input.value.trim(); if (!q || !msgs.length) return;
        input.value = ''; bubble('me', q); send(q);
      });
      pop.querySelector('.ai-x').addEventListener('click', close);
      pop.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); close(); } });   // 캔버스 단축키가 같이 눌리지 않게
      addEventListener('resize', () => { if (!pop.hidden) place(pop.getBoundingClientRect()); });
      new MutationObserver(() => { if (workArea.hidden) close(); }).observe(workArea, { attributes: true, attributeFilter: ['hidden'] });   // 작업 화면을 떠나면 닫음
    })();
});
