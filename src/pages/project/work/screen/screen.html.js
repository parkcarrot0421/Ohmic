part(`
  <div class="work-area" id="workArea" hidden>
    <div class="bar" id="bar">
      <div class="count">구멍 <strong id="num">0</strong>개</div>
    </div>
    <div class="work-grid">
      <div class="canvas-bg" id="canvasBg"></div>
      <div class="world" id="world">
      <svg class="pair-svg" id="pairSvg" aria-hidden="true"><path id="pairA"/><path id="pairB"/></svg><div class="pair-chip" id="pairChip"></div>
@@include pages/project/work/revisions/old-photo.html
@@include pages/project/work/screen/photo.html
@@include pages/project/work/circuit-card/card.html
      </div>
@@include pages/project/view3d/view3d.html
@@include pages/project/work/canvas/toolbar.html
    </div>
  </div>
`);
