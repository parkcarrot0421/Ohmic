part(`
      <div class="v3d-stage" id="v3dStage" hidden title="부품을 끌어 옮기기 · 빈 곳을 끌어 돌리기 · 두 손가락으로 이동 · 벌리면 확대 · 두 번 눌러 처음 각도로">
        <div class="v3d-note"><span class="v3d-tag">3D 테스트</span><span id="v3dNote"></span></div>
        <div class="v3d-msg" id="v3dMsg" hidden></div>
        <aside class="v3d-bin" id="v3dBin" aria-label="부품 보관함">
          <div class="v3d-grip" id="v3dGrip" role="button" tabindex="0" aria-label="보관함 넣기·꺼내기" aria-controls="v3dBin"><i></i></div>
          <div class="v3d-bin-head"><b>부품</b><button class="v3d-reset" id="v3dReset" type="button" hidden title="3D에서 옮긴 것을 사진에서 인식한 처음 모습으로">처음대로</button></div>
          <div class="v3d-bin-list">
            <button class="v3d-item" type="button" data-part="J" title="끌어다 브레드보드에 꽂기"><svg viewBox="0 0 40 28" aria-hidden="true"><path class="w" d="M9 21C9 6 31 6 31 21"/><rect x="6" y="19" width="6" height="7" rx="1"/><rect x="28" y="19" width="6" height="7" rx="1"/></svg><span>점퍼선</span></button>
            <button class="v3d-item" type="button" data-part="R" title="끌어다 브레드보드에 꽂기"><svg viewBox="0 0 40 28" aria-hidden="true"><path class="leg" d="M3 14h7M30 14h7"/><rect class="rb" x="10" y="9" width="20" height="10" rx="5"/><path class="b1" d="M15 9v10"/><path class="b2" d="M19 9v10"/><path class="b3" d="M23 9v10"/><path class="b4" d="M27 9v10"/></svg><span>저항</span></button>
            <button class="v3d-item" type="button" data-part="L" data-hue="#ff3b30" style="--led:#ff3b30"><svg viewBox="0 0 40 28" aria-hidden="true"><path class="leg" d="M17 18v9M23 18v7"/><path class="led" d="M13 18v-7a7 7 0 0 1 14 0v7z"/><path class="rim" d="M12 18h16"/></svg><span>LED 빨강</span></button>
            <button class="v3d-item" type="button" data-part="L" data-hue="#2bd46a" style="--led:#2bd46a"><svg viewBox="0 0 40 28" aria-hidden="true"><path class="leg" d="M17 18v9M23 18v7"/><path class="led" d="M13 18v-7a7 7 0 0 1 14 0v7z"/><path class="rim" d="M12 18h16"/></svg><span>LED 초록</span></button>
            <button class="v3d-item" type="button" data-part="L" data-hue="#3b82f6" style="--led:#3b82f6"><svg viewBox="0 0 40 28" aria-hidden="true"><path class="leg" d="M17 18v9M23 18v7"/><path class="led" d="M13 18v-7a7 7 0 0 1 14 0v7z"/><path class="rim" d="M12 18h16"/></svg><span>LED 파랑</span></button>
            <button class="v3d-item" type="button" data-part="L" data-hue="#ffd23f" style="--led:#ffd23f"><svg viewBox="0 0 40 28" aria-hidden="true"><path class="leg" d="M17 18v9M23 18v7"/><path class="led" d="M13 18v-7a7 7 0 0 1 14 0v7z"/><path class="rim" d="M12 18h16"/></svg><span>LED 노랑</span></button>
            <button class="v3d-item" type="button" data-part="L" data-hue="#f4f6ff" style="--led:#e9ecf5"><svg viewBox="0 0 40 28" aria-hidden="true"><path class="leg" d="M17 18v9M23 18v7"/><path class="led" d="M13 18v-7a7 7 0 0 1 14 0v7z"/><path class="rim" d="M12 18h16"/></svg><span>LED 흰색</span></button>
          </div>
          <p class="v3d-bin-tip">끌어다 꽂기 · 여기로 다시 끌면 빼기</p>
        </aside>
      </div>
`);
