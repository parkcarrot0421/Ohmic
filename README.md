# Ohmic

## 쓰는 방법
`Ohmic.html`을 더블클릭해서 엽니다.

## 고치는 방법
1. `src` 안의 파일을 고칩니다. `Ohmic.html`은 직접 고치지 않습니다.
2. `python3 build.py`를 실행하면 `Ohmic.html` 하나로 합쳐집니다.

| 폴더 | 내용 |
|---|---|
| `src/index.html` | 합치는 순서 |
| `src/layout` | 모든 페이지에 나오는 틀: 사이드바, 위쪽 바, 검색 |
| `src/shared` | 여러 곳에서 같이 쓰는 것: 색, 버튼, 대화상자, 사진 저장소 |
| `src/pages/projects` | 프로젝트 목록, 새 프로젝트 |
| `src/pages/project` | 프로젝트 안: 제목, 탭 |
| `src/pages/project/work` | 작업 탭 |
| `src/pages/project/code` | 코드 탭 |
| `src/pages/project/history` | 사진 기록 탭 |
| `src/pages/project/info` | 정보 탭 |
| `src/pages/recent` | 최근 작업 |
| `src/pages/settings` | 설정 |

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

`src`의 조각은 순서대로 이어 붙여야 동작합니다. 하나씩 따로 실행할 수는 없습니다.
새 파일을 만들면 `src/index.html`에 `@@include 폴더/파일`을 적습니다.
