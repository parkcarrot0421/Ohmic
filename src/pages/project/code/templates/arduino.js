part(() => {
    /* --- 코드 탭: 아두이노 스케치를 쓰고 저장하는 기본 편집기 --- */
    let CODE_TPL = [
      { id: 'blink', label: 'LED 깜빡이기', code: `// LED 깜빡이기: 13번 핀의 LED가 0.5초 간격으로 켜졌다 꺼져요.
const int LED_PIN = 13;

void setup() {
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  digitalWrite(LED_PIN, HIGH);
  delay(500);
  digitalWrite(LED_PIN, LOW);
  delay(500);
}
` },
      { id: 'button', label: '버튼으로 LED 켜기', code: `// 버튼으로 LED 켜기: 2번 핀의 버튼을 누르면 13번 핀의 LED가 켜져요.
const int BUTTON_PIN = 2;
const int LED_PIN = 13;

void setup() {
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  bool pressed = digitalRead(BUTTON_PIN) == LOW;
  digitalWrite(LED_PIN, pressed ? HIGH : LOW);
}
` },
      { id: 'fade', label: '밝기 서서히 바꾸기 (PWM)', code: `// 밝기 조절: 9번 핀(PWM)의 LED가 서서히 밝아졌다 어두워져요.
const int LED_PIN = 9;

void setup() {
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  for (int level = 0; level <= 255; level += 5) {
    analogWrite(LED_PIN, level);
    delay(20);
  }
  for (int level = 255; level >= 0; level -= 5) {
    analogWrite(LED_PIN, level);
    delay(20);
  }
}
` },
      { id: 'analog', label: '아날로그 값 읽기', code: `// 아날로그 값 읽기: A0 핀의 값(0 ~ 1023)을 시리얼 모니터에 출력해요.
const int SENSOR_PIN = A0;

void setup() {
  Serial.begin(9600);
}

void loop() {
  int value = analogRead(SENSOR_PIN);
  Serial.println(value);
  delay(200);
}
` },
      { id: 'empty', label: '빈 스케치', code: `void setup() {
  // 한 번만 실행돼요
}

void loop() {
  // 계속 반복돼요
}
` },
    ];
    let BLANK = CODE_TPL.find(t => t.id === 'empty');
    const TPL_INFO = { blink: ['D13 출력 · delay', '기초'], button: ['D2 입력 · D13 출력', '입력'], fade: ['D9 · analogWrite', 'PWM'], analog: ['A0 · 시리얼 출력', '아날로그'], empty: ['setup / loop만', '기본'] };
});
