part(() => {
    const cropDialog = $('cameraCrop'), cropFrame = $('cameraCropFrame'), cropImage = $('cameraCropImage');
    const cropGuide = $('cameraCropGuide'), cropHint = $('cameraCropHint'), cropApply = $('cameraCropApply');
    const cornerButtons = [...cropFrame.querySelectorAll('.camera-corner')];
    const CORNER_DEFAULT = [[.025, .025], [.975, .025], [.975, .975], [.025, .975]];
    const RECT_UNIT = [[0, 0], [1, 0], [1, 1], [0, 1]];
    const CORNER_HINT = '네 점을 보드 모퉁이에 맞춰 주세요. 바깥 여백은 자동으로 포함됩니다.';

    function validCameraCorners(points) {
      if (points.length !== 4 || !points.every(point => point.length === 2 && point.every(v => Number.isFinite(v) && v >= 0 && v <= 1))) return false;
      return points.every(([x, y], index) => {
        const [ax, ay] = points[(index + 1) % 4], [bx, by] = points[(index + 2) % 4];
        return (ax - x) * (by - ay) - (ay - y) * (bx - ax) > .006;
      });
    }

    function orderedCameraCorners(points) {
      const center = points.reduce(([cx, cy], [x, y]) => [cx + x / 4, cy + y / 4], [0, 0]);
      points.sort((a, b) => Math.atan2(a[1] - center[1], a[0] - center[0]) - Math.atan2(b[1] - center[1], b[0] - center[0]));
      const topLeft = points.reduce((index, [x, y], i) => x + y < points[index][0] + points[index][1] ? i : index, 0);
      return points.slice(topLeft).concat(points.slice(0, topLeft));
    }

    // 구멍이 없는 자리의 추정 좌표는 보정 근거로 쓰지 않는다.
    function guessCameraCorners({ pre, w, h }) {
      if (!pre?.fit || !pre.pitch) return null;
      const direct = pre.fit.cells.filter(cell => !cell.inferred && !cell.rechecked);
      const src = cell => [cell.x, PHYS[cell.y]];
      const dst = cell => [cell.px / w, cell.py / h];
      let known = direct, matrix;
      for (const tolerance of [.45, .28, .2]) {
        if (known.length < 110) return null;
        matrix = fitHomography(known.map(src), known.map(dst));
        if (!matrix) return null;
        known = direct.filter(cell => {
          const [x, y] = projectBoard(matrix, ...src(cell));
          return Math.hypot(x * w - cell.px, y * h - cell.py) <= pre.pitch * tolerance;
        });
      }
      if (known.length < Math.max(110, direct.length * .75)) return null;
      // 한쪽에 몰린 점들로 반대편 모퉁이까지 추측하지 않도록 네 구역을 따로 확인한다.
      for (const right of [false, true]) for (const upper of [false, true]) {
        if (known.filter(p => (right ? p.x >= 48 : p.x <= 14) && (upper ? p.y >= 7 : p.y < 7)).length < 6) return null;
      }
      const xs = known.map(p => p.x), ys = known.map(p => p.y);
      if (Math.min(...xs) > 4 || Math.max(...xs) < 58 || Math.min(...ys) > 1 || Math.max(...ys) < 12) return null;
      matrix = fitHomography(known.map(src), known.map(dst));
      if (!matrix) return null;
      // 830핀 기판의 가장자리 여백까지 포함. 구멍이 잘리는 경우에는 자동 적용하지 않는다.
      const end = PHYS[NROWS - 1];
      const predicted = [[-1.7, -1.6], [63.7, -1.6], [63.7, end + 1.6], [-1.7, end + 1.6]]
        .map(([x, y]) => projectBoard(matrix, x, y));
      if (predicted.some(point => point.some(v => !Number.isFinite(v) || v < -.01 || v > 1.01))) return null;
      const points = orderedCameraCorners(predicted.map(point => point.map(v => clamp(v, 0, 1))));
      if (!validCameraCorners(points)) return null;
      const sides = points.map(([x, y], i) => {
        const [u, v] = points[(i + 1) % 4];
        return Math.hypot((x-u)*w, (y-v)*h);
      });
      const a = sides[0] + sides[2], b = sides[1] + sides[3];
      const ratio = Math.max(a,b) / Math.min(a,b);
      if (ratio < 1.9 || ratio > 4.6 || sides.some((n, i) => n > 1.7 * sides[(i+2)%4])) return null;
      return points;
    }

    // 보드 모서리는 그대로 두고 출력 범위만 넓힌다. 원근 보정 뒤의 구멍 간격이 기준이다.
    function cameraFraming(points, sw, sh) {
      const H = fitHomography(RECT_UNIT, points);
      if (!H) throw Error('보드 모퉁이 다시 맞추기.');
      const edge = (i,j) => Math.hypot((points[i][0]-points[j][0])*sw,(points[i][1]-points[j][1])*sh);
      const wide = edge(0,1)+edge(2,3) >= edge(0,3)+edge(1,2);
      const long = 65.4, short = PHYS[NROWS-1]+3.2;
      const [cols,rows] = wide ? [long,short] : [short,long];
      const pad = [0,0,0,0];
      const project = () => {
        const [l,r,t,b] = pad;
        return RECT_UNIT.map(([x,y])=>projectBoard(H,x ? 1+r/cols : -l/cols,y ? 1+b/rows : -t/rows));
      };
      // 한쪽이 원본 끝에 붙어 있어도 나머지 세 면에는 여백을 남긴다.
      for (let step=0;step<40;step++) for (let side=0;side<4;side++) {
        pad[side] += 1/16;
        if (project().some(pt=>pt.some(v=>!Number.isFinite(v) || v < -1e-8 || v > 1+1e-8))) pad[side] -= 1/16;
      }
      const frame = project().map(pt=>pt.map(v=>clamp(v,0,1)));
      if (!validCameraCorners(frame)) throw Error('보드 모퉁이 다시 맞추기.');
      return {frame,ratio:(cols+pad[0]+pad[1])/(rows+pad[2]+pad[3])};
    }

    async function detectCameraBoard(image) {
      const {w, h, id} = shrink(image);
      let pre = await analyzeAsync(image, w, h, id, true);
      if (!pre) {
        const lit = recogGet('relight') !== 'off' && relight(id.data, w, h);
        const {fit, res} = analyzeImage(lit || id.data, w, h, null);
        pre = {fit, pitch: res.pitch};
      }
      return guessCameraCorners({pre, w, h});
    }

    async function rectifyCameraPhoto(image, points, file, automatic = false) {
      const {frame: expanded, ratio} = cameraFraming(points, image.naturalWidth || image.width, image.naturalHeight || image.height);
      points = expanded;
      const transform = fitHomography(RECT_UNIT, points);
      if (!transform) throw Error('보드 모퉁이 다시 맞추기.');
      const sourceWidth = image.naturalWidth || image.width, sourceHeight = image.naturalHeight || image.height;
      const scale = Math.min(1, 2300 / Math.max(sourceWidth, sourceHeight));
      const sourceCanvas = document.createElement('canvas');
      sourceCanvas.width = Math.round(sourceWidth * scale);
      sourceCanvas.height = Math.round(sourceHeight * scale);
      const sw = sourceCanvas.width, sh = sourceCanvas.height;
      const sourceContext = sourceCanvas.getContext('2d', { willReadFrequently: true });
      sourceContext.drawImage(image, 0, 0, sw, sh);
      const src = sourceContext.getImageData(0, 0, sw, sh).data;
      const distance = (a, b) => Math.hypot((points[a][0] - points[b][0]) * sw, (points[a][1] - points[b][1]) * sh);
      const out = document.createElement('canvas');
      out.width = Math.max(2, Math.round(Math.max(distance(0, 1), distance(3, 2))));
      out.height = Math.max(2, Math.round(Math.max(distance(0, 3), distance(1, 2))));
      if (automatic) {
        // 원근 때문에 눌린 쪽의 구멍 간격을 복원하되 사진의 가로·세로 방향은 유지한다.
        if (ratio >= 1) out.height = Math.round(out.width / ratio);
        else out.width = Math.round(out.height * ratio);
      }
      const w = out.width, h = out.height, ctx = out.getContext('2d'), frame = ctx.createImageData(w, h);
      const dst = frame.data, [a, b, c, d, e, f, g, j] = transform;
      for (let y = 0; y < h; y++) {
        const v = y / (h - 1);
        for (let x = 0; x < w; x++) {
          const u = x / (w - 1), inv = 1 / (1 + g * u + j * v);
          const px = clamp((a * u + b * v + c) * inv * (sw - 1), 0, sw - 1);
          const py = clamp((d * u + e * v + f) * inv * (sh - 1), 0, sh - 1);
          const sx = Math.floor(px), sy = Math.floor(py), fx = px - sx, fy = py - sy;
          const row = sy * sw * 4, next = Math.min(sy + 1, sh - 1) * sw * 4;
          const left = sx * 4, right = Math.min(sx + 1, sw - 1) * 4, k = (y * w + x) * 4;
          for (let channel = 0; channel < 3; channel++) {
            const top = src[row + left + channel] * (1 - fx) + src[row + right + channel] * fx;
            const bottom = src[next + left + channel] * (1 - fx) + src[next + right + channel] * fx;
            dst[k + channel] = top * (1 - fy) + bottom * fy;
          }
          dst[k + 3] = 255;
        }
      }
      ctx.putImageData(frame, 0, 0);
      const blob = await new Promise(resolve => out.toBlob(resolve, 'image/jpeg', .94));
      if (!blob) throw Error('사진 보정 실패 · 원본 사용 가능.');
      return new File([blob], file.name, { type: blob.type, lastModified: file.lastModified });
    }

    async function adjustCameraCorners(file) {
      const how = recogGet('corners');                     // 설정 › 인식 › 파이 사진 모퉁이
      if (how === 'original') return file;
      let image;
      try { image = await decodeImage(file); } catch { return file; }
      const detection = detectCameraBoard(image).catch(() => null);
      if (how === 'auto') {                                // 찾은 모퉁이로 바로 보정. 못 찾거나 실패하면 아래 확인 창으로
        try {
          const guess = await detection;
          if (guess) { const out = await rectifyCameraPhoto(image, guess, file, true); image.close?.(); return out; }
        } catch {}
      }
      if (!cropDialog.showModal) { image.close?.(); return file; }
      const imageUrl = image.src ? null : URL.createObjectURL(file);
      cropImage.src = image.src || imageUrl;
      const imageWidth = image.naturalWidth || image.width;
      const aspect = imageWidth / (image.naturalHeight || image.height);
      cropFrame.style.aspectRatio = String(aspect);
      cropFrame.style.width = `min(100%, ${54 * aspect}dvh)`;
      cropGuide.width = Math.min(960, imageWidth);
      cropGuide.height = Math.max(1, Math.round(cropGuide.width / aspect));
      const guide = cropGuide.getContext('2d'), W = cropGuide.width, H = cropGuide.height;
      let points = CORNER_DEFAULT, initial = CORNER_DEFAULT, touched = false, saving = false, drag = null, result = null;
      cropHint.textContent = how === 'auto' ? '보드 위치를 확인해 주세요. ' + CORNER_HINT : '보드 모퉁이를 찾는 중…';
      const draw = () => {
        guide.clearRect(0, 0, W, H);
        guide.beginPath();
        guide.rect(0, 0, W, H);
        points.forEach(([x, y], i) => i ? guide.lineTo(x * W, y * H) : guide.moveTo(x * W, y * H));
        guide.closePath();
        guide.fillStyle = 'rgba(0,0,0,.44)';
        guide.fill('evenodd');
        guide.beginPath();
        points.forEach(([x, y], i) => i ? guide.lineTo(x * W, y * H) : guide.moveTo(x * W, y * H));
        guide.closePath();
        guide.strokeStyle = '#fff'; guide.lineWidth = 3; guide.stroke();
        points.forEach(([x, y], i) => { cornerButtons[i].style.left = x * 100 + '%'; cornerButtons[i].style.top = y * 100 + '%'; });
      };
      const move = (index, x, y) => {
        const next = points.map((point, i) => i === index ? [clamp(x, 0, 1), clamp(y, 0, 1)] : point);
        if (validCameraCorners(next)) { points = next; touched = true; draw(); }
      };
      const screenPoint = event => {
        const bounds = cropFrame.getBoundingClientRect();
        return [(event.clientX - bounds.left) / bounds.width, (event.clientY - bounds.top) / bounds.height];
      };
      const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      const stop = new AbortController(), options = { signal: stop.signal };
      cornerButtons.forEach((handle, index) => {
        handle.addEventListener('pointerdown', event => {
          if (saving || drag || event.button !== 0) return;
          touched = true;
          const [x, y] = screenPoint(event), [px, py] = points[index];
          drag = { pointer: event.pointerId, dx: px - x, dy: py - y };
          handle.setPointerCapture(event.pointerId);
        }, options);
        handle.addEventListener('pointermove', event => {
          if (saving || drag?.pointer !== event.pointerId || !handle.hasPointerCapture(event.pointerId)) return;
          const [x, y] = screenPoint(event);
          move(index, x + drag.dx, y + drag.dy);
        }, options);
        handle.addEventListener('lostpointercapture', event => {
          if (drag?.pointer === event.pointerId) drag = null;
        }, options);
        handle.addEventListener('keydown', event => {
          const direction = directions[event.key];
          if (!direction || saving) return;
          event.preventDefault();
          const [x, y] = points[index], scale = event.shiftKey ? .025 : .004;
          move(index, x + direction[0] * scale, y + direction[1] * scale);
        }, options);
      });
      $('cameraCropReset').addEventListener('click', () => {
        touched = true; points = initial; draw();
      }, options);
      cropDialog.addEventListener('cancel', event => { if (saving) event.preventDefault(); }, options);
      cropApply.addEventListener('click', async () => {
        if (saving) return;
        saving = true;
        const actions = [...cropDialog.querySelectorAll('.camera-crop-actions button')];
        actions.forEach(button => { button.disabled = true; });
        cropHint.textContent = '사진 방향을 고치는 중…';
        try {
          await new Promise(requestAnimationFrame);
          result = await rectifyCameraPhoto(image, points, file);
          if (cropDialog.open) cropDialog.close('rectified');
        } catch (error) {
          cropHint.textContent = error.message || '사진 보정 실패 · 원본 사용 가능.';
        } finally {
          actions.forEach(button => { button.disabled = false; });
          saving = false;
        }
      }, options);
      const closed = new Promise(resolve => {
        cropDialog.addEventListener('close', () => {
          stop.abort();
          cropImage.removeAttribute('src');
          if (imageUrl) URL.revokeObjectURL(imageUrl);
          image.close?.();
          resolve(cropDialog.returnValue === 'original' ? file : result);
        }, { ...options, once: true });
      });
      cropDialog.returnValue = '';
      cropDialog.showModal();
      draw();
      detection.then(guess => {
        if (stop.signal.aborted || saving) return;
        if (how === 'ask') cropHint.textContent = CORNER_HINT;
        if (!guess) return;
        initial = guess;
        if (!touched) { points = guess; draw(); }
      }).catch(() => {});
      return closed;
    }
});
