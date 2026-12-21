part(() => {
  /* 인식은 뒤에서(Web Worker) 계산 → 그동안 화면이 멈추지 않음. 위 ANALYSIS 구간의 코드를 글자 그대로 워커에 넣어 같은 결과를 냄.
     워커를 못 쓰는 환경이면 null 을 돌려주고, run() 이 예전처럼 바로 계산함 */
  let worker = null, workerBad = false, jobId = 0, running = false; const jobs = new Map(), waiting = [];   // 한 번에 한 장씩
  const next = () => { running = false; const go = waiting.shift(); if (go) go(); };
  function getWorker() {
    if (worker || workerBad) return worker;
    try {
      const all = [...document.scripts].map(x => x.textContent).find(x => x.includes('/*ANALYSIS' + '-BEGIN*/'));
      const code = all.slice(all.indexOf('/*ANALYSIS' + '-BEGIN*/'), all.indexOf('/*ANALYSIS' + '-END*/'));
      const pre = `'use strict'; const SENS = ${SENS}, SHAPE = ${SHAPE}, DIGIT_OFF = ${DIGIT_OFF}, FILL_MISSING = ${FILL_MISSING};
let cv = { width: 0, height: 0 }, imgData = null, srcImg = null, wireId = null; const document = { createElement: () => new OffscreenCanvas(1, 1) };\n`;
      // 확대 그림만 화면 쪽에서 잘라 줌 (워커와 화면의 확대 방식이 미묘하게 달라 결과가 달라지지 않게): 1차 분석 → 자를 자리 → 확대 그림 → 나머지 분석
      const post = `\nlet st = null; const litOn = relight, litOff = () => null;   // 설정 › 인식 › 어두운 사진 밝히기 (요청마다 lit 로 받음)
onmessage = e => { const m = e.data; try {
  if (m.split) { const out = wlSplit(m.split), bufs = []; out.wires.forEach(v => { if (v.ok) bufs.push(v.patch.buffer); }); if (out.led.ok) { bufs.push(out.led.patch.buffer, out.led.sprite.pix.buffer);  } postMessage({ id: m.id, out }, bufs); return; }
  if (m.data) { relight = m.lit === false ? litOff : litOn; cv = { width: m.w, height: m.h }; imgData = { data: m.data }; srcImg = { width: m.sw }; const t = performance.now(), F = photoFirst(); st = { id: m.id, F, cv, imgData, gridOnly: m.gridOnly, ms: performance.now() - t }; if (F.R) { postMessage({ id: m.id, rect: F.R }); return; } }
  if (!st || st.id !== m.id) { postMessage({ id: m.id, err: 'stale' }); return; }
  const out = photoCore(st.F, m.hi, st.gridOnly); out.ms += st.ms; st = null; postMessage({ id: m.id, out });
} catch (err) { st = null; postMessage({ id: m.id, err: String(err) }); } };`;
      const url = URL.createObjectURL(new Blob([pre + code + post], { type: 'text/javascript' }));
      worker = new Worker(url);
      worker.onmessage = e => { const d = e.data, f = jobs.get(d.id); if (!f) return;
        if (d.rect) { let hi = null; try { hi = hiCrop(f.src, d.rect); } catch {} if (hi) worker.postMessage({ id: d.id, hi }, [hi.buffer]); else { jobs.delete(d.id); f.done(null); next(); } return; }
        jobs.delete(d.id); if (d.err) console.warn('분석 워커:', d.err); f.done(d.out || null); next(); };
      worker.onerror = () => { workerBad = true; worker = null; jobs.forEach(f => f.done(null)); jobs.clear(); running = false; waiting.splice(0).forEach(go => go()); };
    } catch { workerBad = true; worker = null; }
    return worker;
  }
  async function splitAsync(J) {                         // 점퍼선 편집: 사진을 층으로 나눔 (wire-edit)
    if (!getWorker()) return wlSplit(J);
    const out = await new Promise(done => { const go = () => { if (!worker) { done(null); return; } running = true; const n = ++jobId; jobs.set(n, { done }); worker.postMessage({ id: n, split: J }); }; if (running) waiting.push(go); else go(); });
    return out || (worker ? null : wlSplit(J));
  }
  async function analyzeAsync(src, w, h, id, gridOnly = false) {
    if (!getWorker()) return null;
    return new Promise(done => {
      const go = () => { if (!worker) { done(null); return; } running = true; const n = ++jobId; jobs.set(n, { done, src }); worker.postMessage({ id: n, w, h, gridOnly, sw: src.naturalWidth || src.width, data: id.data, lit: recogGet('relight') !== 'off' }); };
      if (running) waiting.push(go); else go();
    });
  }
});
