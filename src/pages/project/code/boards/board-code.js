part(() => {
    const STM_TPL = [
      { id: 'blink', label: 'LED 깜빡이기', info: ['PC13 내장 LED', '기초'], code: `// LED 깜빡이기: Blue Pill 내장 LED(PC13)가 깜빡여요. (LOW일 때 켜짐)\nvoid setup() {\n  pinMode(PC13, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(PC13, LOW);\n  delay(500);\n  digitalWrite(PC13, HIGH);\n  delay(500);\n}\n` },
      { id: 'button', label: '버튼으로 LED 켜기', info: ['PA0 입력 · PC13', '입력'], code: `// 버튼으로 LED 켜기: PA0의 버튼을 누르면 PC13 LED가 켜져요.\nconst int BUTTON_PIN = PA0;\nconst int LED_PIN = PC13;\n\nvoid setup() {\n  pinMode(BUTTON_PIN, INPUT_PULLUP);\n  pinMode(LED_PIN, OUTPUT);\n}\n\nvoid loop() {\n  bool pressed = digitalRead(BUTTON_PIN) == LOW;\n  digitalWrite(LED_PIN, pressed ? LOW : HIGH);\n}\n` },
      { id: 'fade', label: '밝기 서서히 바꾸기 (PWM)', info: ['PA8 · analogWrite', 'PWM'], code: `// 밝기 조절: PA8(PWM)의 LED가 서서히 밝아졌다 어두워져요.\nconst int LED_PIN = PA8;\n\nvoid setup() {\n  pinMode(LED_PIN, OUTPUT);\n}\n\nvoid loop() {\n  for (int level = 0; level <= 255; level += 5) {\n    analogWrite(LED_PIN, level);\n    delay(20);\n  }\n  for (int level = 255; level >= 0; level -= 5) {\n    analogWrite(LED_PIN, level);\n    delay(20);\n  }\n}\n` },
      { id: 'analog', label: '아날로그 값 읽기', info: ['PA0 · 시리얼', '아날로그'], code: `// 아날로그 값 읽기: PA0의 값(0 ~ 4095)을 시리얼 모니터에 출력해요.\nconst int SENSOR_PIN = PA0;\n\nvoid setup() {\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  int value = analogRead(SENSOR_PIN);\n  Serial.println(value);\n  delay(200);\n}\n` },
      { id: 'empty', label: '빈 스케치', info: ['setup / loop만', '기본'], code: `void setup() {\n  // 한 번만 실행돼요\n}\n\nvoid loop() {\n  // 계속 반복돼요\n}\n` },
    ];
    const PI_TPL = [
      { id: 'blink', label: 'LED 깜빡이기', info: ['GPIO17 출력', '기초'], code: `# LED 깜빡이기: GPIO17의 LED가 0.5초 간격으로 깜빡여요.\nimport RPi.GPIO as GPIO\nimport time\n\nLED = 17\n\nGPIO.setmode(GPIO.BCM)\nGPIO.setup(LED, GPIO.OUT)\n\ntry:\n    while True:\n        GPIO.output(LED, GPIO.HIGH)\n        time.sleep(0.5)\n        GPIO.output(LED, GPIO.LOW)\n        time.sleep(0.5)\nexcept KeyboardInterrupt:\n    pass\nfinally:\n    GPIO.cleanup()\n` },
      { id: 'button', label: '버튼으로 LED 켜기', info: ['GPIO27 입력 · 17', '입력'], code: `# 버튼으로 LED 켜기: GPIO27의 버튼을 누르면 GPIO17 LED가 켜져요.\nimport RPi.GPIO as GPIO\nimport time\n\nBUTTON = 27\nLED = 17\n\nGPIO.setmode(GPIO.BCM)\nGPIO.setup(BUTTON, GPIO.IN, pull_up_down=GPIO.PUD_UP)\nGPIO.setup(LED, GPIO.OUT)\n\ntry:\n    while True:\n        pressed = GPIO.input(BUTTON) == GPIO.LOW\n        GPIO.output(LED, GPIO.HIGH if pressed else GPIO.LOW)\n        time.sleep(0.01)\nexcept KeyboardInterrupt:\n    pass\nfinally:\n    GPIO.cleanup()\n` },
      { id: 'fade', label: '밝기 서서히 바꾸기 (PWM)', info: ['GPIO18 · PWM', 'PWM'], code: `# 밝기 조절: GPIO18(PWM)의 LED가 서서히 밝아졌다 어두워져요.\nimport RPi.GPIO as GPIO\nimport time\n\nLED = 18\n\nGPIO.setmode(GPIO.BCM)\nGPIO.setup(LED, GPIO.OUT)\npwm = GPIO.PWM(LED, 1000)\npwm.start(0)\n\ntry:\n    while True:\n        for duty in range(0, 101, 5):\n            pwm.ChangeDutyCycle(duty)\n            time.sleep(0.02)\n        for duty in range(100, -1, -5):\n            pwm.ChangeDutyCycle(duty)\n            time.sleep(0.02)\nexcept KeyboardInterrupt:\n    pass\nfinally:\n    pwm.stop()\n    GPIO.cleanup()\n` },
      { id: 'empty', label: '빈 스크립트', info: ['setmode · cleanup만', '기본'], code: `import RPi.GPIO as GPIO\nimport time\n\nGPIO.setmode(GPIO.BCM)\n\ntry:\n    while True:\n        time.sleep(1)\nexcept KeyboardInterrupt:\n    pass\nfinally:\n    GPIO.cleanup()\n` },
    ];
    const PY_SNIP = {
      setup: { t: 'GPIO.setup(%p, GPIO.OUT)', k: 'dig' }, output: { t: 'GPIO.output(%p, GPIO.HIGH)', k: 'dig' }, input: { t: 'value = GPIO.input(%p)', k: 'dig' },
      pwm: { t: 'pwm = GPIO.PWM(%p, 1000)\npwm.start(50)', k: 'pwm' }, sleep: { t: 'time.sleep(%p)', ph: '0.5' }, print: { t: 'print(%p)', ph: 'value' },
      if: { t: 'if %p:\n    pass', ph: 'cond' }, for: { t: 'for i in range(%p):\n    pass', ph: '10' }, while: { t: 'while %p:\n    pass', ph: 'True' },
    };
    const PY_DOC = {
      setmode: ['GPIO.setmode(GPIO.BCM)', '핀 번호 방식 (BCM)'], setup: ['GPIO.setup(핀, 모드)', 'GPIO.OUT / GPIO.IN'], output: ['GPIO.output(핀, 값)', 'HIGH/LOW 내보내기'], input: ['GPIO.input(핀)', '핀 값 읽기'],
      cleanup: ['GPIO.cleanup()', '핀 상태 되돌리기'], PWM: ['GPIO.PWM(핀, Hz)', 'PWM 만들기'], start: ['pwm.start(듀티)', 'PWM 시작 (0~100)'], stop: ['pwm.stop()', 'PWM 멈춤'],
      ChangeDutyCycle: ['pwm.ChangeDutyCycle(듀티)', '밝기/세기 바꾸기'], sleep: ['time.sleep(초)', '초 동안 쉬기'], range: ['range(시작, 끝, 간격)', '숫자 범위'],
      HIGH: ['GPIO.HIGH', '켜짐 (1)'], LOW: ['GPIO.LOW', '꺼짐 (0)'], OUT: ['GPIO.OUT', '출력'], IN: ['GPIO.IN', '입력'], PUD_UP: ['GPIO.PUD_UP', '내부 풀업'], BCM: ['GPIO.BCM', 'GPIO 번호 방식'],
    };
    const BOARD_CODE = {
      arduino: { tpl: CODE_TPL, parts: PART_TPL, snip: SNIP, doc: FN_DOC },
      stm32: { tpl: STM_TPL, parts: [], snip: SNIP, doc: Object.assign({}, FN_DOC, { PC13: ['PC13', 'Blue Pill 내장 LED (LOW=켜짐)'], INPUT_PULLUP: ['INPUT_PULLUP', '내부 풀업 입력'] }) },
      pi: { tpl: PI_TPL, parts: [], snip: PY_SNIP, doc: PY_DOC },
    };
});
