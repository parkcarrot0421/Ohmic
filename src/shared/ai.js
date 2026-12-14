part(() => {
  /* AI: 내 컴퓨터의 LM Studio 서버(OpenAI 와 같은 형식)에 물어봄. 주소·모델은 설정 > AI 에서 고름.
     사진과 코드는 그 서버로만 가고 인터넷으로 나가지 않음. LM Studio 에서 Enable CORS 를 켜야 브라우저가 닿음 */
  const AI_URL = 'ohmic.ai.url', AI_MODEL = 'ohmic.ai.model', AI_DEF = 'http://localhost:1234', AI_PORTS = ['http://localhost:1234', 'http://localhost:1235'];   // LM Studio 는 1234, 새 앱(Bionic)은 1235
  const aiGet = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
  const aiSet = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch {} };
  const aiClean = u => { u = String(u || '').trim().replace(/\/+$/, '').replace(/\/v1$/, ''); if (u && !/^https?:\/\//i.test(u)) u = 'http://' + u; return u; };
  let aiFound = '';                                       // 주소를 적지 않았을 때 찾아 둔 주소
  const aiBase = () => aiClean(aiGet(AI_URL)) || aiFound || AI_DEF;
  async function aiLocate(signal) {                       // 주소를 적지 않았으면 1234 → 1235 순서로 찾아봄
    if (aiGet(AI_URL) || aiFound) return;
    for (const u of AI_PORTS) { try { const r = await fetch(u + '/v1/models', { cache: 'no-store', signal }); if (r.ok) { aiFound = u; return; } } catch (e) { if (e.name === 'AbortError') throw e; } }
  }
  const aiFail = (text, why) => Object.assign(new Error(text), { why });
  async function aiFetch(path, init = {}) {
    await aiLocate(init.signal); let r;
    try { r = await fetch(aiBase() + path, { cache: 'no-store', ...init }); }
    catch (e) { if (e.name === 'AbortError') throw e; aiFound = ''; throw aiFail('LM Studio에 닿지 못했어요. 서버를 켜고 Enable CORS를 켰는지 확인해 주세요', 'net'); }
    if (!r.ok) {
      let m = ''; try { const j = await r.json(); m = (j.error && (j.error.message || j.error)) || ''; } catch {}
      throw aiFail(m ? 'LM Studio: ' + m : `LM Studio가 요청을 받지 않았어요 (${r.status})`, 'http');
    }
    return r;
  }
  async function aiModels(signal) {                        // 받아 둔 모델 이름들 (글을 숫자로 바꾸는 embedding 모델은 뺌)
    const j = await (await aiFetch('/v1/models', { signal })).json();
    const seeing = id => /qwen3\.5|qwen.*vl|vision|gemma-3|llava|pixtral|minicpm-v/i.test(id) ? 0 : 1;   // 사진을 볼 수 있는 모델을 앞에
    return (j.data || []).map(m => m.id).filter(id => id && !/embed|phonon|whisper|tts/i.test(id)).sort((a, b) => seeing(a) - seeing(b));   // 글 변환·음성 모델은 뺌
  }
  async function aiModel(signal) {
    const m = aiGet(AI_MODEL); if (m) return m;
    const list = await aiModels(signal); if (!list.length) throw aiFail('LM Studio에 쓸 수 있는 모델이 없어요. Qwen3.5처럼 사진을 볼 수 있는 모델을 받아 주세요', 'model');
    return list[0];
  }
  const aiShown = t => t.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').trim();   // 생각하는 모델의 속생각은 보여주지 않음
  async function aiChat(messages, { signal, onText } = {}) {  // 답을 받는 대로 onText(지금까지의 글) 를 부르고, 다 받으면 전체 글을 돌려줌
    const model = await aiModel(signal);
    const ask = think => aiFetch('/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model, messages, temperature: 0.2, stream: true, ...(think ? {} : { reasoning_effort: 'none' }) }), signal });
    let r;                                                  // 생각하는 모델(Qwen3.5 등)이 몇 분씩 속으로 생각하지 않게 끔. 끄는 설정을 받지 않는 모델이면 빼고 다시 보냄
    try { r = await ask(false); } catch (e) { if (e.why !== 'http' || !/reason/i.test(e.message)) throw e; r = await ask(true); }
    const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '', text = '';
    const line = s => {
      s = s.trim(); if (!s.startsWith('data:')) return false;
      const d = s.slice(5).trim(); if (d === '[DONE]') return true;
      let j; try { j = JSON.parse(d); } catch { return false; }
      if (j.error) throw aiFail('LM Studio: ' + (j.error.message || j.error), 'http');
      const t = j.choices && j.choices[0] && j.choices[0].delta && j.choices[0].delta.content;
      if (t) { text += t; if (onText) onText(aiShown(text)); }
      return false;
    };
    for (;;) {
      const { done, value } = await rd.read(); if (done) break;
      buf += dec.decode(value, { stream: true });
      let i; while ((i = buf.indexOf('\n')) >= 0) { const s = buf.slice(0, i); buf = buf.slice(i + 1); if (line(s)) { rd.cancel().catch(() => {}); return aiShown(text); } }
    }
    line(buf); return aiShown(text);
  }
});
