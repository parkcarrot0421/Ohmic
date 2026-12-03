part(`
<div id="pick" role="dialog" aria-label="점퍼선 연결 핀 선택">
  <div class="pk-seg" id="pkSeg" role="tablist" aria-label="핀 종류">
    <span class="pk-hl" id="pkHl"></span>
    <button type="button" role="tab" data-type="connector">전원</button><button type="button" role="tab" data-type="digital">디지털</button><button type="button" role="tab" data-type="analog">아날로그</button>
  </div>
  <div class="pk-menu" id="pkMenu">
    <div class="pk-cap"><span class="pk-cw" id="pkCap"></span></div>
    <div class="pk-items" id="pkItems"></div>
  </div>
</div>
`);
