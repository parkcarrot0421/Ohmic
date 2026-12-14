"""Ohmic 카메라 서버 (라즈베리파이에서 실행)
   실행: python3 ~/ohmic_cam.py            사진이 거꾸로 나오면: OHMIC_FLIP=1 python3 ~/ohmic_cam.py
   웹 설정에서 파이 화면의 6자리 숫자를 넣으면 연결됨 (/pair).
   웹이 /arm 으로 촬영 대기를 걸면 파이 화면(/kiosk)에 카메라가 나오고, 화면의 촬영 버튼을 누르면 웹이 사진을 받아 감."""
import hmac, io, os, secrets, threading, time
from flask import Flask, Response, abort, jsonify, request

FAKE = os.environ.get("OHMIC_FAKE")                  # 시험용: 사진 파일 경로를 주면 카메라 없이 동작
TOKEN_FILE = os.path.expanduser("~/.ohmic_token")
if os.environ.get("OHMIC_TOKEN"):
    TOKEN = os.environ["OHMIC_TOKEN"]
else:
    if not os.path.exists(TOKEN_FILE):
        with open(TOKEN_FILE, "w") as f:
            f.write(secrets.token_urlsafe(9))
        os.chmod(TOKEN_FILE, 0o600)
    TOKEN = open(TOKEN_FILE).read().strip()


class Stream(io.BufferedIOBase):                     # 미리보기 영상: 가장 최근 한 장만 들고 있음
    def __init__(self):
        self.frame, self.cond = None, threading.Condition()

    def writable(self):
        return True

    def write(self, buf):
        with self.cond:
            self.frame = bytes(buf)
            self.cond.notify_all()
        return len(buf)


stream = Stream()
cam_lock = threading.Lock()
if FAKE:
    cam = None
    _pic = open(FAKE, "rb").read()

    def _feed():
        while True:
            stream.write(_pic)
            time.sleep(0.1)

    threading.Thread(target=_feed, daemon=True).start()
cam_err = ""                                         # 카메라를 못 켠 까닭 (비어 있으면 정상)


def open_cam():                                      # 카메라 켜기. 없어도 서버는 계속 돌아 웹에서 까닭을 알 수 있음
    global cam, cam_err
    c = None
    try:
        from libcamera import Transform, controls
        from picamera2 import Picamera2
        from picamera2.encoders import MJPEGEncoder
        from picamera2.outputs import FileOutput
        c = Picamera2()
        flip = 1 if os.environ.get("OHMIC_FLIP") else 0
        c.configure(c.create_video_configuration(
            main={"size": (2304, 1296)}, lores={"size": (960, 540), "format": "YUV420"},
            transform=Transform(hflip=flip, vflip=flip), controls={"FrameRate": 24}))
        c.start_recording(MJPEGEncoder(), FileOutput(stream), name="lores")
        cam, cam_err = c, ""
    except Exception as e:
        cam_err = str(e) or type(e).__name__
        print("카메라를 켜지 못했어요:", cam_err, flush=True)
        if c is not None:
            try:
                c.close()
            except Exception:
                pass
        return
    try:                                             # 초점을 계속 맞춤 (Camera Module 3). 미리보기에 보이는 초점 그대로 찍힘
        cam.set_controls({"AfMode": controls.AfModeEnum.Continuous})
    except Exception as e:
        print("자동초점을 켜지 못했어요:", e)


if not FAKE:
    cam = None
    open_cam()
elif not os.path.exists(FAKE) or os.environ.get("OHMIC_FAKE_BROKEN"):
    cam_err = "fake"


def take_jpeg():
    with cam_lock:
        if cam_err:
            raise RuntimeError("카메라 없음: " + cam_err)
        if FAKE:
            return _pic
        buf = io.BytesIO()
        cam.capture_file(buf, name="main", format="jpeg")
        return buf.getvalue()


