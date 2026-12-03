part(() => {
  // 점퍼선이 꽂힌 핀 종류: Connector(5V·GND) / Digital(D0~D13) / Analog(A0~A5). 디지털·아날로그는 색으로만 구분
  // 보드별 설정: 핀 목록, 언어, 파일 종류. 핀 지정 이름은 보드에 따라 D3 / PA0 / GPIO17 처럼 달라짐
  const range = (pre, a, b) => Array.from({ length: b - a + 1 }, (_, i) => pre + (a + i));
  const BOARDS = {
    arduino: { label: 'Arduino', lang: 'cpp', ext: 'ino', file: 'sketch.ino', power: ['5V', 'GND'], digital: range('D', 0, 13), analog: range('A', 0, 5), dlabel: 'D0 – D13', alabel: 'A0 – A5', pwm: new Set(['D3', 'D5', 'D6', 'D9', 'D10', 'D11']), def: { dig: '13', pwm: '9', ana: 'A0' } },
    stm32: { label: 'STM32', lang: 'cpp', ext: 'ino', file: 'sketch.ino', power: ['3V3', '5V', 'GND'], digital: [...range('PA', 0, 10), 'PA15', ...range('PB', 0, 15), 'PC13', 'PC14', 'PC15'], analog: [...range('PA', 0, 7), 'PB0', 'PB1'], dlabel: 'PA · PB · PC', alabel: 'ADC', pwm: new Set(['PA0', 'PA1', 'PA2', 'PA3', 'PA6', 'PA7', 'PA8', 'PA9', 'PA10', 'PB0', 'PB1', 'PB6', 'PB7', 'PB8', 'PB9']), def: { dig: 'PC13', pwm: 'PA8', ana: 'PA0' } },
    pi: { label: 'Raspberry Pi', lang: 'py', ext: 'py', file: 'main.py', power: ['3V3', '5V', 'GND'], digital: range('GPIO', 2, 27), analog: [], dlabel: 'GPIO 2 – 27', alabel: '', pwm: new Set(['GPIO12', 'GPIO13', 'GPIO18', 'GPIO19']), def: { dig: '17', pwm: '18', ana: '17' } },
  };
  let boardKey = 'arduino';
  const isPower = r => r === '5V' || r === 'GND' || r === '3V3';
  const roleColor = r => ROLE_COLOR[r] || (/^A\d$/.test(r || '') ? '#ffd23f' : '#ff5fa2');
});
