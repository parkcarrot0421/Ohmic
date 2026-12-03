part(() => {
  /* 마우스를 올리면 (x, y) 좌표 표시 */
  const tip = $('tip');
  const wireAt = (mx, my) => {
    if (!wireId) return -1;
    for (const [dx, dy] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]]) {
      const x = Math.round(mx) + dx, y = Math.round(my) + dy;
      if (x >= 0 && y >= 0 && x < cv.width && y < cv.height && wireId[y * cv.width + x] >= 0) return wireId[y * cv.width + x];
    }
    return -1;
  };
  const cancelHide = () => { clearTimeout(hideT); hideT = 0; };
  let pickFor = null;                                   // 선택창이 열려 있는 점퍼선

});