app = Flask(__name__)
cv = threading.Condition()
ARM_MAX = 300                                        # 촬영 대기는 5분 뒤 저절로 풀림
st = {"state": "idle", "sid": 0, "photo": None, "ts": 0.0}   # idle | armed | shooting | shot | cancelled


def to(state, **kw):                                 # 상태 바꾸기 (cv 를 잡은 채로 부름)
    st.update(state=state, ts=time.time(), **kw)
    cv.notify_all()


def expire():
    if st["state"] == "armed" and time.time() - st["ts"] > ARM_MAX:
        to("cancelled")


def need():
    if request.args.get("t") != TOKEN:
        abort(403)


CODE_MAX, TRY_MAX, LOCK = 300, 5, 60                 # 숫자는 5분마다 바뀜. 5번 틀리면 새 숫자로 바꾸고 1분 동안 막음
pair_lock = threading.Lock()
pr = {"code": "", "ts": 0.0, "miss": 0, "until": 0.0}


def new_code():
    pr.update(code="%06d" % secrets.randbelow(1000000), ts=time.monotonic(), miss=0)


def code_now():                                      # 파이 화면에 보여줄 숫자. 막혀 있으면 빈 글자
    with pair_lock:
        if not pr["code"] or time.monotonic() - pr["ts"] > CODE_MAX:
            new_code()
        return "" if time.monotonic() < pr["until"] else pr["code"]


def sid_arg():
    return request.args.get("sid", type=int)


@app.after_request
def cors(r):                                         # 웹사이트에서 불러올 수 있게 허용
    r.headers["Access-Control-Allow-Origin"] = "*"
    r.headers["Access-Control-Allow-Private-Network"] = "true"
    r.headers["Cache-Control"] = "no-store"
    return r


@app.get("/ping")
def ping():
    return "ok"


@app.get("/pair")                                    # 웹 설정: 파이 화면의 6자리 숫자가 맞으면 토큰을 줌
def pair():
    code_now()
    with pair_lock:
        if time.monotonic() < pr["until"]:
            return jsonify(ok=False, why="locked"), 429
        if hmac.compare_digest(str(request.args.get("code") or "").encode(), pr["code"].encode()):
            new_code()                               # 한 번 쓴 숫자는 다시 못 씀
            return jsonify(ok=True, t=TOKEN)
        pr["miss"] += 1
        if pr["miss"] >= TRY_MAX:
            new_code()
            pr["until"] = time.monotonic() + LOCK
        return jsonify(ok=False, why="code"), 403


@app.get("/health")                                  # 웹 설정의 연결 검사: 카메라가 켜졌는지
def health():
    need()
    if cam_err and not FAKE:
        with cam_lock:
            if cam_err:
                open_cam()                           # 그사이 카메라를 다시 꽂았을 수 있음
    return jsonify(ok=True, camera=not cam_err)


TURN_FILE = os.path.expanduser("~/.ohmic_turn")


@app.get("/turn")                                    # 사진 방향(0 · 180): 웹 설정에서 바꾸면 여기에 저장되어 어느 컴퓨터에서 찍어도 같게
def turn():
    need()
    v = request.args.get("v")
    if v in ("0", "180"):
        with open(TURN_FILE, "w") as f:
            f.write(v)
    try:
        cur = open(TURN_FILE).read().strip()
    except OSError:
        cur = None
    return jsonify(turn=cur if cur in ("0", "180") else None)


@app.get("/capture")                                 # 화면 없이 바로 한 장 (확인용)
def capture():
    need()
    try:
        data = take_jpeg()
    except Exception as e:
        print("촬영 실패:", e)
        return jsonify(ok=False, error="camera"), 503
    return Response(data, mimetype="image/jpeg")


@app.get("/arm")                                     # 웹: 촬영 대기 시작
def arm():
    need()
    with cv:
        to("armed", sid=st["sid"] + 1, photo=None)
        return jsonify(sid=st["sid"])


