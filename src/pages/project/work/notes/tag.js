part(() => {
    function build(v, g, e) {
      const t = { key: e.rid + '/' + e.n.id, v, g, rid: e.rid, id: e.n.id, carry: e.carry, open: false, kind: '시도', ghost: '', hov: false, pos: [0, 0] };
      const el = t.el = document.createElement('div'); el.className = 'nt-tag';
      el.innerHTML = `<div class="nt-hd"><button type="button" class="nt-top"><span class="nt-led" role="img"></span><span class="nt-x"><b></b><small></small></span></button><button type="button" class="nt-more" aria-label="메모 메뉴" aria-haspopup="menu"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5.5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="18.5" cy="12" r="1.7"/></svg></button></div>
        <div class="nt-fold"><div><ol class="nt-tl"></ol><div class="nt-cp"><div class="nt-ed"><textarea rows="1" maxlength="300"></textarea><div class="nt-mir" aria-hidden="true"><span class="t"></span><span class="gs"></span></div></div><div class="nt-ft"><div class="nt-kd"></div><span role="alert"></span><button type="button" class="nt-send">추가</button></div></div></div></div>`;
      t.pin = document.createElement('button'); t.pin.type = 'button'; t.pin.className = 'note-pin'; t.pin.dataset.id = t.id; t.pin.innerHTML = ICON;
      t.wire = svgEl('path', 'nt-w'); v.rail.append(el); v.layer.append(t.pin); v.svg.append(t.wire);
      const q = s => el.querySelector(s), ta = t.ta = q('textarea');
      q('.nt-top').addEventListener('click', () => toggle(t)); t.pin.addEventListener('click', () => { toggle(t); if (t.open) reveal(t); });
      q('.nt-more').addEventListener('click', ev => { const n = find(t.rid, t.id); if (n) openNoteMenu(ev.currentTarget, { rid: t.rid, id: t.id, carry: t.carry, ok: n.ok, dropFirst: n.steps.length ? () => dropStep(t, n.steps[0]) : null }); });
      [el, t.pin].forEach(x => { x.addEventListener('mouseenter', () => hover(t, true)); x.addEventListener('mouseleave', () => hover(t, false)); });
      ta.addEventListener('input', ev => suggest(t, ev.isComposing)); ta.addEventListener('compositionend', () => setTimeout(() => suggest(t)));
      ta.addEventListener('keydown', ev => {
        if (ev.isComposing) return;
        if (ev.key === 'Tab' && t.ghost && !ev.shiftKey) { ev.preventDefault(); accept(t); }
        else if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); send(t); }
      });
      el.addEventListener('keydown', ev => {               // Esc: 제안 지우기 → 꼬리표 접기. 캔버스 단축키가 같이 눌리지 않게
        if (ev.key !== 'Escape') { if (ev.target === ta) ev.stopPropagation(); return; }
        if (ev.isComposing || !t.open) return; ev.preventDefault(); ev.stopPropagation();
        if (t.ghost) { t.ghost = ''; paint(t); } else { toggle(t, false); if (el.isConnected) q('.nt-top').focus({ preventScroll: true, focusVisible: false }); }
      });
      q('.nt-send').addEventListener('click', () => send(t));
      return t;
    }
    function hover(t, v) { t.hov = v; t.pin.classList.toggle('hv', v); t.el.classList.toggle('hv', v); wires(t.v); }
    const tagName = rid => { const g = groups.find(q => q.rid === rid); return g ? g.tag : ''; };
    const realDiff = i => (diffs[i] || '').split(' · ').filter(x => x && x !== '변화 없음' && !x.startsWith('구멍')).join(' · ');   // 구멍 개수는 인식에 따라 달라져 뺌
    function timeline(t, n) {                              // 내가 쓴 글 사이에, 사진이 바뀌며 달라진 것을 끼워 넣음
      const from = gi(t.rid), stop = n.ok && n.fix && gi(n.fix.rid) >= 0 ? gi(n.fix.rid) : groups.length - 1, out = []; let at = from;
      const pass = to => { for (; at < to; at++) { const d = realDiff(at); if (d && at < stop) out.push({ k: '변화', t: d, auto: groups[at + 1].tag }); } };
      n.steps.forEach((x, i) => { const j = gi(x.rid); if (j > at) pass(j); out.push({ ...x, i }); });
      if (n.steps.length) pass(stop);
      return out;
    }
    function fill(v, t) {
      const n = find(t.rid, t.id), el = t.el, q = s => el.querySelector(s); if (!n) return;
      n.steps = n.steps || [];
      t.ok = !!n.ok; t.pos = posOf(n, t.g, t.carry); t.color = COL[(n.c == null ? notesOf(t.rid).indexOf(n) : n.c) % COL.length];
      [el, t.pin, t.wire].forEach(x => x.style.setProperty('--c', t.color));
      t.pin.style.left = t.pos[0] * 100 + '%'; t.pin.style.top = t.pos[1] * 100 + '%'; t.pin.classList.toggle('carry', t.carry && !n.ok); t.pin.classList.toggle('ok', !!n.ok);
      el.style.order = Math.round(t.pos[0] * 1000); el.classList.toggle('ok', !!n.ok); el.classList.toggle('op', t.open);
      const first = n.steps[0], fixed = n.steps.filter(x => x.k === '고침').pop(), title = first ? (n.ok && !t.open && fixed ? fixed.t : first.t) : '무엇이 문제인가요?';
      q('.nt-x b').textContent = title; q('.nt-x small').textContent = t.carry ? `${tagName(t.rid)}에서 이어짐` : ''; q('.nt-led').setAttribute('aria-label', n.ok && !t.sending ? '고침' : '푸는 중');
      q('.nt-top').setAttribute('aria-expanded', String(t.open)); t.pin.setAttribute('aria-expanded', String(t.open)); t.pin.setAttribute('aria-label', '메모: ' + title);
      const ol = q('.nt-tl'), sig = JSON.stringify([timeline(t, n), n.ok]);
      if (sig !== t.sig) {
        t.sig = sig; ol.textContent = '';
        timeline(t, n).filter(x => x.i !== 0).forEach(x => {   // 첫 글은 제목에 이미 있음
          const li = document.createElement('li'), sm = document.createElement('small'), tx = document.createElement('span');
          li.className = (x.k === '고침' ? 'fx' : x.k === '변화' ? 'au' : '') + (x.at && x.at === t.fresh ? ' nw' : '');
          sm.textContent = x.auto ? `변화 · ${x.auto}` : x.k + (x.rid !== t.rid && tagName(x.rid) ? ' · ' + tagName(x.rid) : ''); tx.textContent = x.t; li.append(sm, tx);
          if (!x.auto) { const b = document.createElement('button'); b.type = 'button'; b.textContent = '×'; b.setAttribute('aria-label', '이 글 지우기'); b.addEventListener('click', () => dropStep(t, x)); li.append(b); }
          ol.append(li);
        });
      }
      q('.nt-cp').hidden = !!n.ok || t.sending;
      const kinds = n.steps.length ? ['시도', '고침'] : ['문제']; if (!kinds.includes(t.kind)) t.kind = kinds[0];
      const kd = q('.nt-kd'); kd.textContent = '';
      if (kinds.length > 1) kinds.forEach(k => { const b = document.createElement('button'); b.type = 'button'; b.textContent = k; b.className = t.kind === k ? 'sel' : ''; b.setAttribute('aria-pressed', String(t.kind === k)); b.addEventListener('click', () => { t.kind = k; fill(v, t); t.ta.focus({ preventScroll: true }); }); kd.append(b); });
      if (!t.busy) suggest(t);
    }
    const blank = t => { const n = find(t.rid, t.id); return t.born && n && !n.steps.length && !t.ta.value.trim(); };   // 방금 붙이고 아무것도 안 쓴 메모
    function toggle(t, want) {
      const v = want == null ? !t.open : want; if (t.sending) return;
      views.forEach(w => w.tags.forEach(o => { if (o !== t && o.open) { o.open = false; if (blank(o)) gone(o); else fill(w, o); } }));
      t.open = v;
      if (!v && blank(t)) { gone(t); return; }
      fill(t.v, t); follow();
      if (v) noteStore.past().then(l => { past = l; if (t.open && !t.busy) suggest(t); }).catch(() => {});
    }
    const gone = t => commit(t.rid, l => l.filter(n => n.id !== t.id));
    function reveal(t) { if (!workArea.classList.contains('canvas')) setTimeout(() => { if (t.el.isConnected) t.el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' }); }, reduceMotion ? 0 : 430); }

});
