/* src 의 조각을 모아 Ohmic 을 시작합니다. 순서는 order.js 에 있습니다. */
(async () => {
  const { css, html, js } = window.ohmicOrder, parts = new Map();
  const fail = text => { document.getElementById('boot')?.remove(); document.body.textContent = 'Ohmic을 열지 못했어요. ' + text; throw new Error(text); };
  const twice = list => list.find((n, i) => list.indexOf(n) !== i);
  window.part = body => parts.set(document.currentScript.dataset.part, body);   // 조각 파일마다 한 번씩 부름
  /* 파일을 한꺼번에 많이 읽으면 브라우저가 가끔 하나를 놓치므로, 실패하면 잠깐 쉬고 몇 번 더 읽어 봄 */
  const add = (make, tries = 3) => new Promise((ok, no) => { const el = make(); el.onload = () => ok(el); el.onerror = () => { el.remove(); no(); }; document.head.append(el); })
    .catch(() => tries > 1 ? new Promise(r => setTimeout(r, 300)).then(() => add(make, tries - 1)) : Promise.reject());
  const loadCss = n => add(() => Object.assign(document.createElement('link'), { rel: 'stylesheet', href: `src/${n}.css` }))
    .catch(() => fail(`src/${n}.css 파일을 찾지 못했어요.`));
  const loadPart = file => add(() => { const el = document.createElement('script'); el.async = false; el.dataset.part = file; el.src = 'src/' + file; return el; })
    .catch(() => fail(`src/${file} 파일을 찾지 못했어요.`))
    .then(el => { el.remove(); if (!parts.has(file)) fail(`src/${file} 에 잘못 쓴 곳이 있어요.`); });
  const jsFiles = js.filter(x => typeof x === 'string').map(n => n + '.js'), htmlFiles = html.map(n => n + '.html.js');
  const again = twice([...css.map(n => n + '.css'), ...htmlFiles, ...jsFiles]); if (again) fail(`src/order.js 에 ${again} 이 두 번 적혀 있어요.`);
  await Promise.all([...css.map(loadCss), ...[...htmlFiles, ...jsFiles].map(loadPart)]);
  delete window.part; delete window.ohmicOrder;

  /* 화면: @@include 자리에 다른 조각을 넣음 */
  const used = new Set();
  const draw = (file, from) => {
    if (!parts.has(file)) fail(`src/${from} 이 부른 ${file} 이 src/order.js 에 없어요.`);
    if (used.has(file)) fail(`src/${file} 을 두 번 불러요.`);
    used.add(file);
    return parts.get(file).slice(1).replace(/^@@include (\S+)\n/gm, (_, n) => draw(n + '.js', file));
  };
  const screen = draw('body.html.js', 'order.js'), idle = htmlFiles.find(f => !used.has(f));
  if (idle) fail(`src/${idle} 을 부르는 곳이 없어요.`);

  /* 동작: 조각의 글을 순서대로 이어 하나로 실행 (서로의 변수와 함수를 함께 쓰므로) */
  const lines = []; let code = '', at = 1;
  for (const x of js) {
    let text = x.code;
    if (typeof x === 'string') { const s = String(parts.get(x + '.js')); text = s.slice(s.indexOf('{\n') + 2, s.lastIndexOf('}')); lines.push([at, x + '.js']); }
    code += text; at += text.split('\n').length - 1;
  }
  addEventListener('error', e => {                        // 오류가 나면 어느 조각인지 개발자 도구에 알려줌
    const hit = /ohmic-app\.js$/.test(e.filename || '') && [...lines].reverse().find(l => l[0] <= e.lineno);
    if (hit) console.error(`위치: src/${hit[1]} ${e.lineno - hit[0] + 2}번째 줄`);
  });
  document.getElementById('boot').remove();
  document.body.insertAdjacentHTML('afterbegin', screen);
  const run = document.createElement('script'); run.textContent = code + '//# sourceURL=ohmic-app.js'; document.body.append(run);
})();
