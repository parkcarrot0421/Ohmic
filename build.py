#!/usr/bin/env python3
"""src 의 조각들을 합쳐 Ohmic.html 하나를 만듭니다.

  python3 build.py          합치기
  python3 build.py --check  합치지 않고, Ohmic.html 이 src 와 같은지만 확인
  python3 build.py --force  Ohmic.html 을 직접 고친 내용이 있어도 덮어쓰기

조각 안에 쓰는 표시
  @@include 폴더/파일   그 자리에 다른 조각을 넣음 (src 기준 경로)
  @@# 설명              설명. 합칠 때 빠짐
"""
import hashlib, json, os, pathlib, re, shutil, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent
SRC, OUT, STAMP = ROOT / 'src', ROOT / 'Ohmic.html', ROOT / 'src' / '.last-build'
sha = lambda b: hashlib.sha256(b).hexdigest()


def stop(msg):
    print('멈춤: ' + msg)
    sys.exit(1)


def read(name, used, parents=()):
    """조각 하나를 읽고, 그 안의 @@include 자리에 다른 조각을 넣음"""
    where = parents[-1] if parents else 'index.html'
    if name in parents:
        stop(f'src/{name} 이 자기 자신을 다시 불러요.')
    if name in used:
        stop(f'src/{name} 을 두 번 불러요. (두 번째: src/{where})')
    if not (SRC / name).is_file():
        stop(f'src/{name} 파일이 없어요. (부른 곳: src/{where})')
    used.add(name)
    out = []
    for line in (SRC / name).read_bytes().splitlines(keepends=True):
        if line.startswith(b'@@#'):
            continue
        m = re.fullmatch(rb'@@include (\S+)\s*', line)
        if m:
            out.append(read(m[1].decode(), used, parents + (name,)))
        elif line.startswith(b'@@'):
            stop(f'src/{name} 에 알 수 없는 표시가 있어요: {line.decode().strip()}')
        else:
            out.append(line)
    body = b''.join(out)
    return body if not body or body.endswith(b'\n') else body + b'\n'


def assemble():
    used = set()
    html = read('index.html', used)
    for p in sorted(SRC.rglob('*')):
        name = p.relative_to(SRC).as_posix()
        if p.is_file() and not p.name.startswith('.') and name not in used:
            stop(f'src/{name} 을 부르는 곳이 없어요. src/index.html 에 적어 주세요.')
    return html, used


CHECK = """
const vm = require('vm'), fs = require('fs'), list = JSON.parse(fs.readFileSync(0, 'utf8'));
for (const [name, code] of list) {
  try { new vm.Script(code, { filename: name }); }
  catch (e) { console.log(String(e.stack).split('\\n').slice(0, 5).join('\\n')); process.exit(1); }
}"""


def check_js(html, used):
    """문법 오류가 있으면 합치지 않음 (node 가 있을 때만). 조각마다 먼저 봐서 틀린 파일과 줄을 알려줌"""
    node = shutil.which('node')
    if not node:
        print('참고: node 가 없어 문법 검사는 건너뛰었어요.')
        return
    files = [['src/' + n, (SRC / n).read_text(encoding='utf-8')] for n in sorted(used) if n.endswith('.js')]
    files += [['합친 코드', js.decode()] for js in re.findall(rb'<script>\n(.*?)</script>', html, re.S)]
    r = subprocess.run([node, '-e', CHECK], input=json.dumps(files), capture_output=True, text=True)
    if r.returncode:
        stop('코드에 문법 오류가 있어 Ohmic.html 을 바꾸지 않았어요.\n' + (r.stdout or r.stderr).strip())


def main():
    html, used = assemble()
    now = OUT.read_bytes() if OUT.exists() else None
    if '--check' in sys.argv:
        if now != html:
            stop('Ohmic.html 이 src 와 달라요.')
        print('같아요: Ohmic.html 은 src 를 합친 것과 똑같아요.')
        return
    check_js(html, used)
    last = STAMP.read_text().strip() if STAMP.exists() else ''
    if now is not None and now != html and sha(now) != last and '--force' not in sys.argv:
        stop('Ohmic.html 을 직접 고친 내용이 있어 덮어쓰지 않았어요. 그 내용을 src 로 옮기거나, 버려도 되면 --force 를 붙이세요.')
    if now != html:
        tmp = OUT.with_name('.Ohmic.html.tmp')
        tmp.write_bytes(html)
        os.replace(tmp, OUT)
    STAMP.write_text(sha(html) + '\n')
    print(f'완료: Ohmic.html ({len(html):,} 바이트, 조각 {len(used)}개)')


main()
