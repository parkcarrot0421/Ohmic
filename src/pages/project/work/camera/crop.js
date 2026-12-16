part(() => {
    const cropDialog = $('cameraCrop'), cropFrame = $('cameraCropFrame'), cropImage = $('cameraCropImage');
    const cropGuide = $('cameraCropGuide'), cropHint = $('cameraCropHint'), cropApply = $('cameraCropApply');
    const cornerButtons = [...cropFrame.querySelectorAll('.camera-corner')];
    const CORNER_DEFAULT = [[.025, .025], [.975, .025], [.975, .975], [.025, .975]];
    const RECT_UNIT = [[0, 0], [1, 0], [1, 1], [0, 1]];
    const CORNER_HINT = '네 점을 보드 모퉁이에 맞춰 주세요. 방향키로 조금씩 옮길 수 있어요.';

    function validCameraCorners(points) {
      if (points.length !== 4 || !points.every(point => point.length === 2 && point.every(v => Number.isFinite(v) && v >= 0 && v <= 1))) return false;
      return points.every(([x, y], index) => {
        const [ax, ay] = points[(index + 1) % 4], [bx, by] = points[(index + 2) % 4];
        return (ax - x) * (by - ay) - (ay - y) * (bx - ax) > .006;
      });
    }

    function applyCameraTransform(matrix, [x, y]) {
      const scale = 1 + matrix[6] * x + matrix[7] * y;
      return [(matrix[0] * x + matrix[1] * y + matrix[2]) / scale, (matrix[3] * x + matrix[4] * y + matrix[5]) / scale];
    }

    function orderedCameraCorners(points) {
      const center = points.reduce(([cx, cy], [x, y]) => [cx + x / 4, cy + y / 4], [0, 0]);
      points.sort((a, b) => Math.atan2(a[1] - center[1], a[0] - center[0]) - Math.atan2(b[1] - center[1], b[0] - center[0]));
      const topLeft = points.reduce((index, [x, y], i) => x + y < points[index][0] + points[index][1] ? i : index, 0);
      return points.slice(topLeft).concat(points.slice(0, topLeft));
    }

    function guessCameraCorners({ pre, w, h }) {
      if (!pre?.fit) return null;
      const known = pre.fit.cells.filter(cell => !cell.inferred);
      if (known.length < 200) return null;
      const xs = known.map(cell => cell.x), ys = known.map(cell => cell.y);
      if (Math.max(...xs) - Math.min(...xs) < 50 || Math.max(...ys) - Math.min(...ys) < 10) return null;
      const matrix = fitHomography(
        known.map(cell => [(cell.x - 31) / 31, (PHYS[cell.y] - 9.5) / 10]),
        known.map(cell => [cell.px / w, cell.py / h]),
      );
      if (!matrix) return null;
      const predicted = [[-1.08, -1.15], [1.08, -1.15], [1.08, 1.15], [-1.08, 1.15]].map(point => applyCameraTransform(matrix, point));
      if (predicted.some(point => point.some(v => !Number.isFinite(v) || v < -.025 || v > 1.025))) return null;
      const points = orderedCameraCorners(predicted.map(point => point.map(v => clamp(v, 0, 1))));
      return validCameraCorners(points) ? points : null;
    }

    async function rectifyCameraPhoto(image, points, file) {
      const transform = fitHomography(RECT_UNIT, points);
      if (!transform) throw Error('보드 모퉁이를 다시 맞춰 주세요.');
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
      if (!blob) throw Error('사진을 보정하지 못했어요. 원본을 사용할 수 있어요.');
      return new File([blob], file.name, { type: blob.type, lastModified: file.lastModified });
    }

    async function adjustCameraCorners(file) {
      const how = recogGet('corners');                     // 설정 › 인식 › 파이 사진 모퉁이
      if (how === 'original') return file;
      let image;
      try { image = await decodeImage(file); } catch { return file; }
      if (how === 'auto') {                                // 찾은 모퉁이로 바로 보정. 못 찾거나 실패하면 아래 확인 창으로
        try {
          const guess = guessCameraCorners(await preAnalyze(image));
          if (guess) { const out = await rectifyCameraPhoto(image, guess, file); image.close?.(); return out; }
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
      cropHint.textContent = CORNER_HINT;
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
          cropHint.textContent = error.message || '사진 보정에 실패했어요. 원본을 사용할 수 있어요.';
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
      preAnalyze(image).then(preview => {
        if (stop.signal.aborted || saving) return;
        const guess = guessCameraCorners(preview);
        if (!guess) return;
        initial = guess;
        if (!touched) { points = guess; draw(); }
      }).catch(() => {});
      return closed;
    }
});
