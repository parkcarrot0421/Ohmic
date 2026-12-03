part(() => {
  /* ---------- 좌표 격자 규칙: 830핀 브레드보드 ----------
     단자 63열 x 10줄 + 전원 50핀 x 4줄 = 830개. x: 가로, y: 아래→위 (0~13)
       y 0~1   하단 전원  x = 2~6, 8~12, ... , 56~60 (5개씩 묶음, 사이 1칸 비움)
       y 2~6   아래 단자  x = 0~62
       y 7~11  위 단자    x = 0~62
       y 12~13 상단 전원  (하단 전원과 같음)                                   */
  /*ANALYSIS-BEGIN*/
  const GAPS = [2.9, 3.0, 2.9];          // 줄 묶음 사이 간격(구멍 간격 단위): 전원↔단자, 가운데 홈, 단자↔전원
  const NROWS = 14;
  const PHYS = (() => {                  // 줄마다 실제 세로 위치(구멍 간격 단위)
    const p = [0, 1]; let y = 1;
    const add = (n, gap) => { y += gap; for (let i = 0; i < n; i++) { p.push(y); y += 1; } y -= 1; };
    add(5, GAPS[0]); add(5, GAPS[1]); add(2, GAPS[2]);
    return p;
  })();
  const isRail = y => y <= 1 || y >= 12;
  const railOK = x => x >= 2 && x <= 60 && (x - 2) % 6 < 5;
  const groupOf = (x, y) => {
    if (y < 0 || y >= NROWS) return null;
    if (isRail(y)) return railOK(x) ? (y <= 1 ? '하단 전원' : '상단 전원') : null;
    return x >= 0 && x <= 62 ? (y <= 6 ? '아래 단자' : '위 단자') : null;
  };
  const rowRange = y => (y < 0 || y >= NROWS) ? null : isRail(y) ? { x0: 2, x1: 60 } : { x0: 0, x1: 62 };
  const GROUP_NAMES = ['하단 전원', '아래 단자', '위 단자', '상단 전원'];
  const nearestRow = gy => { let b = 0, bd = 1e9; for (let i = 0; i < PHYS.length; i++) { const d = Math.abs(gy - PHYS[i]); if (d < bd) { bd = d; b = i; } } return b; };

  function cluster1D(vals, tol) {                  // 1차원 값을 간격 기준으로 묶기
    const idx = vals.map((_, i) => i).sort((a, b) => vals[a] - vals[b]);
    const cl = new Int32Array(vals.length); let c = 0;
    for (let k = 0; k < idx.length; k++) {
      if (k && vals[idx[k]] - vals[idx[k - 1]] > tol) c++;
      cl[idx[k]] = c;
    }
    return { cl, n: c + 1 };
  }
  function solveLinear(A, b) {                     // 가우스 소거법
    const n = b.length;
    for (let i = 0; i < n; i++) {
      let m = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[m][i])) m = r;
      if (Math.abs(A[m][i]) < 1e-12) return null;
      [A[i], A[m]] = [A[m], A[i]]; [b[i], b[m]] = [b[m], b[i]];
      for (let r = i + 1; r < n; r++) {
        const f = A[r][i] / A[i][i];
        for (let c = i; c < n; c++) A[r][c] -= f * A[i][c];
        b[r] -= f * b[i];
      }
    }
    const x = new Array(n);
    for (let i = n - 1; i >= 0; i--) {
      let sum = b[i]; for (let c = i + 1; c < n; c++) sum -= A[i][c] * x[c];
      x[i] = sum / A[i][i];
    }
    return x;
  }
  function fitHomography(src, dst) {               // 이미지(nx,ny) → 격자(gx,gy)
    const AtA = Array.from({ length: 8 }, () => new Array(8).fill(0)), Atb = new Array(8).fill(0);
    const add = (row, rhs) => { for (let i = 0; i < 8; i++) { Atb[i] += row[i] * rhs; for (let j = 0; j < 8; j++) AtA[i][j] += row[i] * row[j]; } };
    for (let i = 0; i < src.length; i++) {
      const [x, y] = src[i], [gx, gy] = dst[i];
      add([x, y, 1, 0, 0, 0, -x * gx, -y * gx], gx);
      add([0, 0, 0, x, y, 1, -x * gy, -y * gy], gy);
    }
    return solveLinear(AtA, Atb);
  }

});
