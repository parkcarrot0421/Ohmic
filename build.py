#!/usr/bin/env python3
"""src 의 조각들을 합쳐 Ohmic.html 하나를 만듭니다.

  python3 build.py          합치기
  python3 build.py --check  합치지 않고, Ohmic.html 이 src 와 같은지만 확인
  python3 build.py --force  Ohmic.html 을 직접 고친 내용이 있어도 덮어쓰기
"""
import hashlib, os, pathlib, re, shutil, subprocess, sys, tempfile

ROOT = pathlib.Path(__file__).resolve().parent
SRC, OUT, STAMP = ROOT / 'src', ROOT / 'Ohmic.html', ROOT / 'src' / '.last-build'
sha = lambda b: hashlib.sha256(b).hexdigest()


def stop(msg):
    print('멈춤: ' + msg)
    sys.exit(1)


def assemble():
    used, out = set(), []
    for line in (SRC / 'index.html').read_bytes().splitlines(keepends=True):
        m = re.fullmatch(rb'@@include (\S+)\n', line)
        if not m:
            out.append(line)
            continue
        name = m[1].decode()
        if name in used:
            stop(f'src/index.html 에 {name} 이 두 번 적혀 있어요.')
        if not (SRC / name).is_file():
            stop(f'src/{name} 파일이 없어요.')
        used.add(name)
        body = (SRC / name).read_bytes()
        out.append(body if body.endswith(b'\n') else body + b'\n')
    for p in sorted(p for k in ('css', 'html', 'js') for p in (SRC / k).rglob('*') if p.is_file() and not p.name.startswith('.')):
        if p.relative_to(SRC).as_posix() not in used:
            stop(f'src/{p.relative_to(SRC).as_posix()} 가 src/index.html 에 적혀 있지 않아요.')
    return b''.join(out)


def check_js(html):
    """코드에 문법 오류가 있으면 합치지 않음 (node 가 있을 때만)"""
    node = shutil.which('node')
    if not node:
        print('참고: node 가 없어 문법 검사는 건너뛰었어요.')
        return
    js = b'\n'.join(re.findall(rb'<script>\n(.*?)</script>', html, re.S))
    with tempfile.TemporaryDirectory() as d:
        f = pathlib.Path(d) / 'ohmic.js'
        f.write_bytes(js)
        r = subprocess.run([node, '--check', str(f)], capture_output=True, text=True)
    if r.returncode:
        stop('코드에 문법 오류가 있어 Ohmic.html 을 바꾸지 않았어요.\n' + '\n'.join(r.stderr.splitlines()[:6]))


def main():
    html = assemble()
    now = OUT.read_bytes() if OUT.exists() else None
    if '--check' in sys.argv:
        if now != html:
            stop('Ohmic.html 이 src 와 달라요.')
        print('같아요: Ohmic.html 은 src 를 합친 것과 똑같아요.')
        return
    check_js(html)
    last = STAMP.read_text().strip() if STAMP.exists() else ''
    if now is not None and now != html and sha(now) != last and '--force' not in sys.argv:
        stop('Ohmic.html 을 직접 고친 내용이 있어 덮어쓰지 않았어요. 그 내용을 src 로 옮기거나, 버려도 되면 --force 를 붙이세요.')
    if now != html:
        tmp = OUT.with_name('.Ohmic.html.tmp')
        tmp.write_bytes(html)
        os.replace(tmp, OUT)
    STAMP.write_text(sha(html) + '\n')
    print(f'완료: Ohmic.html ({len(html):,} 바이트)')


main()
