part(() => {
  const $ = id => document.getElementById(id);
  const drop = $('drop'), fileIn = $('file'), bar = $('bar'), stage = $('stage');
  const cv = $('cv'), ctx = cv.getContext('2d', { willReadFrequently: true });
  const SENS = 34, SHAPE = 5, DIGIT_OFF = true, FILL_MISSING = true,   // 분석 설정에서 뺀 항목: 예전 기본값(민감도 34, 학습 엄격도 50, 글자 제거, 빠진 구멍 채우기) 그대로
    showImg = $('showImg'), num = $('num'), msg = $('msg'), warn = $('warn'), pick = $('pick');

  const MAX = 1400;           // 분석용 최대 해상도
  let imgData = null;         // 원본(축소) 픽셀
  let srcImg = null;          // 원본 사진 그대로 (보드만 잘라 고해상도로 다시 분석할 때 씀)
  let holes = [], cells = [], pitch = 0, plug = null, resistor = null, led = null;
  let wires = [], wireId = null, hover = -1, hideT = 0, baseMsg = '';
  let editEl = null;                                          // 카드 팝업 '수정'으로 수정 창을 띄운 사진 카드 (없으면 null)
  let manual = [], linking = false, linkFrom = null;          // 직접 연결한 점퍼: 양 끝 구멍 좌표 ['x,y', 'x,y']
  const roles = new Map();                                    // 점퍼가 꽂힌 좌표 → '5V' | 'GND' (사진을 다시 분석해도 유지)
  const ROLE_COLOR = { '5V': '#ff2a2a', GND: '#4aa3ff', '3V3': '#ff9f0a' };
});
