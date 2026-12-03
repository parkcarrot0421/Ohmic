part(() => {
    /* --- 템플릿 (부품별 템플릿은 사진에서 고른 핀으로 채움) --- */
    let PART_TPL = [
      { id: 'servo', label: '서보', code: `#include <Servo.h>\n\nconst int SERVO_PIN = {P};\nServo servo;\n\nvoid setup() {\n  servo.attach(SERVO_PIN);\n}\n\nvoid loop() {\n  for (int a = 0; a <= 180; a += 5) {\n    servo.write(a);\n    delay(20);\n  }\n  for (int a = 180; a >= 0; a -= 5) {\n    servo.write(a);\n    delay(20);\n  }\n}\n` },
      { id: 'buzzer', label: '부저', code: `const int BUZZER_PIN = {D};\n\nvoid setup() {\n  pinMode(BUZZER_PIN, OUTPUT);\n}\n\nvoid loop() {\n  tone(BUZZER_PIN, 440);\n  delay(300);\n  noTone(BUZZER_PIN);\n  delay(700);\n}\n` },
      { id: 'sonic', label: '초음파 거리', code: `const int TRIG_PIN = {D};\nconst int ECHO_PIN = {D};\n\nvoid setup() {\n  pinMode(TRIG_PIN, OUTPUT);\n  pinMode(ECHO_PIN, INPUT);\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  digitalWrite(TRIG_PIN, LOW);\n  delayMicroseconds(2);\n  digitalWrite(TRIG_PIN, HIGH);\n  delayMicroseconds(10);\n  digitalWrite(TRIG_PIN, LOW);\n  long us = pulseIn(ECHO_PIN, HIGH);\n  Serial.println(us / 58);\n  delay(200);\n}\n` },
      { id: 'pot', label: '가변저항 → 밝기', code: `const int POT_PIN = {A};\nconst int LED_PIN = {P};\n\nvoid setup() {\n  pinMode(LED_PIN, OUTPUT);\n}\n\nvoid loop() {\n  int value = analogRead(POT_PIN);\n  analogWrite(LED_PIN, map(value, 0, 1023, 0, 255));\n  delay(10);\n}\n` },
      { id: 'temp', label: '온도 센서', code: `const int TEMP_PIN = {A};\n\nvoid setup() {\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  float volt = analogRead(TEMP_PIN) * 5.0 / 1024.0;\n  float temp = (volt - 0.5) * 100;\n  Serial.println(temp);\n  delay(500);\n}\n` },
    ];
    let TPL_ALL = CODE_TPL.concat(PART_TPL);
    Object.assign(TPL_INFO, { servo: ['Servo · PWM', '부품'], buzzer: ['tone · D', '부품'], sonic: ['HC-SR04 · D, D', '부품'], pot: ['A → PWM', '부품'], temp: ['TMP36 · A', '부품'] });
    function fillTpl(code) {                                  // {P}{D}{A} 자리에 사진에서 고른 핀을 차례로 채움
      const pins = pinList().map(p => p.id), used = new Set();
      const pool = {
        P: pins.filter(i => i[0] === 'D' && PWM_PINS.has(+i.slice(1))).concat(['D9', 'D10', 'D11', 'D6', 'D5', 'D3']),
        D: pins.filter(i => i[0] === 'D' && !PWM_PINS.has(+i.slice(1))).concat(pins.filter(i => i[0] === 'D' && PWM_PINS.has(+i.slice(1))), ['D2', 'D4', 'D7', 'D8', 'D12', 'D13']),
        A: pins.filter(i => i[0] === 'A').concat(['A0', 'A1', 'A2', 'A3', 'A4', 'A5']),
      };
      return code.replace(/\{([PDA])\}/g, (_, k) => {
        const id = pool[k].find(i => !used.has(i)) || pool[k][0]; used.add(id);
        return id[0] === 'D' ? String(+id.slice(1)) : id;
      });
    }
    let lastTpl = '';
    async function applyTemplate2(t) {
      const cur = ed.value;
      if (cur.trim() && cur !== lastTpl && !TPL_ALL.some(x => x.code === cur) &&
          !(await ask({ title: `"${t.label}" 템플릿을 불러올까요?`, desc: '지금 쓰던 코드는 사라지고 템플릿으로 바뀌어요.', ok: '불러오기' }))) return;
      snapshot('템플릿');
      const code = fillTpl(t.code); lastTpl = code;
      replaceAll(code, 0); ed.scrollTop = 0; codePos();
    }

});
