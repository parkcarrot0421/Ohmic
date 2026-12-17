part(() => {
  /* ---------- 3D 보기 (테스트): 지금 사진의 인식 결과(구멍·점퍼선·저항·LED)를 3D로 다시 그림 ----------
     길이 단위 = 구멍 간격(2.54mm). 보드 윗면이 y=0, 가로 x = 열 - 31, 앞뒤 z = 9.4 - PHYS[줄] (하단 전원이 앞쪽).
     Three.js 는 3D 탭을 처음 열 때 인터넷에서 한 번 불러옴 (file:// 로 열어도 되게 모듈을 동적으로 import). */
  const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';   // 후처리 모듈이 같은 three 를 쓰도록 +esm 판
  const V3_FX = 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/postprocessing/', V3_FX_MODS = ['EffectComposer', 'RenderPass', 'GTAOPass', 'UnrealBloomPass', 'OutputPass', 'ShaderPass'];
  const v3Stage = $('v3dStage'), v3Msg = $('v3dMsg'), v3Note = $('v3dNote');
  const V3_HOME = { tx: -9, ty: -1, tz: 0, th: .38, ph: .92, r: 105 };   // 처음 각도: 브레드보드와 왼쪽 보드가 함께 보이게
  let v3T = null, v3FX = null, v3Load = null, v3 = null;   // v3FX: 후처리(주변 그늘·빛 번짐) 모듈, 못 불러오면 null               // v3 = { renderer, scene, camera, group }
  const v3View = { ...V3_HOME }, v3Goal = { ...V3_HOME };
  let v3Raf = 0, v3Tw = null, v3Seq = 0, v3Touch = 0;               // v3Tw: 정해진 시간 동안 카메라를 옮기는 움직임 (캔버스 ↔ 3D 전환)

  function v3Say(text) { v3Msg.textContent = text; v3Msg.hidden = !text; }
  function v3Three() {
    if (!v3Load) v3Load = import(THREE_URL).then(async m => {
      v3T = m;
      try { const mods = await Promise.all(V3_FX_MODS.map(n => import(V3_FX + n + '.js/+esm'))); v3FX = Object.assign({}, ...mods); } catch { v3FX = null; }   // 후처리가 없어도 3D는 그대로 보임
      return m;
    }).catch(e => { v3Load = null; throw e; });
    return v3Load;
  }

  function v3Setup() {
    const T = v3T;
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    const sharp = Math.min(devicePixelRatio || 1, 1.75); renderer.setPixelRatio(sharp);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.VSMShadowMap;   // VSM: 물체에서 멀수록 부드럽게 퍼지는 그림자 renderer.shadowMap.autoUpdate = false;   // 그림자는 무엇이 움직일 때만 다시 계산
    renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = .88;   // 보드·부품이 너무 밝지 않게
    v3Stage.prepend(renderer.domElement);
    const scene = new T.Scene(); scene.environment = v3Env(renderer);   // 방 안의 조명이 금속·플라스틱 표면에 비치게
    const camera = new T.PerspectiveCamera(32, 1, 1, 1000);
    scene.add(new T.HemisphereLight(0xfffdf8, 0x8a8d88, .5));
    const sun = new T.DirectionalLight(0xfff4e6, 2.7);   // 거의 위에서 비추는 주 조명: 그림자가 옆으로 길게 밀리지 않고 바로 아래로 떨어짐
    sun.position.set(-14, 90, 24); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; sun.shadow.radius = 7; sun.shadow.blurSamples = 14;
    const fill = new T.DirectionalLight(0xdfe8ff, .45); fill.position.set(60, 30, -50); scene.add(fill);   // 반대편의 약한 차가운 보조광: 형태의 어두운 면이 뭉개지지 않게
    Object.assign(sun.shadow.camera, { left: -80, right: 50, top: 40, bottom: -40, near: 10, far: 200 });
    scene.add(sun);
    const floor = new T.Mesh(new T.PlaneGeometry(400, 400), new T.ShadowMaterial({ opacity: .2 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -3.41; floor.receiveShadow = true; scene.add(floor);
    const softs = [];                                       // 보드 밑 그림자: 보드를 옮기면 같이 옮김
    { /* 접촉 그림자: 보드가 바닥에 닿는 곳 바로 아래가 가장 진하고 밖으로 부드럽게 옅어짐 (허공에 뜬 느낌을 없앰) */
      const soft = (w, d, blur) => { const c = document.createElement('canvas'), S = 8; c.width = Math.round((w + 2 * blur) * S); c.height = Math.round((d + 2 * blur) * S); const g = c.getContext('2d');
        g.filter = `blur(${blur * S * .45}px)`; g.fillStyle = '#000'; g.beginPath(); g.roundRect(blur * S, blur * S, w * S, d * S, S * .6); g.fill();
        const t = new T.CanvasTexture(c); return new T.Mesh(new T.PlaneGeometry(w + 2 * blur, d + 2 * blur), new T.MeshBasicMaterial({ map: t, transparent: true, opacity: .38, depthWrite: false })); };
      for (const [w, d, x, z, k] of [[65.6, 23.2, 0, 0, 2.2], [21.4, 27.4, -49, 0, 1.6]]) { const m = soft(w, d, k); m.rotation.x = -Math.PI / 2; m.position.set(x, -3.405, z); m.renderOrder = -1; scene.add(m); softs.push(m); }
    }
    const group = new T.Group(), parts = new T.Group(); scene.add(group, parts);
    const glows = [0, 1, 2].map(() => { const l = new T.PointLight(0xffffff, 0, 24, 2); scene.add(l); return l; });   // 켜진 LED 빛 (늘 3개, 안 쓸 땐 0)
    v3 = { renderer, scene, camera, group, parts, glows, glowN: 0, softs, items: new Map(), moved: null, solve: null, pins: {}, spots: [], sharp, low: false, lowUntil: 0 };
    v3Effects();
    v3Static(); v3Merge(v3.bb); v3Merge(v3.uno); v3ToolsSetup();             // 구멍 강조·선택 테두리 (view3d/tools.js)
    new ResizeObserver(() => v3Size()).observe(v3Stage);
    v3Controls();
  }
  /* 후처리: 부품이 보드에 닿는 곳·구멍·모서리에 생기는 주변 그늘(GTAO), 켜진 LED와 금속 반짝임의 빛 번짐(Bloom). 화면을 움직이는 동안은 그늘을 끔 */
  function v3Effects() {
    if (!v3FX) return;
    const T = v3T, X = v3FX, { renderer, scene, camera } = v3;
    try {
      const composer = new X.EffectComposer(renderer, new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: 4 }));   // samples: 계단 현상 없앰 (antialias 대신)
      composer.setPixelRatio(v3.sharp);
      composer.addPass(new X.RenderPass(scene, camera));
      const ao = new X.GTAOPass(scene, camera, 1, 1); ao.blendIntensity = 1;
      ao.updateGtaoMaterial({ radius: 1.3, distanceExponent: 1.4, thickness: 1.6, scale: 1.15, samples: 16 });   // 부품이 보드에 닿는 곳·구멍 둘레가 어두워짐
      ao.updatePdMaterial({ radius: 6, rings: 2 });
      composer.addPass(ao);
      composer.addPass({                                  // 핀 이름표는 그늘(AO)을 받지 않게 그늘을 입힌 뒤에 따로 그림 (층 1)
        enabled: true, needsSwap: false, clear: false, renderToScreen: false, setSize() {}, dispose() {},
        render(r, write, read) { const al = r.autoClear; r.autoClear = false; r.setRenderTarget(read); camera.layers.set(1); r.render(scene, camera); camera.layers.set(0); r.autoClear = al; }
      });
      const bloom = new X.UnrealBloomPass(new T.Vector2(1, 1), .8, .45, 3);   // 문턱이 높아 흰 보드는 번지지 않고 켜진 LED만 번짐 (켜진 LED가 있을 때만 씀)
      Object.assign(bloom.blendMaterial, { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor });   // 빛만 더하고 투명한 바탕은 그대로 (안 그러면 바탕이 검게 칠해짐)
      composer.addPass(bloom);
      composer.addPass(new X.OutputPass());              // 색 맞춤(톤 매핑·sRGB)
      const grade = new X.ShaderPass({                   // 마무리 색감: 살짝 또렷한 대비·채도, 가장자리를 아주 조금 어둡게(비네트)
        uniforms: { tDiffuse: { value: null } },
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
          void main() {
            vec4 c = texture2D(tDiffuse, vUv); vec3 x = c.rgb;
            float l = dot(x, vec3(.2126, .7152, .0722));
            x = mix(vec3(l), x, 1.07);                                   // 채도
            x = x + (x - .5) * .06 * (1.0 - abs(x - .5) * 2.0);          // 중간 톤만 대비를 살짝
            vec2 d = vUv - .5; x *= 1.0 - .16 * smoothstep(.25, .85, dot(d, d) * 2.2);   // 비네트
            gl_FragColor = vec4(clamp(x, 0.0, 1.0), c.a);
          }`
      });
      composer.addPass(grade);
      v3.fx = { composer, ao, bloom };
    } catch { v3.fx = null; }
  }
  function v3Prewarm() {                                    // 3D 버튼에 마우스를 올렸을 때: 그늘·빛 번짐 셰이더를 작은 크기로 한 번 그려 미리 만듦 → 처음 열 때 멈칫 줄임
    if (!v3 || !v3.fx || !v3Stage.hidden) return;
    const { composer, ao, bloom } = v3.fx; composer.setSize(16, 16); ao.enabled = bloom.enabled = true; v3Apply(); composer.render();   // 크기는 열 때 v3Size가 다시 맞춤
  }
  function v3Size() {
    if (!v3) return;
    const w = v3Stage.clientWidth, h = v3Stage.clientHeight; if (!w || !h) return;
    v3.renderer.setSize(w, h, false); if (v3.fx) v3.fx.composer.setSize(w, h); v3.camera.aspect = w / h; v3.camera.updateProjectionMatrix(); v3Draw();
  }

  /* ---------- 장면 만들기 ---------- */
  const v3Pos = (x, y, up = 0) => { const o = v3 && v3.off ? v3.off.bb : null; return new v3T.Vector3(x - 31 + (o ? o.x : 0), up, 9.4 - PHYS[y] + (o ? o.z : 0)); };   // 브레드보드를 옮긴 만큼 더함
  function v3Clear(g) {
    g.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); const ms = [].concat(o.material || []); ms.forEach(m => { if (m.userData.keep) return; if (m.map && !m.map.keep) m.map.dispose(); m.dispose(); }); });
    g.clear();
  }
  const v3Mat = (color, o = {}) => new v3T.MeshStandardMaterial({ color, roughness: .55, metalness: 0, ...o });
  /* 모서리가 둥근 상자 (실제 부품은 모서리가 각지지 않음). 가운데가 원점, 같은 크기는 다시 씀 */
  const v3RGeo = new Map();
  function v3RBox(w, h, d, r = .08) {
    const k = [w, h, d, r].join(); if (v3RGeo.has(k)) return v3RGeo.get(k).clone();
    const T = v3T, b = Math.min(r, h / 2 - .001, w / 2 - .001, d / 2 - .001), x = w / 2 - b, y = d / 2 - b, q = Math.min(b * 1.2, x - .001, y - .001), sh = new T.Shape();
    sh.moveTo(-x + q, -y); sh.lineTo(x - q, -y); sh.quadraticCurveTo(x, -y, x, -y + q); sh.lineTo(x, y - q); sh.quadraticCurveTo(x, y, x - q, y);
    sh.lineTo(-x + q, y); sh.quadraticCurveTo(-x, y, -x, y - q); sh.lineTo(-x, -y + q); sh.quadraticCurveTo(-x, -y, -x + q, -y);
    const g = new T.ExtrudeGeometry(sh, { depth: Math.max(.001, h - 2 * b), bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 4 });
    g.rotateX(-Math.PI / 2); g.translate(0, -(h / 2 - b), 0); g.computeVertexNormals(); v3RGeo.set(k, g); return g.clone();
  }
  function v3Env(renderer) {                                // 밝은 방(천장 조명·창) 모양의 주변 빛: 금속 다리·핀이 반짝이고 플라스틱에 은은한 반사
    const T = v3T, room = new T.Scene(), geo = new T.BoxGeometry(1, 1, 1);
    const wall = new T.Mesh(geo, new T.MeshBasicMaterial({ color: 0x55595b, side: T.BackSide })); wall.scale.set(40, 22, 40); wall.position.y = 9; room.add(wall);   // 어두운 벽 + 밝은 조명판: 금속에 또렷한 밝고 어두운 반사가 생겨 금속으로 보임
    const floor = new T.Mesh(geo, new T.MeshBasicMaterial({ color: 0x2f3130 })); floor.scale.set(40, .2, 40); floor.position.y = -1.9; room.add(floor);
    const lamp = (x, y, z, sx, sy, sz, k) => { const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color: new T.Color(1, .98, .95).multiplyScalar(k) })); m.position.set(x, y, z); m.scale.set(sx, sy, sz); room.add(m); };
    lamp(0, 19.8, 0, 16, .2, 10, 12); lamp(-12, 12, -19.8, 10, 6, .2, 7); lamp(19.8, 10, 6, .2, 4, 14, 5); lamp(-19.8, 8, 4, .2, 3, 10, 3); lamp(8, 6, 19.8, 18, 1.2, .2, 4);   // 길쭉한 조명판: 금속 모서리에 가는 빛줄기
    const pm = new T.PMREMGenerator(renderer), tex = pm.fromScene(room, .04).texture; pm.dispose(); return tex;
  }
  function v3Static() {                                     // 브레드보드와 왼쪽 마이크로컨트롤러 보드 (한 번만 만듦). 둘은 따로 묶어 '위치 조정'으로 옮길 수 있음
    const T = v3T; v3.bb = new T.Group(); v3.uno = new T.Group(); v3.group.add(v3.bb, v3.uno);
    const adder = g => (geo, m, at, shadow = true) => { const o = new T.Mesh(geo, m); if (at) o.position.copy(at); o.castShadow = shadow; o.receiveShadow = true; g.add(o); return o; };
    v3Breadboard(v3Mat, adder(v3.bb));
    v3.pins0 = v3Board(v3Mat, adder(v3.uno)); v3.pins = {};   // 핀 이름 → 소켓 윗면 위치 (pins0: 보드를 옮기기 전)
    v3.bb.add(v3.softs[0]); v3.uno.add(v3.softs[1]);
    v3.off = { bb: new T.Vector3(), uno: new T.Vector3() }; v3LayoutLoad();
    v3.spots = []; for (let y = 0; y < NROWS; y++) { const r = rowRange(y); for (let x = r.x0; x <= r.x1; x++) if (groupOf(x, y)) v3.spots.push([x, y]); }
  }

  function v3Merge(g) {                                     // 움직이지 않는 보드 부품 수백 개를 재질별로 한 덩어리로 합쳐 그리는 횟수를 줄임
    const T = v3T, buckets = new Map(); g.updateMatrixWorld(true);
    for (const o of g.children) {
      if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || o.material.map || o.material.bumpMap) continue;   // 그림이 붙은 것은 그대로
      const m = o.material, key = [m.type, m.color.getHexString(), m.roughness, m.metalness, m.transparent, m.opacity, m.clearcoat || 0, m.sheen || 0, m.transmission || 0, o.castShadow].join('|');
      let b = buckets.get(key); if (!b) buckets.set(key, b = { m, cast: o.castShadow, list: [] }); b.list.push(o);
    }
    buckets.forEach(b => {
      if (b.list.length < 2) return;
      const geos = b.list.map(o => { const ge = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); ge.applyMatrix4(o.matrix); return ge; });   // 보드 묶음 안의 자리로 합침 (matrixWorld면 옮겨 둔 보드 자리가 두 번 더해져 부품이 따로 떨어짐)
      const n = geos.reduce((t, ge) => t + ge.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let at = 0;
      geos.forEach(ge => { pos.set(ge.attributes.position.array, at * 3); nor.set(ge.attributes.normal.array, at * 3); at += ge.attributes.position.count; ge.dispose(); });
      const mg = new T.BufferGeometry(); mg.setAttribute('position', new T.BufferAttribute(pos, 3)); mg.setAttribute('normal', new T.BufferAttribute(nor, 3)); mg.computeBoundingSphere();
      const mesh = new T.Mesh(mg, b.m); mesh.castShadow = b.cast; mesh.receiveShadow = true;
      b.list.forEach(o => { g.remove(o); o.geometry.dispose(); if (o.material !== b.m) o.material.dispose(); });
      g.add(mesh);
    });
  }

  /* ---------- 3D 안에서만 쓰는 부품 모델: 끌어 옮기거나 보관함에서 꺼내도 사진·분석·저장은 그대로 ----------
     J 점퍼선 {a, b, color}  끝 = {h:[열,줄]} 브레드보드 구멍 | {pin:'5V'} 보드 소켓 | {loose:k} 핀을 아직 안 골라 보드 옆에 늘어뜨림
     L LED {legs:[[열,줄],[열,줄]], hue}    R 저항 {legs} */
  const V3_PAL = ['#f2c12e', '#1f9d55', '#f07a1a', '#ececec', '#7b4fd6', '#1e88e5', '#8d5a2b', '#9aa0a6'];
  let v3WireFrom = null;                            // 점퍼선을 잇는 중이면 첫 구멍
  const v3WireStop = () => { if (!v3WireFrom) return; v3WireFrom = null; v3Mark(null); };
  let v3M = null, v3MKey = '', v3Edited = false, v3Hold = null;   // v3Hold: 지금 끌고 있는 것
  const v3WireColor = r => r === '5V' ? ROLE_COLOR['5V'] : r === 'GND' ? '#1d1d1f' : r === '3V3' ? ROLE_COLOR['3V3'] : roleColor(r);
  const v3SrcKey = () => JSON.stringify([cells.length, wires.map(wv => [wv.kind, wv.plugs.map(t => t.x + ',' + t.y), wv.role || '']), manual,
    resistor && resistor.legs.map(t => t && t.x + ',' + t.y), led && led.legs.map(t => t && t.x + ',' + t.y)]);
  function v3MakeModel() {
    const M = { J: [], L: [], R: [], X: [], ghost: null, nLoose: 0, pal: 0 }, H = t => ({ h: [t.x, t.y] });
    const byKey = new Map(cells.map(c => [c.x + ',' + c.y, c]));
    const netColor = cs => { const c = cs.find(c => c && (c.net || c.gnd)); return c ? (c.net ? ROLE_COLOR['5V'] : '#1d1d1f') : V3_PAL[M.pal++ % V3_PAL.length]; };
    for (const wv of wires) if (wv.kind === 'internal' && wv.plugs.length > 1) {
      const color = netColor(wv.plugs);
      for (let i = 1; i < wv.plugs.length; i++) M.J.push({ a: H(wv.plugs[i - 1]), b: H(wv.plugs[i]), color });
    }
    for (const m of manual) {                                           // 직접 이은 점퍼선
      const [a, b] = m.map(k => k.split(',').map(Number)); if (!a || !b || PHYS[a[1]] == null || PHYS[b[1]] == null) continue;
      M.J.push({ a: { h: a }, b: { h: b }, color: netColor([byKey.get(m[0]), byKey.get(m[1])]) });
    }
    wires.filter(wv => wv.kind === 'external').sort((p, q) => PHYS[q.plug.y] - PHYS[p.plug.y] || p.plug.x - q.plug.x).forEach(wv => {   // 바깥 점퍼선: 고른 핀의 소켓에 꽂음
      const pin = wv.role && v3.pins[wv.role] ? wv.role : null;
      M.J.push({ a: H(wv.plug), b: pin ? { pin } : { loose: M.nLoose++ }, color: wv.role ? v3WireColor(wv.role) : netColor([wv.plug]) });
    });
    if (resistor && resistor.legs[0] && resistor.legs[1]) M.R.push({ legs: resistor.legs.map(t => [t.x, t.y]) });
    if (led && led.legs[0] && led.legs[1]) M.L.push({ legs: led.legs.map(t => [t.x, t.y]), hue: '#' + v3LedColor(v3T).getHexString() });
    else if (led && led.body) {                                         // 다리를 못 찾은 LED: 가까운 구멍 위에 흐리게
      const near = cells.slice().sort((p, q) => Math.hypot(p.px - led.body[0], p.py - led.body[1]) - Math.hypot(q.px - led.body[0], q.py - led.body[1]))[0];
      if (near) M.ghost = [near.x, near.y];
    }
    return M;
  }

  /* 회로 다시 따지기 (3D 모델로): 전원·신호 핀은 전류가 나오는 곳, GND는 들어가는 곳. 점퍼선·저항은 통로.
     LED 하나는 '자기를 뺀 나머지'로 이었을 때 두 다리가 각각 나오는 곳과 GND에 닿으면 켜짐 (사진 LED는 극성을 알 수 없어 따지지 않음. 보관함에서 꽂은 LED는 dir) */
  const v3Net = ([x, y]) => isRail(y) ? 'r' + y : groupOf(x, y) + x;
  const v3IsSrc = r => {
    if (unoOutputLevels) return r === '5V' || r === '3V3' || (unoOutputLevels[r] || 0) > .05;
    return r !== 'GND' && !/^(NC|IOREF|RESET|AREF|SCL|SDA)$/.test(r);
  };
  const v3UnoPowerKey = model => unoOutputLevels
    ? 'uno:' + model.J.flatMap(jumper => [jumper.a, jumper.b]).map(end => end.pin && v3IsSrc(end.pin) ? end.pin : '').join(',') + JSON.stringify(unoServo)
    : '';
  let v3UnoKey = '', v3UnoDrawAt = 0;
  onUnoOutputs = () => {
    if (!v3 || !v3M || v3Stage.hidden || !v3Stage.getClientRects().length || v3Hold) return;
    if (v3UnoKey === v3UnoPowerKey(v3M)) return;
    if (unoOutputLevels && performance.now() - v3UnoDrawAt < 80) return;
    v3Parts();
  };
  function v3Solve(M) {
    const endKey = e => e.h ? v3Net(e.h) : e.pin ? 'P' + e.pin : null, pins = new Set();
    M.J.forEach(j => [j.a, j.b].forEach(e => { if (e.pin) pins.add(e.pin); }));
    const chans = M.X.map(x => x.t === 'G' ? [0, 2, 3].map(i => ({ legs: [x.legs[i], x.legs[1]] })) : x.t === '7' ? SEG7.map(i => ({ legs: [x.legs[i], x.legs[2]] })) : []);   // RGB LED(공통 음극): 둘째 다리가 공통, 나머지가 빨강·초록·파랑
    /* 선(점퍼선·눌린 버튼)은 한 점으로 묶고, 저항·부품은 길로 봄. 전원에서 그 부품을 지나 GND까지 가는 길이 있으면 켜짐 (나란히 꾸민 가지끼리 서로 끄지 않음) */
    const P = new Map(), find = k => { while (P.has(k)) k = P.get(k); return k; };
    const link = (a, b) => { if (!a || !b) return; a = find(a); b = find(b); if (a !== b) P.set(a, b); };
    M.J.forEach(j => link(endKey(j.a), endKey(j.b)));
    M.X.forEach(x => { if (x.t === 'S' && x.on) link(v3Net(x.legs[0]), v3Net(x.legs[1])); });   // 버튼은 눌려 있을 때만 이어짐
    M.X.forEach(x => { if (x.t === '7') link(v3Net(x.legs[2]), v3Net(x.legs[7])); });   // 7세그먼트 공통 다리 둘은 안에서 이어져 있음
    const node = q => find(v3Net(q)), edge = (p, q) => [node(p), node(q)];
    const src = new Set([...pins].filter(v3IsSrc).map(p => find('P' + p))), gnd = pins.has('GND') ? find('PGND') : null;
    const res = [...M.R, ...M.X.filter(x => x.t === 'P')].map(r => edge(r.legs[0], r.legs[1]))
      .concat(...M.X.filter(x => x.t === 'V').map(x => [[...edge(x.legs[0], x.legs[1]), x], [...edge(x.legs[1], x.legs[2]), x]]));   // 가변저항: 끝–가운데–끝
    const loads = [...M.L.filter(l => !l.dir), ...M.X.filter(x => x.t === 'B'), ...chans.flat()];
    const diodes = M.X.filter(x => x.t === 'D').map(x => edge(x.legs[0], x.legs[1]));   // 첫 다리 → 띠 있는 둘째 다리로만. 커패시터는 직류를 막으므로 길이 아님
    /* NPN 트랜지스터(다리 C·B·E): 베이스에 전원이 닿으면 컬렉터 → 이미터로 흐름. 베이스 → 이미터는 늘 다이오드처럼 한 방향 */
    const npn = M.X.filter(x => x.t === 'N').map(x => ({ x, c: node(x.legs[0]), b: node(x.legs[1]), e: node(x.legs[2]), on: false }));
    npn.forEach(q => diodes.push([q.b, q.e]));
    const reach = (skip, noR, out) => {   // out: 빼고 볼 가변저항
      const ways = diodes.concat(npn.filter(q => q.on).map(q => [q.c, q.e]), M.L.filter(l => l.dir && l !== skip).map(l => edge(l.legs[1], l.legs[0])));
      const both = (noR ? [] : res.filter(r => !out || r[2] !== out)).concat(loads.filter(p => p !== skip).map(p => edge(p.legs[0], p.legs[1])));
      const walk = (start, stop, back) => {   // start에서 갈 수 있는 곳. stop(반대쪽 전원)은 지나서 가지 않음
        const seen = new Set(start), todo = [...seen];
        const go = k => { if (!seen.has(k)) { seen.add(k); todo.push(k); } };
        while (todo.length) { const k = todo.pop(); if (stop(k)) continue;
          for (const [a, b] of both) { if (a === k) go(b); if (b === k) go(a); }
          for (const [a, b] of ways) if ((back ? b : a) === k) go(back ? a : b); }
        return seen;
      };
      return { hot: walk(src, k => k === gnd, false), sink: walk(gnd == null ? [] : [gnd], k => src.has(k), true) };
    };
    for (let k = 0; k < npn.length; k++) npn.forEach(q => { q.on = q.b !== gnd && reach(null).hot.has(q.b); });   // 앞 트랜지스터가 켜져야 뒤가 켜지는 경우까지 개수만큼 다시 봄
    const powered = (p, noR, out) => { const f = reach(p, noR, out), a = node(p.legs[0]), b = node(p.legs[1]), fwd = f.hot.has(b) && f.sink.has(a); return a !== b && (fwd || (!p.dir && f.hot.has(a) && f.sink.has(b))); };   // p.dir: 둘째 다리(양극) → 첫 다리(음극)로만
    const pots = M.X.filter(x => x.t === 'V');
    const lv = p => powered(p) ? pots.reduce((k, x) => powered(p, false, x) ? k : k * (x.pos ?? 1), 1) : 0;   // 밝기 0~1: 그 가변저항을 거쳐야만 켜지면 손잡이 값만큼
    const level = M.L.map(lv), on = level.map(k => k > 0);
    const over = M.L.map((l, i) => on[i] && powered(l, true));   // 저항을 모두 빼도 켜지면 저항 없이 전원에 바로 이어진 것 (실제로는 LED가 상함)
    const rev = M.L.map((l, i) => { if (!l.dir || on[i]) return false; const f = reach(l), a = node(l.legs[0]), b = node(l.legs[1]); return a !== b && f.hot.has(a) && f.sink.has(b); });   // 보관함에서 꽂은 LED를 거꾸로 꽂음
    const rgbLv = chans.map(c => c.map(lv)), rgb = rgbLv.map(c => c.map(k => k > 0));
    const rgbOver = chans.map((c, i) => c.filter((ch, k) => rgb[i][k] && powered(ch, true)).flatMap(ch => ch.legs));
    const buzz = M.X.map(x => x.t === 'B' && powered(x));
    const tr = M.X.map(x => x.t === 'N' && npn.find(q => q.x === x).on);
    const all = reach(null), color = new Map();   // 구멍 색: 점퍼선으로 바로 이어진 핀 색, 부품을 거쳐 이어지면 보라
    const w = { find, gnd };
    const pinOf = new Map([...pins].map(p => [find('P' + p), p]));
    for (const sp of v3.spots) {
      const k = v3Net(sp), r = w.find(k), p = pinOf.get(r);
      if (p) color.set(sp[0] + ',' + sp[1], p === 'GND' ? ROLE_COLOR.GND : p === '5V' ? ROLE_COLOR['5V'] : roleColor(p));
      else if (all.hot.has(r) && r !== gnd) color.set(sp[0] + ',' + sp[1], '#b266ff');
    }
    const shortPins = w.gnd == null ? [] : [...pins].filter(pin => v3IsSrc(pin) && w.find('P' + pin) === w.gnd);
    const shortAt = shortPins.length ? M.J.flatMap(j => [j.a.h, j.b.h]).filter(h => h && w.find(v3Net(h)) === w.gnd) : [];   // 합선된 선이 꽂힌 구멍
    /* 모듈 전원: 서보(다리 GND·VCC·신호), 초음파(VCC·Trig·Echo·GND)는 점퍼선으로 5V·GND에 바로 이어야 켜짐. 1 켜짐, -1 거꾸로, 0 전원 없음 */
    const mod = M.X.map(x => { const [v, g] = x.t === 'E' ? [x.legs[1], x.legs[0]] : x.t === 'U' ? [x.legs[0], x.legs[3]] : []; if (!v) return null;
      const a = node(v), b = node(g); return a === b ? 0 : src.has(a) && b === gnd ? 1 : a === gnd && src.has(b) ? -1 : 0; });
    const servo = M.X.map(x => { if (x.t !== 'E') return null; const k = node(x.legs[2]), p = Object.keys(unoServo).find(p => pins.has(p) && find('P' + p) === k); return p ? unoServo[p] : null; });   // 신호 다리에 이어진 핀의 각도
    return { servo, mod, rev, on, level, rgbLv, buzz, tr, rgb, rgbOver, over, shortAt, color, short: shortPins.length > 0, shortPins };
  }

  /* ---------- 부품 그리기. 크기는 실제 부품 치수(mm ÷ 2.54) ----------
     부품마다 묶음(Group) 하나. 끄는 동안에는 잡은 부품 묶음만 옮기고(다시 만들지 않음), 점퍼선 한쪽 끝을 끌 때만 그 선 하나를 다시 만듦.
     재질은 한 번 만들어 계속 씀(같은 색·질감이면 같은 것), 켜진 LED 빛은 미리 만든 3개를 옮겨 씀 → 빛 개수가 바뀌어 화면 전체를 다시 준비하는 일이 없음 */
  let v3HaloTex = null, v3Soon = 0, v3AnimId = 0;
  const V3_LIFT = .6;                                        // 잡은 부품이 들리는 높이 (구멍에서 살짝 빠질 만큼)
  const v3MC = new Map();
  function v3CM(o, phys) {                                  // 같은 설정이면 같은 재질을 다시 씀
    const k = (phys ? 'P' : 'S') + JSON.stringify(o); let m = v3MC.get(k);
    if (!m) { const T = v3T, q = { ...o }; for (const c of ['color', 'emissive']) if (q[c] != null) q[c] = new T.Color(q[c]); m = phys ? new T.MeshPhysicalMaterial(q) : new T.MeshStandardMaterial({ roughness: .55, metalness: 0, ...q }); m.userData.keep = true; v3MC.set(k, m); }
    return m;
  }
  function v3Build() {
    if (!v3) return;
    const src = v3SrcKey(), key = (canvasProject() || '') + '|' + src;
    if (!v3M || key !== v3MKey) { v3LayoutLoad(); const kept = v3Stored().parts; v3Edited = !!(kept && kept.src === src); v3M = v3Edited ? kept.M : v3MakeModel(); v3MKey = key; v3Hold = null; }   // 3D에서 꽂은 부품은 같은 사진이면 다시 꺼냄
    v3Parts();
  }
  function v3Dirty() {                                      // 무엇이 움직였을 때만 그림자를 다시 계산. 끄는 동안은 0.12초에 한 번만 (놓으면 바로)
    const now = performance.now();
    const busy = (v3Hold && !v3Hold.settling) || v3Lay;    // 끄는 중(부품·보드)
    if (!busy || now - (v3.shadowAt || 0) > 120) { v3.renderer.shadowMap.needsUpdate = true; v3.shadowAt = now; }
    else { clearTimeout(v3.shadowT); v3.shadowT = setTimeout(() => { v3.renderer.shadowMap.needsUpdate = true; v3.shadowAt = performance.now(); v3Draw(); }, 130); }
    v3Draw();
  }
  const v3HeldSoon = () => { if (!v3Soon) v3Soon = requestAnimationFrame(() => { v3Soon = 0; v3Held(); }); };
  function v3Anim(ms, step, done) {                         // ms 동안 부드럽게 (끝으로 갈수록 느려짐)
    const t0 = performance.now(), id = ++v3AnimId;
    const f = now => { if (id !== v3AnimId) return; const k = reduceMotion ? 1 : Math.min(1, (now - t0) / ms); step(1 - (1 - k) ** 3); v3Held(); if (k < 1) requestAnimationFrame(f); else if (done) done(); };
    requestAnimationFrame(f);
  }
  function v3Held() {                                       // 잡은 부품만 손을 따라 옮김
    if (v3Soon) { cancelAnimationFrame(v3Soon); v3Soon = 0; }
    const H = v3Hold && v3Hold.i >= 0 ? v3Hold : null;
    if (v3.moved && (!H || v3.moved !== v3.items.get(H.k + H.i))) { v3.moved.position.set(0, 0, 0); v3.moved = null; }
    v3.glows.forEach(l => { if (l.userData.base) l.position.copy(l.userData.base); });
    if (H) {
      if (H.end) v3Item('J', H.i);
      else { const grp = v3.items.get(H.k + H.i); if (grp) { grp.position.set(H.off.x, H.lift, H.off.z); v3.moved = grp; if (grp.userData.glow) grp.userData.glow.position.add(grp.position); } }
    }
    v3SelSync(); v3Dirty();
  }
  function v3Parts() {                                      // 모두 다시 그림 (놓았을 때·부품이 생기거나 빠질 때만)
    if (v3Soon) { cancelAnimationFrame(v3Soon); v3Soon = 0; }
    const T = v3T, g = v3.parts, M = v3M; v3Clear(g); v3.items = new Map(); v3.moved = null;
    v3UnoKey = v3UnoPowerKey(M); v3UnoDrawAt = performance.now();
    const S = v3.solve = v3Solve(M);
    v3.glows.forEach(l => { l.intensity = 0; l.userData.base = null; }); v3.glowN = 0;
    if (S.color.size) {                                                 // 회로에 쓰인 구멍 색 표시
      const holeM = new T.InstancedMesh(v3Geo('holemark', () => new T.BoxGeometry(.5, .04, .5)), v3CM({ color: 0xffffff, roughness: .6 }), S.color.size), m4 = new T.Matrix4(), col = new T.Color();
      let n = 0; S.color.forEach((hex, k) => { const [x, y] = k.split(',').map(Number); m4.setPosition(v3Pos(x, y, .025)); holeM.setMatrixAt(n, m4); holeM.setColorAt(n++, col.set(hex)); });
      g.add(holeM);
    }
    M.J.forEach((_, i) => v3Item('J', i)); M.R.forEach((_, i) => v3Item('R', i)); M.L.forEach((_, i) => v3Item('L', i)); M.X.forEach((_, i) => v3Item('X', i));
    if (M.ghost) { const o = new T.Mesh(new T.SphereGeometry(.9, 20, 12), v3CM({ color: 0xff3b30, transparent: true, opacity: .55 })); o.position.copy(v3Pos(M.ghost[0], M.ghost[1], 1.4)); g.add(o); }
    for (const h of [...S.shortAt, ...M.L.flatMap((l, i) => S.over[i] || S.rev[i] ? l.legs : []), ...S.rgbOver.flat()]) {   // 문제 있는 곳: 구멍에 빨간 고리 (합선 · 저항 없이 직결된 LED)
      const o = new T.Mesh(v3Geo('warnring', () => new T.TorusGeometry(.9, .17, 8, 32)), new T.MeshBasicMaterial({ color: 0xff2015, depthTest: false, transparent: true })); o.rotation.x = Math.PI / 2; o.position.copy(v3Pos(h[0], h[1], .5)); o.renderOrder = 9; o.layers.set(1); g.add(o);   // 층 1: 부품에 가리지 않게 맨 위에
    }
    const lit = S.on.filter(Boolean).length, bits = [];
    if (M.J.length) bits.push(`점퍼선 ${M.J.length}`); if (M.R.length) bits.push(`저항 ${M.R.length}`);
    if (M.L.length) bits.push(M.L.length === 1 ? (lit ? 'LED 켜짐' : 'LED 꺼짐') : `LED ${M.L.length}개 중 ${lit}개 켜짐`);
    if (S.rev.some(Boolean)) bits.push('⚠ LED 거꾸로');
    for (const x of M.X) if (x.t === 'V' && (x.pos ?? 1) < 1) bits.push(`손잡이 ${Math.round(x.pos * 100)}%`);
    for (const [t, name] of [['C', '커패시터'], ['D', '다이오드'], ['P', '조도 센서'], ['V', '가변저항']]) { const n = M.X.filter(x => x.t === t).length; if (n) bits.push(`${name} ${n}`); }
    for (const x of M.X) if (x.t === 'S') bits.push(x.on ? '버튼 눌림' : '버튼 안 눌림');
    M.X.forEach((x, i) => { if (x.t !== 'G') return; const lit = ['빨강', '초록', '파랑'].filter((_, k) => S.rgb[i][k]); bits.push(lit.length ? `RGB LED 켜짐(${lit.join('+')})` : 'RGB LED 꺼짐'); });
    M.X.forEach((x, i) => { if (x.t !== '7') return; const lit = S.rgb[i].map((on, k) => on ? 'abcdefg.'[k] : '').join(''), num = SEG7_NUM.indexOf(lit.replace('.', ''));
      bits.push(lit ? `7세그먼트 ${num >= 0 ? num : lit} 켜짐` : '7세그먼트 꺼짐'); });
    M.X.forEach((x, i) => { if (x.t === 'E' || x.t === 'U') bits.push((x.t === 'E' ? '서보 ' : '초음파 센서 ') + ({ 1: '전원 연결됨', 0: '전원 없음' }[S.mod[i]] || '⚠ 전원 거꾸로') + (S.mod[i] === 1 && S.servo[i] != null ? ` ${S.servo[i]}°` : '')); });
    M.X.forEach((x, i) => { if (x.t === 'N') bits.push(S.tr[i] ? '트랜지스터 켜짐' : '트랜지스터 꺼짐'); });
    const buzzers = M.X.filter(x => x.t === 'B').length, ringing = S.buzz.filter(Boolean).length;
    if (buzzers) bits.push(buzzers === 1 ? (ringing ? '부저 울림' : '부저 조용') : `부저 ${buzzers}개 중 ${ringing}개 울림`);
    if (S.short) bits.push(`⚠ ${S.shortPins.join(', ')}·GND 합선`);
    else if (S.over.some(Boolean) || S.rgbOver.some(o => o.length)) bits.push('⚠ 저항 없이 연결된 LED (손상 위험)');
    v3Note.textContent = bits.length ? bits.join(' · ') : cells.length ? '오른쪽 보관함에서 부품 끌어 꽂기' : '사진 인식 후 점퍼선·부품 표시';
    v3Reset.hidden = !v3Edited; v3SelCheck();
    if (v3Edited && (!v3Hold || v3Hold.settling)) v3LayoutSave();
    v3Held();
  }
  /* 부품 하나를 (다시) 만듦: k = 'J' 점퍼선 | 'R' 저항 | 'L' LED */
  function v3Item(k, i) {
    const T = v3T, M = v3M, V = (x, y, z) => new T.Vector3(x, y, z), key = k + i, old = v3.items.get(key);
    if (old) { v3Clear(old); v3.parts.remove(old); if (v3.moved === old) v3.moved = null; }
    const grp = new T.Group(), H = v3Hold && v3Hold.i >= 0 && v3Hold.k === k && v3Hold.i === i ? v3Hold : null;
    grp.userData.item = key; v3.parts.add(grp); v3.items.set(key, grp);
    let tag = null;
    const add = (geo, m, at, shadow = true) => { const o = new T.Mesh(geo, m); if (at) o.position.copy(at); o.castShadow = shadow; o.receiveShadow = true; o.userData.pick = tag; grp.add(o); return o; };
    const silver = v3CM({ color: 0xdfe3e6, metalness: 1, roughness: .2 });

    if (k === 'J') {
      /* 점퍼선 (수-수 듀폰선): 2.54mm 각진 검은 머리(14mm)에 걸쇠 창, 위가 좁아지며 윤이 나는 피복선(지름 1.3mm)이 곧게 나와 부드럽게 휨 */
      const j = M.J[i], plastic = v3CM({ color: 0x1a1b1d, roughness: .62, clearcoat: .2, clearcoatRoughness: .6 }, true), dark = v3CM({ color: 0x050505, roughness: .9 }), HOUS = 3.6, HW = .78;   // HW: 머리 너비
      const endPos = e => H && H.end === e ? H.endW.clone().setY(H.endW.y + H.lift) : v3EndPos(j[e], M);
      const plugHead = (at, lie) => {                          // lie: 책상 위에 눕힌 머리 (핀을 모르는 끝). 선은 +z 쪽 끝에서 나옴                                  // 실제 듀폰 수 단자: 곧은 검은 네모 하우징(14mm), 한 면에 걸쇠 홈과 은백색 단자가 보이는 작은 네모 창, 아래로 은색 핀(6mm), 위로 선이 곧장 들어감
        const B = .25, bright = v3CM({ color: 0xf6f7f5, metalness: .8, roughness: .12 });
        let sub = null; if (lie) { sub = new T.Group(); sub.position.copy(at); sub.rotation.x = Math.PI / 2; grp.add(sub); at = V(0, 0, 0); }
        const put = (geo, m, pos, sh) => { const o = add(geo, m, pos, sh); if (sub) sub.add(o); return o; };
        put(v3Geo('jpin2', () => new T.BoxGeometry(.2, 2.4, .2)), silver, at.clone().add(V(0, B - 1.2, 0)));    // 핀 (구멍 안으로 들어감, 들면 보임)
        put(v3Geo('jhous', () => v3RBox(HW, HOUS, HW, .09)), plastic, at.clone().add(V(0, B + HOUS / 2, 0)));
        put(v3Geo('jface', () => new T.BoxGeometry(HW * .52, .03, HW * .52)), dark, at.clone().add(V(0, B - .005, 0)), false);   // 핀이 나오는 아래 입구
        for (const sd of [1, -1]) {                              // 앞뒤 두 면
          put(v3Geo('jgroove', () => new T.BoxGeometry(HW * .52, HOUS * .55, .02)), v3CM({ color: 0x0c0c0d, roughness: .8 }), at.clone().add(V(0, B + HOUS * .58, sd * (HW / 2 + .002))), false);   // 걸쇠 홈
          put(v3Geo('jwin', () => new T.BoxGeometry(HW * .42, HW * .42, .02)), dark, at.clone().add(V(0, B + HOUS * .17, sd * (HW / 2 + .004))), false);     // 단자 창
          put(v3Geo('jterm', () => new T.BoxGeometry(HW * .3, HW * .3, .02)), bright, at.clone().add(V(0, B + HOUS * .17, sd * (HW / 2 + .007))), false); // 창 안의 은백색 단자
        }
        put(v3Geo('jtopin', () => new T.BoxGeometry(HW * .69, .03, HW * .69)), dark, at.clone().add(V(0, B + HOUS + .005, 0)), false);   // 선이 들어가는 위 입구
        return sub ? sub.position.clone().add(V(0, 0, B + HOUS - .1)) : at.clone().add(V(0, B + HOUS - .1, 0));
      };
      const lieA = j.a.loose != null && !(H && H.end === 'a'), lieB = j.b.loose != null && !(H && H.end === 'b');
      tag = { k: 'J', i, end: 'a' }; const A = plugHead(endPos('a'), lieA);
      tag = { k: 'J', i, end: 'b' }; const B = plugHead(endPos('b'), lieB);
      tag = { k: 'J', i, end: null };
      // 선의 무게: 머리에서 곧게 나와 낮게 휘어 처짐 (높이 솟은 아치가 아님). 눕힌 머리에서는 옆으로 나와 바닥을 끌다 올라감
      const d = A.distanceTo(B), off = !j.a.h || !j.b.h, h = Math.max(A.y, B.y) + (off ? 1.1 + d * .09 : .45 + d * .17);
      const ctl = (P, lie) => lie ? P.clone().add(V(0, 0, 2.2 + d * .08)).setY(P.y + .2) : P.clone().setY(h);
      const wc = new T.Color(j.color), hsl = {}; wc.getHSL(hsl); wc.setHSL(hsl.h, hsl.s * .78, Math.min(.62, hsl.l * .94));   // 피복 색은 원색보다 살짝 차분하게
      add(new T.TubeGeometry(new T.CubicBezierCurve3(A, ctl(A, lieA), ctl(B, lieB), B), Math.round(Math.min(96, 24 + d * 2)), .19, 12, false), v3CM({ color: '#' + wc.getHexString(), roughness: .42, clearcoat: .35, clearcoatRoughness: .4, sheen: .3, sheenRoughness: .6, sheenColor: '#ffffff' }, true));
      tag = null;
      for (const e of ['a', 'b']) if (!j[e].h) v3Label(j[e].pin || '핀 선택', endPos(e).add(V(0, j[e].pin ? 5.6 : 2.6, 0)), j[e].pin ? v3WireColor(j[e].pin) : '#c28a1e', grp);
    } else if (k === 'X' && M.X[i].t === '7') {
      /* 7세그먼트: 검은 몸통 윗면에 막대 7개 + 점, 켜진 것만 빨갛게 */
      const x = M.X[i], lit = v3.solve.rgb[i] || []; tag = { k: 'X', i };
      const mid = v3Pos(x.legs[0][0], x.legs[0][1]).add(v3Pos(x.legs[9][0], x.legs[9][1])).multiplyScalar(.5);
      add(new T.BoxGeometry(5, 2.4, 7.4), v3CM({ color: 0x1b1c1e, roughness: .6 }), mid.clone().setY(1.7));
      const off = v3CM({ color: 0x4a2a2a, roughness: .5 }), red = v3CM({ color: 0xff2a1a, emissive: 0xff2a1a, emissiveIntensity: 2 }, true);
      [[0, -2.4, 1], [1.25, -1.2, 0], [1.25, 1.2, 0], [0, 2.4, 1], [-1.25, 1.2, 0], [-1.25, -1.2, 0], [0, 0, 1]].forEach(([dx, dz, flat], n) =>
        add(new T.BoxGeometry(flat ? 2 : .42, .08, flat ? .42 : 2), lit[n] ? red : off, mid.clone().add(new T.Vector3(dx - .3, 0, dz)).setY(2.93)));
      add(new T.CylinderGeometry(.27, .27, .08, 20), lit[7] ? red : off, mid.clone().add(new T.Vector3(1.85, 0, 2.5)).setY(2.93));
    } else if (k === 'X' && (M.X[i].t === 'E' || M.X[i].t === 'U')) {
      /* 모듈: 다리(핀 헤더) 위에 서보(파란 몸통+흰 팔) 또는 초음파 센서(파란 기판+은색 원통 둘) */
      const x = M.X[i], servo = x.t === 'E'; tag = { k: 'X', i };
      const ps = x.legs.map(q => v3Pos(q[0], q[1])), mid = ps[0].clone().add(ps.at(-1)).multiplyScalar(.5), dir = ps.at(-1).clone().sub(ps[0]).setY(0).normalize();
      const turn = o => { o.rotation.y = Math.atan2(-dir.z, dir.x); return o; }, at = (d, h) => mid.clone().addScaledVector(dir, d).setY(h);
      ps.forEach(p => add(new T.CylinderGeometry(.09, .09, 1.6, 8), silver, p.clone().setY(.7)));
      if (servo) {
        turn(add(new T.BoxGeometry(4.6, 3, 2.3), v3CM({ color: 0x1f5fbf, roughness: .45 }), at(0, 3)));
        add(new T.CylinderGeometry(.55, .55, .6, 24), v3CM({ color: 0xf1f1ee, roughness: .5 }), at(1.1, 4.8));
        const deg = v3.solve.mod[i] === 1 ? v3.solve.servo[i] : null, a = Math.atan2(-dir.z, dir.x) + (deg == null ? 0 : (deg - 90) * Math.PI / 180);   // 팔: 코드가 정한 각도 (90°가 기본 자리)
        add(new T.BoxGeometry(3.4, .25, .6), v3CM({ color: 0xf1f1ee, roughness: .5 }), at(1.1, 5.15).add(new T.Vector3(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(1.2))).rotation.y = a;
      } else {
        turn(add(new T.BoxGeometry(8.6, 3.8, .3), v3CM({ color: 0x1d5fa8, roughness: .5 }), at(0, 3.4)));
        const front = new T.Vector3(-dir.z, 0, dir.x);
        for (const d of [-2.4, 2.4]) { const can = add(new T.CylinderGeometry(1.55, 1.55, 1.6, 32), silver, at(d, 3.4).addScaledVector(front, .9));
          can.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), front);
          const hole = add(new T.CylinderGeometry(1.1, 1.1, .05, 32), v3CM({ color: 0x26282b, roughness: .8 }), at(d, 3.4).addScaledVector(front, 1.73)); hole.quaternion.copy(can.quaternion); }
      }
    } else if (k === 'X' && M.X[i].t === 'N') {
      /* NPN 트랜지스터(TO-92, 2N2222류): 다리 3개(C·B·E) 위에 한쪽이 평평한 검은 몸통 */
      const x = M.X[i]; tag = { k: 'X', i };
      const ps = x.legs.map(q => v3Pos(q[0], q[1])), mid = ps[0].clone().add(ps[2]).multiplyScalar(.5), dir = ps[2].clone().sub(ps[0]).setY(0).normalize();
      ps.forEach((p, n) => add(new T.TubeGeometry(new T.CatmullRomCurve3([p.clone().setY(-.1), p.clone().setY(.5), mid.clone().addScaledVector(dir, (n - 1) * .5).setY(1.1), mid.clone().addScaledVector(dir, (n - 1) * .5).setY(1.5)], false, 'centripetal', .25), 24, .058, 8, false), silver));
      const o = add(v3Geo('nbody', () => new T.CylinderGeometry(.95, .95, 1.8, 32, 1, false, -Math.PI / 2, Math.PI)), v3CM({ color: 0x17181a, roughness: .55, side: T.DoubleSide }, true), mid.clone().setY(2.35)); o.rotation.y = Math.atan2(-dir.z, dir.x);
      const face = add(new T.BoxGeometry(1.9, 1.8, .06), v3CM({ color: 0x222326, roughness: .6 }), mid.clone().setY(2.35)); face.rotation.y = Math.atan2(-dir.z, dir.x);
    } else if (k === 'X' && M.X[i].t === 'G') {
      /* RGB LED(5mm 확산형): 다리 4개, 젖빛 몸통이 켜진 색을 섞어 빛남 */
      const x = M.X[i], on = v3.solve.rgb[i] || [], any = on.some(Boolean); tag = { k: 'X', i };
      const ps = x.legs.map(q => v3Pos(q[0], q[1])), mid = ps[0].clone().add(ps[3]).multiplyScalar(.5), dir = ps[3].clone().sub(ps[0]).setY(0).normalize();
      ps.forEach((p, n) => add(new T.TubeGeometry(new T.CatmullRomCurve3([p.clone().setY(-.1), p.clone().setY(.45), mid.clone().addScaledVector(dir, (n - 1.5) * .34).setY(1.2), mid.clone().addScaledVector(dir, (n - 1.5) * .34).setY(1.65)], false, 'centripetal', .25), 24, .058, 8, false), silver));
      const lvs = v3.solve.rgbLv[i] || [], hex = any ? '#' + [0, 1, 2].map(n => Math.round(48 + 207 * (lvs[n] || 0)).toString(16).padStart(2, '0')).join('') : '#e8eaf0', hue = new T.Color(hex), dim = Math.min(1, .25 / (.2126 * hue.r + .7152 * hue.g + .0722 * hue.b));
      const lens = v3CM({ color: hex, roughness: .3, transmission: any ? .25 : .55, thickness: 1.6, ior: 1.5, clearcoat: 1, clearcoatRoughness: .06, emissive: hex, emissiveIntensity: any ? 5 * dim : .03 }, true);
      add(v3Geo('ledbody', () => new T.CylinderGeometry(.98, .98, 2.0, 40, 1, true)), lens, mid.clone().setY(2.65)).scale.set(.85, 1, .85);
      add(v3Geo('leddome', () => new T.SphereGeometry(.98, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2)), lens, mid.clone().setY(3.65)).scale.set(.85, .85, .85);
      add(v3Geo('gbase', () => new T.CylinderGeometry(.98, .98, .28, 40)), lens, mid.clone().setY(1.65));
    } else if (k === 'X' && M.X[i].t === 'V') {
      /* 가변저항(반고정, 10kΩ): 다리 3개 위에 파란 몸통과 흰 손잡이 */
      const x = M.X[i]; tag = { k: 'X', i };
      const ps = x.legs.map(q => v3Pos(q[0], q[1])), mid = ps[0].clone().add(ps[2]).multiplyScalar(.5), dir = ps[2].clone().sub(ps[0]).setY(0).normalize();
      ps.forEach(p => add(new T.TubeGeometry(new T.LineCurve3(p.clone().setY(-.1), p.clone().setY(1)), 1, .058, 8, false), silver));
      const turn = o => { o.rotation.y = Math.atan2(-dir.z, dir.x); return o; };
      turn(add(v3Geo('vbody', () => new T.BoxGeometry(2.5, 1, 1.9)), v3CM({ color: 0x1f5fbf, roughness: .4, clearcoat: .5 }, true), mid.clone().setY(1.5)));
      add(v3Geo('vknob', () => new T.CylinderGeometry(.72, .72, .35, 32)), v3CM({ color: 0xf1f1ec, roughness: .5 }), mid.clone().setY(2.17));
      turn(add(new T.BoxGeometry(1.2, .06, .2), v3CM({ color: 0x55585c, roughness: .6 }), mid.clone().setY(2.36), false)).rotation.y += (.5 - (x.pos ?? 1)) * Math.PI * 1.5;   // 손잡이 홈이 값만큼 돌아감
    } else if (k === 'X' && M.X[i].t !== 'D') {
      /* 커패시터(전해)·부저·조도 센서(CdS): 곧은 다리 두 개 위에 몸통 */
      const x = M.X[i]; tag = { k: 'X', i };
      const a = v3Pos(x.legs[0][0], x.legs[0][1]), b = v3Pos(x.legs[1][0], x.legs[1][1]), mid = a.clone().add(b).multiplyScalar(.5);
      const dir = b.clone().sub(a).setY(0); if (dir.lengthSq() < 1e-6) dir.set(1, 0, 0); dir.normalize();
      const BASE = x.t === 'P' ? 1.5 : 1, half = x.t === 'B' ? .75 : .32;
      [a, b].forEach((p, n) => {
        const top = mid.clone().addScaledVector(dir, n ? half : -half).setY(BASE);
        add(new T.TubeGeometry(new T.CatmullRomCurve3([p.clone().setY(-.1), p.clone().setY(.35), top.clone().setY(BASE - .25), top], false, 'centripetal', .25), 24, .058, 8, false), silver);
      });
      const turn = o => { o.rotation.y = Math.atan2(-dir.z, dir.x); return o; };
      const cyl = (name, r, h, m, y) => add(v3Geo(name, () => new T.CylinderGeometry(r, r, h, 36)), m, mid.clone().setY(y));
      if (x.t === 'C') {
        cyl('cbody', .82, 1.9, v3CM({ color: 0x1d3f8f, roughness: .4, clearcoat: .5 }, true), BASE + .95);
        cyl('ctop', .72, .06, v3CM({ color: 0xc7cbd0, metalness: 1, roughness: .5 }), BASE + 1.92);
        turn(add(v3Geo('cstripe', () => new T.CylinderGeometry(.83, .83, 1.9, 8, 1, true, -.3, .6)), v3CM({ color: 0xdfe6ee, roughness: .5 }), mid.clone().setY(BASE + .95)));   // 음극 띠
      } else if (x.t === 'B') {
        cyl('bbody', 1.45, 1.3, v3CM({ color: 0x17181a, roughness: .5 }, true), BASE + .65);
        cyl('bhole', .28, .05, v3CM({ color: 0x050505, roughness: .9 }), BASE + 1.31);
        add(new T.BoxGeometry(.34, .04, .09), silver, mid.clone().setY(BASE + 1.32).addScaledVector(dir, -.85)); add(new T.BoxGeometry(.09, .04, .34), silver, mid.clone().setY(BASE + 1.32).addScaledVector(dir, -.85));
      } else if (x.t === 'S') {
        add(v3Geo('sbase', () => new T.BoxGeometry(1.9, .7, 1.9)), v3CM({ color: 0x17181a, roughness: .5 }, true), mid.clone().setY(BASE + .35));
        cyl('sring', .72, .08, v3CM({ color: 0xc7cbd0, metalness: 1, roughness: .45 }), BASE + .74);
        cyl('scap', .55, .5, v3CM({ color: 0xc8291f, roughness: .4, clearcoat: .5 }, true), BASE + (x.on ? .8 : 1.02));
      } else {
        cyl('pbody', .78, .3, v3CM({ color: 0xd9c7a0, roughness: .6 }, true), BASE + .15);
        const face = v3CM({ color: 0xb4532a, roughness: .45 });
        for (let n = -2; n <= 2; n++) turn(add(new T.BoxGeometry(.11, .05, 1.15 - Math.abs(n) * .18), face, mid.clone().setY(BASE + .31).addScaledVector(dir, n * .23), false));
      }
    } else if (k === 'R' || k === 'X') {
      /* 저항 (1/4W, 6.3mm): 양 끝이 볼록한 베이지 몸통 + 색 띠(220Ω: 빨강 빨강 갈색 금색), 몸통 끝에서 둥글게 꺾여 구멍으로 들어가는 은색 다리 */
      const r = k === 'R' ? M.R[i] : M.X[i]; tag = { k, i };
      const a = v3Pos(r.legs[0][0], r.legs[0][1]), b = v3Pos(r.legs[1][0], r.legs[1][1]), Hh = 1.05, mid = a.clone().add(b).multiplyScalar(.5).setY(Hh);
      const dir = b.clone().sub(a).setY(0), span = dir.length(); if (span < 1e-6) dir.set(1, 0, 0); dir.normalize();
      const L = Math.min(2.5, Math.max(1.2, span - .7)), sc = L / 2.5;
      [a, b].forEach((p, n) => {                                      // 다리: 몸통 끝 → 둥글게 꺾여 → 구멍으로 곧게
        const sg = n ? 1 : -1, end = mid.clone().addScaledVector(dir, sg * L / 2), out = Math.max(.2, Math.abs(p.clone().sub(mid).setY(0).dot(dir)) - L / 2);
        const corner = p.clone().setY(Hh), pts = [end, end.clone().addScaledVector(dir, sg * out * .5), corner.clone().addScaledVector(dir, -sg * .22), corner.clone().setY(Hh - .25), p.clone().setY(Hh - .7), p.clone().setY(-.1)];
        add(new T.TubeGeometry(new T.CatmullRomCurve3(pts, false, 'centripetal', .3), 32, .074, 8, false), silver);
      });
      if (k === 'X') {   // 다이오드(1N4007): 검은 원통 몸통 + 음극 쪽 은색 띠
        const piece = (name, rr, h, m, at) => { const o = add(v3Geo(name, () => new T.CylinderGeometry(rr, rr, h, 36)), m, mid.clone().addScaledVector(dir, at)); o.quaternion.setFromUnitVectors(V(0, 1, 0), dir); };
        piece('dbody', .5, L, v3CM({ color: 0x17181a, roughness: .5 }, true), 0); piece('dband', .51, L * .16, v3CM({ color: 0xc7cbd0, roughness: .4 }), L * .28);
        return grp;
      }
      const body = new T.Group(); body.position.copy(mid); body.quaternion.setFromUnitVectors(V(0, 1, 0), dir); body.scale.set(.98, sc, .98);   // 몸통 굵기 (다른 부품과 축척을 맞춤)
      const part = (geo, m) => { const o = new T.Mesh(geo, m); o.castShadow = true; o.receiveShadow = true; o.userData.pick = tag; body.add(o); return o; };
      part(v3Geo('rbody', () => new T.LatheGeometry(V3_RP.map(([x, y]) => new T.Vector2(x, y)), 40)), v3CM({ color: 0xcfb98f, roughness: .6, clearcoat: .2, clearcoatRoughness: .55 }, true));
      [['#c8291f', -.88], ['#c8291f', -.56], ['#6b3a18', -.3], ['#c9a04a', .9]].forEach(([c, y], n) => {
        const rr = Math.max(v3RAt(y - .085), v3RAt(y + .085)) + .006;
        part(v3Geo('band' + y, () => new T.CylinderGeometry(rr, rr, .17, 40, 1, true)), n === 3 ? v3CM({ color: c, metalness: .6, roughness: .35 }) : v3CM({ color: c, roughness: .45 })).position.y = y;
      });
      grp.add(body);
    } else {
      /* LED (5mm 확산형): 은색 다리 → 한쪽이 깎인 테두리(5.8mm) → 젖빛 색 몸통과 둥근 머리(총 8.6mm), 안쪽 금속 받침. 켜지면 빛나며 주변을 물들임 */
      const l = M.L[i], on = v3.solve.on[i], k1 = v3.solve.level[i], hue = new T.Color(l.hue); tag = { k: 'L', i };
      const dim = Math.min(1, .25 / (.2126 * hue.r + .7152 * hue.g + .0722 * hue.b));   // 밝은 색(흰·노랑·초록)은 빛을 줄여 번짐이 빨강만큼 — 안 줄이면 둘레가 하얗게 날아감
      const a = v3Pos(l.legs[0][0], l.legs[0][1]), b = v3Pos(l.legs[1][0], l.legs[1][1]), mid = a.clone().add(b).multiplyScalar(.5);
      const dir = b.clone().sub(a).setY(0); if (dir.lengthSq() < 1e-6) dir.set(1, 0, 0); dir.normalize();
      const BASE = 1.6;
      [a, b].forEach((p, n) => {
        const top = mid.clone().addScaledVector(dir, n ? .5 : -.5).setY(BASE), far = p.distanceTo(top.clone().setY(p.y)) > .05;
        const pts = far ? [p.clone().setY(-.1), p.clone().setY(.45), top.clone().setY(BASE - .75), top.clone().setY(BASE - .3), top] : [p.clone().setY(-.1), top];
        add(new T.TubeGeometry(far ? new T.CatmullRomCurve3(pts, false, 'centripetal', .25) : new T.LineCurve3(pts[0], pts[1]), far ? 32 : 1, .058, 8, false), silver);
        add(new T.BoxGeometry(.16, .26, .16), silver, top.clone().setY(BASE - .55));   // 다리의 작은 받침 마디
      });
      const lens = v3CM({ color: l.hue, roughness: .2, transmission: on ? .25 : .62, thickness: 1.6, ior: 1.5, attenuationColor: l.hue, attenuationDistance: 1.1, clearcoat: 1, clearcoatRoughness: .06, emissive: l.hue, emissiveIntensity: on ? 7 * dim * Math.max(.12, k1) : .05 }, true);   // 에폭시 렌즈: 빛이 통과하며 색이 짙어지고(속의 금속 받침이 비침), 둥근 머리에 또렷한 반사
      const rim = add(v3Geo('ledrim', () => { const sh = new T.Shape(), R0 = 1.14, cut = Math.acos(1 / R0); sh.absarc(0, 0, R0, cut, Math.PI * 2 - cut, false); sh.closePath(); const ge = new T.ExtrudeGeometry(sh, { depth: .3, bevelEnabled: true, bevelThickness: .05, bevelSize: .05, bevelSegments: 2, curveSegments: 32 }); ge.rotateX(-Math.PI / 2); return ge; }), lens, mid.clone().setY(BASE + .05));
      rim.rotation.y = Math.atan2(-dir.z, dir.x); rim.scale.set(.85, 1, .85);   // 깎인 쪽(음극)이 다리 방향에 맞게
      add(v3Geo('ledbody', () => new T.CylinderGeometry(.98, .98, 2.0, 40, 1, true)), lens, mid.clone().setY(BASE + 1.4)).scale.set(.85, 1, .85);   // .85: 몸통 굵기
      add(v3Geo('leddome', () => new T.SphereGeometry(.98, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2)), lens, mid.clone().setY(BASE + 2.4)).scale.set(.85, .85, .85);
      const inner = v3CM({ color: 0x6f7577, metalness: .9, roughness: .35 });
      const cath = mid.clone().addScaledVector(dir, -.26), anode = mid.clone().addScaledVector(dir, .3);
      add(v3Geo('ledanvil', () => new T.BoxGeometry(.5, 1.2, .1)), inner, cath.clone().setY(BASE + .75), false).rotation.y = Math.atan2(-dir.z, dir.x) + Math.PI / 2;   // 음극 받침(넓은 쪽)
      add(v3Geo('ledcup', () => new T.CylinderGeometry(.3, .15, .3, 20, 1, true)), v3CM({ color: 0xd8dcdf, metalness: 1, roughness: .18, side: T.DoubleSide }), cath.clone().setY(BASE + 1.5), false);   // 반사 컵
      add(v3Geo('ledpost', () => new T.BoxGeometry(.16, 1.25, .1)), inner, anode.clone().setY(BASE + .8), false).rotation.y = Math.atan2(-dir.z, dir.x) + Math.PI / 2;   // 양극 기둥
      add(new T.TubeGeometry(new T.QuadraticBezierCurve3(cath.clone().setY(BASE + 1.6), mid.clone().setY(BASE + 2.0), anode.clone().setY(BASE + 1.42)), 12, .018, 4, false), v3CM({ color: 0xe8c56a, metalness: 1, roughness: .3 }), null, false);   // 금선
      if (on) {
        if (!v3HaloTex) { v3HaloTex = v3Halo(); v3HaloTex.keep = true; }
        const halo = new T.Sprite(v3CM.halo || (v3CM.halo = new T.SpriteMaterial({ map: v3HaloTex, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: .8 })));
        halo.material = halo.material.clone(); halo.material.color = hue; halo.position.copy(mid).setY(BASE + 2.2); halo.scale.set(4, 4, 1); halo.material.opacity = .4 * dim * k1; halo.layers.set(1); grp.add(halo);   // 층 1: 그늘(AO) 계산에 끼면 LED를 가로지르는 검은 줄이 생김 → 그늘 뒤에 따로 그림
        const glow = v3.glows[v3.glowN++];                    // 미리 만든 빛을 이 LED 위로 (3개까지)
        if (glow) { glow.color.copy(hue); glow.intensity = 60 * dim * k1; glow.userData.base = mid.clone().setY(BASE + 3.2); glow.position.copy(glow.userData.base); grp.userData.glow = glow; }
      }
    }
    return grp;
  }
  const V3_RP = [[0, -1.25], [.27, -1.24], [.42, -1.18], [.475, -1.06], [.48, -.88], [.445, -.72], [.405, -.6], [.395, -.46], [.395, .46], [.405, .6], [.445, .72], [.48, .88], [.475, 1.06], [.42, 1.18], [.27, 1.24], [0, 1.25]];
  const v3RAt = y => { for (let k = 1; k < V3_RP.length; k++) if (y <= V3_RP[k][1]) { const [r0, y0] = V3_RP[k - 1], [r1, y1] = V3_RP[k]; return r0 + (r1 - r0) * (y - y0) / (y1 - y0 || 1); } return 0; };
  const v3GC = new Map();
  function v3Geo(key, make) { let ge = v3GC.get(key); if (!ge) { ge = make(); ge.userData.keep = true; v3GC.set(key, ge); } return ge; }   // 모양이 늘 같은 것은 한 번만 만듦
  function v3EndPos(e, M) {                                 // 점퍼선 끝이 꽂힌 자리 (브레드보드 윗면 / 보드 소켓 윗면 / 보드 옆)
    if (e.h) return v3Pos(e.h[0], e.h[1]);
    if (e.pin) return v3.pins[e.pin].clone();
    return new v3T.Vector3(-35.8, -3.41 + .39, (e.loose - (M.nLoose - 1) / 2) * 6.5 - 2);   // 핀을 모르는 끝: 허공에 띄우지 않고 두 보드 사이 책상 위에 눕혀 둠
  }

  /* ---------- 끌어 옮기기: 잡으면 살짝 들려 손을 부드럽게 따라오고, 놓으면 가장 가까운 구멍(점퍼선 끝은 보드 소켓도)으로 스르륵 내려가 꽂힘.
     꽂을 곳이 없으면 원래 자리로 돌아감. 보관함으로 끌어다 놓으면 뺌 ---------- */
  let v3Ray = null;
  function v3Cast(e, y = 0) {                               // 화면의 점 → 높이 y 평면 위의 점
    const T = v3T, r = v3Stage.getBoundingClientRect(); if (!v3Ray) v3Ray = new T.Raycaster();
    v3Ray.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), v3.camera);
    return v3Ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -y), new T.Vector3());
  }
  function v3PickAt(e) {
    if (!v3 || !v3M) return null; v3Cast(e);
    const hit = v3Ray.intersectObjects(v3.parts.children, true).find(h => h.object.userData.pick);
    return hit ? hit.object.userData.pick : null;
  }
  function v3HoleNear(p, maxD = 1e9) {                      // 3D 위치 p 에서 가장 가까운 구멍
    if (!p) return null; let best = null, bd = maxD * maxD;
    const o = v3.off.bb;
    for (const sp of v3.spots) { const d = (sp[0] - 31 + o.x - p.x) ** 2 + (9.4 - PHYS[sp[1]] + o.z - p.z) ** 2; if (d < bd) { bd = d; best = sp; } }
    return best && best.slice();
  }
  const v3HoleAt = (e, maxD) => v3HoleNear(v3Cast(e), maxD);
  function v3PinAt(e) {
    const names = Object.keys(v3.pins).filter(n => n !== 'NC'); if (!names.length) return null;
    const p = v3Cast(e, v3.pins[names[0]].y); if (!p) return null; let best = null, bd = 1.3 * 1.3;
    for (const n of names) { const q = v3.pins[n], d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (d < bd) { bd = d; best = n; } }
    return best;
  }
  const v3Ok = ([x, y]) => y >= 0 && y < NROWS && !!groupOf(x, y);
  const v3InBin = e => { const r = v3Bin.getBoundingClientRect(); return v3Stage.classList.contains('in') && r.width > 0 && e.clientX >= r.left - 8 && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; };
  /* 7세그먼트(공통 음극, 10핀): 다리 순서 아랫줄 E·D·공통·C·DP, 윗줄 G·F·공통·A·B. 가운데 홈에 걸치고 두 줄은 4칸 차이 */
  const SEG7 = [8, 9, 3, 1, 0, 6, 5, 4], SEG7_NUM = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg'];   // SEG7: a b c d e f g dp 의 다리 번호
  const v3Fits = (it, legs) => legs.every(v3Ok) && (!it || it.t !== '7' || (legs[0][1] >= 3 && legs[0][1] <= 6 && legs[5][1] === legs[0][1] + 4));
  function v3NewPart(kind, hue, at) {                     // X(그 밖의 부품)는 hue 자리에 종류 글자(C·D·B·P)                       // 보관함에서 꺼낸 부품: 잡은 구멍에 첫 다리, 옆 구멍에 둘째 다리
    if (hue === '7') {
      const x = Math.max(0, Math.min(58, at[0])), y = Math.max(3, Math.min(6, at[1] <= 6 ? at[1] : at[1] - 4));
      v3M.X.push({ t: '7', legs: [y, y + 4].flatMap(r => Array.from({ length: 5 }, (_, i) => [x + i, r])) });
      return { k: 'X', i: v3M.X.length - 1 };
    }
    const M = v3M, span = kind === 'L' ? 1 : kind === 'X' ? { C: 1, D: 4, B: 3, P: 2, S: 2, V: 1, G: 1, N: 1, E: 1, U: 1 }[hue] : 4, n = kind === 'X' ? { V: 3, G: 4, N: 3, E: 3, U: 4 }[hue] || 2 : 2;
    const legs = [1, -1].map(d => Array.from({ length: n }, (_, i) => [at[0] + d * span * i, at[1]])).find(l => l.slice(1).every(v3Ok)); if (!legs) return null;
    const pick = legs[1];
    if (kind === 'J') M.J.push({ a: { h: at }, b: { h: pick }, color: V3_PAL[M.pal++ % V3_PAL.length] });
    else if (kind === 'R') M.R.push({ legs: [at, pick] });
    else if (kind === 'X') M.X.push({ t: hue, legs });
    else M.L.push({ legs: [at, pick], hue, dir: true });   // 첫 다리 = 음극(깎인 쪽). 사진에서 알아본 LED는 방향을 모름
    return { k: kind, i: M[kind].length - 1, end: null };
  }
  function v3LiftUp(h) { v3Anim(160, k => { if (v3Hold === h && !h.settling) h.lift = Math.max(h.lift, V3_LIFT * k); }); }
  function v3Grab(pick, e) {
    const M = v3M, it = M[pick.k][pick.i];
    if (pick.k === 'J' && !pick.end && !(it.a.h && it.b.h)) pick = { ...pick, end: it.a.h ? 'a' : 'b' };   // 보드 밖으로 가는 선은 브레드보드 쪽 끝을 잡음
    const h = v3Hold = { ...pick, g0: v3Cast(e) || new v3T.Vector3(), off: new v3T.Vector3(), lift: 0, trash: false, before: JSON.stringify(M), px: [e.clientX, e.clientY], far: false };
    if (h.end) h.endW = v3EndPos(it[h.end], M);
    v3LiftUp(h);
  }
  function v3Move(e) {
    const h = v3Hold, M = v3M; if (!h || h.settling) return;
    if (h.px && !h.far && Math.hypot(e.clientX - h.px[0], e.clientY - h.px[1]) > 4) h.far = true;   // 4px 넘게 움직이면 끌기, 아니면 누르기(선택)
    if (h.i < 0) {                                          // 보관함에서 꺼내는 중: 브레드보드 위에 오면 그 자리에 생김
      if (v3InBin(e)) return; const at = v3HoleAt(e, 2.5); if (!at) return;
      const p = v3NewPart(h.k, h.hue, at); if (!p) return;
      Object.assign(h, p, { g0: v3Cast(e), off: new v3T.Vector3(), lift: V3_LIFT }); v3Edited = true; v3Parts(); return;
    }
    const trash = v3InBin(e); if (trash !== h.trash) { h.trash = trash; v3Bin.classList.toggle('drop', trash); }
    const p = v3Cast(e); if (!p) return;
    if (h.end) h.endW.set(p.x, 0, p.z); else h.off.set(p.x - h.g0.x, 0, p.z - h.g0.z);
    v3DropHint(h, trash);                                    // 놓으면 꽂힐 구멍과 이어진 구멍을 미리 보여 줌
    v3HeldSoon();
  }
  function v3Drop(e) {
    const h = v3Hold; v3Bin.classList.remove('drop'); v3Mark(null); if (!h || h.settling) return;
    if (h.i >= 0 && h.px && !h.far) {   // 누르기만 했으면 선택 (제자리에 그대로 꽂힘). 고른 버튼을 한 번 더 누르면 눌림 ↔ 뗌
      const again = v3Sel && v3Sel.k === h.k && v3Sel.i === h.i, it = h.k === 'X' && v3M.X[h.i];
      if (again && it && it.t === 'V') { const before = JSON.stringify(v3M); it.pos = (it.pos ?? 1) > .01 ? Math.max(0, Math.round(((it.pos ?? 1) - .25) * 100) / 100) : 1; v3Edited = true; v3Track(before); v3Hold = null; v3Parts(); v3Select({ k: h.k, i: h.i }); return; }
      if (again && it && it.t === 'S') { const before = JSON.stringify(v3M); it.on = !it.on; v3Edited = true; v3Track(before); v3Hold = null; v3Parts(); v3Select({ k: h.k, i: h.i }); return; }
      v3Select({ k: h.k, i: h.i });
    }
    const done = () => { if (v3Hold !== h) return; v3Hold = null; if (h.end) v3Item('J', h.i); v3Held(); };
    if (h.i < 0) { done(); return; }
    if (v3InBin(e)) { v3M[h.k].splice(h.i, 1); v3Hold = null; v3Edited = true; v3Select(null); v3Track(h.before); v3Parts(); return; }
    const M = v3M, it = M[h.k][h.i], lift0 = h.lift; h.settling = true;
    if (h.end) {                                            // 점퍼선 한쪽 끝: 보드 소켓 → 가까운 구멍 → 없으면 원래 자리
      const pin = v3PinAt(e), hole = pin ? null : v3HoleNear(h.endW, 2.2), to = pin ? { pin } : hole ? { h: hole } : it[h.end];
      if (JSON.stringify(to) !== JSON.stringify(it[h.end])) { it[h.end] = to; v3Edited = true; } v3Track(h.before);
      const from = h.endW.clone(), goal = v3EndPos(to, M); v3Parts();   // 연결이 바뀌었으면 LED·구멍 색을 바로 반영
      v3Anim(260, k => { if (v3Hold !== h) return; h.endW.lerpVectors(from, goal, k); h.lift = lift0 * (1 - k); }, done);
      return;
    }
    const legs = h.k === 'J' ? [it.a.h, it.b.h] : it.legs;   // 부품 전체: 첫 다리가 가장 가까운 구멍으로, 나머지도 같은 칸만큼
    const at = v3HoleNear(v3Pos(legs[0][0], legs[0][1]).add(h.off));
    const to = at ? legs.map(q => [q[0] + at[0] - legs[0][0], q[1] + at[1] - legs[0][1]]) : legs, ok = v3Fits(it, to) && String(to) !== String(legs);
    if (ok) {
      const shift = v3Pos(to[0][0], to[0][1]).sub(v3Pos(legs[0][0], legs[0][1]));
      if (h.k === 'J') { it.a = { h: to[0] }; it.b = { h: to[1] }; } else it.legs = to;
      h.off.sub(shift); v3Edited = true;                     // 모델은 놓을 자리로, 화면은 지금 자리에서 출발
    }
    v3Track(h.before);
    const from = h.off.clone(); v3Parts();
    v3Anim(260, k => { if (v3Hold !== h) return; h.off.copy(from).multiplyScalar(1 - k); h.lift = lift0 * (1 - k); }, done);
  }
  const v3Bin = $('v3dBin'), v3Reset = $('v3dReset');
  /* 보관함 왼쪽 가장자리 손잡이: 오른쪽으로 끌면 들어가고, 다시 왼쪽으로 끌면 나옴 (그냥 누르면 넣었다 뺐다) */
  {
    const grip = $('v3dGrip'); let gd = null;
    const setClosed = c => { v3Bin.classList.toggle('closed', c); grip.setAttribute('aria-expanded', String(!c)); grip.title = c ? '끌거나 눌러서 보관함 꺼내기' : '끌거나 눌러서 보관함 넣기'; };
    grip.addEventListener('pointerdown', e => {
      if (e.button !== 0) return; e.preventDefault(); e.stopPropagation();
      const w = v3Bin.offsetWidth; gd = { x: e.clientX, w, base: v3Bin.classList.contains('closed') ? w : 0, t: 0, moved: false, vx: 0, lx: e.clientX, lt: performance.now() };
      grip.setPointerCapture(e.pointerId); v3Bin.classList.add('sliding');
    });
    grip.addEventListener('pointermove', e => {
      if (!gd) return; const dx = e.clientX - gd.x; if (Math.abs(dx) > 3) gd.moved = true;
      const now = performance.now(); gd.vx = (e.clientX - gd.lx) / Math.max(1, now - gd.lt); gd.lx = e.clientX; gd.lt = now;
      gd.t = clamp(gd.base + dx, 0, gd.w); v3Bin.style.transform = `translateX(${gd.t}px)`;   // 손잡이를 따라 바로 움직임
    });
    const up = () => {
      if (!gd) return; const g = gd; gd = null;
      const closed = !g.moved ? !v3Bin.classList.contains('closed') : Math.abs(g.vx) > .5 ? g.vx > 0 : g.t > g.w / 2;   // 세게 밀면 민 쪽으로
      v3Bin.classList.add('toggled'); v3Bin.classList.remove('sliding'); v3Bin.style.transform = ''; setClosed(closed);   // 놓은 자리에서 끝까지 스르륵
    };
    grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', up);
    grip.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); v3Bin.classList.add('toggled'); setClosed(!v3Bin.classList.contains('closed')); } });
    setClosed(false);
  }
  v3Reset.addEventListener('click', () => { const before = JSON.stringify(v3M); v3M = v3MakeModel(); v3Edited = false; v3Select(null); v3Track(before); v3LayoutSave(true); v3Parts(); });
  v3Bin.addEventListener('pointerdown', e => {              // 보관함의 부품을 잡음 → 무대에서 이어서 끌기
    const b = e.target.closest('.v3d-item'); if (!b || !v3 || !v3M || e.button !== 0) return;
    e.preventDefault(); v3Tw = null; v3Touch = performance.now();
    v3Hold = { k: b.dataset.part, hue: b.dataset.hue, i: -1, end: null, trash: false, before: JSON.stringify(v3M), far: true };
    v3Stage.setPointerCapture(e.pointerId); v3Stage.classList.add('drag'); v3Bin.classList.add('busy');
  });
  /* 브레드보드 830핀: 가운데 홈(실제로 파인 골)으로 나뉜 두 몸체, 둥근 모서리, 끝의 끼움 돌기.
     윗면 인쇄 = 액자 같은 테두리가 있는 네모 구멍, 전원줄의 빨강/파랑 줄과 + − 표시, a–j 줄 글자, 5칸마다 열 번호, 전원줄과 단자 사이 이음매 */
  function v3Breadboard(mat, add) {
    const T = v3T, body = new T.MeshPhysicalMaterial({ color: 0xf3f0e7, roughness: .62, clearcoat: .08, clearcoatRoughness: .7, sheen: .25, sheenColor: 0xfff8ee, sheenRoughness: .8 }), BEV = .1;   // 아이보리 ABS: 반광보다 조금 무르고, 빛이 살짝 스며 든 듯한 따뜻한 테두리(sheen)
    const rounded = (w, d, r) => { const sh = new T.Shape(), x = w / 2, y = d / 2;
      sh.moveTo(-x + r, -y); sh.lineTo(x - r, -y); sh.quadraticCurveTo(x, -y, x, -y + r); sh.lineTo(x, y - r); sh.quadraticCurveTo(x, y, x - r, y);
      sh.lineTo(-x + r, y); sh.quadraticCurveTo(-x, y, -x, y - r); sh.lineTo(-x, -y + r); sh.quadraticCurveTo(-x, -y, -x + r, -y); return sh; };
    const slab = (w, d, h, zc) => {                        // 위가 y=0, 아래로 h 만큼, 모서리를 살짝 깎은 판
      const geo = new T.ExtrudeGeometry(rounded(w - 2 * BEV, d - 2 * BEV, .22), { depth: h - 2 * BEV, bevelEnabled: true, bevelThickness: BEV, bevelSize: BEV, bevelSegments: 3, curveSegments: 6 });
      geo.rotateX(Math.PI / 2); geo.translate(0, -BEV, zc); return add(geo, body);
    };
    const HALF = [[.62, 11.3], [-11.3, -.62]];             // 두 몸체의 앞뒤 범위 (가운데 홈 너비 1.24칸)
    HALF.forEach(([z0, z1]) => slab(66, z1 - z0, 3.4, (z0 + z1) / 2));
    add(new T.BoxGeometry(65.2, 2.2, 1.6), mat(0xdedad0, { roughness: .85 }), new T.Vector3(0, -2.3, 0));   // 홈 바닥
    for (const z of [-3.6, 3.6]) add(new T.BoxGeometry(.55, 2.4, 1.5), body, new T.Vector3(33.2, -1.7, z));   // 오른쪽 끝 끼움 돌기
    for (const z of [-3.6, 3.6]) add(new T.BoxGeometry(.06, 2.4, 1.5), mat(0xc8c3b6), new T.Vector3(-33.02, -1.7, z), false);   // 왼쪽 끝 홈 자리

    const spots = []; for (let y = 0; y < NROWS; y++) { const r = rowRange(y); for (let x = r.x0; x <= r.x1; x++) if (groupOf(x, y)) spots.push([x - 31, 9.4 - PHYS[y], y]); }
    const LET = 'abcdefghij';
    HALF.forEach(([z0, z1]) => {
      const PX = 40, X0 = -32.8, W = 65.6, D = z1 - z0 - .4, Z0 = z0 + .2, cvs = document.createElement('canvas'); cvs.width = Math.round(W * PX); cvs.height = Math.round(D * PX);
      const c = cvs.getContext('2d'), X = v => (v - X0) * PX, Y = v => (v - Z0) * PX, inside = z => z > Z0 && z < Z0 + D;
      c.fillStyle = '#f2efe6'; c.fillRect(0, 0, cvs.width, cvs.height);
      { let sd = 7; const rn = () => ((sd = (sd * 16807) % 2147483647) / 2147483647); for (let n = 0; n < 9000; n++) { c.fillStyle = rn() < .5 ? 'rgba(0,0,0,.025)' : 'rgba(255,255,255,.05)'; c.fillRect(rn() * cvs.width, rn() * cvs.height, 2, 2); } }   // 사출 플라스틱의 잔 결
      const bc = document.createElement('canvas'); bc.width = cvs.width; bc.height = cvs.height; const b = bc.getContext('2d');   // 높낮이 그림: 흰 곳이 높고 구멍은 깊게
      b.fillStyle = '#fff'; b.fillRect(0, 0, bc.width, bc.height);
      const line = (z, color, w = .13, x0 = -29.6, x1 = 29.6) => { if (!inside(z)) return; c.fillStyle = color; c.fillRect(X(x0), Y(z) - w * PX / 2, (x1 - x0) * PX, w * PX); };
      const text = (t, x, z, size, color, weight = 600) => { if (!inside(z)) return; c.fillStyle = color; c.font = `${weight} ${size * PX}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, X(x), Y(z)); };
      for (const s of [-1, 1]) line(s * 6.95, '#dcd8cc', .07, -32.6, 32.6);          // 전원줄 띠와 단자 사이 이음매
      for (const s of [-1, 1]) {                           // 전원줄: 위쪽 선은 빨강(+), 아래쪽 선은 파랑(−)
        const zr = s < 0 ? -10.25 : 7.55, zb = s < 0 ? -7.55 : 10.25;
        line(zr, '#c9463b'); line(zb, '#3566b8');
        for (const x of [-31.4, 31.4]) { text('+', x, zr, .9, '#c9463b', 700); text('−', x, zb, .9, '#3566b8', 700); }
      }
      for (let y = 2; y <= 11; y++) { const z = 9.4 - PHYS[y]; for (const x of [-32.2, 32.2]) text(LET[y - 2], x, z, .6, '#8b8e8a'); }   // a(앞)…j(뒤)
      for (let n = 1; n <= 63; n++) if (n === 1 || n % 5 === 0) for (const z of [-6.3, 6.3]) text(String(n), n - 1 - 31, z, .55, '#8b8e8a', 500);
      for (const [x, z] of spots) if (inside(z)) {         // 구멍: 깔때기처럼 비스듬히 파인 테두리 → 어두운 네모 구멍, 안쪽 깊이 금속 집게가 살짝 비침
        const q = w => [X(x - w), Y(z - w), 2 * w * PX, 2 * w * PX], O = .34, I = .17;
        const face = (col, ...pts) => { c.fillStyle = col; c.beginPath(); pts.forEach(([u, v], n) => n ? c.lineTo(X(x + u), Y(z + v)) : c.moveTo(X(x + u), Y(z + v))); c.closePath(); c.fill(); };
        face('#e1ddd2', [-O, -O], [O, -O], [I, -I], [-I, -I]);        // 깔때기 네 비탈: 빛 받는 쪽은 밝고 반대쪽은 그늘
        face('#eae6dc', [O, -O], [O, O], [I, I], [I, -I]);
        face('#c1bcae', [-O, -O], [-I, -I], [-I, I], [-O, O]);
        face('#b2ac9e', [-O, O], [-I, I], [I, I], [O, O]);
        c.fillStyle = '#1a1c1b'; c.fillRect(...q(I));
        c.fillStyle = '#6f726f'; c.fillRect(X(x - I * .55), Y(z + I * .25), I * 1.1 * PX, I * .45 * PX);   // 안쪽 금속 집게
        b.fillStyle = '#b0b0b0'; b.fillRect(...q(O)); b.fillStyle = '#5a5a5a'; b.fillRect(...q((O + I) / 2)); b.fillStyle = '#000'; b.fillRect(...q(I));
      }
      const tex = new T.CanvasTexture(cvs); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = v3.renderer.capabilities.getMaxAnisotropy();
      const bump = new T.CanvasTexture(bc); bump.anisotropy = tex.anisotropy;
      const top = new T.Mesh(new T.PlaneGeometry(W, D), new T.MeshPhysicalMaterial({ map: tex, bumpMap: bump, bumpScale: 2.5, roughness: .62, clearcoat: .08, clearcoatRoughness: .7, sheen: .25, sheenColor: 0xfff8ee, sheenRoughness: .8 }));
      top.rotation.x = -Math.PI / 2; top.position.set(X0 + W / 2, .004, Z0 + D / 2); top.receiveShadow = true; v3.bb.add(top);
    });
    /* 구멍의 어두운 속을 그림이 아닌 작은 판으로도 그림: 멀리서·비스듬히 봐도 그림이 뭉개져 점이 사라지지 않음 */
    const core = new T.PlaneGeometry(.36, .36); core.rotateX(-Math.PI / 2);
    const holes = new T.InstancedMesh(core, new T.MeshStandardMaterial({ color: 0x141615, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), spots.length), m4 = new T.Matrix4();
    spots.forEach(([x, z], n) => holes.setMatrixAt(n, m4.makeTranslation(x, .012, z)));
    holes.receiveShadow = true; v3.bb.add(holes);
    /* 구멍 안쪽 깊이 보이는 금속 집게: 양쪽에서 조이는 두 판이 어두운 구멍 속에서 살짝 반짝임 (인쇄 무늬가 아니라 진짜 구멍처럼) */
    const leaf = new T.PlaneGeometry(.24, .045); leaf.rotateX(-Math.PI / 2);
    const clips = new T.InstancedMesh(leaf, new T.MeshStandardMaterial({ color: 0x5f6568, metalness: .9, roughness: .45, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), spots.length);
    spots.forEach(([x, z], n) => clips.setMatrixAt(n, m4.makeTranslation(x, .014, z + .12)));   // 안쪽 벽의 집게 한쪽 끝만 살짝
    clips.receiveShadow = true; v3.bb.add(clips);
  }
  function v3Halo() {                                       // 켜진 LED 둘레의 번지는 빛
    const cvs = document.createElement('canvas'); cvs.width = cvs.height = 128;
    const c = cvs.getContext('2d'), gr = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(.25, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gr; c.fillRect(0, 0, 128, 128); return new v3T.CanvasTexture(cvs);
  }
  /* 마이크로컨트롤러 보드: 흔한 68.6×53.3mm 보드의 배치(양쪽 핀 소켓, 한쪽 끝 USB·전원 잭, 긴 칩)를 따름. 상표 로고·제품명은 넣지 않음
     u = USB 쪽 끝에서 보드 긴 쪽으로(0~27), v = 브레드보드 쪽 가장자리(디지털 소켓)에서 안쪽으로(0~21) */
  const V3_DIG = [['SCL', 'SDA', 'AREF', 'GND', 'D13', 'D12', 'D11', 'D10', 'D9', 'D8'], ['D7', 'D6', 'D5', 'D4', 'D3', 'D2', 'D1', 'D0']];
  const V3_PWR = [['NC', 'IOREF', 'RESET', '3V3', '5V', 'GND', 'GND', 'VIN'], ['A0', 'A1', 'A2', 'A3', 'A4', 'A5']];
  const V3_HEAD = [{ v: 1, names: V3_DIG, u0: [7.9, 18.5] }, { v: 20, names: V3_PWR, u0: [9.9, 18.9] }];
  function v3Board(mat, add) {
    /* 흔한 68.6×53.3mm 마이크로컨트롤러 보드의 배치: 한쪽 끝 USB-B·전원 잭(보드 밖으로 살짝 나옴), 양쪽 긴 변의 암 핀 소켓, 28다리 칩, 크리스털, 알루미늄 콘덴서.
       (u: 긴 쪽 0~27, USB 쪽이 0 / v: 짧은 쪽 0~21, 디지털 핀 쪽이 0). 상표 로고·제품명은 넣지 않음 */
    const T = v3T, BX = -49, TOP = -2.75;
    const W = (u, v, y = TOP) => new T.Vector3(BX + 10.5 - v, y, -13.5 + u);
    const box = (u, v, du, dv, h, m, y = TOP, r = 0) => add(r ? v3RBox(dv, h, du, r) : new T.BoxGeometry(dv, h, du), m, W(u, v, y + h / 2));
    const black = mat(0x191a1c, { roughness: .42 }), matte = mat(0x232426, { roughness: .88 }), steel = mat(0xcfd3d6, { metalness: 1, roughness: .45 });   // 소켓 플라스틱은 반광, 칩 에폭시는 무광, 금속은 주변이 비치게
    const tin = mat(0xbfc3c5, { metalness: 1, roughness: .5 }), gold = mat(0xd9b35a, { metalness: 1, roughness: .24 }), white = mat(0xeeeeea, { roughness: .45 });

    /* 기판: 실제 윤곽(한쪽 끝 모서리가 비스듬히 깎임), 1.6mm 두께, 윗면은 파란 솔더 마스크 + 흰 인쇄(그림 한 장) */
    const outline = [[0, 0], [26, 0], [27, 1], [27, 12.4], [26, 13.4], [26, 20], [25, 21], [0, 21]];
    const sh = new T.Shape(outline.map(([u, v]) => new T.Vector2(21 - v, 27 - u)));
    const pcb = new T.ExtrudeGeometry(sh, { depth: .63, bevelEnabled: false }); pcb.rotateX(-Math.PI / 2); pcb.translate(BX - 10.5, TOP - .63, 13.5);
    const silk = v3Silk(); silk.repeat.set(1 / 21, 1 / 27);
    add(pcb, [new T.MeshPhysicalMaterial({ map: silk, roughness: .55, clearcoat: 1, clearcoatRoughness: .1 }), mat(0x123f4a, { roughness: .75 })]);   // 솔더 마스크: 유광 코팅이 조명을 또렷하게 비춤 / 옆면은 무광 유리섬유

    /* USB-B: 눌러 만든 은색 금속 틀(앞면에 네모난 입구와 흰 혀), 보드 밖으로 6mm 나옴 */
    box(.75, 3.9, 6.4, 4.7, 4.3, mat(0xb9bdc0, { metalness: 1, roughness: .5 }), TOP, .42);   // 넓은 윗면이 햇빛을 그대로 반사해 LED가 켜지면 크게 번지던 것 → 덜 반짝이게
    for (const k of [-1.2, 1.4]) { const d = add(new T.SphereGeometry(.42, 16, 8), tin, W(.75 + k, 3.9, TOP + 4.3)); d.scale.set(1, .18, 1); }   // 윗면의 눌린 자국
    for (const s of [-1, 1]) box(-2.4, 3.9 + s * 2.2, .24, .3, 4.0, steel, TOP + .15, .08);   // 앞 테두리
    box(5.2, 3.9, 1.2, 5.1, .5, tin, TOP, .05);                                               // 기판에 납땜된 다리
    add(new T.BoxGeometry(3.4, 3.1, .3), mat(0x0c0d0e, { roughness: .9 }), W(-2.42, 3.9, TOP + 2.15));
    add(new T.BoxGeometry(2.2, .55, .34), white, W(-2.42, 3.9, TOP + 2.55));
    /* DC 전원 잭: 검은 플라스틱 몸체 + 둥근 입구와 가운데 핀 */
    box(3.0, 17.6, 4.4, 3.6, 4.0, black, TOP, .3);
    const barrel = add(new T.CylinderGeometry(1.72, 1.72, 1.7, 40), black, W(-.05, 17.6, TOP + 2.05)); barrel.rotation.x = Math.PI / 2;   // 앞의 둥근 통
    const jack = add(new T.CylinderGeometry(1.1, 1.1, .32, 32), mat(0x070808, { roughness: .9 }), W(-.76, 17.6, TOP + 2.05)); jack.rotation.x = Math.PI / 2;
    const jp = add(new T.CylinderGeometry(.33, .33, .36, 16), tin, W(-.78, 17.6, TOP + 2.05)); jp.rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) box(4.6, 17.6 + s * 1.2, .6, .5, .25, tin, TOP);
    /* 리셋 버튼 6×6mm: 은색 금속 틀 + 검은 받침 + 빨간 둥근 단추 */
    box(6.3, 2.6, 2.36, 2.36, .55, black, TOP, .06); box(6.3, 2.6, 2.2, 2.2, .12, steel, TOP + .55, .04);
    add(new T.CylinderGeometry(.62, .66, .55, 32), mat(0xa8433a, { roughness: .4 }), W(6.3, 2.6, TOP + .95));
    /* 28다리 칩(DIP): 무광 검은 몸체, 한쪽 끝 반달 홈과 1번 점, 옆으로 나와 꺾여 내려가는 다리. 아래는 소켓 */
    box(19.1, 15.5, 14.2, 3.5, .45, black, TOP, .05);
    box(19.1, 15.5, 13.8, 2.9, 1.05, matte, TOP + .45, .08);
    add(new T.CylinderGeometry(.32, .32, .04, 24, 1, false, 0, Math.PI), mat(0x111213, { roughness: .9 }), W(12.25, 15.5, TOP + 1.51)).rotation.y = Math.PI / 2;
    add(new T.CylinderGeometry(.16, .16, .03, 16), mat(0x1a1b1c, { roughness: .95 }), W(12.8, 14.6, TOP + 1.51));
    { /* 칩 윗면 각인: 레이저로 새긴 듯 옅은 회색 글자 (상표 없이 일반 표기) */
      const mark = (lines, wU, wV, u, v, y, size) => { const S = 64, c2 = document.createElement('canvas'); c2.width = wU * S; c2.height = wV * S; const g = c2.getContext('2d');
        g.translate(c2.width / 2, c2.height / 2); g.fillStyle = 'rgba(200,204,206,.55)'; g.textAlign = 'center'; g.textBaseline = 'middle';
        lines.forEach((t, k) => { g.font = `600 ${size * S}px ui-monospace, Menlo, monospace`; g.fillText(t, 0, (k - (lines.length - 1) / 2) * size * S * 1.35); });
        const tx = new T.CanvasTexture(c2); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 8;
        const pl = new T.PlaneGeometry(wU, wV); pl.rotateX(-Math.PI / 2); pl.rotateY(Math.PI / 2);
        add(pl, new T.MeshStandardMaterial({ map: tx, transparent: true, roughness: .9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), W(u, v, y), false); };
      mark(['8-BIT MCU 28P', 'DIP · 2449'], 10, 2.4, 19.6, 15.5, TOP + 1.512, .42);
      mark(['16U2'], 1.8, 1.8, 8.6, 6.2, TOP + .362, .38);
    }
    for (let k = 0; k < 14; k++) for (const sd of [-1, 1]) {
      box(12.6 + k, 15.5 + sd * 1.56, .2, .32, .1, tin, TOP + 1.05);
      box(12.6 + k, 15.5 + sd * 1.7, .2, .08, .62, tin, TOP + .45);
    }
    /* 크리스털(HC-49): 은색 타원 금속 통 / 작은 칩 / 전압 조정기(SOT-223, 금속 탭) */
    box(10.6, 10, 4.3, 1.8, 1.4, steel, TOP, .7);
    box(8.6, 6.2, 2, 2, .36, matte, TOP, .05);
    box(9.8, 18.9, 1.5, 2.6, .7, matte, TOP, .05); box(9.8, 20.2, 1.3, .3, .1, tin, TOP);
    /* 알루미늄 전해 콘덴서 둘: 검은 받침 위의 은색 통, 윗면 십자 홈과 검은 반달 표시 */
    for (const [u, v] of [[7.2, 15.0], [7.2, 17.6]]) {
      box(u, v, 2.5, 2.5, .3, black, TOP, .05);                                                    // 검은 받침
      add(new T.CylinderGeometry(1.15, 1.15, 1.9, 48), v3Mat(0x1d2431, { roughness: .32, metalness: 0 }), W(u, v, TOP + 1.25));   // 수축 슬리브(짙은 남색 비닐, 반광)
      const band = add(new T.CylinderGeometry(1.158, 1.158, 1.9, 48, 1, true, Math.PI * .55, Math.PI * .5), v3Mat(0x8f97a3, { roughness: .4 }), W(u, v, TOP + 1.25)); band.castShadow = false;   // 극성(−) 띠
      add(new T.CylinderGeometry(1.08, 1.15, .12, 48), v3Mat(0x2a2f38, { roughness: .4 }), W(u, v, TOP + 2.24));                // 슬리브가 위로 말린 테두리
      add(new T.CylinderGeometry(.98, .98, .04, 48), mat(0xc9ced2, { metalness: 1, roughness: .5 }), W(u, v, TOP + 2.29));    // 알루미늄 윗면
      for (const r of [0, Math.PI / 2]) add(new T.BoxGeometry(1.5, .02, .07), mat(0x8c9296, { metalness: 1, roughness: .45 }), W(u, v, TOP + 2.305)).rotation.y = r;   // 압력 안전 홈(十)
    }
    /* ICSP 2×3 수 핀: 검은 받침 + 금색 네모 기둥 */
    box(25.3, 10, 2, 3, .98, black, TOP, .06);
    for (let a = 0; a < 2; a++) for (let b = 0; b < 3; b++) box(24.8 + a, 9 + b, .25, .25, 2.4, gold, TOP + .98);
    /* 작은 표면 실장 부품: 저항(검은 윗면·은색 끝), 콘덴서(황갈색·은색 끝), 불빛 LED(L·TX·RX 노랑, ON 초록) */
    // 크기(0603·0805·1206)와 종류(저항: 검은 윗면, 세라믹 콘덴서: 갈색 계열 여러 톤, 탄탈: 노란 몸통)가 조금씩 다름
    const smd = (u, v, body, rot, z = 1, hh = .2) => { const L = .8 * z, Wd = .45 * z, du = rot ? Wd : L, dv = rot ? L : Wd; box(u, v, du, dv, hh, body, TOP); for (const s of [-1, 1]) box(u + (rot ? 0 : s * (L / 2 - .07)), v + (rot ? s * (L / 2 - .07) : 0), rot ? Wd : .14, rot ? .14 : Wd, hh + .02, tin, TOP); };
    const SMD = [mat(0x1a1a1b, { roughness: .6 }), mat(0x9c7f58, { roughness: .7 }), mat(0x86704f, { roughness: .7 }), mat(0xa88f69, { roughness: .65 }), mat(0x1f1f20, { roughness: .55 })];
    [[12.6, 6, 0, 1], [13.6, 6, 0, .8], [14.6, 7.4, 1, 1], [8.8, 12.6, 0, 1.25], [20.4, 9.4, 1, .8], [21.4, 9.4, 1, .8], [6.6, 11.2, 0, 1], [13.4, 12.4, 1, 1.25], [16.2, 6.6, 0, .8], [17.2, 6.6, 0, 1], [5.4, 8.6, 1, 1]].forEach(([u, v, r, z], k) => smd(u, v, SMD[(k * 3) % SMD.length], r, z, z > 1.1 ? .3 : .2));
    box(18.4, 9.4, 1.6, .9, .5, mat(0xc9a33a, { roughness: .5 }), TOP, .04); box(17.6, 9.4, .14, .5, .05, mat(0x6b5a2a, { roughness: .6 }), TOP + .5);   // 탄탈 콘덴서(노란 몸통·극성 띠)
    [['#ffd34d', 9.2, 3.6], ['#ffd34d', 11, 3.6], ['#ffd34d', 11.9, 3.6], ['#4ee27b', 23.8, 6.4]].forEach(([c, u, v]) => { box(u, v, .7, .45, .18, white, TOP); box(u, v, .5, .36, .14, mat(c, { roughness: .25, emissive: c, emissiveIntensity: .15 }), TOP + .18); });

    /* 암 핀 소켓: 검은 플라스틱(8.5mm) + 칸마다 네모 구멍과 칸 사이 작은 홈. 핀 이름마다 꽂을 위치를 돌려줌 */
    const pins = {}, hole = mat(0x030303, { roughness: 1 }), contact = mat(0x9aa0a4, { metalness: 1, roughness: .32 });
    for (const hd of V3_HEAD) hd.names.forEach((names, k) => {
      const n = names.length, u0 = hd.u0[k];
      box(u0 + (n - 1) / 2, hd.v, n - .04, .98, 3.35, black, TOP, .07);
      names.forEach((name, i) => {
        box(u0 + i, hd.v, .46, .46, .05, hole, TOP + 3.31);
        for (const s of [-1, 1]) box(u0 + i + s * .12, hd.v, .06, .3, .005, contact, TOP + 3.362);   // 구멍 안쪽 양쪽의 금속 접점(살짝 반짝임)
        box(u0 + i, hd.v, .62, .62, .02, mat(0x2a2d2f, { roughness: .7 }), TOP + 3.335);   // 구멍 둘레의 깔때기
        if (i) for (const s of [-1, 1]) box(u0 + i - .5, hd.v + s * .49, .05, .03, 3.2, mat(0x0b0c0d), TOP + .1);
        if (!pins[name]) pins[name] = W(u0 + i, hd.v, TOP + 3.35);       // GND는 브레드보드 쪽 소켓 것을 먼저 씀
      });
    });
    /* 보드 아래 고무 다리 없이 바닥과 살짝 떠 있게: 네 귀퉁이 받침 */
    for (const [u, v] of [[1.4, 1.6], [1.4, 19.6], [26.2, 4.4], [25.4, 19.4]]) {
      const ring = add(new T.TorusGeometry(.62, .16, 10, 28), tin, W(u, v, TOP + .02)); ring.rotation.x = Math.PI / 2;
      add(new T.CylinderGeometry(.5, .5, .67, 24), mat(0xf2f3f1, { roughness: .9 }), W(u, v, TOP - .3), false);
    }
    return pins;
  }
  function v3Silk() {                                       // 기판 윗면 그림: 파란 솔더 마스크, 비치는 구리 배선, 은색 비아, 흰 인쇄(부품 테두리·핀 이름·구역 이름)
    const S = 56, K = 2, cv2 = document.createElement('canvas'); cv2.width = 21 * S * K; cv2.height = 27 * S * K;   // K: 2배 해상도로 그려 글자·선이 또렷하게
    const c = cv2.getContext('2d'), X = v => (21 - v) * S, Y = u => u * S; c.scale(K, K);
    const gr = c.createLinearGradient(0, 0, 21 * S, 27 * S); gr.addColorStop(0, '#0d5566'); gr.addColorStop(.5, '#0b4c5c'); gr.addColorStop(1, '#0a4352');   // 짙은 청록 솔더 마스크
    c.fillStyle = gr; c.fillRect(0, 0, 21 * S, 27 * S);
    let seed = 11; const rnd = () => { const x = seed * 16807, hi = Math.floor(x / 2147483648); seed = x - hi * 2147483648 + hi; if (seed >= 2147483647) seed -= 2147483647; return seed / 2147483647; };   // x % (2^31-1)과 같은 값, 픽셀 700만 번이라 나눗셈 없이
    { const img = c.getImageData(0, 0, cv2.width, cv2.height), dd = img.data; for (let i = 0; i < dd.length; i += 4) { const n = (rnd() - .5) * 5; dd[i] += n; dd[i + 1] += n; dd[i + 2] += n; } c.putImageData(img, 0, 0); }   // 마스크의 미세한 얼룩
    c.lineCap = 'round'; c.lineJoin = 'round';
    // 배선: 소켓 핀·칩 다리에서 나와 가로·세로로 가다 45°로 한 번 꺾이는 묶음. 마스크 아래 구리라 아주 옅게 (선 위는 마스크가 살짝 부풀어 밝음)
    const trace = (pts, w) => { c.beginPath(); pts.forEach(([u, v], k) => k ? c.lineTo(X(v), Y(u)) : c.moveTo(X(v), Y(u))); c.lineWidth = w; c.strokeStyle = 'rgba(70,150,160,.16)'; c.stroke(); c.lineWidth = w * .45; c.strokeStyle = 'rgba(120,200,205,.07)'; c.stroke(); };
    for (let k = 0; k < 10; k++) { const u = 7.9 + k + (k > 9 ? 0 : 0), v1 = 3 + (k % 4) * .5; trace([[u, 1.6], [u, v1], [12.6 + k * .9, v1 + 2], [12.6 + k * .9, 13.9]], 4); }       // 디지털 소켓 → 칩
    for (let k = 0; k < 8; k++) { const u = 18.5 + k; trace([[u, 1.6], [u, 2.8 + k * .3], [Math.min(25.6, u + 1), 4.6 + k * .3], [Math.min(25.6, u + 1), 13.9]], 4); }
    for (let k = 0; k < 6; k++) { const u = 18.9 + k; trace([[u, 19.4], [u, 18.4 - k * .25], [19.6 + k * .9, 17.2 - k * .2], [19.6 + k * .9, 17.1]], 4); }        // 아날로그 소켓 → 칩
    for (let k = 0; k < 5; k++) trace([[9.9 + k, 19.4], [9.9 + k, 16.8 - k * .3], [8.4 + k * .6, 12.6 - k * .2]], 7);                                                  // 전원 쪽 굵은 선
    trace([[1.5, 3.9], [4.6, 3.9], [7.4, 6.2]], 5); trace([[1.5, 4.6], [4.6, 4.6], [7.8, 6.6]], 5); trace([[10.6, 9], [12.4, 9], [13, 13.6]], 4); trace([[10.6, 11], [12.2, 11], [12.6, 13.6]], 4);
    for (let i = 0; i < 46; i++) { const x = (2 + rnd() * 17) * S, y = (2 + rnd() * 23) * S; c.fillStyle = 'rgba(150,170,172,.55)'; c.beginPath(); c.arc(x, y, 3.4, 0, 7); c.fill(); c.fillStyle = '#0a2f38'; c.beginPath(); c.arc(x, y, 1.5, 0, 7); c.fill(); }   // 비아 (마스크에 덮여 은은함)
    for (const [u, v] of [[1.4, 1.6], [1.4, 19.6], [26.2, 4.4], [25.4, 19.4]]) { c.fillStyle = '#d5d9dc'; c.beginPath(); c.arc(X(v), Y(u), .95 * S, 0, 7); c.fill(); }   // 고정 구멍 둘레
    c.strokeStyle = 'rgba(242,245,244,.9)'; c.lineWidth = 2.2;
    const rect = (u, v, du, dv) => c.strokeRect(X(v + dv / 2), Y(u - du / 2), dv * S, du * S);
    rect(19.1, 15.5, 14.8, 4.1); rect(10.6, 10, 4.9, 2.4); rect(6.3, 2.6, 2.9, 2.9); rect(25.3, 10, 2.6, 3.6); rect(8.6, 6.2, 2.6, 2.6);
    for (const [u, v] of [[7.2, 15.0], [7.2, 17.6]]) { c.beginPath(); c.arc(X(v), Y(u), 1.4 * S, 0, 7); c.stroke(); }
    c.fillStyle = 'rgba(244,247,246,.94)'; c.textBaseline = 'middle';
    const say = (t, u, v, size, rot = -Math.PI / 2, align = 'center', w = 700) => { c.save(); c.translate(X(v), Y(u)); c.rotate(rot); c.font = `${w} ${size}px 'Helvetica Neue', Arial, system-ui, sans-serif`; c.textAlign = align; c.fillText(t, 0, 0); c.restore(); };
    const PWM = new Set(['D3', 'D5', 'D6', 'D9', 'D10', 'D11']);
    for (const hd of V3_HEAD) hd.names.forEach((names, k) => names.forEach((name, i) => {
      const t = name === 'NC' ? '' : /^D\d/.test(name) ? (PWM.has(name) ? '~' : '') + name.slice(1) : name === '3V3' ? '3.3V' : name;
      say(t, hd.u0[k] + i, hd.v + (hd.v < 10 ? 1.4 : -1.4), 19, -Math.PI / 2, hd.v < 10 ? 'right' : 'left');
    }));
    say('DIGITAL (PWM ~)', 17.5, 4.6, 28); say('POWER', 13.4, 16.4, 26); say('ANALOG IN', 21.4, 16.4, 26);
    say('RESET', 6.3, 4.4, 18, 0); say('ICSP', 25.3, 12.2, 18, 0); say('16MHz', 10.6, 11.6, 16, 0, 'center', 600);
    say('L', 9.2, 2.6, 18, 0); say('TX', 11, 2.6, 16, 0); say('RX', 11.9, 2.6, 16, 0); say('ON', 23.8, 7.6, 18, 0);
    say('Ohmic', 21.6, 7.4, 46, -Math.PI / 2, 'center', 800);
    const tex = new v3T.CanvasTexture(cv2); tex.colorSpace = v3T.SRGBColorSpace; tex.anisotropy = v3.renderer.capabilities.getMaxAnisotropy();
    return tex;
  }
  function v3LedColor(T) {                                 // 사진 속 LED 몸통 픽셀의 평균 색 → 또렷한 색으로. 색이 거의 없으면 흰 LED, 못 읽으면 빨강
    const d = imgData && imgData.data, px = led && led.px;
    if (!d || !px || !px.length || d.length !== cv.width * cv.height * 4) return new T.Color(0xff3b30);
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < px.length; i += Math.max(1, (px.length / 600) | 0)) { const k = px[i] * 4; r += d[k]; g += d[k + 1]; b += d[k + 2]; n++; }
    const c = new T.Color(r / n / 255, g / n / 255, b / n / 255), hsl = {}; c.getHSL(hsl);
    return hsl.s < .18 ? new T.Color(0xf4f6ff) : new T.Color().setHSL(hsl.h, .9, .52);
  }
  const v3LabelTex = new Map();
  function v3Label(text, at, color, parent) {               // 핀 이름표 (같은 글자·색이면 그림을 다시 씀)
    const T = v3T, key = text + color; let tex = v3LabelTex.get(key);
    if (!tex) {
      const cv = document.createElement('canvas'), m0 = cv.getContext('2d'); m0.font = '650 36px system-ui, sans-serif';   // 밝은 바탕·진한 글자·색 점: 어떤 배경에서도 또렷하게
      const tw = Math.min(196, m0.measureText(text).width), bw = tw + 76, x0 = 12; cv.width = bw + 24; cv.height = 96; const c = cv.getContext('2d'); c.font = '650 36px system-ui, sans-serif';
      c.shadowColor = 'rgba(20,28,24,.28)'; c.shadowBlur = 10; c.shadowOffsetY = 3;
      c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(x0, 14, bw, 62, 31); c.fill(); c.shadowColor = 'transparent';
      c.strokeStyle = 'rgba(20,28,24,.12)'; c.lineWidth = 2; c.stroke();
      c.fillStyle = color; c.beginPath(); c.arc(x0 + 30, 45, 10, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#1b2420'; c.textBaseline = 'middle'; c.fillText(text, x0 + 50, 47, 196);
      tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.keep = true; v3LabelTex.set(key, tex);
    }
    const s = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, sizeAttenuation: false })); s.position.copy(at); s.scale.set(.034 * tex.image.width / tex.image.height, .034, 1); s.renderOrder = 2;   // 화면에서 늘 같은 크기 (가까이 가도 커지지 않음)
    s.layers.set(1);
    (parent || v3.parts).add(s);
  }


  /* ---------- 보기: 끌어서 돌리기 · 옮기기 · 휠 확대 (부드럽게 따라감) ---------- */
  function v3Apply() {
    const c = v3.camera, v = v3View, s = Math.sin(v.ph);
    c.position.set(v.tx + v.r * s * Math.sin(v.th), v.ty + v.r * Math.cos(v.ph), v.tz + v.r * s * Math.cos(v.th));
    c.lookAt(v.tx, v.ty, v.tz);
  }
  function v3Draw() {
    if (!v3 || v3Raf || v3Stage.hidden) return;
    v3Raf = requestAnimationFrame(function step() {
      v3Raf = 0; let moving = false;
      if (v3Tw) {
        const k = clamp((performance.now() - v3Tw.t0) / v3Tw.ms, 0, 1), e = k < .5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
        for (const key in v3Tw.to) v3View[key] = v3Goal[key] = v3Tw.from[key] + (v3Tw.to[key] - v3Tw.from[key]) * e;
        if (k < 1) moving = true; else { const done = v3Tw.done; v3Tw = null; if (done) done(); }
      } else for (const k in v3Goal) {
        const d = v3Goal[k] - v3View[k];
        if (Math.abs(d) > 1e-4 && !reduceMotion) { v3View[k] += d * .22; moving = true; } else v3View[k] = v3Goal[k];
      }
      const now = performance.now(); if (moving || v3Hold || v3Lay) v3.lowUntil = now + 220;
      const low = now < v3.lowUntil;                       // 화면을 돌리거나 부품을 끄는 동안은 1배로 그려 빠르게, 멈추면 선명하게
      if (low !== v3.low && v3.sharp > 1) { v3.low = low; v3.renderer.setPixelRatio(low ? 1 : v3.sharp); v3.renderer.setSize(v3Stage.clientWidth, v3Stage.clientHeight, false); if (v3.fx) v3.fx.composer.setPixelRatio(low ? 1 : v3.sharp); }
      if (v3.fx) v3.fx.ao.enabled = !low;
      v3Apply(); if (v3.fx) { v3.fx.bloom.enabled = v3.glowN > 0; v3.fx.composer.render(); } else { v3.camera.layers.enable(1); v3.renderer.render(v3.scene, v3.camera); v3.camera.layers.disable(1); } v3Paint();   // 효과 없이 그릴 땐 이름표(층 1)도 함께
      if (moving && !v3Stage.hidden) v3Raf = requestAnimationFrame(step);
      else if (v3.low) { clearTimeout(v3.sharpT); v3.sharpT = setTimeout(v3Draw, v3.lowUntil - now + 16); }
    });
  }
  function v3Controls() {
    let drag = null;
    v3Stage.addEventListener('pointerdown', e => {
      if (v3Hold && v3Hold.settling) { const h = v3Hold; v3Hold = null; ++v3AnimId; if (h.end) v3Item('J', h.i); v3Held(); }   // 내려가 꽂히는 중에 또 잡으면 바로 꽂힌 걸로
      if ((e.button !== 0 && e.button !== 2) || e.target.closest('.v3d-bin') || v3Hold) return;
      v3Tw = null; v3Touch = performance.now();
      if (v3Lay && v3Lay.dropping) { v3Lay = null; v3LayoutSave(); v3Parts(); }   // 내려놓는 중에 또 누르면 바로 끝냄
      if (v3Layout && e.button === 0 && !e.shiftKey) { const which = v3BoardAt(e); if (which) { v3LayoutGrab(which, e); drag = null; v3Stage.setPointerCapture(e.pointerId); v3Stage.classList.add('drag'); return; } }   // 위치 조정: 보드를 잡음
      const pick = e.button === 0 && !e.shiftKey && !v3Layout && v3PickAt(e);
      if (pick) { v3WireStop(); v3Grab(pick, e); v3Stage.setPointerCapture(e.pointerId); v3Stage.classList.add('drag'); return; }   // 부품을 잡음
      drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, pan: e.button === 2 || e.shiftKey }; v3HoverHole(null); v3Stage.setPointerCapture(e.pointerId); v3Stage.classList.add('drag');
      drag.board = e.target.tagName === 'CANVAS';   // 무대 자체를 누른 것 (선택 막대·안내 위가 아니라)
    });
    let hoverRaf = 0; const hoverEv = { clientX: 0, clientY: 0 };
    v3Stage.addEventListener('pointermove', e => {
      if (v3Hold) { v3Move(e); return; }
      if (v3Lay) { v3LayoutMove(e); return; }
      if (!drag) {                                         // 부품 위에 오면 잡을 수 있다는 손 모양
        if (e.pointerType !== 'mouse' || e.target.closest('.v3d-bin')) return;
        if (v3Layout) { v3Stage.classList.toggle('over', !e.shiftKey && !!v3BoardAt(e)); return; }   // 위치 조정 중: 보드 위에서 손 모양
        hoverEv.clientX = e.clientX; hoverEv.clientY = e.clientY; v3TipAt(e.clientX, e.clientY);   // 말풍선은 이벤트마다 바로 옮김
        if (!hoverRaf) hoverRaf = requestAnimationFrame(() => { hoverRaf = 0; if (v3Hold || !v3) return; const ev = { ...hoverEv }, over = !!v3PickAt(ev); v3Stage.classList.toggle('over', over); v3HoverHole(over ? null : ev, over); });   // 무거운 찾기는 한 장면에 한 번, 가장 최근 위치로
        return;
      }
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
      if (drag.pan) v3Pan(dx, dy);
      else {
        v3Goal.th -= dx * .006; v3Goal.ph = clamp(v3Goal.ph - dy * .006, .12, 1.5);
      }
      v3Draw();
    });
    /* 구멍 두 개를 차례로 누르면 점퍼선. 고른 부품이 있을 때의 첫 누름은 지금처럼 고르기만 풂 */
    function v3Click(e, onBoard) {
      const had = v3Sel; v3Select(null);
      const at = !had && onBoard && !v3Layout && !e.button && !e.shiftKey && v3HoleAt(e, .6);
      if (!at) { v3WireStop(); return; }
      if (!v3WireFrom) { v3WireFrom = { at, model: v3M }; v3Mark([at], '#ff9500'); v3Flash('다른 구멍 클릭: 점퍼선 연결 · Esc 취소'); return; }
      const from = v3WireFrom.at, same = v3WireFrom.model !== v3M || (from[0] === at[0] && from[1] === at[1]); v3WireStop();
      if (same) return;
      const before = JSON.stringify(v3M); v3M.J.push({ a: { h: from }, b: { h: at }, color: V3_PAL[v3M.pal++ % V3_PAL.length] }); v3Edited = true; v3Track(before); v3Parts(); v3Flash('점퍼선 연결 · ⌘Z로 되돌리기');
    }
    const end = e => { if (v3Lay) v3LayoutDrop(); else if (v3Hold) v3Drop(e); else if (drag && !drag.pan && e.type === 'pointerup' && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 4) v3Click(e, drag.board); drag = null; v3Stage.classList.remove('drag'); v3Bin.classList.remove('busy'); };
    v3Stage.addEventListener('pointerup', end); v3Stage.addEventListener('pointercancel', end);
    v3Stage.addEventListener('contextmenu', e => e.preventDefault());
    let knobT = 0;
    v3Stage.addEventListener('wheel', e => {             // 고른 가변저항 위에서 휠: 손잡이 5%씩 (화면 확대 대신)
      const it = v3Sel && v3Sel.k === 'X' && v3M && v3M.X[v3Sel.i]; if (!it || it.t !== 'V' || v3Hold || e.ctrlKey || !e.deltaY) return;
      const p = v3PickAt(e); if (!p || p.k !== 'X' || p.i !== v3Sel.i) return;
      e.preventDefault(); e.stopImmediatePropagation();
      const pos = Math.min(1, Math.max(0, Math.round(((it.pos ?? 1) - Math.sign(e.deltaY) * .05) * 100) / 100)); if (pos === (it.pos ?? 1)) return;
      const before = JSON.stringify(v3M), sel = v3Sel; it.pos = pos; v3Edited = true; if (performance.now() - knobT > 600) v3Track(before); knobT = performance.now(); v3Parts(); v3Select(sel);
    }, { capture: true, passive: false });
    v3Stage.addEventListener('pointerleave', () => { if (!v3Hold) v3HoverHole(null); });
    /* 트랙패드: 두 손가락으로 끌면 화면 이동, 두 손가락을 벌리면 확대 · 모으면 축소.
       브라우저는 핀치를 Ctrl+휠로 보냄(크롬·파이어폭스), 사파리는 gesture 이벤트. 마우스 휠은 이동, Ctrl/⌘+휠은 확대·축소 */
    const zoomBy = v3ZoomBy;
    v3Stage.addEventListener('wheel', e => {
      e.preventDefault(); v3Tw = null; v3Touch = performance.now();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? v3Stage.clientHeight : 1, dx = e.deltaX * unit, dy = e.deltaY * unit;
      if (e.ctrlKey || e.metaKey) zoomBy(Math.exp(dy * .01));    // 벌리기(deltaY<0) → 가까이, 모으기 → 멀리
      else if (e.shiftKey) { v3Goal.th += dx * .006; v3Goal.ph = clamp(v3Goal.ph + dy * .006, .12, 1.5); v3Draw(); }   // Shift+두 손가락: 눌러 끌 때처럼 화면 각도를 돌림 (손가락 방향 = 끄는 방향)
      else { v3Pan(-dx, -dy); v3Draw(); }
    }, { passive: false });
    let g0 = 1;
    v3Stage.addEventListener('gesturestart', e => { e.preventDefault(); v3Tw = null; g0 = e.scale || 1; });
    v3Stage.addEventListener('gesturechange', e => { e.preventDefault(); const sc = e.scale || 1; zoomBy(g0 / sc); g0 = sc; });   // 벌리면(scale↑) 가까이, 모으면 멀리
    v3Stage.addEventListener('gestureend', e => e.preventDefault());
    v3Stage.addEventListener('dblclick', v3Home);
    ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'wheel', 'gesturestart', 'gesturechange', 'gestureend', 'click', 'dblclick', 'contextmenu'].forEach(t => v3Stage.addEventListener(t, e => e.stopPropagation()));   // 뒤의 2D 캔버스가 같이 움직이지 않게
  }
  /* ---------- 위치 조정: 브레드보드·마이크로컨트롤러 보드를 끌어 바닥 위에서 옮김. 둘이 겹치지 않게, 너무 멀리 가지 않게.
     옮긴 자리는 프로젝트마다 이 브라우저에 저장. 꽂힌 부품·점퍼선은 보드를 따라감 ---------- */
  let v3Layout = false, v3Lay = null, v3LayRaf = 0;
  const V3_FOOT = { bb: { x: 0, z: 0, w: 65.6, d: 23.2 }, uno: { x: -49, z: 0, w: 21.4, d: 27.4 } };   // 바닥에 닿는 넓이 (옮기기 전 가운데)
  const v3LayoutKey = () => 'ohmic.v3.layout.' + (canvasProject() || '');
  function v3Stored() { try { return JSON.parse(localStorage.getItem(v3LayoutKey()) || 'null') || {}; } catch { return {}; } }   // { bb, uno, parts?: { src: 사진 상태, M: 3D 부품 } }
  function v3LayoutLoad() {
    const d = v3Stored();
    for (const k of ['bb', 'uno']) { const a = d && Array.isArray(d[k]) ? d[k] : [0, 0]; v3.off[k].set(+a[0] || 0, 0, +a[1] || 0); }
    v3LayoutApply();
  }
  function v3LayoutSave(dropParts) {
    const parts = v3Edited && v3M ? { src: v3SrcKey(), M: v3M } : dropParts ? undefined : v3Stored().parts;
    const o = v3.off, r = v => Math.round(v * 100) / 100, zero = ['bb', 'uno'].every(k => !o[k].x && !o[k].z);
    try { if (zero && !parts) localStorage.removeItem(v3LayoutKey()); else localStorage.setItem(v3LayoutKey(), JSON.stringify({ bb: [r(o.bb.x), r(o.bb.z)], uno: [r(o.uno.x), r(o.uno.z)], parts })); } catch {}
  }
  function v3LayoutApply() {                                // 보드 묶음 위치 · 핀 위치를 옮긴 만큼
    v3.bb.position.copy(v3.off.bb); v3.uno.position.copy(v3.off.uno);
    for (const n in v3.pins0) v3.pins[n] = v3.pins0[n].clone().add(v3.off.uno);
  }
  const v3Overlap = (a, oa, b, ob, gap = 1) => Math.abs(a.x + oa.x - b.x - ob.x) < (a.w + b.w) / 2 + gap && Math.abs(a.z + oa.z - b.z - ob.z) < (a.d + b.d) / 2 + gap;
  function v3BoardAt(e) {                                   // 화면의 점 아래에 있는 보드: 'bb' | 'uno' | null
    if (!v3 || !v3.bb) return null; v3Cast(e);
    const hit = v3Ray.intersectObjects([v3.bb, v3.uno], true).find(h => h.object.isMesh && h.object !== v3.softs[0] && h.object !== v3.softs[1]);
    if (!hit) return null; let o = hit.object; while (o && o !== v3.bb && o !== v3.uno) o = o.parent;
    return o === v3.bb ? 'bb' : o === v3.uno ? 'uno' : null;
  }
  function v3LayoutSet(on) {
    v3Layout = on; v3Stage.classList.toggle('layout', on); v3Stage.classList.remove('over');
    document.querySelectorAll('[data-tool="v3layout"]').forEach(b => b.setAttribute('aria-pressed', String(on)));
    if (on) { v3Select(null); v3HoverHole(null); v3Flash('브레드보드·보드 끌어 옮기기'); } else if (v3Lay) v3LayoutDrop();
  }
  function v3LayoutGrab(k, e) {
    const at = v3Cast(e); if (!at) return;
    v3Lay = { k, at, from: v3.off[k].clone(), goal: v3.off[k].clone() }; v3LayoutTie();
  }
  /* 끄는 동안은 다시 그리지 않고 옮기기만 함 (다시 그리면 가끔 한 장면이 늦음): 브레드보드에만 꽂힌 것은 브레드보드를, 보드 소켓에만 꽂힌 것은 보드를 따라감.
     두 보드를 잇는 점퍼선(또는 책상 위에 늘어뜨린 끝)만 모양이 바뀌므로 그것만 그때그때 다시 그림 */
  function v3LayoutTie() {
    const M = v3M, H = v3Lay, side = new Map();
    const of = e => e.h ? 'bb' : e.pin ? 'uno' : 'desk';
    v3.parts.children.forEach(o => { const key = o.userData.item; let s = 'bb';
      if (key && key[0] === 'J') { const j = M.J[+key.slice(1)], a = of(j.a), b = of(j.b); s = a === b ? a : 'mix'; }
      side.set(o, s); });
    H.side = side; H.bb0 = v3.off.bb.clone(); H.uno0 = v3.off.uno.clone();
    H.glows = v3.glows.filter(l => l.userData.base).map(l => [l, l.userData.base.clone()]);   // 켜진 LED 빛 (브레드보드의 LED)
  }
  function v3LayoutShow() {                                 // 지금 보드 자리에 맞춰 부품을 옮김 (다시 그리지 않음)
    const H = v3Lay; if (!H || !H.side) return;
    const d = { bb: v3.off.bb.clone().sub(H.bb0), uno: v3.off.uno.clone().sub(H.uno0) };
    const redo = [];
    for (const [o, s] of H.side) { if (s === 'bb' || s === 'uno') o.position.copy(d[s]); else if (s === 'mix') redo.push(o); }
    for (const o of redo) {                                  // 두 보드를 잇는 선만 새 모양으로 (목록을 도는 중에 바꾸면 끝없이 돎 → 따로 모아 둠)
      const key = o.userData.item; v3Item('J', +key.slice(1)); H.side.delete(o); H.side.set(v3.items.get(key), 'mix');
    }
    for (const [l, base] of H.glows) { l.userData.base = base.clone().add(d.bb); l.position.copy(l.userData.base); }
    v3Dirty();
  }
  function v3LayoutMove(e) {
    const H = v3Lay; if (!H || H.dropping) return; const p = v3Cast(e); if (!p) return;
    const k = H.k, other = k === 'bb' ? 'uno' : 'bb', lim = 90, want = H.from.clone().add(p.sub(H.at)).setY(0);
    want.x = clamp(want.x, -lim, lim); want.z = clamp(want.z, -lim, lim);
    const goal = H.goal, ok = v => !v3Overlap(V3_FOOT[k], v, V3_FOOT[other], v3.off[other]);
    if (ok(want)) goal.copy(want);                           // 겹치면 겹치지 않는 쪽(가로·세로 하나)으로만 미끄러짐
    else { const a = goal.clone().setX(want.x), b = goal.clone().setZ(want.z); if (ok(a)) goal.copy(a); else if (ok(b)) goal.copy(b); }
    v3LayoutStep();
  }
  function v3LayoutStep() {                                 // 보드가 손을 부드럽게 따라옴 (한 장면에 한 번). 꽂힌 부품·선도 같이 그림 (1ms 남짓)
    if (v3LayRaf) return;
    v3LayRaf = requestAnimationFrame(() => {
      v3LayRaf = 0; const H = v3Lay; if (!H || !v3) return;
      const cur = v3.off[H.k], d = H.goal.clone().sub(cur), near = d.length() < .02 || reduceMotion;
      if (near) cur.copy(H.goal); else cur.add(d.multiplyScalar(.35));
      v3LayoutApply(); v3LayoutShow();
      if (!near) v3LayoutStep();
    });
  }
  function v3LayoutDrop() {
    const H = v3Lay; if (!H || H.dropping) return; H.dropping = true; if (v3LayRaf) { cancelAnimationFrame(v3LayRaf); v3LayRaf = 0; }
    v3Stage.classList.remove('drag');
    const from = v3.off[H.k].clone(), to = H.goal.clone(), t0 = performance.now(), ms = reduceMotion ? 0 : 160;   // 손을 놓은 자리까지 마저 스르륵
    const f = now => {
      if (v3Lay !== H || !v3) return;
      const k = ms ? Math.min(1, (now - t0) / ms) : 1; v3.off[H.k].lerpVectors(from, to, 1 - (1 - k) ** 3); v3LayoutApply(); v3LayoutShow();
      if (k < 1) requestAnimationFrame(f); else { v3Lay = null; v3LayoutSave(); v3Parts(); }   // 다 오면 한 번만 제대로 다시 그림
    };
    requestAnimationFrame(f);
  }
  function v3Pan(dx, dy) {                                  // 화면 위의 점이 손가락을 따라오게 카메라를 옮김 (화면 px)
    const k = v3Goal.r / (v3Stage.clientHeight || 600) * .573, c = Math.cos(v3Goal.th), s = Math.sin(v3Goal.th);
    v3Goal.tx -= (dx * c + dy * s) * k; v3Goal.tz -= (dy * c - dx * s) * k;
  }
  function v3Home() { v3Fly(v3HomeNear(v3View.th), 700); }
  function v3ZoomBy(f) { v3Goal.r = clamp(v3Goal.r * f, 18, 280); v3Draw(); }

  /* 캔버스 도구 막대의 '3D'로 열고 '캔버스'로 닫음.
     열 때: 사진은 흐려지며 사라지고(CSS), 3D는 흐림이 걷히며 나타나면서 카메라가 사진처럼 위에서 내려다본 각도에서 비스듬한 각도로 기울어짐.
     닫을 때: 거꾸로 위에서 내려다본 각도로 돌아가며 흐려지고, 사진이 다시 또렷해짐 */
  function v3Fly(to, ms, done) {
    if (reduceMotion || !v3) { Object.assign(v3View, to); Object.assign(v3Goal, to); v3Tw = null; v3Draw(); if (done) done(); return; }
    v3Tw = { from: { ...v3View }, to, t0: performance.now(), ms, done }; v3Draw();
  }
  function v3Top() {                                        // 위에서 똑바로 내려다본 각도. 사진 속 브레드보드와 같은 자리·크기·방향으로 겹치게 맞춤
    const t = Math.tan(16 * Math.PI / 180), sr = v3Stage.getBoundingClientRect(), W = sr.width || 4, H = sr.height || 3, pr = cv.getBoundingClientRect();
    const cx = sr.left + W / 2, cy = sr.top + H / 2, view = (per, th, sx, sy) => {   // 화면의 (sx, sy)에 보드 가운데가 오는 카메라
      const dx = sx - cx, dy = sy - cy, c = Math.cos(th), si = Math.sin(th);
      return { tx: -per * (dx * c + dy * si), ty: 0, tz: -per * (dy * c - dx * si), th, ph: .015, r: per * H / (2 * t) };
    };
    if (pr.width > 40 && pr.height > 20 && cv.width) {
      const k = pr.width / cv.width, pts = cells.filter(c => PHYS[c.y] != null);
      if (pts.length >= 12) {                              // 인식한 구멍들로 닮음 변환(이동·크기·회전)을 맞춤: 화면 = 가운데 + 배율·회전 × (열-31, 9.4-줄 위치)
        const U = pts.map(c => [c.x - 31, 9.4 - PHYS[c.y]]), S2 = pts.map(c => [pr.left + c.px * k, pr.top + c.py * k]), n = pts.length;
        const mu = U.reduce((a, u) => [a[0] + u[0] / n, a[1] + u[1] / n], [0, 0]), ms = S2.reduce((a, q) => [a[0] + q[0] / n, a[1] + q[1] / n], [0, 0]);
        let A = 0, B = 0, D = 0;
        U.forEach((u, i) => { const ux = u[0] - mu[0], uy = u[1] - mu[1], qx = S2[i][0] - ms[0], qy = S2[i][1] - ms[1]; A += ux * qx + uy * qy; B += ux * qy - uy * qx; D += ux * ux + uy * uy; });
        const a = A / D, b = B / D, sc = Math.hypot(a, b);
        if (sc > 1e-3) return view(1 / sc, Math.atan2(b, a), ms[0] - (a * mu[0] - b * mu[1]), ms[1] - (b * mu[0] + a * mu[1]));
      }
      return view(66 / (pr.width * .97), 0, pr.left + pr.width / 2, pr.top + pr.height / 2);   // 구멍을 못 찾았으면 사진 전체에 맞춤
    }
    return { tx: 0, ty: 0, tz: 0, th: 0, ph: .015, r: Math.max(37 / (t * W / H), 13.5 / t) };
  }
  const v3HomeNear = th => {                                // 덜 도는 쪽으로. 오른쪽 보관함에 가리지 않게 보이는 곳 가운데로
    const o = { ...V3_HOME, th: V3_HOME.th + 2 * Math.PI * Math.round((th - V3_HOME.th) / (2 * Math.PI)) };
    const px = v3Bin.classList.contains('closed') ? 0 : (v3Bin.offsetWidth || 0) / 2, k = o.r / (v3Stage.clientHeight || 600) * .573;
    o.tx += px * Math.cos(o.th) * k; o.tz -= px * Math.sin(o.th) * k; return o;
  };   // 덜 도는 쪽으로
  async function v3Ready() {                                // Three.js 를 불러오고 장면을 만듦. 못 불러오면 false
    if (!v3T) {
      v3Stage.classList.add('in'); v3Say('3D 불러오는 중…');
      try { await v3Three(); } catch { v3Say('3D 불러오기 실패 · 인터넷 확인 후 다시 누르기'); return false; }
      v3Say(''); v3Stage.classList.remove('in');
    }
    if (!v3) v3Setup();
    v3Size(); v3Build(); return true;
  }
  function v3Open() {
    const id = ++v3Seq; v3Stage.hidden = false; v3Stage.classList.remove('in');
    v3Ready().then(ok => {
      if (id !== v3Seq || !ok) return;
      if (v3.bb) { v3LayoutLoad(); v3Parts(); }             // 프로젝트마다 옮겨 둔 보드 자리
      const top = v3Top(); Object.assign(v3View, top); Object.assign(v3Goal, top); v3Tw = null; v3Draw();
      requestAnimationFrame(() => {                       // 사진 자리에 위에서 본 3D가 겹쳐 나타남(흐림이 걷힘). 캔버스와 같은 구도 그대로 시작 — 기울여 보려면 끌거나 처음 각도(0)
        if (id !== v3Seq) return; v3Stage.classList.add('in');
        const same = JSON.stringify(v3Goal);                 // 겹쳐 나타난 뒤 0.7초 동안 왼쪽 아두이노까지 보이게 물러남 (그사이 화면을 만졌으면 그대로 둠)
        setTimeout(() => { if (id === v3Seq && !v3Hold && !v3Lay && !v3Tw && JSON.stringify(v3Goal) === same) v3Fly(v3TopView(), 700); }, 650);
      });
    });
  }
  function v3Close(now) {
    const id = ++v3Seq, hide = () => { if (id === v3Seq) { v3Stage.hidden = true; v3Say(''); } }; v3Select(null); v3WireStop(); v3HelpOpen(false); v3CodeOpen(false); if (v3Layout) v3LayoutSet(false);
    v3Stage.classList.remove('in'); v3Bin.classList.remove('toggled');   // 다음에 열 때도 처음처럼 조금 늦게 스르륵
    if (now || reduceMotion || !v3 || v3Stage.hidden) { v3Tw = null; hide(); return; }
    v3Fly(v3Top(), 650, hide); setTimeout(hide, 900);      // 다른 탭으로 가 화면이 멈춰도 닫히게
  }
  if (location.search === '?bench') window.Ohmic3D = { view: o => { Object.assign(v3Goal, o); Object.assign(v3View, o); v3Draw(); }, get: () => ({ ...v3View }) };   // 시험용(?bench): 카메라를 원하는 자리로
  function v3Changed() { if (v3 && !v3Stage.hidden) v3Build(); }
});
