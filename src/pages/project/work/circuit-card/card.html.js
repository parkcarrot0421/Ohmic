part(`
      <aside class="circuit" id="circuit" aria-label="회로 정보">
        <div class="cvscale" aria-hidden="true"></div>
        <ul class="ci-rows">
          <li><span>구멍</span><b id="ciHoles">0</b></li>
          <li><span><i class="dot v5"></i>5V 핀</span><b id="ci5v">–</b></li>
          <li><span><i class="dot gnd"></i>GND 핀</span><b id="ciGnd">–</b></li>
          <li id="ciSigRow" hidden><span><i class="dot sig"></i>신호 핀</span><b id="ciSig">–</b></li>
          <li><span>점퍼선</span><b id="ciWires">–</b></li>
          <li><span>저항</span><b id="ciRes">–</b></li>
          <li><span>LED</span><b id="ciLed">–</b></li>
        </ul>
        <p class="ci-note" id="ciNote" hidden></p>
        <details class="cs-log"><summary>자세히 보기</summary><dl class="ci-dl" id="ciDl"></dl><p id="ciLog"></p></details>
      </aside>
`);
