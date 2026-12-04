# Ohmic

## 쓰는 방법
`Ohmic.html`을 더블클릭해서 엽니다. `src` 폴더가 같은 곳에 있어야 합니다.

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
| `helper` | 오른쪽 도우미 |
| `pins` | 핀 |
| `check` | 점검 |
| `reference` | 참고 |

새 파일을 만들면 `src/order.js`에 적습니다. 적는 순서대로 이어지므로 이미 있는 순서는 바꾸지 않습니다.
