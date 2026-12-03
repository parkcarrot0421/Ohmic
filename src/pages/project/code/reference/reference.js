part(() => {
    /* --- 참고 탭 --- */
    const cxPT = $('cxPinTable'), cxSn = $('cxSnips'), cxFns = $('cxFns'), cxQ = $('cxQ');
    const PIN_NOTE = {
      arduino: { D0: 'RX 시리얼', D1: 'TX 시리얼', D2: '인터럽트', D3: '인터럽트 · PWM', D13: '내장 LED', A4: 'SDA', A5: 'SCL' },
      stm32: { PA9: 'TX 시리얼', PA10: 'RX 시리얼', PB6: 'SCL', PB7: 'SDA', PC13: '내장 LED' },
      pi: { GPIO2: 'SDA', GPIO3: 'SCL', GPIO14: 'TX 시리얼', GPIO15: 'RX 시리얼', GPIO12: 'PWM', GPIO13: 'PWM', GPIO18: 'PWM', GPIO19: 'PWM' },
    };
    const pinText = id => boardKey === 'arduino' && id[0] === 'D' ? id.slice(1) : boardKey === 'pi' ? id.replace('GPIO', '') : id;   // 코드에 넣을 글자
    function renderRef(force) {
      if (force || !cxPT.children.length) {
        cxPT.textContent = '';
        const B = BOARDS[boardKey], notes = PIN_NOTE[boardKey], ids = [...new Set([...B.digital, ...B.analog])];
        cxPT.classList.toggle('wide', boardKey === 'pi');
        ids.forEach((id, i) => {
          const b = document.createElement('button'); b.type = 'button'; b.className = 'cx-pt'; b.dataset.id = id; b.style.setProperty('--i', i);
          b.textContent = id + (B.pwm.has(id) ? '~' : '');
          b.title = notes[id] || ''; b.setAttribute('aria-label', id + (notes[id] ? ' ' + notes[id] : ''));
          b.addEventListener('click', () => { if (!edTouched && ed.selectionStart === ed.selectionEnd) { flash('코드에서 넣을 곳을 먼저 눌러 주세요'); return; } ed.focus(); insertText(pinText(id)); });
          cxPT.append(b);
        });
        cxSn.textContent = '';
        Object.keys(SNIP).forEach((k, i) => {
          const b = document.createElement('button'); b.type = 'button'; b.className = 'cx-sn'; b.textContent = k; b.style.setProperty('--i', i + 20);
          b.addEventListener('click', () => insertSnippet(k)); cxSn.append(b);
        });
        renderFns();
      }
      syncRef();
    }
    function syncRef() {
      const photo = new Set(pinList().map(p => p.id));
      cxPT.querySelectorAll('.cx-pt').forEach(b => { b.classList.toggle('used', an.uses.has(b.dataset.id)); b.classList.toggle('photo', photo.has(b.dataset.id)); });
    }
    function renderFns() {
      const q = cxQ.value.trim().toLowerCase(); cxFns.textContent = '';
      Object.entries(FN_DOC).filter(([k, v]) => !q || k.toLowerCase().includes(q) || v[1].includes(q)).slice(0, 12).forEach(([k, v], i) => {
        const li = document.createElement('li'); li.style.setProperty('--i', i + 24);
        const b = document.createElement('button'); b.type = 'button'; b.className = 'cx-fn';
        const nm = document.createElement('b'); nm.textContent = v[0]; const ds = document.createElement('small'); ds.textContent = v[1]; b.append(nm, ds);
        b.addEventListener('click', () => { if (SNIP[k]) insertSnippet(k); else { placeCaret(k); ed.focus(); insertText(/^[a-z]/.test(k) ? k + '()' : k); if (/^[a-z]/.test(k) && !['millis', 'micros'].includes(k)) ed.setSelectionRange(ed.selectionStart - 1, ed.selectionStart - 1); } });
        li.append(b); cxFns.append(li);
      });
    }
    cxQ.addEventListener('input', renderFns);

});
