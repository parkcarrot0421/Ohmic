part(() => {
    async function send(t) {
      if (t.busy || t.sending) return;
      const text = t.ta.value.trim(); if (!text) { t.el.querySelector('.nt-ft span').textContent = '내용을 먼저 적어 주세요'; t.ta.focus({ preventScroll: true }); return; }
      const step = { k: t.kind, t: text, at: Date.now(), rid: t.g.rid }, fix = t.kind === '고침'; t.ta.value = ''; t.fresh = step.at; t.born = false;
      if (!fix) { change(t.rid, t.id, n => n.steps.push(step)); t.ta.focus({ preventScroll: true }); follow(); return; }
      t.sending = true; change(t.rid, t.id, n => { n.steps.push(step); n.ok = true; n.fix = { rid: t.g.rid, x: t.pos[0], y: t.pos[1] }; });   // 저장은 바로, 불은 전기가 닿은 뒤에 켜짐
      t.el.classList.add('wait');
      if (!reduceMotion) {
        const f = svgEl('path', 'nt-flow'), d = pathOf(t.v, t); f.setAttribute('d', d); t.v.svg.append(f); const L = f.getTotalLength(); f.style.strokeDasharray = `28 ${Math.ceil(L) + 60}`;
        f.animate([{ strokeDashoffset: 28 }, { strokeDashoffset: -L }], { duration: 750, easing: 'ease-in-out', fill: 'forwards' }); await wait(680); f.remove();
      }
      t.kind = '시도'; t.sending = false; t.el.classList.remove('wait'); if (!t.el.isConnected) return;
      t.el.classList.add('lit'); fill(t.v, t); follow(); const top = t.el.querySelector('.nt-top'); if (document.activeElement === document.body || t.el.contains(document.activeElement)) top.focus({ preventScroll: true, focusVisible: false });
    }
    async function dropStep(t, x) {
      const n = find(t.rid, t.id); if (!n || t.sending) return;
      if (!(await askUser({ title: '이 글을 지울까요?', desc: `"${x.t.length > 40 ? x.t.slice(0, 40) + '…' : x.t}" 되돌릴 수 없어요.`, ok: '지우기', danger: true }))) return;
      change(t.rid, t.id, m => { m.steps = m.steps.filter(q => !(q.at === x.at && q.t === x.t && q.k === x.k)); if (m.ok && !m.steps.some(q => q.k === '고침')) { m.ok = false; delete m.fix; } });
      follow();
    }
    const tagOf = (main, rid, id) => { const v = views.get(main); return v && v.tags.get(rid + '/' + id); };
    function drawIn(t) { if (reduceMotion) return; wires(t.v); const L = t.wire.getTotalLength(); t.wire.animate([{ strokeDasharray: L, strokeDashoffset: L }, { strokeDasharray: L, strokeDashoffset: 0 }], { duration: 520, easing: 'cubic-bezier(.2,.85,.25,1)' }); t.el.classList.add('in'); t.pin.classList.add('in'); }
});
