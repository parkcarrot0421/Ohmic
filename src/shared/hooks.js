part(() => {
  const workEmpty = $('workEmpty'), workArea = $('workArea');
  let analysis = null, detailText = '', warnLong = '', circuitIssues = [];   // circuitIssues: 사진에서 찾은 문제 [{lv:'err'(빨강)|'amb'(주황, 애매함), text, long}]
  let canvasChain = () => {}, chainNow = null, liveRid = null, canvasOpen = () => {};   // 수정본 줄(원본 → 수정본…) 화면 ↔ 캔버스 연결
  let onCircuitSum = () => {}, onWorkReset = () => {}, liveRec = () => null, removeRevs = async () => {}, piShoot = async () => null, piConnect = async () => null, piBye = () => {}, canvasClose = () => {}, canvasMenu = null, openCardPopup = () => {}, onPhotoStart = () => {}, reanalyzeSnap = async () => false, addReport = async () => {}, getReports = async () => [], noteStore = null, noteUI = null, openNoteMenu = () => {}, wireData = () => null, wireSource = async () => null, saveWires = async () => false, refreshWires = async () => {}, wireEditEnd = async () => {}, wireEditing = () => null, canvasFocus = () => {}, canvasHand = () => false, startNote = () => {}, dropReport = async () => {}, markReanalyzed = () => {}, askUser = async () => true, photoRec = async () => null;   // 캔버스 우클릭 메뉴 항목 / 카드 팝업 열기 (서로 연결)   // 프로젝트 블록에서 연결
  let canvasProject = () => null;   // 지금 열린 프로젝트 id (프로젝트 블록에서 연결)
  let canvasResume = () => {};   // 움직임 없이 바로 캔버스로(캔버스 블록에서 연결)
  let canvasUndo = null;         // 캔버스의 되돌리기 목록 (캔버스 블록에서 연결)
  let canvasOff = () => {};      // 캔버스 모드 즉시 끄기(캔버스 블록에서 연결)
  let unoOutputLevels = null, unoServo = {}, onUnoOutputs = () => {};   // unoServo: 핀 → 서보 각도(0~180)   // 가상 Uno 출력 ↔ 3D 브레드보드
  let resultThink = () => {};    // 말풍선을 바로 '생각 중(점 세 개)'으로 (말풍선 블록에서 연결)
  let resultFull = () => {};     // 다음 결과를 '생각 중 → 열림' 연출로 보여주도록 표시(말풍선 블록에서 연결)
  let copyFeedback = () => {};   // 복사 버튼 애니메이션(더보기 블록에서 연결): 1 성공 / 2 실패
});