@app.get("/cancel")                                  # 웹(sid 포함) 또는 파이 화면의 취소 버튼
def cancel():
    need()
    with cv:
        s = sid_arg()
        if st["state"] == "armed" and (s is None or s == st["sid"]):
            to("cancelled")
        return jsonify(ok=True)


@app.get("/shoot")                                   # 파이 화면: 촬영 버튼
def shoot():
    need()
    with cv:
        expire()
        s = sid_arg()
        if st["state"] != "armed" or (s is not None and s != st["sid"]):
            return jsonify(ok=False, state=st["state"])
        sid = st["sid"]
        to("shooting")
    try:
        data = take_jpeg()
    except Exception as e:
        print("촬영 실패:", e)
        with cv:
            if st["sid"] == sid and st["state"] == "shooting":
                to("armed")                          # 다시 누를 수 있게 되돌림
        return jsonify(ok=False, state="error"), 500
    with cv:
        if st["sid"] != sid or st["state"] != "shooting":
            return jsonify(ok=False, state=st["state"])
        to("shot", photo=data)
    return jsonify(ok=True, state="shot")


@app.get("/wait")                                    # 웹: 촬영될 때까지 기다림 (최대 20초씩 끊어서 다시 물어봄)
def wait():
    need()
    sid, end = sid_arg(), time.time() + 20
    with cv:
        while True:
            expire()
            if st["sid"] != sid:
                return jsonify(state="replaced")     # 다른 창이 새로 촬영을 걸었음
            left = end - time.time()
            if st["state"] not in ("armed", "shooting") or left <= 0:
                return jsonify(state=st["state"])
            cv.wait(min(left, 5))


@app.get("/photo")                                   # 웹: 찍은 사진 받기
def photo():
    need()
    with cv:
        if st["sid"] != sid_arg() or not st["photo"]:
            abort(404)
        data = st["photo"]
    return Response(data, mimetype="image/jpeg")


@app.get("/state")                                   # 파이 화면이 지금 무엇을 보여줄지
def state():
    need()
    with cv:
        expire()
        return jsonify(state=st["state"], sid=st["sid"], age=time.time() - st["ts"], code=code_now(), camera=not cam_err)


@app.get("/stream")                                  # 미리보기 영상 (MJPEG)
def stream_view():
    need()

    def gen():
        while True:
            with stream.cond:
                if not stream.cond.wait(5):
                    continue
                f = stream.frame
            yield b"--f\r\nContent-Type: image/jpeg\r\nContent-Length: " + str(len(f)).encode() + b"\r\n\r\n" + f + b"\r\n"

    return Response(gen(), mimetype="multipart/x-mixed-replace; boundary=f")


