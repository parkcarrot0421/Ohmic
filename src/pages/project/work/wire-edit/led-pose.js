part(() => {
  /* ---------- 편집: LED 그리기 ----------
     렌즈는 사진에서 오린 그림, 다리는 새로 그림. 사진은 위에서 비스듬히 찍혀 세워진 물건이 사진 가운데에서 멀어질수록 바깥으로 더 기울어 보임 →
     옮긴 만큼 렌즈가 다리 위에서 더 기울고(LED_LEAN), 기운 쪽으로 조금 길쭉해짐.
     R로 돌려도 렌즈는 둥글어서 모습이 그대로이고, 다리의 방향만 바뀜 */
  const LED_LEAN = .045;
  function ledPose(L, A, B, p) {                    // A, B: 두 다리가 꽂힌 자리(사진 좌표)
    const [a0, b0] = L.legs, base0 = [(a0[0] + b0[0]) / 2, (a0[1] + b0[1]) / 2], base = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
    const th = Math.atan2(B[1] - A[1], B[0] - A[0]) - Math.atan2(b0[1] - a0[1], b0[0] - a0[0]), cs = Math.cos(th), sn = Math.sin(th), rot = v => [v[0] * cs - v[1] * sn, v[0] * sn + v[1] * cs];
    const lean = [(base[0] - base0[0]) * LED_LEAN, (base[1] - base0[1]) * LED_LEAN], d = [L.c[0] - base0[0], L.c[1] - base0[1]], C = [base[0] + d[0] + lean[0], base[1] + d[1] + lean[1]];
    const ll = Math.hypot(...lean), stretch = 1 + Math.min(.35, ll / (L.r * 3)), phi = Math.atan2(lean[1], lean[0]);
    const tops = L.legs.map(q => { const v = [q[0] - L.c[0], q[1] - L.c[1]], l = Math.hypot(...v) || 1; return [v[0] / l * L.r * .55, v[1] / l * L.r * .55]; }), m = [(tops[0][0] + tops[1][0]) / 2, (tops[0][1] + tops[1][1]) / 2];
    const att = tops.map(v => { const t = rot([v[0] - m[0], v[1] - m[1]]); return [C[0] + m[0] + t[0], C[1] + m[1] + t[1]]; });   // 다리가 렌즈 밑으로 들어가는 자리: 가운데는 그대로, 벌어진 방향만 돌아감
    return { A, B, C, th, stretch, phi, att, r: L.r * Math.max(1, stretch), p };
  }
  function ledImage(L) {                            // 오린 렌즈 그림 (한 번만 만듦)
    if (L.img) return L.img; const c = document.createElement('canvas'); c.width = L.sprite.w; c.height = L.sprite.h; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(L.sprite.pix), L.sprite.w, L.sprite.h), 0, 0); return (L.img = c);
  }
  function ledDraw(g, L, q) {
    const { p, C, att } = q, [cr, cg, cb] = L.color, legs = [q.A, q.B];
    g.save(); g.lineCap = 'round';
    const sh = [p * .18, p * .32];                  // 그림자 (빛은 사진 위쪽에서)
    g.strokeStyle = 'rgba(0,0,0,.14)'; g.lineWidth = p * .16; legs.forEach((H, i) => { g.beginPath(); g.moveTo(H[0] + sh[0] * .3, H[1] + sh[1] * .3); g.lineTo(att[i][0] + sh[0], att[i][1] + sh[1]); g.stroke(); });
    const gr = g.createRadialGradient(C[0] + sh[0], C[1] + sh[1], 0, C[0] + sh[0], C[1] + sh[1], q.r * 1.25); gr.addColorStop(0, 'rgba(0,0,0,.26)'); gr.addColorStop(.6, 'rgba(0,0,0,.14)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(C[0] + sh[0], C[1] + sh[1], q.r * 1.25, 0, 7); g.fill();
    legs.forEach((H, i) => {                        // 다리: 어두운 테두리 → 금속 색 → 빛 반사
      const T = att[i], n = [-(T[1] - H[1]), T[0] - H[0]], l = Math.hypot(...n) || 1, o = [n[0] / l * p * .025, n[1] / l * p * .025];
      [[`rgb(${cr * .55 | 0},${cg * .55 | 0},${cb * .55 | 0})`, .15, [0, 0]], [`rgb(${cr | 0},${cg | 0},${cb | 0})`, .1, [0, 0]], ['rgba(255,255,255,.55)', .035, o]].forEach(([col, wd, off]) => { g.strokeStyle = col; g.lineWidth = p * wd; g.beginPath(); g.moveTo(H[0] + off[0], H[1] + off[1]); g.lineTo(T[0] + off[0], T[1] + off[1]); g.stroke(); });
    });
    g.translate(C[0], C[1]); g.rotate(q.phi); g.scale(q.stretch, 1); g.rotate(-q.phi);
    g.drawImage(ledImage(L), L.sprite.x - L.c[0], L.sprite.y - L.c[1]);
    g.restore();
  }
  const ledHit = (q, x, y) => { const dl = Math.hypot(x - q.C[0], y - q.C[1]); if (dl < q.r * 1.15) return dl * .5; const seg = (a, b) => { const X = b[0] - a[0], Y = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * X + (y - a[1]) * Y) / (X * X + Y * Y || 1))); return Math.hypot(x - a[0] - X * t, y - a[1] - Y * t); }; const dg = Math.min(seg(q.A, q.att[0]), seg(q.B, q.att[1])); return dg < q.p * .45 ? dg + q.p * .2 : null; };
});
