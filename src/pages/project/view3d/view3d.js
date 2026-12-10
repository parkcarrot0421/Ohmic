part(() => {
  /* ---------- 3D 보기 (테스트): 지금 사진의 인식 결과(구멍·점퍼선·저항·LED)를 3D로 다시 그림 ----------
     길이 단위 = 구멍 간격(2.54mm). 보드 윗면이 y=0, 가로 x = 열 - 31, 앞뒤 z = 9.4 - PHYS[줄] (하단 전원이 앞쪽).
     Three.js 는 3D 탭을 처음 열 때 인터넷에서 한 번 불러옴 (file:// 로 열어도 되게 모듈을 동적으로 import). */
  const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';
  const v3Stage = $('v3dStage'), v3Msg = $('v3dMsg'), v3Note = $('v3dNote');
  const V3_HOME = { tx: -9, ty: -1, tz: 0, th: .38, ph: .92, r: 105 };   // 처음 각도: 브레드보드와 왼쪽 보드가 함께 보이게
  let v3T = null, v3Load = null, v3 = null;               // v3 = { renderer, scene, camera, group }
  const v3View = { ...V3_HOME }, v3Goal = { ...V3_HOME };
  let v3Raf = 0, v3Tw = null, v3Seq = 0, v3Touch = 0;               // v3Tw: 정해진 시간 동안 카메라를 옮기는 움직임 (캔버스 ↔ 3D 전환)

  function v3Say(text) { v3Msg.textContent = text; v3Msg.hidden = !text; }
  function v3Three() {
    if (!v3Load) v3Load = import(THREE_URL).then(m => (v3T = m)).catch(e => { v3Load = null; throw e; });
    return v3Load;
  }

  function v3Setup() {
    const T = v3T;
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.outputColorSpace = T.SRGBColorSpace;
    v3Stage.prepend(renderer.domElement);
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(32, 1, 1, 1000);
    scene.add(new T.HemisphereLight(0xffffff, 0x8a8f8c, 1.6));
    const sun = new T.DirectionalLight(0xffffff, 2.2);
    sun.position.set(-30, 80, 45); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.radius = 4;
    Object.assign(sun.shadow.camera, { left: -80, right: 50, top: 40, bottom: -40, near: 10, far: 200 });
    scene.add(sun);
    const floor = new T.Mesh(new T.PlaneGeometry(400, 400), new T.ShadowMaterial({ opacity: .12 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -3.41; floor.receiveShadow = true; scene.add(floor);
    const group = new T.Group(); scene.add(group);
    v3 = { renderer, scene, camera, group };
    new ResizeObserver(() => v3Size()).observe(v3Stage);
    v3Controls();
  }
  function v3Size() {
    if (!v3) return;
    const w = v3Stage.clientWidth, h = v3Stage.clientHeight; if (!w || !h) return;
    v3.renderer.setSize(w, h, false); v3.camera.aspect = w / h; v3.camera.updateProjectionMatrix(); v3Draw();
  }

  /* ---------- 장면 만들기 ---------- */
  const v3Pos = (x, y, up = 0) => new v3T.Vector3(x - 31, up, 9.4 - PHYS[y]);
  function v3Clear() {
    const g = v3.group;
    g.traverse(o => { if (o.geometry) o.geometry.dispose(); const ms = [].concat(o.material || []); ms.forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); });
    g.clear();
  }
  function v3Build() {
    const T = v3T, g = v3.group; v3Clear();
    const mat = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .55, metalness: 0, ...o });
    const add = (geo, m, at, shadow = true) => { const o = new T.Mesh(geo, m); if (at) o.position.copy(at); o.castShadow = shadow; o.receiveShadow = true; g.add(o); return o; };

    /* 브레드보드: 가운데 홈으로 나뉜 두 몸체 + 윗면 인쇄(구멍·글자·빨강/파랑 줄은 그림 한 장씩). 회로에 쓰인 구멍만 색 표시 */
    const byKey = new Map(cells.map(c => [c.x + ',' + c.y, c]));
    v3Breadboard(mat, add);
    const marks = cells.filter(c => c.net || c.gnd || c.sig || c.out);
    if (marks.length) {
      const holeM = new T.InstancedMesh(new T.BoxGeometry(.5, .05, .5), mat(0xffffff, { roughness: .6 }), marks.length);
      const m4 = new T.Matrix4(), col = new T.Color();
      marks.forEach((c, i) => { m4.setPosition(v3Pos(c.x, c.y, .03)); holeM.setMatrixAt(i, m4); holeM.setColorAt(i, col.set(c.net ? ROLE_COLOR['5V'] : c.gnd ? ROLE_COLOR.GND : c.sig ? roleColor(c.sig) : '#b266ff')); });
      g.add(holeM);
    }

    const pinAt = v3Board(mat, add);                                    // 왼쪽 마이크로컨트롤러 보드. 핀 이름 → 소켓 윗면 위치

    /* 점퍼선 (수-수 듀폰선): 검은 플라스틱 머리 + 구멍에 꽂힌 은색 핀 + 윤이 나는 둥근 피복선이 머리 위로 곧게 나와 부드럽게 휘어짐 */
    const PALETTE = ['#f2c12e', '#1f9d55', '#f07a1a', '#ececec', '#7b4fd6', '#1e88e5', '#8d5a2b', '#9aa0a6'];
    let pi = 0;
    const plastic = mat(0x18191a, { roughness: .45 }), pinM = mat(0xd6dadc, { metalness: .9, roughness: .22 });
    const cable = color => new T.MeshPhysicalMaterial({ color, roughness: .38, clearcoat: .6, clearcoatRoughness: .3 });
    const plugHead = at => {                                          // 꽂힌 자리 at(보드 윗면) 기준. 돌려주는 값 = 피복선이 나오는 곳
      add(new T.CylinderGeometry(.1, .1, 1.1, 10), pinM, at.clone().add(new T.Vector3(0, .15, 0)));
      add(new T.BoxGeometry(.64, 2.3, .64), plastic, at.clone().add(new T.Vector3(0, 1.85, 0)));
      add(new T.BoxGeometry(.5, .35, .5), plastic, at.clone().add(new T.Vector3(0, 3.15, 0)));   // 위쪽이 살짝 좁아지는 머리 끝
      return at.clone().add(new T.Vector3(0, 3.3, 0));
    };
    const tube = (A, B, color, lift) => {
      const d = A.distanceTo(B), h = Math.max(A.y, B.y) + (lift != null ? lift : 1.2 + d * .32);
      const curve = new T.CubicBezierCurve3(A, A.clone().setY(h), B.clone().setY(h), B);
      add(new T.TubeGeometry(curve, 96, .17, 14, false), cable(color));
    };
    const jumper = (a, b, color) => tube(plugHead(a), plugHead(b), color);
    const netColor = cs => { const c = cs.find(c => c && (c.net || c.gnd)); return c ? (c.net ? ROLE_COLOR['5V'] : '#2b2b2b') : PALETTE[pi++ % PALETTE.length]; };
    let nIn = 0;
    for (const wv of wires) if (wv.kind === 'internal' && wv.plugs.length > 1) {
      const color = netColor(wv.plugs);
      for (let i = 1; i < wv.plugs.length; i++) jumper(v3Pos(wv.plugs[i - 1].x, wv.plugs[i - 1].y), v3Pos(wv.plugs[i].x, wv.plugs[i].y), color);
      nIn++;
    }
    for (const m of manual) {                                           // 직접 이은 점퍼선
      const [a, b] = m.map(k => k.split(',').map(Number)); if (!a || !b || PHYS[a[1]] == null || PHYS[b[1]] == null) continue;
      jumper(v3Pos(a[0], a[1]), v3Pos(b[0], b[1]), netColor([byKey.get(m[0]), byKey.get(m[1])]));
    }
    const ext = wires.filter(wv => wv.kind === 'external').sort((p, q) => PHYS[q.plug.y] - PHYS[p.plug.y] || p.plug.x - q.plug.x);
    let loose = 0; const nLoose = ext.filter(wv => !(wv.role && pinAt[wv.role])).length;
    const wireColor = r => r === '5V' ? ROLE_COLOR['5V'] : r === 'GND' ? '#1d1d1f' : r === '3V3' ? ROLE_COLOR['3V3'] : roleColor(r);
    ext.forEach(wv => {                                                 // 바깥 점퍼선: 고른 핀의 소켓에 꽂음. 아직 핀을 안 골랐으면 보드 옆에 늘어뜨림
      const a = v3Pos(wv.plug.x, wv.plug.y), pin = wv.role && pinAt[wv.role];
      const end = pin ? pin.clone().setY(pin.y - .9) : new T.Vector3(-36, 1.6, ((loose++) - (nLoose - 1) / 2) * 4.5);   // 소켓에는 핀이 깊이 들어감
      const color = wv.role ? wireColor(wv.role) : netColor([wv.plug]);
      const A = plugHead(a), B = plugHead(end);
      tube(A, B, color, 2.2 + A.distanceTo(B) * .14);
      v3Label(pin ? wv.role : '핀?', end.clone().add(new T.Vector3(0, 5.6, 0)), pin ? color : '#9aa19d');
    });

    /* 저항 */
    const legs = resistor && resistor.legs;
    if (legs && legs[0] && legs[1]) {
      const a = v3Pos(legs[0].x, legs[0].y), b = v3Pos(legs[1].x, legs[1].y), H = 1.3;
      const wire = new T.CurvePath(); [[a, a.clone().setY(H)], [a.clone().setY(H), b.clone().setY(H)], [b.clone().setY(H), b]].forEach(([p, q]) => wire.add(new T.LineCurve3(p, q)));
      add(new T.TubeGeometry(wire, 64, .07, 6, false), mat(0xb9bdbf, { metalness: .7, roughness: .35 }));
      const mid = a.clone().add(b).multiplyScalar(.5).setY(H), len = Math.max(1.2, Math.min(3.2, a.distanceTo(b) - 1));
      const body = new T.Group(); body.position.copy(mid);
      body.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).setY(0).normalize());
      const part = (geo, m, y = 0) => { const o = new T.Mesh(geo, m); o.position.y = y; o.castShadow = true; body.add(o); };
      part(new T.CylinderGeometry(.45, .45, len, 20), mat(0xe6cfa2, { roughness: .6 }));
      ['#8b4a1c', '#1c1c1c', '#d23a2a', '#c9a227'].forEach((c, i) => part(new T.CylinderGeometry(.47, .47, .22, 20), mat(c), (i < 3 ? -.32 + i * .28 : .38) * len));
      g.add(body);
    }

    /* LED (5mm): 두 다리(긴 다리는 한 번 꺾임) → 테두리 → 투명한 몸통과 둥근 머리, 안에 금속 받침 두 개. 회로가 GND까지 이어지면 빛나며 주변을 물들임 */
    if (led && led.legs[0] && led.legs[1]) {
      const a = v3Pos(led.legs[0].x, led.legs[0].y), b = v3Pos(led.legs[1].x, led.legs[1].y), mid = a.clone().add(b).multiplyScalar(.5);
      const on = !!(led.closed || (resistor && resistor.closed && led.to)), hue = v3LedColor(T);
      const dir = b.clone().sub(a).setY(0); if (dir.lengthSq() < 1e-6) dir.set(1, 0, 0); dir.normalize();
      const BASE = 2.3, legM = mat(0xc9cdd0, { metalness: .85, roughness: .25 });
      [a, b].forEach((p, i) => {
        const top = mid.clone().addScaledVector(dir, (i ? .5 : -.5)).setY(BASE), pts = [p, p.clone().setY(.7)];
        if (i === 0) pts.push(p.clone().lerp(top, .35).setY(1.25), p.clone().lerp(top, .45).setY(1.45));   // 긴 다리(+)의 꺾인 곳
        pts.push(top.clone().setY(BASE - .45), top);
        add(new T.TubeGeometry(new T.CatmullRomCurve3(pts, false, 'centripetal'), 40, .055, 8, false), legM);
      });
      const lens = new T.MeshPhysicalMaterial({ color: hue, transparent: true, opacity: on ? .92 : .72, roughness: .08, clearcoat: 1, clearcoatRoughness: .05, emissive: hue.clone(), emissiveIntensity: on ? 1.8 : .05 });
      const rim = add(new T.CylinderGeometry(1.12, 1.12, .32, 40), lens, mid.clone().setY(BASE + .16));
      add(new T.CylinderGeometry(.98, .98, 2.2, 40, 1, true), lens, mid.clone().setY(BASE + .32 + 1.1));
      add(new T.SphereGeometry(.98, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), lens, mid.clone().setY(BASE + .32 + 2.2));
      const inner = mat(0x9da3a6, { metalness: .8, roughness: .3 });                    // 안쪽 금속 받침 (큰 것·작은 것)
      add(new T.BoxGeometry(.5, .9, .14), inner, mid.clone().addScaledVector(dir, -.22).setY(BASE + .8)).lookAt(mid.clone().addScaledVector(dir, 5).setY(BASE + .8));
      add(new T.BoxGeometry(.22, .7, .12), inner, mid.clone().addScaledVector(dir, .3).setY(BASE + .7));
      rim.castShadow = true;
      if (on) {
        const glow = new T.PointLight(hue, 55, 22, 2); glow.position.copy(mid).setY(BASE + 3.4); g.add(glow);
        const halo = new T.Sprite(new T.SpriteMaterial({ map: v3Halo(), color: hue, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: .85 }));
        halo.position.copy(mid).setY(BASE + 2.4); halo.scale.set(7, 7, 1); g.add(halo);
      }
    } else if (led && led.body) {
      const near = cells.slice().sort((p, q) => Math.hypot(p.px - led.body[0], p.py - led.body[1]) - Math.hypot(q.px - led.body[0], q.py - led.body[1]))[0];
      if (near) add(new T.SphereGeometry(.9, 20, 12), mat(0xff3b30, { transparent: true, opacity: .55 }), v3Pos(near.x, near.y, 1.4));   // 다리를 못 찾은 LED: 흐리게
    }

    const bits = [`구멍 ${cells.length}`, `점퍼선 ${nIn + ext.length + manual.length}`];
    if (resistor) bits.push('저항'); if (led) bits.push(led.closed ? 'LED 켜짐' : 'LED');
    v3Note.textContent = cells.length ? bits.join(' · ') : '사진을 인식하면 점퍼선과 부품이 나타나요';
    v3Draw();
  }
  /* 브레드보드 830핀: 가운데 홈(실제로 파인 골)으로 나뉜 두 몸체, 둥근 모서리, 끝의 끼움 돌기.
     윗면 인쇄 = 액자 같은 테두리가 있는 네모 구멍, 전원줄의 빨강/파랑 줄과 + − 표시, a–j 줄 글자, 5칸마다 열 번호, 전원줄과 단자 사이 이음매 */
  function v3Breadboard(mat, add) {
    const T = v3T, body = mat(0xf3f2ec, { roughness: .62 }), BEV = .2;
    const rounded = (w, d, r) => { const sh = new T.Shape(), x = w / 2, y = d / 2;
      sh.moveTo(-x + r, -y); sh.lineTo(x - r, -y); sh.quadraticCurveTo(x, -y, x, -y + r); sh.lineTo(x, y - r); sh.quadraticCurveTo(x, y, x - r, y);
      sh.lineTo(-x + r, y); sh.quadraticCurveTo(-x, y, -x, y - r); sh.lineTo(-x, -y + r); sh.quadraticCurveTo(-x, -y, -x + r, -y); return sh; };
    const slab = (w, d, h, zc) => {                        // 위가 y=0, 아래로 h 만큼, 모서리를 살짝 깎은 판
      const geo = new T.ExtrudeGeometry(rounded(w - 2 * BEV, d - 2 * BEV, .5), { depth: h - 2 * BEV, bevelEnabled: true, bevelThickness: BEV, bevelSize: BEV, bevelSegments: 3, curveSegments: 6 });
      geo.rotateX(Math.PI / 2); geo.translate(0, -BEV, zc); return add(geo, body);
    };
    const HALF = [[.62, 11.3], [-11.3, -.62]];             // 두 몸체의 앞뒤 범위 (가운데 홈 너비 1.24칸)
    HALF.forEach(([z0, z1]) => slab(66, z1 - z0, 3.4, (z0 + z1) / 2));
    add(new T.BoxGeometry(65.2, 2.2, 1.6), mat(0xe2e1d9, { roughness: .8 }), new T.Vector3(0, -2.3, 0));   // 홈 바닥
    for (const z of [-3.6, 3.6]) add(new T.BoxGeometry(.55, 2.4, 1.5), body, new T.Vector3(33.2, -1.7, z));   // 오른쪽 끝 끼움 돌기
    for (const z of [-3.6, 3.6]) add(new T.BoxGeometry(.06, 2.4, 1.5), mat(0xc9c8c0), new T.Vector3(-33.02, -1.7, z), false);   // 왼쪽 끝 홈 자리

    const spots = []; for (let y = 0; y < NROWS; y++) { const r = rowRange(y); for (let x = r.x0; x <= r.x1; x++) if (groupOf(x, y)) spots.push([x - 31, 9.4 - PHYS[y], y]); }
    const LET = 'abcdefghij';
    HALF.forEach(([z0, z1]) => {
      const PX = 32, X0 = -32.8, W = 65.6, D = z1 - z0 - .4, Z0 = z0 + .2, cvs = document.createElement('canvas'); cvs.width = Math.round(W * PX); cvs.height = Math.round(D * PX);
      const c = cvs.getContext('2d'), X = v => (v - X0) * PX, Y = v => (v - Z0) * PX, inside = z => z > Z0 && z < Z0 + D;
      c.fillStyle = '#f4f3ee'; c.fillRect(0, 0, cvs.width, cvs.height);
      const line = (z, color, w = .13, x0 = -29.6, x1 = 29.6) => { if (!inside(z)) return; c.fillStyle = color; c.fillRect(X(x0), Y(z) - w * PX / 2, (x1 - x0) * PX, w * PX); };
      const text = (t, x, z, size, color, weight = 600) => { if (!inside(z)) return; c.fillStyle = color; c.font = `${weight} ${size * PX}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, X(x), Y(z)); };
      for (const s of [-1, 1]) line(s * 6.95, '#dedcd2', .07, -32.6, 32.6);          // 전원줄 띠와 단자 사이 이음매
      for (const s of [-1, 1]) {                           // 전원줄: 위쪽 선은 빨강(+), 아래쪽 선은 파랑(−)
        const zr = s < 0 ? -10.25 : 7.55, zb = s < 0 ? -7.55 : 10.25;
        line(zr, '#e0453a'); line(zb, '#2f6fd6');
        for (const x of [-31.4, 31.4]) { text('+', x, zr, .9, '#e0453a', 700); text('−', x, zb, .9, '#2f6fd6', 700); }
      }
      for (let y = 2; y <= 11; y++) { const z = 9.4 - PHYS[y]; for (const x of [-32.2, 32.2]) text(LET[y - 2], x, z, .6, '#8b8e8a'); }   // a(앞)…j(뒤)
      for (let n = 1; n <= 63; n++) if (n === 1 || n % 5 === 0) for (const z of [-6.3, 6.3]) text(String(n), n - 1 - 31, z, .55, '#8b8e8a', 500);
      for (const [x, z] of spots) if (inside(z)) {         // 구멍: 연한 테두리 + 어두운 네모 + 안쪽 그림자
        c.fillStyle = '#e1e0d8'; c.fillRect(X(x - .36), Y(z - .36), .72 * PX, .72 * PX);
        c.fillStyle = '#2b2d2c'; c.fillRect(X(x - .23), Y(z - .23), .46 * PX, .46 * PX);
        c.fillStyle = '#111312'; c.fillRect(X(x - .23), Y(z - .23), .46 * PX, .12 * PX);
      }
      const tex = new T.CanvasTexture(cvs); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
      const top = new T.Mesh(new T.PlaneGeometry(W, D), new T.MeshStandardMaterial({ map: tex, roughness: .62 }));
      top.rotation.x = -Math.PI / 2; top.position.set(X0 + W / 2, .004, Z0 + D / 2); top.receiveShadow = true; v3.group.add(top);
    });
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
    const T = v3T, BX = -49, TOP = -2.75;
    const W = (u, v, y = TOP) => new T.Vector3(BX + 10.5 - v, y, -13.5 + u);
    const box = (u, v, du, dv, h, m, y = TOP) => add(new T.BoxGeometry(dv, h, du), m, W(u, v, y + h / 2));
    const black = mat(0x1d2021, { roughness: .6 }), metal = mat(0xc9ced1, { metalness: .85, roughness: .28 }), gold = mat(0xd9b45a, { metalness: .9, roughness: .3 });

    /* 기판 + 실크 인쇄(글자·배선 무늬는 그림 한 장) */
    add(new T.BoxGeometry(21, .65, 27), mat(0x0e8c86, { roughness: .5 }), new T.Vector3(BX, TOP - .325, 0));
    const top = new T.Mesh(new T.PlaneGeometry(21, 27), new T.MeshStandardMaterial({ map: v3Silk(), roughness: .5 }));
    top.rotation.x = -Math.PI / 2; top.position.set(BX, TOP + .003, 0); top.receiveShadow = true; v3.group.add(top);

    /* 큰 부품 */
    box(2.1, 5.2, 5.8, 4.6, 4.3, metal);                                // USB-B
    box(2.3, 16.8, 5.8, 3.6, 4.3, black);                               // 전원 잭
    add(new T.CylinderGeometry(.55, .55, .3, 20), mat(0x111111), W(-.55, 16.8, TOP + 2.4)).rotation.x = Math.PI / 2;
    box(6.3, 2.6, 2, 2, .9, metal);                                     // 리셋 버튼
    add(new T.CylinderGeometry(.6, .6, .55, 20), mat(0xc8322b, { roughness: .4 }), W(6.3, 2.6, TOP + 1.15));
    box(8.6, 6.2, 2.2, 2.2, .35, black);                                // USB 쪽 작은 칩
    box(10.6, 10, 4.2, 1.8, .9, metal);                                 // 크리스털
    box(18.5, 15.5, 14.2, 3.4, .5, black);                              // 칩 소켓
    box(18.5, 15.5, 13.6, 2.9, .85, mat(0x232628, { roughness: .35 }), TOP + .5);   // 긴 칩(28다리)
    for (let i = 0; i < 14; i++) for (const s of [-1, 1]) box(12 + i, 15.5 + s * 1.62, .26, .3, .7, metal, TOP + .25);
    for (const [u, v] of [[7.2, 15.2], [7.2, 17.6]]) {                  // 전해 콘덴서 둘
      add(new T.CylinderGeometry(.66, .66, 1.9, 24), mat(0x24282c, { roughness: .4 }), W(u, v, TOP + .95));
      add(new T.CylinderGeometry(.6, .6, .04, 24), metal, W(u, v, TOP + 1.92));
    }
    box(9.8, 18.4, 1.2, 1.7, .8, black);                                // 전압 조정기
    box(25.3, 10, 2, 3, .9, black);                                     // ICSP 핀 2×3
    for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) box(24.8 + i, 9 + j, .22, .22, 2.6, gold, TOP + .9);
    [['#ffcf33', 9.2, 3.6], ['#ffcf33', 11, 3.6], ['#ffcf33', 11, 4.5], ['#3ce26b', 23.8, 6.4]].forEach(([c, u, v]) => box(u, v, .6, .4, .3, mat(c, { roughness: .3 })));   // L · TX · RX · ON 불빛
    [[12.6, 6], [13.6, 6], [14.6, 7.4], [8.8, 12.6], [20.4, 9.4], [21.4, 9.4], [6.6, 11.2], [13.4, 12.4]].forEach(([u, v], i) => box(u, v, .8, .45, .3, mat(i % 2 ? 0x2a2a2a : 0xcdb38a)));   // 작은 저항·콘덴서

    /* 핀 소켓: 검은 줄 + 위쪽 구멍. 핀 이름마다 꽂을 위치를 돌려줌 */
    const pins = {};
    for (const hd of V3_HEAD) hd.names.forEach((names, k) => {
      const n = names.length, u0 = hd.u0[k];
      box(u0 + (n - 1) / 2, hd.v, n, 1, 3.3, black);
      names.forEach((name, i) => {
        box(u0 + i, hd.v, .42, .42, .02, mat(0x050505, { roughness: 1 }), TOP + 3.3);
        if (!pins[name]) pins[name] = W(u0 + i, hd.v, TOP + 3.3);       // GND는 브레드보드 쪽 소켓 것을 먼저 씀
      });
    });
    return pins;
  }
  function v3Silk() {                                       // 기판 윗면 그림: 배선 무늬, 고정 구멍, 핀 이름, 구역 이름
    const S = 40, cv2 = document.createElement('canvas'); cv2.width = 21 * S; cv2.height = 27 * S;
    const c = cv2.getContext('2d'), X = v => (21 - v) * S, Y = u => u * S;
    c.fillStyle = '#0e8c86'; c.fillRect(0, 0, cv2.width, cv2.height);
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    c.strokeStyle = 'rgba(120,230,220,.22)'; c.lineWidth = 3; c.lineCap = 'round';
    for (let i = 0; i < 46; i++) {                          // 배선 무늬: 가로·세로·45도로 꺾이는 선
      let x = rnd() * cv2.width, y = rnd() * cv2.height; c.beginPath(); c.moveTo(x, y);
      for (let k = 0; k < 3; k++) { const d = 40 + rnd() * 160, dir = (rnd() * 8) | 0, a = dir * Math.PI / 4; x += Math.cos(a) * d; y += Math.sin(a) * d; c.lineTo(x, y); }
      c.stroke();
    }
    for (const [u, v] of [[1.4, 1.6], [1.4, 19.6], [26.2, 4.4], [25.4, 19.4]]) {   // 고정 구멍
      c.fillStyle = '#e9ecea'; c.beginPath(); c.arc(X(v), Y(u), .95 * S, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#20302d'; c.beginPath(); c.arc(X(v), Y(u), .6 * S, 0, Math.PI * 2); c.fill();
    }
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2.5; c.strokeRect(X(17.5), Y(11.1), 4 * S, 14.8 * S);   // 칩 자리 테두리
    c.fillStyle = '#fff'; c.textBaseline = 'middle';
    const say = (t, u, v, size, rot = -Math.PI / 2, align = 'center') => { c.save(); c.translate(X(v), Y(u)); c.rotate(rot); c.font = `700 ${size}px system-ui, sans-serif`; c.textAlign = align; c.fillText(t, 0, 0); c.restore(); };
    const PWM = new Set(['D3', 'D5', 'D6', 'D9', 'D10', 'D11']);
    for (const hd of V3_HEAD) hd.names.forEach((names, k) => names.forEach((name, i) => {
      const t = name === 'NC' ? '' : /^D\d/.test(name) ? (PWM.has(name) ? '~' : '') + name.slice(1) : name;
      say(t, hd.u0[k] + i, hd.v + (hd.v < 10 ? 1.5 : -1.5), 15, -Math.PI / 2, hd.v < 10 ? 'right' : 'left');
    }));
    say('DIGITAL (PWM ~)', 17.5, 4.4, 22); say('POWER', 13.4, 16.6, 20); say('ANALOG IN', 21.4, 16.6, 20);
    say('RESET', 6.3, 4.4, 14, 0); say('ICSP', 25.3, 12.4, 14, 0);
    say('L', 9.2, 2.6, 14, 0); say('TX', 11, 2.6, 13, 0); say('RX', 11.9, 2.6, 13, 0); say('ON', 23.8, 7.6, 14, 0);
    say('Ohmic', 21, 6.2, 30, -Math.PI / 2);
    const tex = new v3T.CanvasTexture(cv2); tex.colorSpace = v3T.SRGBColorSpace; tex.anisotropy = 8;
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
  function v3Label(text, at, color) {
    const T = v3T, cv = document.createElement('canvas'); cv.width = 192; cv.height = 80;
    const c = cv.getContext('2d');
    c.fillStyle = 'rgba(20,24,22,.82)'; c.beginPath(); c.roundRect(4, 8, 184, 64, 18); c.fill();
    c.fillStyle = color; c.beginPath(); c.arc(34, 40, 11, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff'; c.font = '600 34px system-ui, sans-serif'; c.textBaseline = 'middle'; c.fillText(text, 56, 42);
    const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
    const s = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false })); s.position.copy(at); s.scale.set(4.4, 1.85, 1); s.renderOrder = 2;
    v3.group.add(s);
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
      v3Apply(); v3.renderer.render(v3.scene, v3.camera);
      if (moving && !v3Stage.hidden) v3Raf = requestAnimationFrame(step);
    });
  }
  function v3Controls() {
    let drag = null;
    v3Stage.addEventListener('pointerdown', e => {
      if (e.button !== 0 && e.button !== 2) return;
      v3Tw = null; v3Touch = performance.now();
      drag = { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey }; v3Stage.setPointerCapture(e.pointerId); v3Stage.classList.add('drag');
    });
    v3Stage.addEventListener('pointermove', e => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
      if (drag.pan) v3Pan(dx, dy);
      else {
        v3Goal.th -= dx * .006; v3Goal.ph = clamp(v3Goal.ph - dy * .006, .12, 1.5);
      }
      v3Draw();
    });
    const end = () => { drag = null; v3Stage.classList.remove('drag'); };
    v3Stage.addEventListener('pointerup', end); v3Stage.addEventListener('pointercancel', end);
    v3Stage.addEventListener('contextmenu', e => e.preventDefault());
    /* 트랙패드: 두 손가락으로 끌면 화면 이동, 두 손가락을 모으면 확대 · 벌리면 축소 (사용자가 정한 방향).
       브라우저는 핀치를 Ctrl+휠로 보냄(크롬·파이어폭스), 사파리는 gesture 이벤트. 마우스 휠은 이동, Ctrl/⌘+휠은 확대·축소 */
    const zoomBy = f => { v3Goal.r = clamp(v3Goal.r * f, 18, 280); v3Draw(); };
    v3Stage.addEventListener('wheel', e => {
      e.preventDefault(); v3Tw = null; v3Touch = performance.now();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? v3Stage.clientHeight : 1, dx = e.deltaX * unit, dy = e.deltaY * unit;
      if (e.ctrlKey || e.metaKey) zoomBy(Math.exp(-dy * .01));   // 모으기(deltaY>0) → 가까이
      else { v3Pan(-dx, -dy); v3Draw(); }
    }, { passive: false });
    let g0 = 1;
    v3Stage.addEventListener('gesturestart', e => { e.preventDefault(); v3Tw = null; g0 = e.scale || 1; });
    v3Stage.addEventListener('gesturechange', e => { e.preventDefault(); const sc = e.scale || 1; zoomBy(sc / g0); g0 = sc; });   // 벌리면(scale↑) 멀리, 모으면 가까이
    v3Stage.addEventListener('gestureend', e => e.preventDefault());
    v3Stage.addEventListener('dblclick', v3Home);
    ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'wheel', 'gesturestart', 'gesturechange', 'gestureend', 'click', 'dblclick', 'contextmenu'].forEach(t => v3Stage.addEventListener(t, e => e.stopPropagation()));   // 뒤의 2D 캔버스가 같이 움직이지 않게
  }
  function v3Pan(dx, dy) {                                  // 화면 위의 점이 손가락을 따라오게 카메라를 옮김 (화면 px)
    const k = v3Goal.r / (v3Stage.clientHeight || 600) * .573, c = Math.cos(v3Goal.th), s = Math.sin(v3Goal.th);
    v3Goal.tx -= (dx * c + dy * s) * k; v3Goal.tz -= (dy * c - dx * s) * k;
  }
  function v3Home() { v3Fly(v3HomeNear(v3View.th), 700); }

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
  const v3HomeNear = th => ({ ...V3_HOME, th: V3_HOME.th + 2 * Math.PI * Math.round((th - V3_HOME.th) / (2 * Math.PI)) });   // 덜 도는 쪽으로
  async function v3Ready() {                                // Three.js 를 불러오고 장면을 만듦. 못 불러오면 false
    if (!v3T) {
      v3Stage.classList.add('in'); v3Say('3D 도구를 불러오는 중이에요…');
      try { await v3Three(); } catch { v3Say('3D 도구를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.'); return false; }
      v3Say(''); v3Stage.classList.remove('in');
    }
    if (!v3) v3Setup();
    v3Size(); v3Build(); return true;
  }
  function v3Open() {
    const id = ++v3Seq; v3Stage.hidden = false; v3Stage.classList.remove('in');
    v3Ready().then(ok => {
      if (id !== v3Seq || !ok) return;
      const top = v3Top(); Object.assign(v3View, top); Object.assign(v3Goal, top); v3Tw = null; v3Draw();
      requestAnimationFrame(() => {                       // 먼저 사진 자리에 위에서 본 3D가 겹쳐 나타나고(흐림이 걷힘), 잠깐 머문 뒤 화면이 부드럽게 따라가며 기울어짐
        if (id !== v3Seq) return; v3Stage.classList.add('in'); const t0 = performance.now();
        setTimeout(() => { if (id === v3Seq && !v3Tw && v3Touch < t0) v3Fly(v3HomeNear(top.th), 1400); }, reduceMotion ? 0 : 750);
      });
    });
  }
  function v3Close(now) {
    const id = ++v3Seq, hide = () => { if (id === v3Seq) { v3Stage.hidden = true; v3Say(''); } };
    v3Stage.classList.remove('in');
    if (now || reduceMotion || !v3 || v3Stage.hidden) { v3Tw = null; hide(); return; }
    v3Fly(v3Top(), 650, hide); setTimeout(hide, 900);      // 다른 탭으로 가 화면이 멈춰도 닫히게
  }
  function v3Changed() { if (v3 && !v3Stage.hidden) v3Build(); }
});