KIOSK = r"""<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no">
<title>Ohmic 카메라</title><style>
:root{--bg:#fff;--ink:#202522;--muted:#66706a;--line:#e4e8e5;--accent:#e5322d;--ok:#34d17a;--rail:148px}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{margin:0;height:100%;background:var(--bg);color:var(--ink);font-family:"Pretendard","Noto Sans CJK KR","Noto Sans KR","Apple SD Gothic Neo",sans-serif;overflow:hidden;user-select:none;touch-action:manipulation;word-break:keep-all}
button{font:inherit;color:inherit;cursor:pointer}button:focus-visible{outline:3px solid var(--accent);outline-offset:3px}
#idle{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;text-align:center}
#logo{width:min(30vw,38vh,260px);height:auto;overflow:visible}
#logo path{fill:none;stroke:currentColor;stroke-width:8;stroke-linecap:round;stroke-linejoin:round}
#logo circle{fill:#b4bcb7;transition:fill .45s ease-in-out}                 /* i 의 점 = LED: 초록 준비, 빨강 문제, 회색 연결 중 */
body[data-led=ok] #logo circle{fill:var(--ok)}body[data-led=bad] #logo circle{fill:var(--accent)}
#t1{margin-top:min(8vh,44px);font-size:26px;font-weight:700}#t2{margin-top:8px;font-size:19px;color:var(--muted)}
#pair{margin-top:min(6vh,32px);padding-top:min(5vh,26px);border-top:1px solid var(--line);width:min(420px,86vw)}
#pair span{display:block;font-size:17px;color:var(--muted)}#code{margin-top:4px;font-size:54px;font-weight:700;line-height:1.2;letter-spacing:.06em;font-variant-numeric:tabular-nums}
#t1:empty,#t2:empty,#pair[hidden]{display:none}
#done{position:fixed;inset:0;display:none;flex-direction:column;background:var(--bg)}
#done img{flex:1;min-height:0;width:100%;object-fit:contain;background:#000}
#done p{flex:none;display:flex;align-items:center;justify-content:center;gap:12px;height:84px;margin:0;font-size:24px;font-weight:700}
#done svg{width:30px;height:30px;fill:none;stroke:#178a4b;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
#live{position:fixed;inset:0;display:none;grid-template-columns:1fr var(--rail)}
#view{width:100%;height:100%;min-width:0;min-height:0;object-fit:contain;background:#000}
#rail{display:grid;grid-template-rows:1fr auto 1fr;justify-items:center;padding:18px 12px}
#msg{align-self:start;font-size:18px;font-weight:600;line-height:1.4;text-align:center}#msg.bad{color:#c4211c}
#shot{width:100px;height:100px;padding:0;border-radius:50%;border:5px solid var(--ink);background:var(--accent);box-shadow:inset 0 0 0 5px var(--bg);font-size:0;transition:transform .1s}
#shot:active{transform:scale(.93)}#shot:disabled{opacity:.4}
#no{align-self:end;width:100%;min-height:56px;border:1px solid var(--line);border-radius:999px;background:var(--bg);font-size:19px;font-weight:600}#no:active{background:var(--line)}
body[data-view=live] #live{display:grid}body[data-view=done] #done{display:flex}
body[data-view=live] #idle,body[data-view=done] #idle{display:none}
@media (orientation:portrait){#live{grid-template:1fr auto/1fr}#rail{grid-template:auto auto/1fr auto 1fr;gap:16px;align-items:center;padding:16px 18px 22px}#msg{grid-area:1/1/2/4;justify-self:center}#shot{grid-area:2/2}#no{grid-area:2/1;align-self:center;max-width:120px;justify-self:start}}
#flash{position:fixed;inset:0;background:#fff;opacity:0;pointer-events:none}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
</style>
<main id="idle"><svg id="logo" viewBox="0 0 181.1 90.4" role="img" aria-label="Ohmic"><path d="M50.64 53.12C55.13 68.5 43.33 86.38 26.15 86.38C10.51 86.38 -0.14 72.99 5.56 49.25C10.95 26.79 20.93 9 37.97 9C49.37 9 52.73 17 51.69 24.75C50.87 30.79 50.97 39.88 59.31 39.88C77.69 39.88 72.4 4 90.92 4C95.16 4 96.28 8.72 94.89 13.5C87.75 37.91 76.13 61.75 66.52 85.88C72.47 72.72 83.11 50.25 97.32 50.25C103.38 50.25 106.07 56.49 103.91 65.5C102.6 70.92 100 80.46 98.52 85.88C103.87 71.8 115.28 50.25 129.32 50.25C135.54 50.25 138 56.77 135.91 65.5C135.23 68.31 134.11 71.92 133.5 74.5C131.78 81.67 135.18 86.38 140.15 86.38C148.8 86.38 149.5 74.44 151.55 67C154.07 57.83 162.33 50 169.88 50C172.32 50 174.3 50.99 176.59 52.25C174.3 50.99 172.32 50 169.88 50C162.33 50 154.07 57.83 151.55 67C148.76 77.12 153.6 86.38 163.4 86.38C167.95 86.38 172.84 84.45 177.07 81.5"/><circle cx="143.39" cy="34.25" r="4.25"/></svg><div id="t1" role="status">연결하는 중</div><div id="t2"></div><div id="pair" hidden><span>처음 연결할 때 웹 설정에 넣을 숫자</span><div id="code"></div></div></main>
<section id="live"><img id="view" alt="카메라 화면"><div id="rail"><div id="msg" role="status"></div><button id="shot" aria-label="촬영">촬영</button><button id="no">취소</button></div></section>
<section id="done"><img id="pic" alt="찍은 사진"><p><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 12.5 5.5 5.5L20 7"/></svg>촬영했어요</p></section><div id="flash"></div>
<script>
const t=new URLSearchParams(location.search).get('t')||'',$=i=>document.getElementById(i);
const url=(p,q='')=>p+'?t='+encodeURIComponent(t)+q,api=(p,q)=>fetch(url(p,q),{cache:'no-store'});
const HELP='보드 전체가 보이게 맞춰 주세요';
let view='',sid=0,busy=false;
function hint(m,bad){$('msg').textContent=m;$('msg').className=bad?'bad':''}
function show(v){if(v===view)return;view=document.body.dataset.view=v;
if(v==='live'){hint(HELP);$('view').src=url('/stream','&n='+Date.now())}else $('view').removeAttribute('src');
if(v==='done')$('pic').src=url('/photo','&sid='+sid);else $('pic').removeAttribute('src')}
function idle(led,a,b,c){show('idle');document.body.dataset.led=led;$('t1').textContent=a;$('t2').textContent=b||'';$('code').textContent=c?c.slice(0,3)+' '+c.slice(3):'';$('pair').hidden=!c}
async function poll(){try{const r=await api('/state');if(r.status===403)idle('bad','화면 주소를 확인해 주세요','주소 끝의 토큰(t=…)이 맞지 않아요');else{const s=await r.json();if(s.sid!==sid){sid=s.sid;hint(HELP)}
if(s.state==='armed'||s.state==='shooting'){show('live');if(s.state==='armed'&&!busy)$('shot').disabled=false}
else if(s.state==='shot'&&s.age<4)show('done');
else if(s.state==='cancelled'&&s.age<3)idle(s.camera?'ok':'bad','촬영을 취소했어요');
else if(!s.camera)idle('bad','카메라 선을 확인해 주세요','',s.code);
else idle('ok','촬영할 준비가 됐어요',"웹에서 '사진 찍기'를 눌러 주세요",s.code)}}
catch(e){idle('','연결하는 중','잠시만 기다려 주세요')}setTimeout(poll,300)}
$('shot').onclick=async()=>{if(busy)return;busy=true;$('shot').disabled=true;hint('움직이지 마세요');$('flash').animate([{opacity:.9},{opacity:0}],{duration:350});
let ok=false;try{const r=await api('/shoot','&sid='+sid);ok=r.ok}catch(e){}if(!ok)hint('찍지 못했어요. 다시 눌러 주세요',true);busy=false};
$('no').onclick=()=>api('/cancel').catch(()=>{});
document.addEventListener('contextmenu',e=>e.preventDefault());poll();
</script></html>"""


@app.get("/kiosk")                                   # 파이 터치 화면에 띄우는 전체 화면 (토큰은 주소의 ?t= 로 받음)
def kiosk():
    return Response(KIOSK, mimetype="text/html; charset=utf-8")


if __name__ == "__main__":
    port = int(os.environ.get("OHMIC_PORT", 5000))
    print("\n=== Ohmic 카메라 서버 ===")
    print("웹에 넣을 주소 :  http://(파이 주소):%d/capture?t=%s" % (port, TOKEN))
    print("연결 숫자      :  %s  (5분마다 바뀜, 파이 화면에도 나옴)" % code_now())
    print("터치 화면 주소 :  http://localhost:%d/kiosk?t=%s\n" % (port, TOKEN), flush=True)
    app.run(host="0.0.0.0", port=port, threaded=True)
