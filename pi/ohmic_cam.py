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


KIOSK = """<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no">
<title>Ohmic 카메라</title><style>
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{margin:0;height:100%;background:#0e1210;color:#fff;font-family:"Noto Sans CJK KR","Noto Sans KR",sans-serif;overflow:hidden;user-select:none;touch-action:manipulation}
#view{position:fixed;inset:0;width:100%;height:100%;object-fit:contain;display:none}
#idle{position:fixed;inset:0;display:grid;place-content:center;gap:12px;text-align:center;padding:24px}
#idle b{font-size:32px}#idle span{font-size:18px;color:#a9b5ae}#code{font:700 64px ui-monospace,monospace;letter-spacing:.12em}#code:empty{display:none}
#ui{position:fixed;inset:0;display:none}
#shot{position:absolute;left:50%;bottom:20px;width:92px;height:92px;margin-left:-46px;border-radius:50%;border:6px solid #fff;background:#e5322d;font-size:0}
#shot:active{transform:scale(.92)}#shot:disabled{opacity:.5}
#no{position:absolute;left:18px;top:18px;min-height:52px;padding:0 22px;border:0;border-radius:26px;background:rgba(0,0,0,.55);color:#fff;font:600 18px inherit}
#msg{position:absolute;left:50%;top:22px;transform:translateX(-50%);padding:10px 18px;border-radius:20px;background:rgba(0,0,0,.55);font-size:17px;white-space:nowrap}
body.live #view,body.live #ui{display:block}body.live #idle{display:none}
#flash{position:fixed;inset:0;background:#fff;opacity:0;pointer-events:none}
</style>
<img id="view" alt=""><div id="idle"><b id="t1">Ohmic 카메라</b><div id="code"></div><span id="t2"></span></div>
<div id="ui"><div id="msg">브레드보드를 화면에 가득 맞춰 주세요</div><button id="no">취소</button><button id="shot" aria-label="촬영">촬영</button></div><div id="flash"></div>
<script>
const t=new URLSearchParams(location.search).get('t')||'',$=i=>document.getElementById(i);
const api=(p,q='')=>fetch(p+'?t='+encodeURIComponent(t)+q,{cache:'no-store'});
let live=false,sid=0,busy=false;
function show(on){if(on===live)return;live=on;document.body.classList.toggle('live',on);if(on){$('view').src='/stream?t='+encodeURIComponent(t)+'&n='+Date.now()}else $('view').removeAttribute('src')}
function idle(a,b,c){$('t1').textContent=a;$('t2').textContent=b;$('code').textContent=c?c.slice(0,3)+' '+c.slice(3):''}
async function poll(){try{const r=await api('/state');if(r.status===403){show(false);idle('주소를 확인해 주세요','주소 끝의 토큰(t=…)이 맞지 않아요')}else{const s=await r.json();sid=s.sid;show(s.state==='armed'||s.state==='shooting');
if(s.state==='armed'&&!busy)$('shot').disabled=false;
if(s.state==='shot'&&s.age<4)idle('촬영 완료 ✓','사진을 웹으로 보냈어요');else if(s.state==='cancelled'&&s.age<3)idle('취소했어요','');else idle('Ohmic 카메라',s.camera?'':'카메라 선을 확인해 주세요',s.code)}}
catch(e){show(false);idle('서버에 연결하는 중…','')}setTimeout(poll,300)}
$('shot').onclick=async()=>{if(busy)return;busy=true;$('shot').disabled=true;$('flash').animate([{opacity:.9},{opacity:0}],{duration:350});try{const r=await api('/shoot','&sid='+sid);if(!r.ok)$('msg').textContent='촬영하지 못했어요. 다시 눌러 주세요'}catch(e){}busy=false};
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
