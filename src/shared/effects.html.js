part(`
<svg width="0" height="0" style="position:absolute" aria-hidden="true">
  <filter id="dotgoo" x="-50%" y="-50%" width="200%" height="200%">
    <feGaussianBlur in="SourceGraphic" stdDeviation="3.2" result="b"/>
    <feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -8"/>
  </filter>
</svg>
`);
