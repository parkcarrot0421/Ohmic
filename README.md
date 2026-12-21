# Ohmic

## 쓰는 방법
`Ohmic.html`을 더블클릭해서 엽니다. `src` 폴더가 같은 곳에 있어야 합니다.

### 코드 컴파일

터미널에서 이 폴더로 이동한 뒤 `python3 compiler_server.py`를 실행하고 브라우저에서 [http://127.0.0.1:8765/](http://127.0.0.1:8765/)를 엽니다. 코드 탭에서 **Arduino → 컴파일**을 누르면 Arduino Uno(`arduino:avr:uno`)용 스케치를 빌드하고 가상 Uno를 시작합니다. 오류를 누르면 해당 줄로 이동하고, 빌드에 성공하면 `sketch.hex` 파일을 받을 수 있습니다.

가상 Uno에서는 내장 LED, 출력 핀, 핀 도우미에서 바꾼 입력값과 시리얼 출력을 볼 수 있습니다. 실행 중 **작업 → 3D**를 열면 Arduino 핀에 연결한 LED에 출력이 반영됩니다. 가상 실행이 중단되면 펌웨어 주소와, 디버그 정보가 있는 경우 스케치 줄을 표시합니다. 3D 배선 점검은 기존 점퍼선·저항·LED 연결 모델을 사용합니다.

[Arduino CLI 설치](https://docs.arduino.cc/arduino-cli/installation) 후 다음 명령으로 Arduino AVR 보드 패키지를 준비합니다. Arduino IDE에서 이미 설치한 패키지도 CLI의 기본 환경에서 사용할 수 있습니다.

```sh
arduino-cli core install arduino:avr
```

macOS에서는 PATH에 Arduino CLI가 없으면 설치된 Arduino IDE의 CLI를 찾아 사용합니다. 다른 CLI를 지정하려면 `OHMIC_ARDUINO_CLI` 환경 변수에 실행 파일 경로를 넣습니다. 서버는 이 컴퓨터에서만 접속할 수 있습니다. `Ohmic.html`에서 이미 만든 프로젝트는 브라우저 저장소가 주소별로 분리되므로 설정에서 백업을 내보낸 뒤 컴파일러 주소에서 가져올 수 있습니다.

## 고치는 방법
`src` 안의 파일을 고치고 브라우저를 새로고침합니다. 합치는 과정은 없습니다.

- `.css`: 모양
- `.html.js`: 화면. `@@include` 자리에 다른 화면 조각이 들어갑니다.
- `.js`: 동작

| 폴더 | 내용 |
|---|---|
| `src/order.js` | 조각을 이어 붙이는 순서 |
| `src/start.js` | 조각을 모아 시작 |
| `src/body.html.js` | 화면의 맨 바깥 틀 |
| `src/layout` | 모든 페이지에 나오는 틀: 사이드바, 내 메뉴, 위쪽 바, 검색 |
| `src/shared` | 여러 곳에서 같이 쓰는 것: 색, 버튼, 대화상자, 사진 저장소 |
| `src/pages/login` | 로그인 화면, 로고, 계정 (이 브라우저에만 저장) |
| `src/pages/projects` | 프로젝트 목록, 새 프로젝트 |
| `src/pages/project` | 프로젝트 안: 제목, 탭 |
| `src/pages/project/work` | 작업 탭 |
| `src/pages/project/code` | 코드 탭 |
| `src/pages/project/history` | 사진 기록 탭 |
| `src/pages/project/info` | 정보 탭 |
| `src/pages/recent` | 최근 작업 |
| `src/pages/settings` | 설정 창: 메뉴 틀, 검색, 화면, 카메라, 저장 공간, 계정 |
| `pi` | 라즈베리파이에서 돌리는 카메라 프로그램과 설치 |

### 작업 탭 (`src/pages/project/work`)

라즈베리파이에서 촬영하면 기본적으로 830핀 브레드보드의 네 모퉁이를 찾아 원근을 보정하고 분석합니다. 보드의 양 끝과 위아래 전원 레일이 화면 안에 들어오도록 찍어 주세요. 격자가 잘 맞지 않으면 두 전원 레일의 기울기를 따로 구해 구멍 위치를 다시 계산합니다.

자동으로 위치를 정하기 어려우면 확인 창이 열립니다. 네 점을 터치하거나 방향키로 조정한 뒤 **보정해서 사용**을 누르세요. **원본 사용**으로 보정을 건너뛸 수 있습니다. **설정 → 인식 → 파이 사진 모퉁이**에서 자동 보정, 매번 확인, 원본 중 하나를 선택할 수 있습니다.

폴더에서 `node tests/corners.cjs`를 실행하면 합성 격자와 모의 촬영으로 위치 추정과 보정 흐름을 검사합니다. 실제 카메라의 렌즈 왜곡과 부품 인식은 실물 사진으로 별도 확인해야 합니다.

| 폴더 | 기능 |
|---|---|
| `upload` | 사진 올리기 |
| `camera` | 라즈베리파이 카메라 |
| `analysis` | 사진 분석: 구멍, 점퍼선, 저항, LED |
| `photo` | 사진 열기, 저장, 그리기, 마우스 |
| `screen` | 작업 화면 배치 |
| `result` | 분석 결과 말풍선 |
| `circuit-card` | 회로 정보 카드 |
| `pin-picker` | 점퍼선 핀 고르기 |
| `link-edit` | 점퍼 연결, 수정 |
| `wire-edit` | 편집: 점퍼선을 사진에서 떼어 옮기고 모양 바꾸기 |
| `revisions` | 수정본 |
| `notes` | 메모 |
| `canvas` | 캔버스 |
| `card-menu` | 카드 메뉴 |
| `report` | 인식이 틀렸어요 |
| `more-menu` | 더보기 메뉴 |
| `view-settings` | 분석 설정 |

### 코드 탭 (`src/pages/project/code`)
| 폴더 | 기능 |
|---|---|
| `editor` | 편집기 |
| `templates` | 템플릿 |
| `boards` | Arduino, STM32, Raspberry Pi |
| `autocomplete` | 자동완성 |
| `find` | 찾기, 바꾸기 |
| `run` | 실행 |
| `compiler` | Arduino Uno 빌드 및 펌웨어 다운로드 |
| `helper` | 오른쪽 도우미 |
| `pins` | 핀 |
| `check` | 점검 |
| `reference` | 참고 |

새 파일을 만들면 `src/order.js`에 적습니다. 적는 순서대로 이어지므로 이미 있는 순서는 바꾸지 않습니다.
